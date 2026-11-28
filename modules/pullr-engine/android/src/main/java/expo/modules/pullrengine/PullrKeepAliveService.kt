package expo.modules.pullrengine

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.os.IBinder

/**
 * Foreground service that keeps the app process alive while downloads run
 * (otherwise Android kills background downloads) and shows the live download card
 * (title, progress bar, speed / size). Started/updated/stopped from JS.
 */
class PullrKeepAliveService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val title = intent?.getStringExtra("title") ?: "Pullr"
    val text = intent?.getStringExtra("text") ?: "Downloading"
    val progress = intent?.getIntExtra("progress", -1) ?: -1
    val channelId = "pullr_downloads"
    val nm = getSystemService(NotificationManager::class.java)
    if (nm.getNotificationChannel(channelId) == null) {
      nm.createNotificationChannel(NotificationChannel(channelId, "Downloads", NotificationManager.IMPORTANCE_LOW))
    }
    val thumb = intent?.getStringExtra("thumb")
    val icon = resources.getIdentifier("ic_stat_pullr", "drawable", packageName).takeIf { it != 0 } ?: android.R.drawable.stat_sys_download
    fun build(bmp: Bitmap?): Notification {
      val builder = Notification.Builder(this, channelId)
        .setContentTitle(title)
        .setContentText(text)
        .setSmallIcon(icon)
        .setColor(0xFF00C37A.toInt())
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setShowWhen(false)
        .setCategory(Notification.CATEGORY_PROGRESS)
      val rv = NotifViews.build(this, title, text, bmp, progress)
      builder.setStyle(Notification.DecoratedCustomViewStyle()).setCustomContentView(rv).setCustomBigContentView(rv)
      val launch = packageManager.getLaunchIntentForPackage(packageName)
      if (launch != null) {
        builder.setContentIntent(
          PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        )
      }
      return builder.build()
    }
    startForeground(4711, build(ThumbLoader.cached(thumb)), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
    if (!thumb.isNullOrBlank() && ThumbLoader.cached(thumb) == null) {
      Thread {
        val bmp = ThumbLoader.get(thumb)
        if (bmp != null) try { nm.notify(4711, build(bmp)) } catch (_: Exception) { }
      }.start()
    }
    return START_NOT_STICKY
  }
}
