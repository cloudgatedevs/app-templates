# Clarity design QA

**Findings**

No actionable P0, P1 or P2 findings remain. The final comparison was made from the saved source and browser captures together, not from code alone.

**Source and evidence**

- Source visual truth: ../design/clarity-reference.png (1448 × 1086), the first displayed Clarity concept selected by the user.
- Local implementation: http://127.0.0.1:4178/.
- Browser screenshot: C:/Users/Niel Olivier/.codex/visualizations/2026/12/03/01a239fd-361d-7a20-b81e-c5e00eb868cd/clarity-qa/customer-final.jpg.
- Full-view comparison: C:/Users/Niel Olivier/.codex/visualizations/2026/12/03/01a239fd-361d-7a20-b81e-c5e00eb868cd/clarity-qa/customer-comparison-final.jpg.
- Focused contact-dialog comparison: C:/Users/Niel Olivier/.codex/visualizations/2026/12/03/01a239fd-361d-7a20-b81e-c5e00eb868cd/clarity-qa/dialog-comparison-final.jpg.
- Customer desktop extension: C:/Users/Niel Olivier/.codex/visualizations/2026/12/03/01a239fd-361d-7a20-b81e-c5e00eb868cd/clarity-qa/customer-desktop-final.jpg.
- Initial comparison: C:/Users/Niel Olivier/.codex/visualizations/2026/12/03/01a239fd-361d-7a20-b81e-c5e00eb868cd/clarity-qa/customer-comparison-initial.jpg.
- State: public visitor, home screen, light theme, settled animation; no owner toolbar. Contact dialog captured separately in its open state.

**Viewport and normalization**

The source Customer App region is 381 × 917 pixels. The browser CSS viewport was 390 × 920. Its capture returned 375 × 885 pixels; it was proportionally resized to 381 × 899 for comparison. The remaining height difference is reported rather than stretching either image. Browser captures exclude the conceptual board frame. The desktop extension was also inspected at 1440 × 1000.

No deviceScaleFactor override was applied. The browser's capture scaling and scrollbar treatment were normalized by width while preserving aspect ratio. Responsive regression checks additionally covered 320 × 740, 390 × 844, 768 × 1000 and 1440 × 1000.

**Required fidelity surfaces**

- Fonts and typography: self-hosted Manrope matches the selected sans-serif direction. Two-line hero wrapping, headline weight, small labels and recommendation titles were inspected. The Website headline scale and Customer App recommendation text were corrected in the second pass.
- Spacing and layout: the split Website hero, centered client strip, two-column work grid, mobile discovery flow, image card, recommendation rows and fixed customer navigation reproduce the selected structure. Header/hero height and mobile discovery gaps were tightened after comparison. No horizontal overflow at tested sizes.
- Colors and tokens: white canvas, charcoal text, restrained blue actions, neutral separators and stronger input boundaries live in Tailwind config. Input borders were strengthened after comparison. SDK surfaces retain their own styling.
- Image quality: all Clarity photography and the fictional demo portrait are real generated WebP assets, locally bundled. Subjects, light, crop and sharpness were inspected. Variations in the exact photographic scene are expected from regenerating the concept assets. Icons use the Phosphor library rather than handcrafted drawings.
- Copy and content: primary headings, descriptions, navigation and contact fields match the selected concept. Added sections and states use the same design. Sample content is identified; the contact form never claims delivery without a configured successful action.

**Comparison and correction history**

1. Initial combined comparisons found P2 drift in Website headline scale/header rhythm, Customer App recommendation sizing/discovery spacing, and input-border strength. The first report was blocked.
2. Corrected Tailwind theme/input tokens, Website header and hero proportions, and Customer App mobile gaps/type sizes.
3. Regression testing found a P1 interaction issue: public customer navigation could intercept the SDK chat Send button. Lowered its stacking order and reserved the SDK dock height. The full owner chat/build flow now passes.
4. Fixed a React 18 fetch-priority attribute warning and ensured opening contact from the mobile menu restores focus to the visible menu trigger.
5. Recaptured both public interfaces and the contact dialog, compared them together with the source, and reran both Chrome regression suites. Final screenshots above show the corrections.

**Interaction and accessibility checks**

Passed: page navigation and entry/exit transitions; Website mobile menu; project/detail dialogs; Escape and close-button exit animations; focus containment/return; background scroll lock; reduced-motion preference; search, category filters and empty results; saved-item persistence and removal; customer Profile; PWA offline fallback.

Both templates also passed intercepted-API Chrome checks for anonymous/customer/owner access, hosted-login return, account linking, agent chat, Metrics QR, builder open/minimize and sign-out. Customer navigation is above the owner dock and below SDK overlays. These tests use isolated temporary build/environment folders and do not write live tenant data.

Fresh post-fix browser console check: no warnings or errors. Production builds passed.

**Favicon verification**

All five template folders use identical Cloudgate PNG favicon bytes. Website, Customer App and Business Workspace live preview URLs served the correct image. The SSO server favicon route and same-origin image CSP were checked. Customer PWA install icons use the existing Cloudgate assets.

**Expected adaptations and follow-up polish**

- The conceptual presentation frame is omitted from the actual responsive viewport.
- The working contact dialog is taller than the miniature board example, with usable input/button sizes, validation space and a comfortable textarea. Mobile controls use 44px buttons and 16px input text.
- The Customer App gains a responsive desktop arrangement and functional Saved/Profile states; no administrative pages were added.
- A real contact endpoint and production experience content remain application configuration, outside the visual template change.
- No blocking polish remains.

**Implementation checklist**

- [x] Source-to-implementation visual comparison.
- [x] Final responsive captures and interaction checks.
- [x] Reduced-motion and keyboard behavior.
- [x] Owner SDK regression checks.
- [x] Builds, favicon verification and diff whitespace check.

final result: passed


## Cloudgate access addition � 2026-12-03

Source remains `D:/repos/GitHub/app templates/design/clarity-reference.png`. The Cloudgate launcher is an explicitly requested addition to that design. Shared font, white surface, neutral border, official logo and focus treatment were checked.

Initial evidence: `C:/Users/Niel Olivier/.codex/visualizations/2026/12/03/01a239fd-361d-7a20-b81e-c5e00eb868cd/sso-qa/customer-launcher-mobile.jpg`. [P2] The wide logo-and-label button covered part of the experience row. Fixed by using a 44 � 44 px logo button with an accessible name and title. Final evidence: `C:/Users/Niel Olivier/.codex/visualizations/2026/12/03/01a239fd-361d-7a20-b81e-c5e00eb868cd/sso-qa/customer-launcher-final.jpg`; combined source/initial/final comparison: `C:/Users/Niel Olivier/.codex/visualizations/2026/12/03/01a239fd-361d-7a20-b81e-c5e00eb868cd/sso-qa/launcher-comparison-final.jpg`. CSS viewport 390 � 844; capture 375 � 812. Reference crop 382 � 916 and captures are shown at a common width with aspect ratio preserved; reference viewport height/content differs, so only this scoped launcher and shared styling were judged. The final button no longer covers row text or save actions. It sits 25 px above navigation, with no horizontal overflow. Floating over a small part of scrolling imagery is an accepted property of the requested floating control.

Browser clicks reach the existing owner sign-in page. Both template regression suites verify anonymous/customer/owner behavior, the logo, responsive navigation separation, owner return, account linking, agents, QR and the builder. No SDK release or permission change is needed. Current production builds pass. Final browser console: no errors or warnings.

final result: passed
