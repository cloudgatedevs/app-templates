# Cloudgate mobile

This Flutter package provides navigation, themes, local reminders and an optional Cloudgate notification inbox. The [Field notes example](example/) lets you read illustrated notes, save bookmarks and schedule a reading reminder without an account or API credentials.

## Try the starter

Use a Flutter SDK with Dart 3.14 or newer in the 3.x series. The example targets Flutter 3.50.3. From this directory run

```sh
flutter pub get
cd example
flutter pub get
flutter analyze
flutter test
flutter devices
flutter run
```

The native plugin targets Android API 24 and later and iOS 15 and later. Android builds use SDK 36 and Java 17. iOS builds require macOS and Xcode. For a new application with its own identifiers, see the [example instructions](example/README.md).

## Reuse the package

In another Flutter app, add a local dependency with the correct relative path to this directory, then run `flutter pub get`.

```yaml
dependencies:
  material_ui: ^1.1.0
  cloudgate_mobile:
    path: ../flutter
```

Import `package:material_ui/material_ui.dart` and `package:cloudgate_mobile/cloudgate_mobile.dart` and use the following building blocks.

- Pass `mobileTheme(Brightness.light)` and `mobileTheme(Brightness.dark)` to `MaterialApp`. Both accept a custom `accent` colour. The package bundles DM Sans for body text and DM Serif Display for `editorial(size)` headings.
- Give `MobileShell` two to five `MobileTab` entries. Keep the selected index in your state and update it through `onSelect`. Switching tabs preserves the pages and their scroll positions.
- Open details with `openPage<void>(context, (_) => const DetailPage())`. Use `reduceMotion(context)` to skip custom transitions when the system requests simpler navigation.

## Notifications

Use `DeviceReminders` to schedule an alert on the current device. For signed-in users, add `CloudgateNotificationBell` with a session-bound `CloudgateNotificationInbox`. Supply `CloudgatePush` for opt-in background alerts through FCM or APNs. Your app supplies sign-in and authenticated requests. The inbox can poll Cloudgate directly or use the included Node adapter for live updates.

See the [notification integration guide](NOTIFICATIONS.md) for platform setup, account cleanup and what works when the app is closed.
