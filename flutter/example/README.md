# Field notes

For the Cloudgate web template, start in the [parent directory](../README.md#preview-and-publish). Its npm scripts compile this example and add the sign-in, inbox and Web Push client.

Open an illustrated note from Explore, save it in the reader and return to Saved. The theme button switches between light and dark. Bookmarks and the chosen theme reset when the app restarts.

From this directory, with Flutter and an Android device or emulator ready, run

```sh
flutter pub get
flutter analyze
flutter test
flutter run
```

The widget tests cover navigation, bookmarks, dark mode, reduced motion, reminder permissions, scheduling and cancellation.

## Try a reading reminder

On **Explore**, tap **Reading reminder**, choose **In 10 minutes**, and allow notifications when prompted. A new time replaces the previous reminder. Use **Cancel reminder** to remove it. The example uses one local reminder and works without signing in.

For a Cloudgate inbox with optional remote push, pass a stable account key and session-bound controllers to `FieldNotes(account: accountKey, notifications: inbox, push: push)`. Field notes starts the controllers. The signed-in host must disable push on explicit sign-out and dispose both controllers when the session ends. The bell opens the inbox and the alarm icon opens the reading reminder.

## Start a renamed app

Generate fresh platform identifiers for the new application. The following PowerShell example starts in this directory and creates a sibling of the example. Choose your own organisation and package name before running it.

```powershell
flutter create --platforms=android,ios --org com.example --project-name my_reader ../my_reader
Copy-Item -Path lib/*.dart -Destination ../my_reader/lib/
(Get-Content -Raw test/widget_test.dart).Replace('package:mobile_starter/', 'package:my_reader/') | Set-Content ../my_reader/test/widget_test.dart -Encoding utf8
(Get-Content -Raw test/notification_test.dart).Replace('package:mobile_starter/', 'package:my_reader/') | Set-Content ../my_reader/test/notification_test.dart -Encoding utf8
(Get-Content -Raw test/browser_profile_test.dart).Replace('package:mobile_starter/', 'package:my_reader/') | Set-Content ../my_reader/test/browser_profile_test.dart -Encoding utf8
Set-Location ../my_reader
flutter pub add 'material_ui:^1.1.0'
flutter pub add cloudgate_mobile --path ..
flutter test
flutter run
```

Change the visible product title in `lib/main.dart`, the Android app label in `android/app/src/main/AndroidManifest.xml` and the iOS display name in `ios/Runner/Info.plist`. Replace the sample notes and artwork with your own content. If you move the new app elsewhere, update the package path in its pubspec.

The commands copy Dart files only. For branded Android reminders, adapt the [example string resources](android/app/src/main/res/values/cloudgate_notifications.xml). On iOS, target iOS 15 or later and follow the [example AppDelegate](ios/Runner/AppDelegate.swift) to show alerts in the foreground. See the [notification integration guide](../NOTIFICATIONS.md) for the browser and server options.
