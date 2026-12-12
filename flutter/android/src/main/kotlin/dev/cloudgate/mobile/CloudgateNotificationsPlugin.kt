package dev.cloudgate.mobile

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import io.flutter.embedding.engine.plugins.FlutterPlugin
import io.flutter.embedding.engine.plugins.activity.ActivityAware
import io.flutter.embedding.engine.plugins.activity.ActivityPluginBinding
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugin.common.PluginRegistry
import java.security.MessageDigest

class CloudgateNotificationsPlugin : FlutterPlugin, ActivityAware,
    MethodChannel.MethodCallHandler, PluginRegistry.RequestPermissionsResultListener {
    private lateinit var context: Context
    private lateinit var channel: MethodChannel
    private lateinit var push: CloudgatePush
    private var activity: ActivityPluginBinding? = null
    private var pending: MethodChannel.Result? = null

    override fun onAttachedToEngine(binding: FlutterPlugin.FlutterPluginBinding) {
        context = binding.applicationContext
        push = CloudgatePush(context, binding.binaryMessenger)
        channel = MethodChannel(binding.binaryMessenger, "cloudgate_mobile/notifications")
        channel.setMethodCallHandler(this)
    }

    override fun onDetachedFromEngine(binding: FlutterPlugin.FlutterPluginBinding) {
        onDetachedFromActivity()
        push.detach()
        channel.setMethodCallHandler(null)
    }

    override fun onAttachedToActivity(binding: ActivityPluginBinding) {
        activity = binding
        binding.addRequestPermissionsResultListener(this)
    }

    override fun onDetachedFromActivityForConfigChanges() {
        activity?.removeRequestPermissionsResultListener(this)
        activity = null
    }

    override fun onReattachedToActivityForConfigChanges(binding: ActivityPluginBinding) {
        onAttachedToActivity(binding)
    }

    override fun onDetachedFromActivity() {
        onDetachedFromActivityForConfigChanges()
        finishRequest(false)
    }

    private fun finishRequest(enabled: Boolean) {
        val result = pending
        pending = null
        result?.success(enabled)
    }

    private fun request(result: MethodChannel.Result) {
        if (Build.VERSION.SDK_INT < 33 ||
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        ) return result.success(Reminders.enabled(context))

        val host = activity?.activity
        if (pending != null || host == null || host.isFinishing || host.isDestroyed) {
            return result.success(false)
        }
        pending = result
        try {
            host.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQUEST)
        } catch (_: RuntimeException) {
            finishRequest(false)
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int, permissions: Array<out String>, grantResults: IntArray
    ): Boolean {
        if (requestCode != REQUEST || pending == null) return false
        finishRequest(Reminders.enabled(context))
        return true
    }

    private fun positive(value: Any?): Long? = when (value) {
        is Long -> value
        is Int -> value.toLong()
        else -> null
    }?.takeIf { it > 0 }

    private fun dispatch(result: MethodChannel.Result, operation: () -> Boolean) {
        Reminders.worker.execute {
            val success = try {
                operation()
            } catch (_: RuntimeException) {
                false
            }
            result.success(success)
        }
    }

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "status" -> return result.success(Reminders.enabled(context))
            "requestNotifications" -> return request(result)
            "remind", "cancelReminder", "cancelAll" -> Unit
            else -> return result.notImplemented()
        }

        val args = call.arguments as? Map<*, *> ?: return result.success(false)
        val account = args["account"] as? String
        if (account.isNullOrBlank()) return result.success(false)
        // Hash the exact opaque account bytes to keep existing v2 alarms cancellable.
        val scope = MessageDigest.getInstance("SHA-256").digest(account.toByteArray(Charsets.UTF_8))
            .joinToString("") { (it.toInt() and 255).toString(16).padStart(2, '0') }
        val app = context
        if (call.method == "cancelAll") {
            return dispatch(result) { Reminders.cancelAll(app, scope) }
        }
        val id = positive(args["id"]) ?: return result.success(false)
        val key = "$scope:$id"
        if (call.method == "cancelReminder") {
            return dispatch(result) { Reminders.cancel(app, key) }
        }
        val at = positive(args["at"]) ?: return result.success(false)
        // The cross-platform title/body are deliberately ignored on Android. Only
        // host string resources can become notification content, even after a reboot.
        dispatch(result) { Reminders.schedule(app, key, at) }
    }

    private companion object {
        const val REQUEST = 6814
    }
}
