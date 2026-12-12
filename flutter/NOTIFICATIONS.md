# Notifications in Cloudgate mobile

The **Cloudgate inbox** shows updates for the signed-in app user while the app is active. **Device reminders** let the user schedule local alerts that Android and iOS can deliver after the app closes. The package does not register devices for FCM or APNs. Receiving new server messages while the app is closed requires a separate push integration.

## Connect the inbox

Create one controller after sign-in. The [Field notes example](example/lib/main.dart) shows where to mount the bell. For a direct Cloudgate connection, supply a `NotificationPost` callback that sends JSON to the tenant’s `/api/idp/{tenancyName}/` base with the current app-user bearer token. Return the decoded result map and throw on failure.

```dart
final inbox = CloudgateNotificationInbox.idp(post: postToIdp)..start();
final bell = CloudgateNotificationBell(inbox: inbox);
```

Direct mode defaults to sandbox and polls every 45 seconds while active. Set `production: true` only for the production environment. The controller supplies the environment and calls `notifications/unread-count`, `notifications/list`, `notifications/read` and `notifications/read-all`. The bell loads the unread count first. Opening the inbox fetches the messages.

Cloudgate scopes the inbox to a tenant, environment and app user. Other apps sharing that identity see the same messages and read status. **Mark all as read** affects that entire inbox. Keep the app-user token separate from developer credentials and dispose the controller on logout or account switch.

## Send from Cloudgate

In a trusted Cloudgate workflow, use the **IdPNotification** node. Choose the **user** audience and resolve the recipient from the authenticated IdP user. Set a title, body and style such as `info` or `success`. For example, after a report finishes, send “Your report is ready” without including the report contents. Use the same tenant and environment as the receiving app. The Flutter client and the session adapter have no send or broadcast route.

Keep device-only reminders separate. A local reminder never creates a Cloudgate notice. A Cloudgate notice does not request operating system notification access.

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
