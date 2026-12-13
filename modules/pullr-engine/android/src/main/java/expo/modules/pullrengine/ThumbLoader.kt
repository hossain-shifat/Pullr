package expo.modules.pullrengine

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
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

/** Custom notification body: neumorphic panel, thumbnail on the LEFT, title, text (size / speed / time) and optional progress bar with percent (progress: null = hidden, <0 = indeterminate, no percent). */
object NotifViews {
  /** Center-cropped thumbnail with rounded corners, sized for the 64x40dp frame (2dp padding). */
  private fun rounded(ctx: android.content.Context, bmp: Bitmap): Bitmap {
    val d = ctx.resources.displayMetrics.density
    val w = (60 * d).toInt().coerceAtLeast(1); val h = (36 * d).toInt().coerceAtLeast(1)
    val out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val s = maxOf(w.toFloat() / bmp.width, h.toFloat() / bmp.height)
    val bs = BitmapShader(bmp, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
    bs.setLocalMatrix(Matrix().apply { setScale(s, s); postTranslate((w - bmp.width * s) / 2f, (h - bmp.height * s) / 2f) })
    val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply { shader = bs }
    Canvas(out).drawRoundRect(RectF(0f, 0f, w.toFloat(), h.toFloat()), 6 * d, 6 * d, paint)
    return out
  }

  fun build(ctx: android.content.Context, title: String, text: String, bmp: Bitmap?, progress: Int?): android.widget.RemoteViews {
    val pkg = ctx.packageName
    fun id(n: String) = ctx.resources.getIdentifier(n, "id", pkg)
    val layout = ctx.resources.getIdentifier("pullr_notif", "layout", pkg)
    val rv = android.widget.RemoteViews(pkg, layout)
    rv.setTextViewText(id("notif_title"), title)
    rv.setTextViewText(id("notif_text"), text)
    if (bmp != null) { rv.setImageViewBitmap(id("notif_thumb"), rounded(ctx, bmp)); rv.setViewVisibility(id("notif_thumb"), android.view.View.VISIBLE) }
    else rv.setViewVisibility(id("notif_thumb"), android.view.View.GONE)
    if (progress == null) rv.setViewVisibility(id("notif_row"), android.view.View.GONE)
    else {
      rv.setViewVisibility(id("notif_row"), android.view.View.VISIBLE)
      rv.setProgressBar(id("notif_bar"), 100, maxOf(progress, 0), progress < 0)
      if (progress >= 0) { rv.setTextViewText(id("notif_pct"), "$progress%"); rv.setViewVisibility(id("notif_pct"), android.view.View.VISIBLE) }
      else rv.setViewVisibility(id("notif_pct"), android.view.View.GONE)
    }
    return rv
  }

  /** Brand status icon (white P + arrow silhouette); falls back to the system arrow if the resource is missing. */
  fun statusIcon(ctx: android.content.Context): Int {
    val r = ctx.resources.getIdentifier("ic_stat_pullr", "drawable", ctx.packageName)
    return if (r != 0) r else android.R.drawable.stat_sys_download
  }
}
