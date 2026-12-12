package dev.cloudgate.mobile

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import java.util.concurrent.Executors

/** Hosts upgrading from an existing component can retain its name via a subclass. */
open class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val pending = goAsync()
        Reminders.worker.execute {
            try {
                Reminders.receive(context.applicationContext, intent)
            } catch (_: RuntimeException) {
                // Access to alarms or notifications may have changed since scheduling.
            } finally {
                pending.finish()
            }
        }
    }
}

internal object Reminders {
    // Serialize alarm broadcasts, writes and cancellations, including during restore.
    val worker = Executors.newSingleThreadExecutor()
    private const val CHANNEL = "follow_up"
    private const val TAG = "reminder:"
    private const val NOTIFICATION_ID = 1
    private val validKey = Regex("[a-f0-9]{64}:[1-9][0-9]{0,18}")

    // Preserve the v2 on-device schema for upgrades. SHA-256(account):id -> epoch ms.
    private fun prefs(ctx: Context) = ctx.getSharedPreferences("reminders.v2", Context.MODE_PRIVATE)

    fun enabled(ctx: Context): Boolean {
        if (Build.VERSION.SDK_INT >= 33 &&
            ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) return false
        val manager = ctx.getSystemService(NotificationManager::class.java) ?: return false
        return manager.areNotificationsEnabled() && (Build.VERSION.SDK_INT < 26 ||
            manager.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE)
    }

    private fun uri(ctx: Context, key: String): Uri =
        Uri.parse(ctx.getString(R.string.cloudgate_reminder_scheme) + ":reminder/" + key)

    private fun alarm(ctx: Context, key: String, flags: Int): PendingIntent? {
        val intent = Intent().setClassName(ctx, ctx.getString(R.string.cloudgate_reminder_receiver))
            .setData(uri(ctx, key))
        return PendingIntent.getBroadcast(ctx, 0, intent, flags or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun arm(ctx: Context, key: String, at: Long) {
        val alarms = checkNotNull(ctx.getSystemService(AlarmManager::class.java))
        val operation = checkNotNull(alarm(ctx, key, PendingIntent.FLAG_UPDATE_CURRENT))
        // Same operation replaces the previous alarm. No exact-alarm access required.
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, operation)
    }

    fun schedule(ctx: Context, key: String, at: Long): Boolean {
        if (at <= System.currentTimeMillis() || !enabled(ctx)) return false
        arm(ctx, key, at)
        if (!prefs(ctx).edit().putLong(key, at).commit()) {
            cancel(ctx, key)
            return false
        }
        clearDelivered(ctx, key)
        return true
    }

    private fun clearDelivered(ctx: Context, key: String) {
        ctx.getSystemService(NotificationManager::class.java)?.cancel(TAG + key, NOTIFICATION_ID)
    }

    private fun disarm(ctx: Context, key: String) {
        val operation = alarm(ctx, key, PendingIntent.FLAG_NO_CREATE) ?: return
        ctx.getSystemService(AlarmManager::class.java)?.cancel(operation)
        operation.cancel()
    }

    fun cancel(ctx: Context, key: String): Boolean {
        val removed = prefs(ctx).edit().remove(key).commit()
        disarm(ctx, key)
        clearDelivered(ctx, key)
        return removed
    }

    fun cancelAll(ctx: Context, scope: String): Boolean {
        val saved = prefs(ctx)
        val prefix = "$scope:"
        val keys = saved.all.keys.filter { it.startsWith(prefix) && validKey.matches(it) }
        val edit = saved.edit()
        keys.forEach { edit.remove(it) }
        val removed = edit.commit()
        keys.forEach { disarm(ctx, it) }
        // Delivered alarms no longer have a deadline. Never cancel an unrelated
        // notification, including other accounts or the host's own SMS alerts.
        val manager = ctx.getSystemService(NotificationManager::class.java) ?: return false
        for (item in manager.activeNotifications) {
            if (item.id == NOTIFICATION_ID && item.tag?.startsWith(TAG + prefix) == true) {
                manager.cancel(item.tag, item.id)
            }
        }
        return removed
    }

    fun receive(ctx: Context, intent: Intent) {
        val saved = prefs(ctx)
        val now = System.currentTimeMillis()
        if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            val edit = saved.edit()
            for ((key, at) in saved.all) {
                if (!validKey.matches(key) || at !is Long) continue
                // Avoid a burst of stale reminders when a device comes back online.
                if (at <= now) {
                    edit.remove(key)
                } else {
                    runCatching { arm(ctx, key, at) }
                }
            }
            edit.commit()
            return
        }

        val key = intent.data?.schemeSpecificPart?.removePrefix("reminder/") ?: return
        if (!validKey.matches(key) || uri(ctx, key) != intent.data) return
        val at = saved.getLong(key, 0)
        // A cancelled or superseded alarm broadcast can already be queued.
        if (at <= 0 || at > now || !saved.edit().remove(key).commit()) return
        if (enabled(ctx)) show(ctx, key)
    }

    @Suppress("DEPRECATION")
    private fun show(ctx: Context, key: String) {
        val manager = ctx.getSystemService(NotificationManager::class.java) ?: return
        val open = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: return
        val tap = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE)
        val builder = if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(NotificationChannel(
                CHANNEL, ctx.getString(R.string.cloudgate_reminder_channel), NotificationManager.IMPORTANCE_DEFAULT
            ))
            Notification.Builder(ctx, CHANNEL)
        } else Notification.Builder(ctx)
        val notification = builder.setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle(ctx.getString(R.string.cloudgate_reminder_title))
            .setContentText(ctx.getString(R.string.cloudgate_reminder_body))
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(tap)
            .setAutoCancel(true)
            .build()
        manager.notify(TAG + key, NOTIFICATION_ID, notification)
    }
}
