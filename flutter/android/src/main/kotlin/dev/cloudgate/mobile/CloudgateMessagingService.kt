package dev.cloudgate.mobile

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class CloudgateMessagingService : FirebaseMessagingService() {
    @Suppress("OVERRIDE_DEPRECATION")
    override fun onNewToken(token: String) {
        // Dart re-fetches the current token under the signed-in account's opt-in.
        CloudgatePush.tokenChanged()
    }

    @Suppress("DEPRECATION")
    override fun onMessageReceived(message: RemoteMessage) {
        // FCM displays background notification payloads. In the foreground use only
        // static, generic resources and never open a URL supplied by the message.
        if (message.notification == null || message.data["cloudgate"] != "true" ||
            !CloudgatePush.active(this) || !CloudgatePush.allowed(this)) return
        val manager = getSystemService(NotificationManager::class.java) ?: return
        val open = packageManager.getLaunchIntentForPackage(packageName) ?: return
        CloudgatePush.createChannel(this)
        val tap = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE)
        val builder = if (android.os.Build.VERSION.SDK_INT >= 26) {
            Notification.Builder(this, CloudgatePush.PUSH_TAG)
        } else Notification.Builder(this)
        val notification = builder.setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(getString(R.string.cloudgate_push_title))
            .setContentText(getString(R.string.cloudgate_push_body))
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(tap)
            .setAutoCancel(true)
            .build()
        try {
            manager.notify(CloudgatePush.PUSH_TAG, 0, notification)
        } catch (_: SecurityException) {
            // Permission can change after receipt.
        }
    }
}
