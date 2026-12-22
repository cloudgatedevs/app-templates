# Website

A public website with optional forms, a signed-in member inbox and a separate owner entrance. Uses `@cloudgatedevs/cloudgate-app`.

## Run and connect

Run `npm install` and `npm run dev`. Cloudgate setup fills `.env.example`; when copying manually, put your public tenant, IdP and gateway settings in `.env.local`. Unconfigured source opens a clearly labeled template preview. No demo requests write tenant data.

Visitors see the public app with no Cloudgate toolbar. Owners navigate to `/backoffice`, sign in using the hosted IdP flow, and return to `/` with the owner bar. Owner tools require the existing app developer/agent grants and linked Cloudgate account. A customer account alone does not show the bar. The business-style owner bar includes an account menu, AI builder, agent icons/chat/watches and the Metrics app QR dialog. There is no business sidebar, analytics, user management or admin widget UI. Sign out removes it. The owner bar is suppressed inside the hosted Build preview.

`npm run dev:sdk` uses the sibling client-react-app checkout and builds its distribution without changing package versions. Rebuild the SDK after source changes. `CLOUDGATE_SDK_PATH` overrides that path. Published installs use npm package exports; verify both paths before release.

`npm run build:dev` builds sandbox assets; `npm run build` builds production. Both output `dist`. `npm test` exercises the built template in Chromium using intercepted APIs. No tenant resources are created.

## Customize

App pages and design live in `src/App.jsx` and `src/styles.css`. Tailwind CSS 3 supplies the utility classes and component styles; customize theme tokens in `tailwind.config.js`. This template owns its visual design and does not inherit the business SDK theme. Cloudgate integration lives in `src/services/cloudgate.js`. Keep the owner entry route and `CloudgateOwnerBar` when changing navigation. Templates are starting points: they do not provision commerce, courses or other business workflows.

Browser checks can use installed Chrome with `PLAYWRIGHT_CHANNEL=chrome`.

## Member inbox and optional Web Push

Once connected, the footer’s **Inbox** button opens a sign-in dialog. Visitors can browse without signing in. Set `VITE_WEBSITE_INBOX=false` before building to omit the member inbox and new push registrations. To stop delivery to existing subscribers, also disable the hostname on the server. Owner sign-in remains available at `/backoffice`.

To test alerts, deploy the site to HTTPS, allow its origin for hosted login and API access, and configure Cloudgate Web Push for the exact hostname, tenant and environment. Keep VAPID private keys on the API server. Use a supported browser and open the deployed site directly.

1. Open **Inbox** and sign in with a test account. Check that the signed-in inbox loads without a browser permission prompt.
2. Select **Turn on alerts** and allow notifications. Send one inbox message to the same account from a trusted Cloudgate workflow.
3. Open the generic alert to return to `/?inbox=1` and read the message after authentication. Select **Turn off alerts** or sign out to remove this browser’s subscription.

The shared SDK manages subscription consent, renewal and cleanup. Its Vite plugin generates `/sw.js` for the site root. The worker shows a generic alert and keeps private text in the signed-in inbox. Reading messages still works when push is unavailable.

## Design and motion

The Clarity design uses a clean white canvas, blue actions, self-hosted Manrope, Phosphor icons and locally bundled generated photography. All colors and typography remain in Tailwind's theme configuration; there are no administrative theme controls.

The small Button and Input components adapt the free MIT-licensed ReUI primitives to React 18 and Tailwind 3; see `THIRD_PARTY_NOTICES.md`. No paid template code is included.

`src/components/Motion.jsx` uses Motion for page entry/exit and scroll reveals. Native dialogs animate both their content and backdrop while preserving Escape, focus containment, focus return and scroll locking. Reduced-motion preferences remove movement. The shared motion duration is approximately 180–240ms for pages/dialogs and 420ms for scroll reveals.

Cloudgate remains the default browser favicon. The Customer App also uses Cloudgate install icons. Application branding may still replace the default favicon through the SDK.

### Included assets

The `clarity-*.webp` images were generated for this visual direction and ship locally. The demo portrait is fictional; signed-in customers see their account initial. Older bundled photographs remain available for customization. Manrope is distributed under the SIL Open Font License in `public/fonts/OFL.txt`.

The Website includes a responsive header, selected work, project dialogs, services, studio introduction and an animated contact dialog. The contact form submits only when Cloudgate and a valid `VITE_CONTACT_ACTION` are configured; otherwise it clearly reports that nothing was sent.

## Cloudgate owner entry

The footer Cloudgate logo links to `/backoffice`. Sign in with an owner account to return to the public app with the complete SDK bottom bar. Clicking it while already signed in as an owner returns directly to the app with the bar. Regular customers do not receive owner tools.
