# Business Workspace

The catalog ID remains `react-template`. This template is for staff and operators.
New apps enable people, media, branding and notifications. Set `VITE_WORKSPACE_MODULES`
in `.env` to opt into analytics, logs, payments, messaging, settings or wallet; the
complete list is in `src/features.js`. Features do not grant permissions. Existing
SDK consumers that omit `features` keep their previous module defaults.

Only the Widget Library navigation option has been removed. Widgets and the gallery
route remain available. Shops, LMS and dashboards need their own domain screens and data.

# Cloudgate React Template

A blank React app foundation composed with `@cloudgatedevs/cloudgate-client-react` 0.3.0. The SDK owns authentication,
native Cloudgate APIs and the shared back-office UI. Example page is the single workspace
placeholder, with guidance to the **Developers** tools in the bottom bar. No workflow controller
is needed for the shared features. The public home page is also a placeholder for your own content.

The optional public home page lives at `/`. New Launcher deployments start with it disabled;
enable it during setup or in the SDK website settings when your public content is ready.
When enabled, it allows guests unless visitor sign-in is required. All back-office screens
live under `/backoffice` and require `backoffice.access` plus the relevant page permissions. The public header shows Sign up only
when the tenant allows self-registration, and shows Back office only to signed-in users with access.
In **Administration → Settings**, turn **Enable public website** off to send home-page visitors
to the protected back office instead. This setting is saved per web app and environment.
This requires a Cloudgate server with the anonymous `GET /api/idp/{tenant}/website` endpoint;
the setting is stored in the existing application configuration table (no database migration).

## Sandbox and production builds

Both rollout commands are included:

| Target | Command | Vite mode | Output |
| --- | --- | --- | --- |
| Sandbox | `npm run build:dev` | `development` | `dist/`, unminified with source maps |
| Production | `npm run build` | `production` | `dist/`, minified without source maps |

Vite reads `.env.development` / `.env.development.local` for sandbox builds and
`.env.production` / `.env.production.local` for production builds, in addition to shared `.env`
values. Launcher writes the selected mode's `.local` file with the web app ID and `sbx` / `prod`
API scope, then uses the matching build command. This requires the updated Cloudgate backend.
When building manually, configure the corresponding environment file before running the command.
Both commands produce a static release; `npm run dev` starts the development server instead.

## Run

For a local review without a tenant, run `npm run demo` and open
`http://127.0.0.1:4180/backoffice`. This dedicated loopback server uses a demo identity
and read-only sample data. Writes and live builder/agent actions are unavailable.
The demo middleware and identity are loaded only by this command, never by normal
dev or production builds. The server ignores local environment files.

Tailwind CSS 3 is configured in `tailwind.config.js`, using the business SDK preset.
Add utility classes in application components and custom styles in `src/index.css`.

```sh
npm install
npm run dev
```

Vite accepts Cloudgate preview hosts under `*.api.cloudgate.dev` for `dev`, `dev:sdk`
and `preview`. Restart an existing dev server after updating `vite.config.js`.

Cloudgate Quick Start fills `.env.example` placeholders into `.env`. For manual setup, supply
the hub URL, API URL, tenant and local web app ID. Published site metadata overrides the local
web app/environment defaults. Allow the app origin in the tenant's IdP return URLs. Sign in as
an IdP user with the required back-office permissions. Native features send an IdP bearer token; do not put signing secrets in `VITE_` values.

## Develop the SDK locally

```sh
npm run dev:sdk
```

This resolves `../../client-react`, matching the normal `GitHub/client-react` and `GitHub/app templates/react-template`
layout. It serves SDK source directly with Vite updates for JS, JSX and CSS, without publishing,
pushing, rebuilding the SDK, changing your package dependency or using a global npm link.
React and other UI peers resolve from this app to avoid duplicate React installations.

The server starts at port 3000 and tries the next available port if it is occupied.
Open the **Local** URL printed in the terminal. `--port` changes the starting port.

```sh
npm run dev:sdk -- --sdk "D:/repos/GitHub/client-react" --port 3000
```

Alternatively set `CLOUDGATE_SDK_PATH`. Run `npm install` in the `client-react` checkout
to install its dependencies before using this mode. Restart the dev server after changing
SDK build/theme configuration. Ordinary `npm run dev` and `npm run build` use the installed
dependency, making it easy to compare a release with local changes.

The template installs the full React SDK from npm. API-only projects can use
`@cloudgatedevs/cloudgate-client` separately; the blank React template uses
`@cloudgatedevs/cloudgate-client-react`.

## Add your app logic

Open **Developers** in the bottom bar to build pages, connect data and create workflows.
If prompted, link your Cloudgate account in **Profile**. Developer access requires the
`backoffice.developer.access` permission. Inside a hosted build preview, use the surrounding
Cloudgate workspace tools. The starter pages contain no sample business data or Commerce module.

- `src/services/cloudgate.js`: your Cloudgate configuration.
- `src/App.jsx`: your routes and navigation, composed with `CloudgateBackoffice`.
- `src/pages/Home.jsx`: the public home page and account header. Custom routes and navigation
  passed to `CloudgateBackoffice` are relative to its `basePath` (`/backoffice` in this template).

- `src/pages/ExamplePage.jsx`: replace with your app's own features. The back office opens here by default.
- `src/components/StarterPage.jsx`: shared placeholder and guidance to the build tools.
- `template.json`: application metadata supplied to the shared About screen.
- `src/index.css`: your Tailwind utilities. Shared SDK CSS is imported after utilities so
  responsive rules stay in order. Import separate app-specific overrides after shared CSS if needed.

Use `useCloudgate()` to access native clients from your own components. Domain workflow clients
belong in your app; privileged signing should live on your server. The optional project setting
focuses Logs and the developer workspace on one controller. Leave it blank to view all
accessible controllers in the current tenant and environment; no `admin` controller is required.

Signed-in visitors can open Wallet from the public header's SDK `UserMenu` to activate their eZAR wallet. This uses mobile verification and a six-digit PIN, then displays the linked account
number and live balance. It works for normal IdP users as well as admins. The SDK profile page
also includes the same card. While testing unreleased SDK changes, use `npm run dev:sdk` and
the Cloudgate backend with the `AddIdpUserWallets` migration applied.
Logs uses the native API's all-controllers scope and requires `backoffice.logs.view`. A fresh
template with no workflow calls shows an empty log view. Existing deployments need the updated
SDK and a rebuild to adopt this behavior; no environment value or database migration is needed.

The Logs search finds action paths, user emails and call/session/user IDs, with HTTP method,
status and country matching also supported. It combines with the existing filters and searches
all matching logs before pagination. Use the updated SDK and backend together; no migration is needed.

### Navigation that grows with your app

Your modules are the primary navigation. Cloudgate's shared controls are grouped under a
collapsed **Administration** menu beneath them. The template starts with a single Example page.
Rename or replace this link, or add nested modules in `src/App.jsx`:

```jsx
{ id: 'inventory', label: 'Inventory', defaultExpanded: true, children: [
  { to: '/products', label: 'Products', keywords: ['stock', 'catalog'] },
  { to: '/suppliers', label: 'Suppliers' },
] }
```

Add matching React Router routes for your pages. Use stable group IDs; `icon` is optional.
Existing flat links and `group` captions still work. The SDK supplies expandable menus,
search, active-route breadcrumbs, saved expansion state and a hideable desktop sidebar.
Desktop spacing is compact, while the mobile drawer keeps comfortable touch targets.
These shared behaviors update through npm and work with `npm run dev:sdk`.

## Link a Cloudgate account

Open Profile and choose **Link Cloudgate account**. Sign in to Cloudgate in the popup and
approve the two displayed identities. The popup closes automatically after approval.
A busy **Linking…** button is shown while approval is pending.
If popups are blocked, Cloudgate opens in the current window automatically.
The SDK completes the request using the original IdP session. The relationship persists on the
server between sign-ins. **Detach Cloudgate account** removes it and invalidates pending approvals.
This requires the backend `AddIdpCloudgateAccountLink` migration and hub `/account-link` screen.
Linking is an optional identity association. All back-office controls use the current IdP Admin role;
linking or detaching does not change access and no ABP token is used for settings changes.

## User invitations

The Users view shows profile photos, email verification, role and account status, phone, identity
number, address, metadata, creation date and last sign-in. Hover dates for the full time; open
**View metadata** for the complete value. Each row has Edit/View and a compact actions menu for
roles, invitations, password resets, activation and deletion. Existing account protections and IdP
Admin authorization still apply. Rebuild/restart Cloudgate for the additional user fields; no
migration is required. The shared UI lives in the SDK and includes mobile cards and keyboard controls.

In **Administration → People & access → Users**, **Add user** creates an account and sends an
invitation to this app's published URL. The shared SDK shows the destination, collects email/name
and optional phone details, and offers **Create & send invite**. New users choose their own
password from a single-use link valid for three days. Failed email delivery can be retried without
creating another account; existing users have a **Send app invite** action.

Use the current backend and Hub UI together: the acceptance page is
`/idp/:tenancyName/accept-invite`. Restart the backend after rebuilding it. The app must be
published and its URL allowed in IdP settings for public invitations. When running locally in
sandbox with a `Development` backend, the SDK uses the current localhost origin instead, so you
can test creation and invitations without publishing. Local invitation links open on the computer
running the app. Configuration and invitation logic live in the SDK and native IdP backend;
no workflow or linked ABP token is involved.

## Email template

For app-user email layouts, use **Administration → Messaging → Email template** (`/email-template`).
The shared SDK includes the HTML editor, merge fields, default restoration, live sample preview and
enable/disable control. Save changes to apply the layout tenant-wide. Disabling retains your HTML.
This needs the updated backend email-template endpoints and an active IdP user with the Admin role. SMTP configuration is separate. Use `npm run dev:sdk` to test SDK edits
locally without publishing.

## Allow self-registration

Open **Administration → People & access → Settings**, change **Allow self-registration**, and
choose **Save changes**. The setting persists on Cloudgate and affects all apps in the tenant,
including sandbox and production. Existing users can still sign in when registration is disabled.
Your IdP account must have the Admin role. Both the API client and screen live in the SDK. Deploy
the updated backend endpoints before using the control; an older backend shows an unavailable message.
Account linking is optional and has no effect on this permission check.

The same screen includes **Prompt for email verification**. Enable it and save to show an email
verification reminder above every signed-in page for unverified users. The shared SDK handles
resending, a 60-second cooldown, delivery errors and refreshing confirmation status when the user
returns from their inbox. Verified users see no reminder, and disabling the policy removes it.
Rebuild/restart the backend for the new setting and self-service resend endpoint; no migration is
required. The setting defaults to off and applies to all apps and environments in the tenant.

## Inbox and optional Web Push

Keep `notifications` in `VITE_WORKSPACE_MODULES`. In the workspace, use the bell
and **View all notifications** to open `/backoffice/notifications`. If you enable
the public website, signed-in members can open **Inbox** in their account menu.
The shared SDK generates `/sw.js` and opens `/account/notifications` on an alert.
Private workspaces redirect this URL through the normal back office permissions.

Configure Web Push on the Cloudgate API for the tenant, environment and exact
hostname. Store the VAPID private key only on the server. Open the HTTPS app
directly in a supported browser, then choose **Turn on alerts** in Notifications.
On iPhone or iPad, launch the app from the Home Screen. Test with a single sandbox
message. Only a generic alert appears outside the app. **Turn off alerts** or sign
out to unsubscribe. Users can still check the inbox if they decline permission.

## Create app notifications

Enable the optional `messaging` module and open **Administration → Messaging → App notifications** (`/backoffice/app-notifications`) to create
notifications, view sent history and inspect read receipts. Choose Sandbox or Production, select one
app user or all current users, enter a plain-text message, and review it before sending. Four alert styles
and optional action links are supported. Sending requires separate back office permissions.

The recipient dropdown loads only on input focus, searches remotely after a short typing pause,
and pages through 10 users at a time. Closing it cancels pending searches. Keyboard selection,
empty/error states and retry are included; no user-directory download or backend change is needed.

The UI and native API client live in the SDK and use the existing IdP Admin notification endpoints.
Notification creation needs an active IdP Admin, with no ABP link or new backend migration required.
Broadcasts apply to current app users across the tenant. Test local SDK edits with `npm run dev:sdk`.

## Developer workspace

The bottom **Developers** bar comes from the SDK. Sign in as an IdP Admin, link the corresponding
Cloudgate account under **Profile**, then open the bar. It frames Cloudgate's workflow editor and
development tools with the project fixed to this app's tenant. Workflow controllers within that
project remain selectable. API metrics, databases, WebSockets, schedules, keys, tests, releases and
logs use the linked ABP user's actual permissions. Ordinary backoffice controls still use IdP Admin.

Minimize the panel to return to your app without discarding the open workflow. **End developer
session** closes it. Developer sessions expire after 20 minutes; save before closing or reconnecting.
Set `developerMode={false}` on `CloudgateBackoffice` if an app should not show this entry point.

Deploy the matching Cloudgate backend and React hub changes. Add this app's origin to the tenant's
IdP allowed redirect URLs, allow the hub origin in backend CORS, and allow this app in the hub's
`frame-ancestors` policy specifically for `/developer`. The hub's configured API must point at the
same backend as this app. No npm publication is needed for testing: use `npm run dev:sdk`.

## Validate and release

```sh
npm run build
npm test
```

Browser checks build the real app and mock APIs; they do not change tenant data. They cover
account linking, responsive pages, dialogs, permissions, settings, users, media, notifications,
analytics and payment readiness. Install Playwright Chromium once if needed, or set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to a locally installed Chromium browser. Ports 3199 and 3198 are used.
The public website checks cover anonymous access, registration visibility, Admin permissions,
the website switch, login callbacks, legacy links and logout.
Set `ADMIN_TEST_OUTPUT_DIR` to retain screenshots.

Quick Start uses the `app-templates/templates.json` catalog. App Store uses a separate catalog
(normally `cloudgatedevs/apps/apps.json`). Updating this template does not update the other catalog
or applications already copied by customers. Release the SDK, update the template dependency and
catalog entry, and explicitly update any App Store listing that should offer this template.
Existing apps adopt shared features by updating their npm dependency and rebuilding.

### Public account menu

The public header uses the SDK `UserMenu` for signed-in visitors. It opens an animated profile menu with the current photo, connected eZAR wallet balance, and logout. The SDK provides `/account/profile` for editing details and photos and `/account/wallet` for wallet activation and balance. These pages work for ordinary app users; the menu only offers the back office to users with the appropriate access.
