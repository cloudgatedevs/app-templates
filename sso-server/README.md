# SSO Server Application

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
2. Create and enable a **Server application** partner. Approve `openid`, `email` and `profile`.
3. Register the exact HTTPS callback, e.g. `https://localhost:3000/callback` or your hosted preview origin plus `/callback`.
4. Configure `.env` with the tenancy-name issuer (`https://api.cloudgate.dev/idp-oidc/by-name/lakehouse`, replacing `lakehouse`) or exact numeric issuer, and that partner's client ID. Do not use the discovery URL as the issuer or add a trailing slash.
5. Set `OIDC_CLIENT_SECRET` to the one-time secret and `APP_ORIGIN` to the exact HTTPS origin (without `/callback`). Generate a random session signing secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and set `SESSION_SECRET`.
6. Restart. Tokens and credentials remain on the server; the browser receives an HTTP-only secure session cookie.

Client IDs now use the tenancy name, for example `idp-lakehouse-…`. Existing `idp-104-…` IDs remain supported. Copy the ID exactly; it stays unchanged after a tenant rename. Cloudgate validates tenant ownership internally, and tokens still use the immutable numeric issuer.

## Hosting

**This starter needs a persistent Node.js server. Cloudgate's static web-app Publish action cannot host it.** Use Cloudgate's workspace for development and deploy to a Node.js host for production. `npm run build` compiles Tailwind CSS and checks server syntax; it deliberately produces no static `dist` containing server code or credentials. Start the deployed app with `npm start`.

Terminate TLS directly using `TLS_CERT`/`TLS_KEY`, or place it behind a trusted HTTPS reverse proxy. Set `TRUST_PROXY_HOPS` only to the actual trusted hop count, ensure the proxy overwrites forwarding headers, and prevent direct untrusted access to the Node port. `APP_ORIGIN` must be the external HTTPS origin. The default MemoryStore is a single-process demonstration: replace it with a shared store such as Redis before production, and add appropriate session expiry/revalidation and rate limits.

**Validate current access** uses authenticated introspection. Signing out clears this application's session only.

## Identity and validation

Identify accounts using `(iss, sub)`, never just email or an identity number. Both tenant SSO and this partner must be enabled; the client belongs only to its registered tenant. Cloudgate handles login/MFA and may reuse an existing IdpUser browser session. No refresh tokens are requested; sign in again when tokens expire.

Disabling a tenant/partner or rotating its secret invalidates Cloudgate grants, but an independent partner session must also expire or revalidate. Keep authorization codes, tokens and credentials out of server/proxy logs.

Run `npm test` for protocol checks using a simulated provider with real RSA signatures. Live acceptance requires your own registration: check sign-in, session reuse, wrong-tenant rejection, disabled-partner rejection, and local sign-out. Credentials and certificates are excluded from Git. No live demo deployment is claimed in the catalog.

## Design and customization

This starter uses the Clarity design shared with the Website and Customer App templates: local Manrope typography, Cloudgate branding, Phosphor icons, and Tailwind CSS. Edit `tailwind.config.js` for colors/fonts, `style.css` for layout and motion, and `ui.mjs` for presentation. Page and disclosure transitions respect reduced-motion preferences. Setup, connecting, signed-in, validation, and recovery states use the same interface. Account details are collapsed by default and never include tokens.

Run `npm run build:css` after styling changes (`npm run dev` also runs it). The compiled `public/styles.css` is included so `npm start` works with production-only dependencies; regenerate it before committing style changes. The server uses a same-origin asset policy and needs no browser JavaScript.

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
