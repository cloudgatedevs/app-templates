# sso-public design QA — 2026-12-03

**Final result: passed**

## Evidence and scope

- Source visual truth: `D:/repos/GitHub/app templates/design/clarity-reference.png` (1448 × 1086).
- Latest desktop screenshot: `C:/Users/Niel Olivier/.codex/visualizations/2026/12/03/01a239fd-361d-7a20-b81e-c5e00eb868cd/sso-qa/public-desktop-final.jpg`.
- Mobile screenshot: `C:/Users/Niel Olivier/.codex/visualizations/2026/12/03/01a239fd-361d-7a20-b81e-c5e00eb868cd/sso-qa/public-mobile.jpg`.
- Full comparison: `C:/Users/Niel Olivier/.codex/visualizations/2026/12/03/01a239fd-361d-7a20-b81e-c5e00eb868cd/sso-qa/public-comparison-final.jpg`.
- Focused card comparison: `C:/Users/Niel Olivier/.codex/visualizations/2026/12/03/01a239fd-361d-7a20-b81e-c5e00eb868cd/sso-qa/card-comparison.jpg`.
- Desktop CSS viewport: 1280 × 720; browser capture: 1265 × 712. Mobile CSS viewport: 390 × 844; capture: 375 × 812. Browser capture density was not overridden; comparison panels preserve aspect ratio and are normalized to fit the labelled canvas.
- State: setup required, signed out, setup disclosure collapsed and expanded. Public SSO additionally exercised ready, connecting, connected, refreshed, signed out and failure states in an isolated Chrome test with a simulated provider. Its signed-in evidence is `C:/Users/Niel Olivier/AppData/Local/Temp/cloudgate-sso-ui-kNAb58/signed-in-mobile.png`.
- This extends the approved Clarity visual language to SSO. The reference has no login screen: composition/content changes are intentional, and these comparisons assess shared typography, tokens and component quality rather than claiming a pixel-identical login mockup.

## Findings

No actionable P0/P1/P2 visual findings remain.

- Fonts/typography: local Manrope, clear heading hierarchy, restrained label weights, readable wrapping at 320/390 px. Long account names can wrap within the flex layout.
- Spacing/layout: aligned two-column desktop layout, 32 px card padding, single-column mobile layout, 44+ px primary controls, no horizontal overflow. Account JSON is collapsed and scrollable when expanded.
- Colors/tokens: white/charcoal/blue Clarity palette, thin neutral borders, soft elevation and semantic status badges. Disabled gray sign-in is intentional while credentials are absent; configured sign-in uses the blue primary action.
- Image/asset fidelity: supplied Cloudgate vector logo and favicon; unchanged Phosphor icons; local font and licenses. No invented brand assets or unrelated photography.
- Copy/content: browser and server session models are distinguished accurately. Setup instructions are behind a native disclosure. Current account information appears only after validated sign-in; no fabricated account is displayed in the live preview.
- Motion: 420 ms page entrance, 220 ms disclosure entrance and 200 ms control transitions; reduced-motion preference removes animation and transitions.

## Verification

- Browser checked setup layout, disabled login, native disclosure, mobile overflow and loaded brand/fonts/icons. Final browser console: no errors or warnings.
- Both production builds pass. Thirty-two protocol, presentation and catalog/server tests pass, including claim escaping, token non-disclosure, CSRF-bearing server forms, and private-file isolation.
- Public browser regression passes at 1440, 768, 390 and 320 px, including PKCE callback, signed ID token verification, UserInfo refresh, local logout, nonce rejection and access-failure recovery.
- Server session, secure cookie, transaction consumption, session rotation and CSRF validation are preserved. Server UI does not require executable browser scripts.
- Live tenant sign-in is not claimed; these previews remain intentionally unconfigured.

## Comparison history and checklist

1. Opened the original samples and approved Clarity board.
2. Implemented and compared full desktop/mobile screens plus the focused card region; no visual P0/P1/P2 mismatch was found.
3. Added long-name containment as defensive layout handling; rebuilt and captured the final desktop screen. No visual regressions.
4. Saved actual preview images and catalog metadata; remote preview URLs become available after these files are pushed.

Follow-up polish: none required for this scope.

final result: passed
