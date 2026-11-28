package expo.modules.pullrengine

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.LruCache
import java.net.HttpURLConnection
import java.net.URL

/** Downloads (and caches) a small thumbnail bitmap for notifications. Call get() off the main thread. */
object ThumbLoader {
  private val cache = object : LruCache<String, Bitmap>(8) {}

  fun cached(url: String?): Bitmap? = if (url.isNullOrBlank()) null else cache.get(url)

  fun get(url: String?): Bitmap? {
    if (url.isNullOrBlank() || !url.startsWith("http")) return null
    cache.get(url)?.let { return it }
    return try {
      val c = URL(url).openConnection() as HttpURLConnection
      c.connectTimeout = 6000; c.readTimeout = 8000
      val bytes = c.inputStream.use { it.readBytes() }
      val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
      var sample = 1
      while (opts.outWidth / sample > 720) sample *= 2
      val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })
      if (bmp != null) cache.put(url, bmp)
      bmp
    } catch (e: Exception) { null }
  }
}

/** Custom notification body: thumbnail on the LEFT, title, text and optional progress bar (progress: null = hidden, <0 = indeterminate). */
object NotifViews {
  fun build(ctx: android.content.Context, title: String, text: String, bmp: Bitmap?, progress: Int?): android.widget.RemoteViews {
    val pkg = ctx.packageName
    fun id(n: String) = ctx.resources.getIdentifier(n, "id", pkg)
    val layout = ctx.resources.getIdentifier("pullr_notif", "layout", pkg)
    val rv = android.widget.RemoteViews(pkg, layout)
    rv.setTextViewText(id("notif_title"), title)
    rv.setTextViewText(id("notif_text"), text)
    if (bmp != null) { rv.setImageViewBitmap(id("notif_thumb"), bmp); rv.setViewVisibility(id("notif_thumb"), android.view.View.VISIBLE) }
    else rv.setViewVisibility(id("notif_thumb"), android.view.View.GONE)
    if (progress == null) rv.setViewVisibility(id("notif_bar"), android.view.View.GONE)
    else { rv.setViewVisibility(id("notif_bar"), android.view.View.VISIBLE); rv.setProgressBar(id("notif_bar"), 100, maxOf(progress, 0), progress < 0) }
    return rv
  }
}
