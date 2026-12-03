# Customer App

A mobile-first customer experience with optional accounts and owner tools. Uses `@cloudgatedevs/cloudgate-app`; there is no business shell or widget dependency.

## Run and connect

Run `npm install` and `npm run dev`. Cloudgate setup fills `.env.example`; when copying manually, put your public tenant, IdP and gateway settings in `.env.local`. Unconfigured source opens a clearly labeled template preview. No demo requests write tenant data.

Visitors see the public app with no Cloudgate toolbar. Owners navigate to `/backoffice`, sign in using the hosted IdP flow, and return to `/` with the owner bar. Owner tools require the existing app developer/agent grants and linked Cloudgate account. A customer account alone does not show the bar. The business-style owner bar includes an account menu, AI builder, agent icons/chat/watches and the Metrics app QR dialog. There is no business sidebar, analytics, user management or admin widget UI. Sign out removes it. The owner bar is suppressed inside the hosted Build preview.

`npm run dev:sdk` uses the sibling client-react-app checkout and builds its distribution without changing package versions. Rebuild the SDK after source changes. `CLOUDGATE_SDK_PATH` overrides that path. Published installs use npm package exports; verify both paths before release.

`npm run build:dev` builds sandbox assets; `npm run build` builds production. Both output `dist`. `npm test` exercises the built template in Chromium using intercepted APIs. No tenant resources are created.

## Customize

App pages and design live in `src/App.jsx` and `src/styles.css`. Tailwind CSS 3 supplies the utility classes and component styles; customize theme tokens in `tailwind.config.js`. This template owns its visual design and does not inherit the business SDK theme. Cloudgate integration lives in `src/services/cloudgate.js`. Keep the owner entry route and `CloudgateOwnerBar` when changing navigation. Templates are starting points: they do not provision commerce, courses or other business workflows.

Release prerequisite: publish `@cloudgatedevs/cloudgate-app@0.2.0` before running a fresh registry install or exposing this template in the live catalog. Locally, use the packed SDK artifact or `dev:sdk`. Browser checks can use installed Chrome with `PLAYWRIGHT_CHANNEL=chrome`.
