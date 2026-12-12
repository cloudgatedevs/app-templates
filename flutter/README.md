# Cloudgate mobile

This Flutter package provides a reusable native app foundation for Android and iOS. Its companion [Field notes example](example/) is a working starter with original illustrated covers, a reading view, and bookmarks. Both run without a web host, account, or API credentials.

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

Android needs the Android SDK and an emulator or device. iOS builds require macOS and Xcode. For a new application with its own identifiers, see the [example instructions](example/README.md).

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

Keep storage, permissions, sign-in and network integrations in the consuming app. The example uses in-memory sample data.
