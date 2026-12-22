# Business App

A Tailwind starter for an app with a separate management back office. The included
Relay service-request experience demonstrates the pattern without bundling a shop,
LMS, payment system or database. The same foundation can support a public customer
site or a private operator interface such as a till.

| Area | Route | Access |
| --- | --- | --- |
| Public introduction | `/` | Visitors by default |
| Customer requests | `/account` | Signed-in app user |
| Customer profile | `/account/profile` | Shared SDK profile |
| Management workspace | `/admin` | `backoffice.access` plus module permissions |
| Owner building and agents | SDK controls in management | Explicit developer/agent grants and linked Cloudgate account |

The footer Cloudgate logo opens management sign-in. Visitors and ordinary customers
have no management bar. Both this starter and Business Workspace use
`@cloudgatedevs/cloudgate-client-react`; no additional SDK is needed. Customer App
and Website use the lightweight SDK and have no built-in management pages.

## Run and review

```sh
npm ci
npm run demo
```

Open `http://127.0.0.1:4183`. The banner switches between visitor, customer and
management views. This explicit loopback-only server ignores environment files,
uses temporary sample data and cannot contact a real tenant. Reloads keep the demo
identity; stopping the server discards requests. Its fake identity and endpoints
are not imported by the app or included in production builds.

For a connected app, copy `.env.example` to `.env`, configure the Cloudgate tenant,
app ID and public service URLs, then run `npm run dev`. Register the actual origin
and login return URLs. `npm run dev:sdk` uses the sibling `client-react` checkout;
normal dev/build use the installed npm package. Never put secrets in `VITE_` values.

Use `npm run build:dev` for sandbox and `npm run build` for production. Both emit
`dist/`; static hosting must fall back to `index.html` for `/account` and `/admin/*`.
The template manifest enables the public site by default. An operator app can use
the native `require_public_website_login` setting without granting management access.

## Connect your business workflows

Create or select real workflow actions first, then configure these optional paths:

- `VITE_BUSINESS_REQUESTS_LIST_ACTION`: GET returning `{ items: [...] }`.
- `VITE_BUSINESS_REQUESTS_CREATE_ACTION`: POST accepting `{ title, description }`
  and returning the confirmed request object.

Request objects contain `id`, `title`, `description`, `status` (`new`, `active`,
`complete`) and optional `customer`. Configure paths such as `/your-controller/list`
using the actual discovered action names. Gateway host and environment come from
the existing SDK configuration; do not include `/sbx` or `/prod` in action paths.
Both routes use the current user's bearer session. The backend must derive ownership
from that session, return only the customer's own records, independently authorize
staff access and validate mutations. Never accept a browser-supplied owner or role.
The starter's read-only management list needs no edit permission or mutation action.

Without bindings the app shows setup/empty states, disables submission and never
pretends to save data. Failed submissions retain entered details. After an uncertain
response, inspect existing requests before retrying. The demo fixtures are examples,
not production workflow definitions or permission enforcement for a real tenant.

## Inbox and optional Web Push

Signed-in customers open **Inbox** at `/account/notifications`. Staff can also use
**Notifications** at `/admin/notifications`. These views share the signed-in user's
inbox. A customer can read a message without gaining any management permissions.

Keep `notifications` in `VITE_BUSINESS_MODULES` to enable the inbox and opt-in controls.
The shared SDK supplies the root `/sw.js` worker and manages the subscription.
Configure Cloudgate Web Push for the tenant, environment and exact app hostname.
Keep the VAPID private key on the API server. Publish to HTTPS and open the app
directly in a supported browser. On iPhone or iPad, launch it from the Home Screen.

Choose **Turn on alerts** in the inbox and allow notifications. Send one sandbox
message to that account through a trusted Cloudgate workflow. The alert opens
the authenticated inbox and keeps message content private. **Turn off alerts**
or sign out to unsubscribe. Inbox access works independently of browser permission.

## Tailor the starter

App layout, typography, colours and transitions belong to `tailwind.config.js` and
`src/index.css`. Shared SDK controls keep their established appearance. The default
module set is people, media and notifications; set `VITE_BUSINESS_MODULES` to opt in
to analytics, logs, payments, messaging, branding, settings or wallet. Module flags
never grant permissions. Widget Library stays out of the menu; widgets remain usable.
Replace the small service-request example with your domain pages and workflows.

## Verification

`npm test` runs browser checks for visitor/customer/management boundaries, request
creation, search/filtering, error handling, dialog focus, reduced motion and mobile
overflow against the isolated review server. It never creates a live app or sends
payments/email. Set `PLAYWRIGHT_CHANNEL=chrome` to use installed Chrome, or install
Playwright Chromium first. A live hosted-login and real workflow check is still
required after connecting a tenant. Catalog images show sample UI, not a deployed app.
