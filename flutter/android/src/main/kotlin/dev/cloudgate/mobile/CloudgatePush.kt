package dev.cloudgate.mobile

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import com.google.android.gms.tasks.Task
import com.google.firebase.FirebaseOptions
import com.google.firebase.messaging.FirebaseMessaging
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.lang.ref.WeakReference
import java.security.MessageDigest

/** The broker accepts FCM registration tokens. Do not mix FIDs into this transport. */
@Suppress("DEPRECATION")
internal class CloudgatePush(
    private val context: Context, messenger: BinaryMessenger
) : MethodChannel.MethodCallHandler {
    private val channel = MethodChannel(messenger, "cloudgate_mobile/push")
    private val prefs = preferences(context)
    private val configured = FirebaseOptions.fromResource(context)?.let {
        !it.apiKey.isNullOrBlank() && !it.projectId.isNullOrBlank() && !it.gcmSenderId.isNullOrBlank()
    } == true
    private var pending: Request? = null
    private var deleting = false

    private class Request(val scope: String, val task: Task<String>)

    init {
        channel.setMethodCallHandler(this)
        current = WeakReference(this)
    }

    fun detach() {
        channel.setMethodCallHandler(null)
        if (current.get() === this) current.clear()
        pending = null
    }

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        val account = (call.arguments as? Map<*, *>)?.get("account") as? String
        if (account.isNullOrBlank()) {
            return result.error("account_required", "An account is required.", null)
        }
        val scope = MessageDigest.getInstance("SHA-256").digest(account.toByteArray(Charsets.UTF_8))
            .joinToString("") { (it.toInt() and 255).toString(16).padStart(2, '0') }
        val owner = prefs.getString(OWNER, null)
        try {
            when (call.method) {
                "status" -> {
                    fun report() = result.success(mapOf(
                        "platform" to "android", "appId" to context.packageName,
                        "configured" to configured, "enabled" to (prefs.getString(OWNER, null) == scope),
                        "allowed" to allowed(context)
                    ))
                    // A session can expire without an explicit sign-out. A new
                    // account must never inherit the previous installation's token.
                    val previous = (owner ?: pending?.scope)?.takeIf { it != scope }
                        ?: prefs.getString(RETIRING, null)
                    if (previous == null) report() else disable(previous) { report() }
                }
                "disable" -> disable(scope) { result.success(it) }
                "token", "enable" -> {
                    val enabling = call.method == "enable"
                    if (!enabling && (owner != scope || !configured || !allowed(context))) {
                        return result.success(null)
                    }
                    if (!configured || !allowed(context) || deleting || prefs.contains(RETIRING) || pending != null ||
                        (owner != null && owner != scope)
                    ) return unavailable(result)
                    register(scope, result)
                }
                else -> result.notImplemented()
            }
        } catch (_: RuntimeException) {
            unavailable(result)
        }
    }

    private fun register(scope: String, result: MethodChannel.Result) {
        createChannel(context)
        val client = FirebaseMessaging.getInstance()
        client.setDeliveryMetricsExportToBigQuery(false)
        val request = Request(scope, client.token)
        pending = request
        request.task.addOnCompleteListener { task ->
            // A sign-out while Google Play services was registering supersedes this result.
            if (request !== pending) return@addOnCompleteListener unavailable(result)
            pending = null
            if (!task.isSuccessful || task.result.isNullOrBlank() || !allowed(context)) {
                return@addOnCompleteListener unavailable(result)
            }
            try {
                prefs.edit().putString(OWNER, scope).apply()
                client.isAutoInitEnabled = true
                result.success(task.result)
            } catch (_: RuntimeException) {
                prefs.edit().remove(OWNER).apply()
                unavailable(result)
            }
        }
    }

    private fun disable(scope: String, finish: (Boolean) -> Unit) {
        val registration = pending?.takeIf { it.scope == scope }
        if (prefs.getString(OWNER, null) != scope && prefs.getString(RETIRING, null) != scope &&
            registration == null) return finish(true)
        if (deleting) return finish(false)
        pending = null
        // Preserve only a hash if FCM is offline. A later status check retries
        // deletion before registration is permitted under any account.
        prefs.edit().remove(OWNER).putString(RETIRING, scope).apply()
        context.getSystemService(NotificationManager::class.java)?.cancel(PUSH_TAG, 0)
        if (!configured) return finish(false)
        val client = FirebaseMessaging.getInstance()
        client.isAutoInitEnabled = false
        deleting = true
        fun removeToken() {
            try {
                client.deleteToken().addOnCompleteListener {
                    deleting = false
                    if (it.isSuccessful) prefs.edit().remove(RETIRING).apply()
                    finish(it.isSuccessful)
                }
            } catch (_: RuntimeException) {
                deleting = false
                finish(false)
            }
        }
        // deleteToken can otherwise finish before an in-flight first token is created.
        if (registration == null) removeToken()
        else registration.task.addOnCompleteListener { removeToken() }
    }

    private fun unavailable(result: MethodChannel.Result) {
        result.error("push_unavailable", "Push registration is unavailable.", null)
    }

    companion object {
        const val PUSH_TAG = "cloudgate_updates"
        private const val OWNER = "activeAccount"
        private const val RETIRING = "pendingDeletion"
        private var current = WeakReference<CloudgatePush>(null)

        private fun preferences(context: Context) =
            context.getSharedPreferences("cloudgate.push.v1", Context.MODE_PRIVATE)

        fun active(context: Context) = preferences(context).contains(OWNER)

        fun tokenChanged() {
            Handler(Looper.getMainLooper()).post {
                val plugin = current.get() ?: return@post
                if (active(plugin.context) && plugin.pending == null && !plugin.deleting) {
                    plugin.channel.invokeMethod("tokenChanged", null)
                }
            }
        }

        fun allowed(context: Context): Boolean {
            if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) return false
            val manager = context.getSystemService(NotificationManager::class.java) ?: return false
            return manager.areNotificationsEnabled() && (Build.VERSION.SDK_INT < 26 ||
                manager.getNotificationChannel(PUSH_TAG)?.importance != NotificationManager.IMPORTANCE_NONE)
        }

        fun createChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= 26) {
                context.getSystemService(NotificationManager::class.java)?.createNotificationChannel(
                    NotificationChannel(PUSH_TAG, context.getString(R.string.cloudgate_push_channel),
                        NotificationManager.IMPORTANCE_DEFAULT)
                )
            }
        }
    }
}
