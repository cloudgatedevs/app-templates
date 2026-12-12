import CryptoKit
import Flutter
import Foundation
import UIKit
import UserNotifications

/// APNs registration is per app installation. Only the opted-in account hash
/// survives a restart. Always ask APNs for the current token instead of caching it.
final class CloudgatePush {
  private static let ownerKey = "cloudgate.push.v1.activeAccount"
  private static let configured =
    Bundle.main.object(forInfoDictionaryKey: "CloudgateAPNsEnabled") as? String == "YES"
  private static var owner: String? { UserDefaults.standard.string(forKey: ownerKey) }
  static var active: Bool { configured && owner != nil }

  static func isUpdate(_ request: UNNotificationRequest) -> Bool {
    request.trigger is UNPushNotificationTrigger && request.content.userInfo["cloudgate"] as? Bool == true
  }

  private final class Request {
    let scope: String
    let result: FlutterResult
    var registering = false

    init(scope: String, result: @escaping FlutterResult) {
      self.scope = scope
      self.result = result
    }
  }

  private let channel: FlutterMethodChannel
  private var pending: Request?

  init(messenger: FlutterBinaryMessenger) {
    channel = FlutterMethodChannel(name: "cloudgate_mobile/push", binaryMessenger: messenger)
    channel.setMethodCallHandler { [weak self] call, result in
      guard let self else { return result(FlutterMethodNotImplemented) }
      self.handle(call, result: result)
    }
  }

  private static func unavailable() -> FlutterError {
    FlutterError(code: "push_unavailable", message: "Push registration is unavailable.", details: nil)
  }

  private func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    guard let args = call.arguments as? [String: Any], let account = args["account"] as? String,
      !account.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    else {
      return result(FlutterError(code: "account_required", message: "An account is required.", details: nil))
    }
    let scope = SHA256.hash(data: Data(account.utf8)).map { String(format: "%02x", $0) }.joined()
    let center = UNUserNotificationCenter.current()
    switch call.method {
    case "status":
      // A fresh login can follow session expiry without an explicit sign-out.
      // Revoke the installation before reporting access for a different account.
      if let previous = Self.owner ?? pending?.scope, previous != scope {
        disable(previous)
      }
      center.getNotificationSettings { settings in
        let allowed = CloudgateNotificationsPlugin.authorized(settings)
        DispatchQueue.main.async {
          result([
            "platform": "ios", "appId": Bundle.main.bundleIdentifier ?? "",
            "configured": Self.configured, "enabled": Self.owner == scope, "allowed": allowed,
          ])
        }
      }
    case "disable":
      disable(scope)
      result(true)
    case "enable", "token":
      let enabling = call.method == "enable"
      if !enabling && (!Self.configured || Self.owner != scope) { return result(nil) }
      guard Self.configured, pending == nil, Self.owner == nil || Self.owner == scope
      else { return result(Self.unavailable()) }

      let request = Request(scope: scope, result: result)
      pending = request
      center.getNotificationSettings { [weak self] settings in
        let allowed = CloudgateNotificationsPlugin.authorized(settings)
        DispatchQueue.main.async {
          guard let self, self.pending === request else { return }
          guard allowed else {
            self.pending = nil
            return result(enabling ? Self.unavailable() : nil)
          }
          request.registering = true
          UIApplication.shared.registerForRemoteNotifications()
        }
      }
      // APNs may defer the callback indefinitely while the device is offline.
      DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [weak self, weak request] in
        guard let self, let request, self.pending === request else { return }
        self.registrationFailed()
      }
    default:
      result(FlutterMethodNotImplemented)
    }
  }

  private func disable(_ scope: String) {
    guard Self.owner == scope || pending?.scope == scope else { return }
    let request = pending
    pending = nil
    UserDefaults.standard.removeObject(forKey: Self.ownerKey)
    if Self.configured { UIApplication.shared.unregisterForRemoteNotifications() }
    request?.result(Self.unavailable())
    let center = UNUserNotificationCenter.current()
    center.getDeliveredNotifications { notifications in
      let ids = notifications.map(\.request).filter(Self.isUpdate).map(\.identifier)
      center.removeDeliveredNotifications(withIdentifiers: ids)
    }
  }

  func registered(_ token: Data) {
    guard !token.isEmpty else { return registrationFailed() }
    guard let request = pending, request.registering else {
      // Unsolicited refresh. The signed-in Dart client asks again under its own scope.
      if Self.active { channel.invokeMethod("tokenChanged", arguments: nil) }
      return
    }
    pending = nil
    UserDefaults.standard.set(request.scope, forKey: Self.ownerKey)
    request.result(token.map { String(format: "%02x", $0) }.joined())
  }

  func registrationFailed() {
    let request = pending
    pending = nil
    if request?.registering == true && Self.owner == nil {
      UIApplication.shared.unregisterForRemoteNotifications()
    }
    request?.result(Self.unavailable())
  }
}
