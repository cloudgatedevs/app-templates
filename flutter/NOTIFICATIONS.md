# Notifications in Cloudgate mobile

The **Cloudgate inbox** shows updates for the signed-in app user. **Device reminders** schedule local alerts. **Cloudgate push** is an independent opt-in for generic background alerts about new Cloudgate inbox items.

## Flutter Web

The [web template](README.md#preview-and-publish) already connects the inbox and browser alerts. The browser SDK handles hosted sign-in, token refresh and the tenant and environment for every request. The Flutter profile uses the shared inbox controller. Project reminders run while the page is open. Web Push can arrive with the tab closed when the browser and device allow background delivery.

1. Publish to HTTPS and allow the origin in the tenant’s sign-in and API settings. Use `localhost` for local sandbox checks. Open the app directly in a supported browser. On iPhone or iPad, install it on the Home Screen and launch it there.
2. Configure the API’s `IdpPush:Tenants:<tenantId>:sbx:web:<hostname>` entry with `KeyPath` pointing to a server-only VAPID P-256 private PEM and a `Subject` contact URL or mailto address. Use the exact hostname without scheme, port or path. Give every custom hostname and production slot its own entry. Restart the API after configuration changes. Only the public key is returned to the browser.
3. Open **Profile**, sign in and select **Turn on alerts**. The app asks permission only on an explicit tap. The root worker handles generic alerts and opens `/?inbox=1` to load the authenticated inbox. It never caches private responses or includes message text on the lock screen.
4. Close the tab and send one test message from a trusted Cloudgate workflow to that sandbox account. Open the alert and mark the message read. Select **Turn off alerts** and confirm a second message appears only in the inbox. Sign-out also removes the browser subscription.

If the option is unavailable, check browser support, notification permissions, the deployed hostname, environment and API configuration. The dashboard and signed-in inbox can run independently of push.

## Connect the inbox

Create one controller after sign-in. The [starter example](example/lib/main.dart) shows where to mount the bell. For a direct Cloudgate connection, supply a `NotificationPost` callback that sends JSON to the tenant’s `/api/idp/{tenancyName}/` base with the current app-user bearer token. Return the decoded result map and throw on failure.

```dart
final inbox = CloudgateNotificationInbox.idp(post: postToIdp)..start();
final bell = CloudgateNotificationBell(inbox: inbox);
```

Direct mode defaults to sandbox and polls every 45 seconds while active. Set `production: true` only for the production environment. The controller supplies the environment and calls `notifications/unread-count`, `notifications/list`, `notifications/read` and `notifications/read-all`. The bell loads the unread count first. Opening the inbox fetches the messages.

Cloudgate scopes the inbox to a tenant, environment and app user. Other apps sharing that identity see the same messages and read status. **Mark all as read** affects that entire inbox. Keep the app-user token separate from developer credentials and dispose the controller on logout or account switch.

## Send from Cloudgate

In a trusted Cloudgate workflow, use the **IdPNotification** node. Choose the **user** audience and resolve the recipient from the authenticated IdP user. Set a title, body and style such as `info` or `success`. For example, after a report finishes, send “Your report is ready” without including the report contents. Use the same tenant and environment as the receiving app. The Flutter client and the session adapter have no send or broadcast route.

Keep device-only reminders separate. A local reminder never creates a Cloudgate notice. A Cloudgate notice does not request operating system notification access.

## Native background push

Install the Cloudgate API migration `20261212201000_IdpDevicePush` and configure the exact application ID for the target tenant and environment. Use a stable, shared ASP.NET data protection key ring across API replicas. Follow the Android or Apple setup below before testing with a signed app. The app works without provider configuration and hides the opt-in switch in that case.

```dart
final reminders = DeviceReminders(account: accountKey);
final inbox = CloudgateNotificationInbox(post: postToBroker)..start();
final push = CloudgatePush(reminders: reminders, post: postToBroker);
await push.start();
final bell = CloudgateNotificationBell(
  inbox: inbox, reminders: reminders, push: push,
);
```

For direct IdP integration use `CloudgatePush.idp` with the same environment as the inbox. For a broker, supply `pushAppIds` to `createNotificationAdapter`, for example `{ android: ['com.example.starter'], ios: ['com.example.starter'] }`. This list defaults to empty. Forward status, registration and unregistration through the same authenticated routes described below. The server fixes the tenant and environment and the user's session determines the recipient.

`start()` checks status silently and renews a previously opted-in registration on resume or token change. The switch explains what will be shared before asking the OS for permission. On explicit sign-out, call `await push.disable()` while the session is valid, then dispose the push controller, inbox and reminders. A failed removal can be retried while signed in. Offline removal may leave a server record until provider invalidation or expiry. On automatic session expiry, dispose the controllers to keep the user's existing device consent. Use one active account at a time and include the tenant and environment in the account key.

### Android

Register each package ID in Firebase, enable the FCM HTTP v1 API and put the public Android configuration in `android/app/google-services.json`. The example Gradle file loads the Google Services plugin when that file exists. A file shared by multiple builds needs a matching Android client for each package. The native plugin disables automatic FCM initialization before consent. Keep the server service account outside the application and source control. See the [Firebase Android setup](https://firebase.google.com/docs/cloud-messaging/android/get-started).

### iOS

Enable Push Notifications for the exact bundle ID and use a matching provisioning profile. The example uses `CLOUDGATE_APNS=YES` on the signed Runner target to add the APNs entitlement. Preserve any other entitlements in your app when adapting the example. Keep Flutter's application delegate forwarding and notification center delegate in place. Debug uses development APNs with Cloudgate sandbox. Release and Profile use production APNs and require a production Cloudgate integration. A sandbox broker should use a development-signed device build. See [Apple's registration guide](https://developer.apple.com/documentation/usernotifications/registering-your-app-with-apns).

### Server

Set these values via the Cloudgate server's secret configuration. The example uses a fictitious tenant and file paths. Replace the keys with the numeric tenant ID, exact app identifiers and server-only credential locations. Use separate entries for production. Restart the API after changes.

```json
{
  "IdpPush": {
    "Tenants": {
      "42": {
        "sbx": {
          "web": {
            "app.example.org": {
              "Subject": "mailto:push@example.org",
              "KeyPath": "/run/secrets/web-push.pem"
            }
          },
          "android": {
            "com.example.starter": {
              "ProjectId": "example-project",
              "ServiceAccountPath": "/run/secrets/fcm.json"
            }
          },
          "ios": {
            "com.example.starter": {
              "TeamId": "ABCDEFGHIJ",
              "KeyId": "1234567890",
              "KeyPath": "/run/secrets/AuthKey.p8"
            }
          }
        }
      }
    }
  }
}
```

The API encrypts routing tokens, renews registrations for 90 days and queues jobs in the same transaction as inbox receipts. The worker rechecks the tenant, environment, current owner and unread status, discards invalid devices, and backs off on temporary errors. Jobs expire after a day. Provider acceptance does not guarantee display. Background delivery depends on network, platform settings and OS policies. Reading and marking notices still use the authenticated inbox.

To verify delivery on a configured system, opt in on a test phone, put the app in the background, then have an authorized test workflow send a single notice to that test user. Check the generic alert, open the inbox to review the notice, turn off Cloudgate push and confirm subsequent inbox notices appear without a device alert.

## Optional live updates through Node

Use [the adapter](server/notifications.mjs) with Node.js 22 or later when the server manages sessions. In Flutter, use `CloudgateNotificationInbox(post: postToBroker)..start()`. Route the callback to your authenticated server and allow at least 20 seconds for `notifications/changes`.

```js
import { createNotificationAdapter } from './server/notifications.mjs'

const inbox = createNotificationAdapter({
  api: 'https://your-host.example/api/idp/your-tenant/',
  environment: 'sbx',
})
```

After validating the session and browser origin, handle `POST /auth/notifications/{operation}` with `await inbox.request(entry, operation, fields, signal)`. Use the same server-side `entry` object throughout a sign-in. It contains `accessToken` and `expires` in epoch milliseconds. Remove the session field before passing the request body. Return the resulting `[status, data]` as a no-store HTTP response. Call `inbox.close(entry)` on logout and expiry.

The adapter exchanges a short-lived ticket for a WebSocket and returns only a change counter to Flutter. If the socket fails, the controller refreshes and retries with increasing delays. Keep the tenant URL, environment, tokens and tickets under server control.

## Schedule a local reminder

Create `DeviceReminders(account: accountKey)` with a stable, nonempty identifier scoped to the tenant and user. Use a separate key for guest data. Show `DeviceReminderSettings(reminders: reminders)` for permission status or call the following from a user action.

```dart
Future<bool> remindInTenMinutes(DeviceReminders reminders) async {
  if (!await reminders.requestPermission()) return false;
  final due = DateTime.now().add(const Duration(minutes: 10));
  return reminders.schedule(1, due);
}
```

Use a positive integer ID per reminder. Reusing an ID replaces its schedule. Call `cancel(id)` to remove one. If reminders should stop at logout, await `cancelAll()` before `dispose()`. Disposal alone leaves native schedules in place. Use generic lock-screen text and keep names, message contents and account details private.

- **Android** merges the plugin’s notification permission and reminder receiver. For network access include `android.permission.INTERNET` in your app’s main manifest. Override `cloudgate_reminder_title`, `cloudgate_reminder_body` and optionally `cloudgate_reminder_channel` in the host’s [string resources](example/android/app/src/main/res/values/cloudgate_notifications.xml). Android uses these resources for delivery. Inexact alarms can run late. Future alarms are restored after a reboot or package update.
- **iOS** uses the Dart `title` and `body` values. Import `UserNotifications` and set `UNUserNotificationCenter.current().delegate = self` in your Flutter app delegate at launch for foreground presentation. Keep plugin registration intact. If you already have a delegate, forward callbacks through Flutter. See the [example AppDelegate](example/ios/Runner/AppDelegate.swift).
- **Browser** timers run only while the page stays open. Pass `onWebDue` for in-app feedback. A hidden page can show a browser notification if permission and browser support allow it. Persist deadlines in your app and call `restoreWeb(deadlines)` after loading the account to restore timers.
