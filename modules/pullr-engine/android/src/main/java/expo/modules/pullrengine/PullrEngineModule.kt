package expo.modules.pullrengine

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Environment
import android.os.StatFs
import android.provider.DocumentsContract
import android.provider.MediaStore
import com.yausername.ffmpeg.FFmpeg
import com.yausername.youtubedl_android.YoutubeDL
import com.yausername.youtubedl_android.YoutubeDLRequest
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import java.io.File
import java.io.RandomAccessFile

/**
 * On-device engine: runs yt-dlp (bundled Python) and FFmpeg inside the app process.
 * No server involved. Long-running work runs on Dispatchers.IO and settles a Promise
 * (documented Expo Modules API: AsyncFunction { args..., promise: Promise -> }).
 */
class PullrEngineModule : Module() {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

  private val ctx: Context
    get() = appContext.reactContext?.applicationContext
      ?: throw CodedException("NO_CONTEXT", "React context unavailable", null)

  private var ready = false

  /** Run [block] off the JS/module thread and resolve/reject the promise with its result. */
  private fun background(promise: Promise, block: () -> Any?) {
    scope.launch {
      try {
        promise.resolve(block())
      } catch (e: CodedException) {
        promise.reject(e)
      } catch (e: Throwable) {
        promise.reject(CodedException("ENGINE_ERROR", e.message ?: e.javaClass.simpleName, e))
      }
    }
  }

  private fun ensureInit() {
    if (ready) return
    try {
      YoutubeDL.getInstance().init(ctx)
      FFmpeg.getInstance().init(ctx)
      ready = true
    } catch (e: Exception) {
      throw CodedException("INIT_FAILED", e.message ?: "init failed", e)
    }
  }

  override fun definition() = ModuleDefinition {
    Name("PullrEngine")
    Events("onProgress")

    // Unpacks bundled python/yt-dlp/ffmpeg on first run, then is a cheap no-op.
    AsyncFunction("init") { promise: Promise ->
      background(promise) { ensureInit(); true }
    }

    // yt-dlp --dump-single-json. Returns raw JSON text.
    AsyncFunction("extract") { url: String, flags: List<String>, opts: Map<String, String>, promise: Promise ->
      background(promise) {
        try {
          val req = YoutubeDLRequest(url)
          flags.forEach { req.addOption(it) }
          opts.forEach { (k, v) -> req.addOption(k, v) }
          req.addOption("--dump-single-json")
          req.addOption("--no-playlist")
          req.addOption("--no-warnings")
          req.addOption("--skip-download")
          req.addOption("--socket-timeout", "20")
          YoutubeDL.getInstance().execute(req).out
        } catch (e: Exception) {
          throw CodedException("EXTRACT_FAILED", (e.message ?: "extract failed").takeLast(2000), e)
        }
      }
    }

    // flags: valueless options. opts: option -> value. Progress arrives via onProgress events.
    AsyncFunction("download") { id: String, url: String, flags: List<String>, opts: Map<String, String>, promise: Promise ->
      background(promise) {
        val req = YoutubeDLRequest(url)
        flags.forEach { req.addOption(it) }
        opts.forEach { (k, v) -> req.addOption(k, v) }
        try {
          val res = YoutubeDL.getInstance().execute(req, id) { progress, eta, line ->
            sendEvent(
              "onProgress",
              mapOf("id" to id, "progress" to progress.toDouble(), "eta" to eta.toDouble(), "line" to line)
            )
          }
          mapOf("exitCode" to res.exitCode, "out" to res.out.takeLast(6000), "err" to res.err.takeLast(2000))
        } catch (e: Exception) {
          throw CodedException("DOWNLOAD_FAILED", (e.message ?: "download failed").takeLast(2000), e)
        }
      }
    }

    Function("cancel") { id: String ->
      try { YoutubeDL.getInstance().destroyProcessById(id) } catch (e: Exception) { false }
    }

    // Reflection keeps compilation independent of the library's UpdateChannel type layout.
    AsyncFunction("update") { channel: String, promise: Promise ->
      background(promise) {
        try {
          val ydl = YoutubeDL.getInstance()
          val value = updateChannelValue(if (channel == "nightly") "NIGHTLY" else "STABLE")
          val m = ydl.javaClass.methods.first { it.name == "updateYoutubeDL" && it.parameterTypes.size == 2 }
          m.invoke(ydl, ctx, value)?.toString() ?: "UNKNOWN"
        } catch (e: Exception) {
          throw CodedException("UPDATE_FAILED", (e.cause?.message ?: e.message ?: "update failed").takeLast(500), e)
        }
      }
    }

    // ---- direct ffmpeg access (chapter embedding + verification) ----
    Function("hasFfmpeg") { findFfmpeg() != null }

    // Real size of a remote stream: GET Range 0-0 -> Content-Range total (or Content-Length). -1 when unknown.
    AsyncFunction("probeSize") { url: String, headers: Map<String, String>, promise: Promise ->
      background(promise) {
        var size = -1.0
        try {
          val c = java.net.URL(url).openConnection() as java.net.HttpURLConnection
          c.connectTimeout = 3500; c.readTimeout = 3500; c.instanceFollowRedirects = true
          headers.forEach { (k, v) -> if (!k.equals("Accept-Encoding", true) && !k.equals("Range", true)) c.setRequestProperty(k, v) }
          c.setRequestProperty("Range", "bytes=0-0")
          c.setRequestProperty("Accept-Encoding", "identity")
          val code = c.responseCode
          val cr = c.getHeaderField("Content-Range")
          if (code == 206 && cr != null) {
            val m = Regex("/(\\d+)\\s*$").find(cr)
            if (m != null) size = m.groupValues[1].toDouble()
          } else if (code == 200) {
            val cl = c.getHeaderFieldLong("Content-Length", -1L)
            if (cl > 10000L) size = cl.toDouble()
          }
          c.disconnect()
        } catch (_: Exception) { }
        size
      }
    }

    AsyncFunction("runFfmpeg") { args: List<String>, promise: Promise ->
      background(promise) {
        val bin = findFfmpeg() ?: throw CodedException("NO_FFMPEG", "ffmpeg binary not found", null)
        val pb = ProcessBuilder(listOf(bin.absolutePath) + args)
        pb.environment()["LD_LIBRARY_PATH"] = ffmpegLibPath()
        val p = pb.start()
        val err = StringBuilder()
        val t = Thread {
          p.errorStream.bufferedReader().forEachLine { if (err.length < 200_000) err.append(it).append('\n') }
        }
        t.start()
        p.inputStream.readBytes() // drain stdout
        val code = p.waitFor()
        t.join()
        mapOf("exitCode" to code, "stderr" to err.toString())
      }
    }

    // MP4 QuickTime chapter track check: walk top-level boxes, read moov, require tref -> chap + text media header (gmhd).
    Function("hasQuickTimeChapterTrack") { path: String ->
      RandomAccessFile(File(path), "r").use { raf ->
        val len = raf.length()
        var pos = 0L
        var found = false
        while (pos + 8 <= len && !found) {
          raf.seek(pos)
          val size32 = raf.readInt().toLong() and 0xffffffffL
          val tb = ByteArray(4); raf.readFully(tb)
          val type = String(tb, Charsets.ISO_8859_1)
          var hdr = 8L
          var size = size32
          if (size32 == 1L) { size = raf.readLong(); hdr = 16L } else if (size32 == 0L) size = len - pos
          if (size < hdr) break
          if (type == "moov") {
            val n = minOf(size - hdr, 64L * 1024 * 1024).toInt()
            val buf = ByteArray(n); raf.readFully(buf)
            val t = String(buf, Charsets.ISO_8859_1)
            found = t.contains("tref") && t.contains("chap") && t.contains("gmhd")
          }
          pos += size
        }
        found
      }
    }

    // ---- storage ----
    Function("storage") {
      val st = StatFs(Environment.getExternalStorageDirectory().path)
      mapOf("free" to st.availableBytes.toDouble(), "total" to st.totalBytes.toDouble())
    }

    // ---- MediaStore (Android 10+; minSdk is 29): video -> Movies/<folder>, audio -> Music/<folder> ----
    AsyncFunction("publish") { src: String, name: String, mime: String, kind: String, folder: String, promise: Promise ->
      background(promise) {
        val resolver = ctx.contentResolver
        val video = kind == "video"
        val collection = if (video) MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        else MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        val values = ContentValues().apply {
          put(MediaStore.MediaColumns.DISPLAY_NAME, name)
          put(MediaStore.MediaColumns.MIME_TYPE, mime)
          put(MediaStore.MediaColumns.RELATIVE_PATH, (if (video) Environment.DIRECTORY_MOVIES else Environment.DIRECTORY_MUSIC) + "/" + folder)
          put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val uri = resolver.insert(collection, values) ?: throw CodedException("PUBLISH_FAILED", "MediaStore insert failed", null)
        val file = File(src)
        try {
          val out = resolver.openOutputStream(uri) ?: throw CodedException("PUBLISH_FAILED", "cannot open output stream", null)
          out.use { o -> file.inputStream().use { it.copyTo(o, 1 shl 20) } }
          resolver.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
        } catch (e: Exception) {
          resolver.delete(uri, null, null)
          throw CodedException("PUBLISH_FAILED", e.message ?: "publish failed", e)
        }
        mapOf("uri" to uri.toString(), "size" to file.length().toDouble(), "displayName" to (displayName(uri) ?: name))
      }
    }

    Function("mediaExists") { uri: String ->
      try { ctx.contentResolver.openAssetFileDescriptor(Uri.parse(uri), "r")?.use { true } ?: false } catch (e: Exception) { false }
    }

    // ---- user-chosen folder (Storage Access Framework tree URI) ----
    fun docName(uri: Uri): String? =
      ctx.contentResolver.query(uri, arrayOf(DocumentsContract.Document.COLUMN_DISPLAY_NAME), null, null, null)?.use {
        if (it.moveToFirst()) it.getString(0) else null
      }

    AsyncFunction("publishToTree") { treeUri: String, src: String, name: String, mime: String, promise: Promise ->
      background(promise) {
        val resolver = ctx.contentResolver
        val tree = Uri.parse(treeUri)
        val parent = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))
        val doc = DocumentsContract.createDocument(resolver, parent, mime, name)
          ?: throw CodedException("PUBLISH_FAILED", "cannot create file in the chosen folder", null)
        val file = File(src)
        try {
          val out = resolver.openOutputStream(doc, "w") ?: throw CodedException("PUBLISH_FAILED", "cannot open output stream", null)
          out.use { o -> file.inputStream().use { it.copyTo(o, 1 shl 20) } }
        } catch (e: Exception) {
          try { DocumentsContract.deleteDocument(resolver, doc) } catch (_: Exception) { }
          throw CodedException("PUBLISH_FAILED", e.message ?: "publish failed", e)
        }
        mapOf("uri" to doc.toString(), "size" to file.length().toDouble(), "displayName" to (docName(doc) ?: name))
      }
    }

    // MediaStore uri -> returns the new name (String). Document (SAF) uri -> returns {name, uri} because the uri changes.
    Function("mediaRename") { uri: String, newName: String ->
      val u = Uri.parse(uri)
      if (DocumentsContract.isDocumentUri(ctx, u)) {
        val nu = DocumentsContract.renameDocument(ctx.contentResolver, u, newName) ?: throw CodedException("RENAME_FAILED", "rename failed", null)
        mapOf("name" to (docName(nu) ?: newName), "uri" to nu.toString())
      } else {
        ctx.contentResolver.update(u, ContentValues().apply { put(MediaStore.MediaColumns.DISPLAY_NAME, newName) }, null, null)
        displayName(u) ?: newName
      }
    }

    Function("mediaDelete") { uri: String ->
      try {
        val u = Uri.parse(uri)
        if (DocumentsContract.isDocumentUri(ctx, u)) DocumentsContract.deleteDocument(ctx.contentResolver, u)
        else ctx.contentResolver.delete(u, null, null) > 0
      } catch (e: Exception) { false }
    }

    Function("mediaOpen") { uri: String, mime: String ->
      val i = Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(uri), mime)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
      // Always show the system app chooser (installed players), never auto-launch a default.
      ctx.startActivity(Intent.createChooser(i, "Open with").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION))
    }

    Function("mediaShare") { uri: String, mime: String, title: String ->
      val send = Intent(Intent.ACTION_SEND).setType(mime)
        .putExtra(Intent.EXTRA_STREAM, Uri.parse(uri))
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      ctx.startActivity(Intent.createChooser(send, title).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    // ---- keep process alive while downloading ----
    Function("startKeepAlive") { title: String, text: String, progress: Int, thumb: String? ->
      val i = Intent(ctx, PullrKeepAliveService::class.java)
        .putExtra("title", title).putExtra("text", text).putExtra("progress", progress).putExtra("thumb", thumb ?: "")
      ctx.startForegroundService(i)
      Unit
    }
    // Completed / failed alert that shows the video thumbnail (large icon + big picture). Tap opens the details page.
    Function("notifyEvent") { id: String, title: String, body: String, thumb: String?, ok: Boolean ->
      scope.launch {
        try {
          val nm = ctx.getSystemService(android.app.NotificationManager::class.java)
          val channelId = "pullr_events"
          if (nm.getNotificationChannel(channelId) == null) {
            nm.createNotificationChannel(android.app.NotificationChannel(channelId, "Download events", android.app.NotificationManager.IMPORTANCE_HIGH))
          }
          val bmp = ThumbLoader.get(thumb)
          val icon = ctx.resources.getIdentifier("ic_stat_pullr", "drawable", ctx.packageName).takeIf { it != 0 } ?: android.R.drawable.stat_sys_download_done
          val open = Intent(Intent.ACTION_VIEW, Uri.parse("pullr://details/$id")).setPackage(ctx.packageName)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
          val pi = android.app.PendingIntent.getActivity(ctx, id.hashCode(), open, android.app.PendingIntent.FLAG_IMMUTABLE or android.app.PendingIntent.FLAG_UPDATE_CURRENT)
          val b = android.app.Notification.Builder(ctx, channelId)
                  .setSmallIcon(icon).setColor(if (ok) 0xFF00C37A.toInt() else 0xFFE5484D.toInt())
            .setAutoCancel(true).setContentIntent(pi)
            .setCategory(if (ok) android.app.Notification.CATEGORY_STATUS else android.app.Notification.CATEGORY_ERROR)
          val rv = NotifViews.build(ctx, title, body, bmp, null)
          b.setStyle(android.app.Notification.DecoratedCustomViewStyle()).setCustomContentView(rv)
          nm.notify(Math.abs(id.hashCode()) % 100000 + 10, b.build())
        } catch (_: Exception) { }
      }
      Unit
    }

    Function("stopKeepAlive") { ctx.stopService(Intent(ctx, PullrKeepAliveService::class.java)) }
  }

  private fun updateChannelValue(name: String): Any {
    val base = "com.yausername.youtubedl_android.YoutubeDL\$UpdateChannel"
    return try {
      Class.forName("$base\$$name").getField("INSTANCE").get(null)!!
    } catch (e: Exception) {
      Class.forName(base).getField(name).get(null)!!
    }
  }

  private fun displayName(uri: Uri): String? =
    ctx.contentResolver.query(uri, arrayOf(MediaStore.MediaColumns.DISPLAY_NAME), null, null, null)?.use {
      if (it.moveToFirst()) it.getString(0) else null
    }

  /**
   * The ffmpeg executable ships as a native library (libffmpeg.so) so it can be executed on Android 10+
   * (exec from writable app dirs is blocked). Its shared libs are unpacked by FFmpeg.init() under noBackupFilesDir.
   */
  private fun findFfmpeg(): File? {
    val exe = File(ctx.applicationInfo.nativeLibraryDir, "libffmpeg.so")
    return if (exe.exists()) exe else null
  }

  private var libPathCache: String? = null
  // ffmpeg needs the libs of BOTH the ffmpeg and the python packages (e.g. libexpat.so.1 lives in python's usr/lib).
  private fun ffmpegLibPath(): String {
    libPathCache?.let { return it }
    val dirs = linkedSetOf<String>()
    val root = File(ctx.noBackupFilesDir, "youtubedl-android")
    if (root.exists()) {
      root.walkTopDown().maxDepth(8).filter { it.isFile && it.name.contains(".so") && it.parentFile?.path?.endsWith("usr/lib") == true }
        .forEach { dirs.add(it.parentFile!!.path) }
      root.walkTopDown().maxDepth(8).firstOrNull { it.isFile && it.name.startsWith("libavcodec") }?.parent?.let { dirs.remove(it); val l = linkedSetOf(it); l.addAll(dirs); dirs.clear(); dirs.addAll(l) }
    }
    dirs.add(ctx.applicationInfo.nativeLibraryDir)
    return dirs.joinToString(":").also { libPathCache = it }
  }
}
