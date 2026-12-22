# Cloudgate App Templates

## Web products

Product starters and SSO integration examples for Cloudgate. Templates are optional; custom projects
can start from scratch and use any suitable SDK.

| Template | Primary users | Included | SDK |
| --- | --- | --- | --- |
| [Business Workspace](react-template/) | Staff and operators | Sign-in, workspace navigation, people, media, branding and notifications | Business SDK |
| [Business App](business-app/) | Customers or operators, with separate management | Public/app pages, protected customer requests, a separate management area and selected SDK modules | Business SDK |
| [Customer App](customer-app/) | Customers and members | Explore activities, manage an account, read the inbox and opt in to browser alerts | Lightweight App SDK |
| [Flutter App](flutter/) | Teams and members | Editable dashboard, saved projects, profile, inbox and optional Web Push in Flutter Web | Flutter + Lightweight App SDK |
| [Website](website/) | Public visitors | Portfolio/business pages, projects, contact connection point, optional member inbox and separate owner access | Lightweight App SDK |

The types belong to **Business** (Workspace or App), **Customer App** and
**Website**. Template pickers keep a flat, side-by-side card grid. Business Workspace defaults to internal staff work. Business App combines
a customer or operator experience with a separate protected management area; its main
interface may be public or require sign-in. Both use the same business SDK.

The [Field Notes App Store edition](https://github.com/cloudgatedevs/apps/tree/main/field-notes) includes the full reading collection, bookmarks, themes and reminders.

## Web Push

All five products use the shared SDK for browser subscriptions, renewal, account changes, logout and the root service worker. Users sign in and choose **Turn on alerts** from their inbox. The worker shows a generic alert. It opens the signed-in inbox to display private content. Configure Cloudgate Web Push on the API for the exact tenant, environment and HTTPS hostname. Keep the VAPID private key on the server.

- Business Workspace and Business App use the notifications module and the signed-in account route. Staff access checks still apply.
- Customer App and Flutter App are installable PWAs with an inbox in Profile. Customer App also includes an offline fallback.
- Website has a member inbox in the footer when connected. Set `VITE_WEBSITE_INBOX=false` for public-only content and separate owner sign-in.

The React build uses `webPushWorkerPlugin`. Flutter's npm build writes the output of `webPushWorkerSource` to `dist/sw.js`. Configure the application's inbox route in the build script. Do not add a second root worker.

## Flutter Web

[Flutter App](flutter/) uses the shared Flutter package and a generic project dashboard. The npm scripts compile the Dart app, bundle the Cloudgate browser SDK and publish static files from `dist/`. Local builds need Flutter 3.50.4 and Node.js 24. Run `npm run test:browser` after a build to verify the browser flow or refresh previews. Cloudgate publishes the web app only.

## SSO integration starters

| Template | Client type | Hosting |
| --- | --- | --- |
| [SSO Public Application](sso-public/) | Browser client, no secret, authorization code + PKCE | HTTPS static hosting, including Cloudgate |
| [SSO Server Application](sso-server/) | Confidential client, server-side secret/session, authorization code + PKCE | Node.js host; Cloudgate static publishing cannot run this server |

Each SSO folder is independent and includes its own lockfile, environment example,
protocol tests and setup instructions. Both require an enabled tenant/partner registration.
Use Node.js 24+. These integration starters do not include owner tools or the business SDK.
Run `node --test tests/sso-templates.test.mjs` from this repository for catalog and startup checks.

Shops, LMS, dashboards, portfolios and wedding RSVP are use cases, not extra template
types or complete bundled products. Build their data, workflows, screens and permissions
for the chosen app. Sample content is clearly labeled; forms do not claim success until
their configured backend accepts the request.

## Owner access

The lightweight React templates show no Cloudgate bar to visitors. Owners visit
`/backoffice`, use hosted login, and return to the public site with owner tools.
Customers can sign in without gaining these controls. Building and agents require
explicit permissions and a linked Cloudgate account. The Customer App's own mobile
navigation remains visible independently of the owner bar.

## Develop and verify

Each product starter folder is self-contained: copy `.env.example` to `.env`, configure public Cloudgate
settings, then run `npm ci`, `npm run dev` and `npm run build`. Static hosting must
serve `index.html` for routes including `/backoffice`. Do not put secrets in VITE values.
Run `npm test` after installing Playwright Chromium (`npx playwright install chromium`).
Website and Customer App also accept `PLAYWRIGHT_CHANNEL=chrome`. Business App
uses Chrome by default. Set `PLAYWRIGHT_CHANNEL=chromium` to use Playwright's
Chromium build. Business Workspace accepts `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`
and supports a focused smoke test with `CLOUDGATE_TEST_FOCUSED=true node tests/backoffice.browser.mjs`.
Set `CLOUDGATE_CAPTURE_PREVIEWS=true` when running browser tests from a product
template folder to refresh its tracked desktop and mobile previews. For Business
Workspace, also enable the focused smoke mode.

`npm run dev:sdk` uses the sibling `client-react` checkout for both business starters and
`client-react-app` for Customer App and Website. All four React product templates use Tailwind CSS 3.
Each owns its Tailwind configuration, and both business templates use the business SDK preset.
Normal dev/build use the installed npm package. Tests cover actual package artifacts,
public/customer/owner access, login return, account linking, agents and builder launch.

## Catalog and release

`templates.json` must match each folder's `template.json`. Keep the existing
`react-template` ID for compatibility; its display name is Business Workspace.
Business App has the new ID `business-app`. Product entries use `starterKind: template`
and `templateGroup` (`business`, `customer-app`, `website`). SSO examples use
`starterKind: integration`, `templateGroup: integrations` and an empty product type.
Run `node --test tests/product-templates.test.mjs` for catalog/packaging checks.
The Launcher and hub show audience, included/optional features, requirements and
desktop/mobile screenshots before selection. `demoUrl` stays empty until that exact
version has a deployed demo; screenshots are source previews, not live deployments.
Preview URLs become available after the user pushes these files to GitHub.

Before pushing the catalogue, publish the tested packages `@cloudgatedevs/cloudgate-app@0.2.1` and
`@cloudgatedevs/cloudgate-client-react@0.3.1`. Check the registry tarball integrity against
each lockfile. See [the SDK rollout guide](https://github.com/cloudgatedevs/client-react/blob/main/docs/template-rollout.md).
The templates repository does not publish SDKs.
