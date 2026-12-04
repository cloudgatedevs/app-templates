# SSO Public Application

A self-contained tenant-specific Cloudgate OIDC integration starter. Uses authorization code + S256 PKCE, state, nonce, signed ID-token verification and UserInfo subject matching. There is no automatic partner registration or tenant enablement.

## Start

Use Node.js 24 or later. From this folder:

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

The app opens on port 3000 with sign-in disabled until configured. Cloudgate's hosted development preview can proxy that port over HTTPS. For direct local sign-in, set `TLS_CERT` and `TLS_KEY` to trusted localhost PEM files and open `https://localhost:3000`. Setup-only HTTP previews do not authenticate users.

## Connect your tenant

1. Open the intended tenant's **SSO Setup** and enable SSO.
2. Create and enable a **Public application** partner. Approve `openid`, `email` and `profile`.
3. Register the exact HTTPS callback, e.g. `https://localhost:3000/callback` or your hosted preview origin plus `/callback`.
4. Configure `.env` with the tenancy-name issuer (`https://api.cloudgate.dev/idp-oidc/by-name/lakehouse`, replacing `lakehouse`) or exact numeric issuer, and that partner's client ID. Do not use the discovery URL as the issuer or add a trailing slash.
5. Set `VITE_CALLBACK_URL` to the exact registered HTTPS callback. Restart the dev server, or rebuild after changing configuration.

Client IDs now use the tenancy name, for example `idp-lakehouse-…`. Existing `idp-104-…` IDs remain supported. Copy the ID exactly; it stays unchanged after a tenant rename. Cloudgate validates tenant ownership internally, and tokens still use the immutable numeric issuer.

## Hosting

Run `npm run build` to produce `dist`, which can be published to Cloudgate static hosting. Configure public values before building. Serve `/callback` through the SPA `index.html` fallback. All `VITE_` values are public: **never add a client secret**. Use an appropriate Content Security Policy on your production host.

The Cloudgate API must allow cross-origin reads of discovery/JWKS, and token/UserInfo access from this enabled public partner's registered origin. The API CORS change in the accompanying samples must be deployed first.

Tokens stay in JavaScript memory. sessionStorage contains only the temporary PKCE transaction, removed on return. Refreshing the page clears tokens. **Refresh user information** calls UserInfo and checks the subject. Signing out clears only this app's state.

## Identity and validation

Identify accounts using `(iss, sub)`, never just email or an identity number. Both tenant SSO and this partner must be enabled; the client belongs only to its registered tenant. Cloudgate handles login/MFA and may reuse an existing IdpUser browser session. No refresh tokens are requested; sign in again when tokens expire.

Disabling a tenant/partner or rotating its secret invalidates Cloudgate grants, but an independent partner session must also expire or revalidate. Keep authorization codes, tokens and credentials out of server/proxy logs.

Run `npm test` for protocol checks using a simulated provider with real RSA signatures. Live acceptance requires your own registration: check sign-in, session reuse, wrong-tenant rejection, disabled-partner rejection, and local sign-out. Credentials and certificates are excluded from Git. No live demo deployment is claimed in the catalog.

## Design and customization

This starter uses the Clarity design shared with the Website and Customer App templates: local Manrope typography, Cloudgate branding, Phosphor icons, and Tailwind CSS. Edit `tailwind.config.js` for colors/fonts, `style.css` for layout and motion, and `ui.mjs` for presentation. Page and disclosure transitions respect reduced-motion preferences. Setup, connecting, signed-in, validation, and recovery states use the same interface. Account details are collapsed by default and never include tokens.

Vite compiles Tailwind during development and production builds. `npm test` covers protocol validation plus presentation safety and recovery states.

Run `npm run test:browser` for the end-to-end browser flow against a simulated HTTPS provider (no real account). Install a Playwright browser first, or use `$env:PLAYWRIGHT_CHANNEL='chrome'` with an existing Chrome installation.

## Configure by tenancy name

After deploying tenancy-name discovery support, you can set `OIDC_ISSUER` (server)
or `VITE_OIDC_ISSUER` (public) to `https://api.cloudgate.dev/idp-oidc/by-name/lakehouse`.
Replace `lakehouse` with the exact tenancy name. No numeric tenant ID is needed in
this configuration. Client IDs and secrets remain unchanged.

SSO Setup supplies the name-based discovery URL:
`https://api.cloudgate.dev/idp-oidc/by-name/lakehouse/.well-known/openid-configuration`.
This is a discovery alias, not a new token issuer. These samples resolve its `issuer`,
check the same API origin and the client's tenant, then run normal OIDC discovery
and issuer validation against that canonical issuer. Other OIDC clients should use
the returned canonical `issuer`; do not disable their issuer validation to use an alias.
Tokens, account identifiers and protocol endpoints keep their stable numeric issuer.

Unknown, inactive or SSO-disabled tenants cannot resolve by name. A tenancy rename
requires updating name-based configuration; existing numeric issuer configuration
continues working. If a name is reassigned to another tenant, the old client's tenant
check fails. Name resolution does not grant partner access or bypass authentication.

The API change must be deployed before switching a local app that points at the live
API to the name-based URL. Existing local `.env` files are left intact for this reason.
