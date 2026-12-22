# Flutter App

Choose **Flutter App** in Cloudgate App Templates to start from the Field Notes reader. Visitors can read the illustrated collection, bookmark notes for this session, change themes and use in-page reminders. **Profile** adds Cloudgate sign-in, an inbox and optional Web Push. The hosted build produces a Flutter Web PWA only.

## Preview and publish

Select a Cloudgate project and the sandbox environment. Cloudgate copies this folder, supplies the public app identity, runs `npm ci` and `npm run build:dev`, then publishes `dist/`. Production uses `npm run build`. Keep a separate app identity and push configuration for each environment. Use the app’s own HTTPS address to test browser permissions.

For local development use Node.js 24 and Flutter 3.50.4 with the web SDK cached. Put Flutter on PATH or set `CLOUDGATE_FLUTTER_SDK` to the SDK directory. Run these commands from the folder containing this README.

```sh
flutter precache --web
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). With no configuration the reader works locally. For sign-in, copy `.env.example` to `.env.development.local`, replace the placeholders with your public settings, set the sandbox app ID and use `sbx`. Register the local origin for sign-in and API access. Production settings go in `.env.production.local` with `prod`. Never include tenant credentials, private keys or signing secrets in web settings.

Edit [the reader](example/lib/main.dart) and [Profile](example/lib/browser_profile.dart). The dev command recompiles on save. Refresh the page when the terminal reports that the build finished. The npm wrapper also bundles [the browser client](browser/client.js), which handles the login callback before Flutter starts and registers [the push worker](example/web/sw.js). A direct Flutter build alone omits this step.

For other static hosts, serve only `dist/` from the origin root, use HTTPS, return `application/wasm` for WebAssembly and revalidate `index.html`, `flutter_bootstrap.js`, `main.dart.js`, `cloudgate.js` and `sw.js` on updates. CanvasKit is included. The app needs a connection to start and load the inbox.

## Verify

```sh
npm test
npm run build:dev
npx playwright install chromium
npm run test:browser
npm run build
npm run preview
```

Browser tests use the built site, an isolated test identity and simulated push subscriptions. Set `PLAYWRIGHT_CHANNEL=chrome` for an installed Chrome browser or `CLOUDGATE_CAPTURE_PREVIEWS=true` to regenerate both catalogue images. See [Web Push setup](NOTIFICATIONS.md#flutter-web) for a delivery check.

## Reusable mobile package

This Flutter package provides navigation, themes, local reminders and an optional Cloudgate notification inbox. The [Field notes example](example/) lets you read illustrated notes, save bookmarks and schedule a reading reminder without an account or API credentials.

### Run the existing device example

Use a Flutter SDK with Dart 3.14 or newer in the 3.x series. From this directory run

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
