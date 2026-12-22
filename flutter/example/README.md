# Flutter App example

For the Cloudgate web template, start in the [parent directory](../README.md#preview-and-publish). Its npm scripts compile this example and add the sign-in, inbox and Web Push client.

Use **New project** to add a project. Select a card to rename it or mark it complete. Filter by progress or tap the bookmark to see it in **Saved**. The example projects, bookmarks and theme use session-local state. Replace the examples in [main.dart](lib/main.dart) and connect the actions in [projects.dart](lib/projects.dart) to your data source to keep changes across sessions.

On the web, **Profile** connects Cloudgate sign-in, the inbox and optional browser alerts. The dashboard also works without an account. Rename the app with `appTitle` in [main.dart](lib/main.dart). Set the browser title and install name in `web/index.html` and `web/manifest.webmanifest`. See [Web Push setup](../NOTIFICATIONS.md#flutter-web) to test background delivery.

## Run on a device

From this directory, with Flutter and an Android device or emulator ready, run

```sh
flutter pub get
flutter analyze
flutter test
flutter run
```

The widget tests cover navigation, bookmarks, dark mode, reduced motion, reminder permissions, scheduling and cancellation.

## Try a project reminder

On **Home**, tap **Project reminder** and choose **In 10 minutes**. Allow notifications if prompted on a device. In a browser, keep the app open for this local reminder. A new time replaces the previous reminder. Use **Cancel reminder** to remove it. The example uses one local reminder and works without signing in.

For a native Cloudgate inbox with optional remote push, pass a stable account key and session-bound controllers to `StarterApp(account: accountKey, notifications: inbox, push: push)`. The app starts the controllers. The signed-in host must disable push on explicit sign-out and dispose both controllers when the session ends. The bell opens the inbox and the alarm icon opens the project reminder.

## Start a renamed app

Generate fresh platform identifiers for the new application. The following PowerShell example starts in this directory and creates a sibling of the example. Choose your own organisation and package name before running it.

```powershell
flutter create --platforms=android,ios --org com.example --project-name my_app ../my_app
Copy-Item -Path lib/*.dart -Destination ../my_app/lib/
(Get-Content -Raw test/widget_test.dart).Replace('package:mobile_starter/', 'package:my_app/') | Set-Content ../my_app/test/widget_test.dart -Encoding utf8
(Get-Content -Raw test/notification_test.dart).Replace('package:mobile_starter/', 'package:my_app/') | Set-Content ../my_app/test/notification_test.dart -Encoding utf8
(Get-Content -Raw test/browser_profile_test.dart).Replace('package:mobile_starter/', 'package:my_app/') | Set-Content ../my_app/test/browser_profile_test.dart -Encoding utf8
Set-Location ../my_app
flutter pub add 'material_ui:^1.1.0'
flutter pub add cloudgate_mobile --path ..
flutter test
flutter run
```

For a device app, also change the Android app label in `android/app/src/main/AndroidManifest.xml` and the iOS display name in `ios/Runner/Info.plist`. If you move the new app elsewhere, update the package path in its pubspec.

The commands copy Dart files only. For branded Android reminders, adapt the [example string resources](android/app/src/main/res/values/cloudgate_notifications.xml). On iOS, target iOS 15 or later and follow the [example AppDelegate](ios/Runner/AppDelegate.swift) to show alerts in the foreground. See the [notification integration guide](../NOTIFICATIONS.md) for the browser and server options.
