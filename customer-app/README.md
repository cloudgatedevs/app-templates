# Customer App

A mobile-first customer experience with optional accounts and owner tools. Uses `@cloudgatedevs/cloudgate-app`; there is no business shell or widget dependency.

## Run and connect

Run `npm install` and `npm run dev`. Cloudgate setup fills `.env.example`; when copying manually, put your public tenant, IdP and gateway settings in `.env.local`. Unconfigured source opens a clearly labeled template preview. No demo requests write tenant data.

Visitors see the public app with no Cloudgate toolbar. Owners navigate to `/backoffice`, sign in using the hosted IdP flow, and return to `/` with the owner bar. Owner tools require the existing app developer/agent grants and linked Cloudgate account. A customer account alone does not show the bar. The business-style owner bar includes an account menu, AI builder, agent icons/chat/watches and the Metrics app QR dialog. There is no business sidebar, analytics, user management or admin widget UI. Sign out removes it. The owner bar is suppressed inside the hosted Build preview.

`npm run dev:sdk` uses the sibling client-react-app checkout and builds its distribution without changing package versions. Rebuild the SDK after source changes. `CLOUDGATE_SDK_PATH` overrides that path. Published installs use npm package exports; verify both paths before release.

`npm run build:dev` builds sandbox assets; `npm run build` builds production. Both output `dist`. `npm test` exercises the built template in Chromium using intercepted APIs. No tenant resources are created.

## Customize

App pages and design live in `src/App.jsx` and `src/styles.css`. Tailwind CSS 3 supplies the utility classes and component styles; customize theme tokens in `tailwind.config.js`. This template owns its visual design and does not inherit the business SDK theme. Cloudgate integration lives in `src/services/cloudgate.js`. Keep the owner entry route and `CloudgateOwnerBar` when changing navigation. Templates are starting points: they do not provision commerce, courses or other business workflows.

The template installs the published `@cloudgatedevs/cloudgate-app@^0.2.0` from npm. Browser checks can use installed Chrome with `PLAYWRIGHT_CHANNEL=chrome`.

## Design and motion

The starter includes a complete example visual identity, responsive layouts, local photography and a self-hosted Manrope variable font. Colors and font families are configured in `tailwind.config.js`; component styling lives in `src/styles.css`. Replace the sample content and images for your app.

`src/components/Motion.jsx` provides scroll reveals and accessible native dialogs. `src/motion.css` defines page entry, staggered cards, dialog entry/exit and backdrop animation. The motion uses CSS and the browser without an extra animation package. Reduced-motion preferences disable transitions. Dialogs support Escape, outside click, keyboard focus containment, focus return and background scroll locking.

Home, Explore and You are independent screens with animated page entry. Category filters update the collection; story cards open detailed dialogs. The PWA keeps its existing offline fallback, and owner controls remain separate from public navigation.

### Included assets

Photos are bundled locally as WebP, sourced from [Unsplash](https://unsplash.com/license). No external image requests are needed at runtime. Source image identifiers:

- `forest.webp`: [source photo](https://images.unsplash.com/photo-1441974231531-c6227db76b6e).
- `coffee.webp`: [source photo](https://images.unsplash.com/photo-1495474472287-4d71bcdd2085).
- `learning.webp`: [source photo](https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85).

[Manrope](https://github.com/google/fonts/tree/main/ofl/manrope) is distributed under the SIL Open Font License included in `public/fonts/OFL.txt`.
