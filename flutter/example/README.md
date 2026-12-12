# Field notes

Open an illustrated note from Explore, save it in the reader and return to Saved. The theme button switches between light and dark. Bookmarks and the chosen theme reset when the app restarts.

From this directory, with a Flutter SDK and an Android device or emulator ready, run

```sh
flutter pub get
flutter analyze
flutter test
flutter run
```

The widget tests exercise detail navigation, saving and removing a bookmark, dark mode and reduced motion.

## Start a renamed app

Generate fresh platform identifiers for the new application. The following PowerShell example starts in this directory and creates a sibling of the example. Choose your own organisation and package name before running it.

```powershell
flutter create --platforms=android,ios --org com.example --project-name my_reader ../my_reader
Copy-Item -LiteralPath lib/main.dart -Destination ../my_reader/lib/main.dart
(Get-Content -Raw test/widget_test.dart).Replace('package:mobile_starter/', 'package:my_reader/') | Set-Content ../my_reader/test/widget_test.dart -Encoding utf8
Set-Location ../my_reader
flutter pub add 'material_ui:^1.1.0'
flutter pub add cloudgate_mobile --path ..
flutter test
flutter run
```

Change the visible product title in `lib/main.dart`, the Android app label in `android/app/src/main/AndroidManifest.xml` and the iOS display name in `ios/Runner/Info.plist`. Replace the sample notes and artwork with your own content. If you move the new app elsewhere, update the package path in its pubspec.
