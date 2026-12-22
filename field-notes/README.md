# Field Notes Starter

A React and Vite starter with one public reading page and a separate Profile page. Readers can open the sample without an account. Profile connects to Cloudgate for sign-in, inbox messages and optional browser alerts.

For the collection with saved notes, themes and reading reminders, choose [Field Notes in the App Store](https://github.com/cloudgatedevs/apps/tree/main/field-notes).

## Run the public demo

Use Node.js 24 and run the following commands in this folder.

```sh
npm ci
npm run dev
```

## Make it yours

1. Edit `src/note.js` to replace the title, activity and paragraphs.
2. Drop your illustration into `public/` and set `image` and `imageAlt` in the same file.
3. Adjust the colours in `src/styles.css`. Set the app name and icons in `index.html`, `public/manifest.webmanifest` and the React header and install prompt.

The reading page lives at `/#note`. Keep `/#account` for Profile so notification clicks return to the inbox. Font licences are bundled under `public/fonts`.

## Build and install

Use `npm run build:dev` for development or `npm run build` for production. Both output `dist/`. Run `npm run preview` to test the built app on localhost. The Vite development server skips worker registration.

Publish at the root of an HTTPS origin. Serve the manifest, icons and `/sw.js` as static files. Route `/backoffice` to `index.html`. On supported devices, open Profile and choose Add to home screen or use the browser’s install menu. An offline fallback is available after the worker installs. It does not store signed-in pages or inbox messages.

## Connect Cloudgate

Cloudgate setup supplies public settings. To configure manually, copy `.env.example` to `.env`, fill in the public values and rebuild. Keep private keys and secrets on the server.

- **Readers** sign in under Profile (`/#account`) to read and mark inbox messages. New messages refresh the inbox while it is open.
- **Owners** use the Cloudgate link in the footer or `/backoffice`. The SDK checks permissions before showing owner tools. Signing in as a reader alone grants no owner access.
- **Browser alerts** require Cloudgate Web Push configured for the exact published hostname, tenant and environment. On iOS, first open the installed Home Screen app. Under Profile, choose Turn on alerts and grant permission. A generic alert opens the inbox without exposing message contents. Turn off alerts or sign out to unsubscribe. After signing out, a fresh opt-in is required.

## Test

Install Chromium with `npx playwright install chromium` or set `PLAYWRIGHT_CHANNEL=chrome` for installed Chrome. Run `npm test`. The tests build isolated public and configured previews, intercept Cloudgate requests and simulate notification permissions and subscriptions. No messages are sent. Set `CLOUDGATE_CAPTURE_PREVIEWS=true` to refresh the tracked mobile and desktop previews.

To check real delivery, use a configured sandbox and a test account. Opt in, close the app, send a test inbox message and open the alert. Disable alerts and check that the next message appears only in the inbox.
