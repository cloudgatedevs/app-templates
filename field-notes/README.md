# Field Notes

A standalone React and Vite reading app. Open an illustrated prompt in Explore, bookmark it and return to it in Saved. Bookmarks and theme preferences stay in this browser, shared by anyone using the same browser profile. If storage is unavailable, they last for the current visit.

The alarm button schedules one reminder inside the current tab. A new time replaces the old one. The tab must remain open, and the browser may delay timers in the background. Reloading or closing the tab clears the timer. Cloudgate inbox alerts have a separate opt-in.

## Run the public demo

Use Node.js 24 and run the following commands in this folder.

```sh
npm ci
npm run dev
```

No account is needed to read the included notes. Edit the prompts, colours and SVG landscapes in `src/Notes.jsx`. The light and dark palettes live in `src/styles.css`. Font licences are bundled under `public/fonts`.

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
