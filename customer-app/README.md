# Customer App

A mobile-first customer experience with optional accounts and owner tools. Uses `@cloudgatedevs/cloudgate-app`; there is no business shell or widget dependency.

## Run and connect

Run `npm install` and `npm run dev`. Cloudgate setup fills `.env.example`; when copying manually, put your public tenant, IdP and gateway settings in `.env.local`. Unconfigured source opens a clearly labeled template preview. No demo requests write tenant data.

Visitors see the public app with no Cloudgate toolbar. Owners navigate to `/backoffice`, sign in using the hosted IdP flow, and return to `/` with the owner bar. Owner tools require the existing app developer/agent grants and linked Cloudgate account. A customer account alone does not show the bar. The business-style owner bar includes an account menu, AI builder, agent icons/chat/watches and the Metrics app QR dialog. There is no business sidebar, analytics, user management or admin widget UI. Sign out removes it. The owner bar is suppressed inside the hosted Build preview.

`npm run dev:sdk` uses the sibling client-react-app checkout and builds its distribution without changing package versions. Rebuild the SDK after source changes. `CLOUDGATE_SDK_PATH` overrides that path. Published installs use npm package exports; verify both paths before release.

`npm run build:dev` builds sandbox assets; `npm run build` builds production. Both output `dist`. `npm test` exercises the built template in Chromium using intercepted APIs. No tenant resources are created.

## Customer inbox and optional Web Push

Sign in and open **Profile → Your inbox** (`/#account`) to read messages and mark them as read. The inbox uses the Cloudgate IdP notification API. It refreshes on live WebSocket changes, focus and manual refresh. Inbox access works independently of browser alerts. The SDK worker plugin combines its push handlers with `src/offline-worker.js`. The service worker caches public assets and an offline fallback, excluding authenticated requests.

To enable background alerts, configure Cloudgate Web Push on the backend for the tenant, environment and exact published hostname. Keep the VAPID private key on the server. Publish the built app at the root of its HTTPS origin, including `/sw.js`, the manifest and icons. For sandbox testing use a built preview at `http://localhost` with a local port and the matching sandbox host configured. The Vite development server does not install a service worker.

On a supported browser, choose **Turn on alerts** in Profile and allow notifications. On iPhone or iPad, first add the app to the Home Screen and open it there. The worker displays a generic alert and opens the inbox. It does not show message details on the lock screen or follow links from push payloads.

The shared App SDK exposes `cloudgate.webPush` and uses the authenticated client’s `notifications/push/status`, `register` and `unregister` routes. It remembers consent for one account, app and environment per browser origin. Opening the app renews an existing opt-in and replaces the subscription if the server key changed. **Turn off alerts** or **Sign out** removes the subscription locally even when the server cannot be reached. Signing in again requires a new opt-in.

The browser tests simulate permissions and subscriptions with ephemeral keys. They do not send push messages. For an end-to-end check in a configured sandbox, opt in on a test device, close the app, send a notification to that test account, open the alert and check the inbox. Turn off alerts and verify subsequent messages appear only in the inbox.

## Customize

App pages and design live in `src/App.jsx` and `src/styles.css`. Tailwind CSS 3 supplies the utility classes and component styles; customize theme tokens in `tailwind.config.js`. This template owns its visual design and does not inherit the business SDK theme. Cloudgate integration lives in `src/services/cloudgate.js`. Keep the owner entry route and `CloudgateOwnerBar` when changing navigation. Templates are starting points: they do not provision commerce, courses or other business workflows.

The template installs the published `@cloudgatedevs/cloudgate-app@^0.2.0` from npm. Browser checks can use installed Chrome with `PLAYWRIGHT_CHANNEL=chrome`.

## Design and motion

The Clarity design uses a clean white canvas, blue actions, self-hosted Manrope, Phosphor icons and locally bundled generated photography. All colors and typography remain in Tailwind's theme configuration; there are no administrative theme controls.

The small Button and Input components adapt the free MIT-licensed ReUI primitives to React 18 and Tailwind 3; see `THIRD_PARTY_NOTICES.md`. No paid template code is included.

`src/components/Motion.jsx` uses Motion for page entry/exit and scroll reveals. Native dialogs animate both their content and backdrop while preserving Escape, focus containment, focus return and scroll locking. Reduced-motion preferences remove movement. The shared motion duration is approximately 180–240ms for pages/dialogs and 420ms for scroll reveals.

Cloudgate remains the default browser favicon. The Customer App also uses Cloudgate install icons. Application branding may still replace the default favicon through the SDK.

### Included assets

The `clarity-*.webp` images were generated for this visual direction and ship locally. The demo portrait is fictional; signed-in customers see their account initial. Older bundled photographs remain available for customization. Manrope is distributed under the SIL Open Font License in `public/fonts/OFL.txt`.

Home, Explore, Saved and Profile have animated transitions. Search and categories filter the sample collection; bookmarks persist on the current device and can be removed from Saved. Experience dialogs use the same shared controls. The PWA offline fallback and owner entrance at `/backoffice` remain intact. Customer navigation sits above the authenticated owner bar.

## Cloudgate owner entry

The floating Cloudgate button links to `/backoffice`. Sign in with an owner account to return to the public app with the complete SDK bottom bar. Clicking it while already signed in as an owner returns directly to the app with the bar. Regular customers do not receive owner tools. This uses the released SDK and needs no package update.
