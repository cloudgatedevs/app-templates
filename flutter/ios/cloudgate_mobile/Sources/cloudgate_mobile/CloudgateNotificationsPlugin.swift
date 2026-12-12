import CryptoKit
import Flutter
import Foundation
import UIKit
import UserNotifications

public final class CloudgateNotificationsPlugin: NSObject, FlutterPlugin {
  private var push: CloudgatePush?
  // The bundle suffix preserves existing <app>.reminder.<account hash>.<id> requests.
  private static let prefix = (Bundle.main.bundleIdentifier?.components(separatedBy: ".").last
    ?? "cloudgate_mobile") + ".reminder."

  public static func register(with registrar: FlutterPluginRegistrar) {
    let channel = FlutterMethodChannel(
      name: "cloudgate_mobile/notifications", binaryMessenger: registrar.messenger())
    let plugin = CloudgateNotificationsPlugin()
    plugin.push = CloudgatePush(messenger: registrar.messenger())
    registrar.addMethodCallDelegate(plugin, channel: channel)
    registrar.addApplicationDelegate(plugin)
  }

  public func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    let center = UNUserNotificationCenter.current()
    let finish: (Bool) -> Void = { success in
      DispatchQueue.main.async { result(success) }
    }
    switch call.method {
    case "status":
      center.getNotificationSettings { settings in
        finish(Self.authorized(settings))
      }
    case "requestNotifications":
      center.requestAuthorization(options: [.alert, .sound]) { granted, error in
        finish(granted && error == nil)
      }
    case "remind", "cancelReminder", "cancelAll":
      guard let args = call.arguments as? [String: Any], let account = args["account"] as? String,
        !account.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
      else { return result(false) }
      // Hash the original account bytes so cancellation uses the same scope as scheduling.
      let hash = SHA256.hash(data: Data(account.utf8)).map { String(format: "%02x", $0) }.joined()
      let scope = Self.prefix + hash + "."
      if call.method == "cancelAll" {
        return Self.cancelAll(center, scope: scope, finish: finish)
      }
      guard let id = args["id"] as? Int, id > 0 else { return result(false) }
      let identifier = scope + String(id)
      if call.method == "cancelReminder" {
        center.removePendingNotificationRequests(withIdentifiers: [identifier])
        center.removeDeliveredNotifications(withIdentifiers: [identifier])
        return result(true)
      }
      guard let millis = args["at"] as? Int,
        let title = args["title"] as? String, !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
        let body = args["body"] as? String, !body.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
      else { return result(false) }
      center.getNotificationSettings { settings in
        let delay = Date(timeIntervalSince1970: Double(millis) / 1000).timeIntervalSinceNow
        guard Self.authorized(settings), delay > 0 else { return finish(false) }
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, delay), repeats: false)
        let request = UNNotificationRequest(identifier: identifier, content: content, trigger: trigger)
        center.add(request) { error in finish(error == nil) }
      }
    default:
      result(FlutterMethodNotImplemented)
    }
  }

  static func authorized(_ settings: UNNotificationSettings) -> Bool {
    switch settings.authorizationStatus {
    case .authorized, .provisional, .ephemeral: return true
    default: return false
    }
  }

  private static func cancelAll(
    _ center: UNUserNotificationCenter, scope: String, finish: @escaping (Bool) -> Void
  ) {
    center.getPendingNotificationRequests { pending in
      let ids = pending.map(\.identifier).filter { $0.hasPrefix(scope) }
      center.removePendingNotificationRequests(withIdentifiers: ids)
      center.getDeliveredNotifications { delivered in
        let ids = delivered.map(\.request.identifier).filter { $0.hasPrefix(scope) }
        center.removeDeliveredNotifications(withIdentifiers: ids)
        finish(true)
      }
    }
  }

  public func application(
    _ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data
  ) {
    push?.registered(deviceToken)
  }

  public func application(
    _ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error
  ) {
    push?.registrationFailed()
  }

  public func userNotificationCenter(
    _ center: UNUserNotificationCenter, willPresent notification: UNNotification,
    withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    if CloudgatePush.isUpdate(notification.request) {
      completionHandler(CloudgatePush.active ? [.banner, .sound] : [])
      return
    }
    guard notification.request.identifier.hasPrefix(Self.prefix) else { return }
    completionHandler([.banner, .sound])
  }

  public func userNotificationCenter(
    _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
    withCompletionHandler completionHandler: @escaping () -> Void
  ) {
    let request = response.notification.request
    guard request.identifier.hasPrefix(Self.prefix) || CloudgatePush.isUpdate(request) else { return }
    completionHandler()
  }
}
