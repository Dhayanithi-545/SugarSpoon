# Sugar Spoons: Plan

This file says what we are building, why, and what is done. Keep it updated so work can carry on if a session stops.

## The one-line idea
Scan a packet and see its sugar as teaspoons filling up. One look should explain it.

## Decisions (and why)

| Decision | Why |
|---|---|
| **React 19 + TypeScript + Vite** (changed from plain HTML after the owner asked for a production-grade app). | Typed code, components that scale as features grow, fast builds. The sugar maths stays a pure TypeScript module with unit tests. |
| **Dexie (IndexedDB) for saved products, the Today log, your typed entries and settings**, with a memory fallback. | More room and more reliable than localStorage; the app still works if storage is blocked. |
| **vite-plugin-pwa (Workbox) for offline and install.** | Precaches the app; caches the fallback scanner and Open Food Facts photos at runtime. The OFF API itself is not cached by the service worker — the app keeps its own copy of each product. |
| **Vitest for unit tests, Playwright for browser tests** (with labelled test data, never real data). | Checks the maths and every main flow, including offline and a 320 px phone. |
| **GitHub Actions builds, tests and deploys to GitHub Pages** (`base: /SugarSpoon/`). | Every push to main goes live after tests pass. |
| **Installable web app (PWA), hosted on GitHub Pages.** | Free, no install from a store, works on Android and iPhone. |
| **Data from Open Food Facts (OFF), read only, no key.** | Free, open (ODbL), and allows calls from the browser. It is the biggest open food database. |
| **1 spoon = 4 g of sugar, shown on every result.** | Matches NHS sugar cubes and the Harvard rule of thumb. It is easy to divide. A level teaspoon is about 4.2 g, so we say "about". |
| **Headline number is total sugar.** Added sugar is shown on its own line, or "unknown". | Labels always give total sugar, but added sugar is often missing. We never guess added sugar. |
| **Daily limit cites WHO (2015): ideally under 25 g, about 6 teaspoons, of free sugars.** | It is the most widely trusted source. The ICMR-NIN 2024 line (under 5% of energy) is shown as the Indian source. We say clearly that the limit is for free sugars and the label shows total sugar. |
| **Missing products: "Type it from the label".** The user types sugar per 100 g and pack size. It is saved **only on that phone** and marked "Typed by you, not checked". A button sends them to OFF to add it for everyone. | We can't run a shared database without a server and moderators. Keeping typed entries private means one person's mistake can't mislead others. OFF already has human moderation. |
| **Stopping wrong entries.** Typed values are checked (sugar per 100 g between 0 and 100, added sugar not above total, serving not above pack, barcode check digit valid). | Catches typing slips before they are saved. |
| **Barcode scanning uses the phone's built-in scanner when it has one, otherwise a small open-source scanner (`barcode-detector` 3.2.6 + zxing-wasm, MIT, served from our own site) loads only when needed.** There is also "Scan from a photo". Torch button and a buzz on success where supported. | Chrome on Android has a built-in scanner. iPhone Safari does not, so it needs the fallback. A photo works even when the live camera is hard to use. |
| **No accounts, no tracking, no ads. AI only for one optional button: "Read the label with a photo"** (owner request; Supabase Edge Function + Groq vision). | Typing numbers from a label is the slowest step for missing products. The reader only prefills the form: every value is marked "Read by AI — please check", impossible values are dropped, the person must confirm, and the entry stays private and "not checked". Hidden if not configured or if it fails. Optional "Use my own Groq key" in About (kept on this phone only) calls Groq directly (`qwen/qwen3.8-27b`). Shared Supabase project: no tables for this app (future ones use `ss_`). |
| **Self-hosted Fredoka + Nunito, no font CDN.** | Rounded, soft and very legible for kids and grandparents ("feels like sugar" refinement). About 49 KB, precached by the service worker, so it works offline and sends no requests to font servers. |
| **Show the OFF front photo (CC BY-SA, credited) and Nutri-Score / NOVA when OFF has them**, labelled as OFF data. | Lets people check it's the right pack; extra context from the same open source. Not drawn on the share card. |

## Improvements chosen (beyond the brief)
1. **Today's spoons:** tap "I had this" to add a serving or the whole pack to today's total, shown against the WHO 6-spoon line. This is the main reason to come back.
2. **Recent products and offline memory:** anything you looked up opens instantly, even with no internet.
3. **Drinks shown per bottle**, labelled in ml.
4. **"Guess first" game (optional switch):** guess the spoons before they are shown. It teaches and is fun to share.
5. **Fair compare:** compare two products per 100 g (fair) and per pack (what you actually eat).
6. **Rounding people can read:** "about 3 spoons" (to the nearest half spoon), with exact grams shown smaller.

Rejected for now (see RESEARCH.md for reasons): lower-sugar swaps, saving label photos, a separate kid mode, extra languages, and a shared product database.

## Files
- `index.html`: page shell (Vite entry)
- `src/sugar.ts`: sugar maths and data cleaning (pure functions, unit tested)
- `src/off.ts`: Open Food Facts lookups, search and the cache-first lookup flow
- `src/db.ts`: saved data on the phone (Dexie / IndexedDB, memory fallback)
- `src/scan.ts`, `src/zxing.ts`: barcode reading (built-in or fallback)
- `src/labelRead.ts` (pure, unit tested), `src/labelReader.ts`, `src/components/LabelPhoto.tsx`: read the label with a photo
- `src/share.ts`: the share picture (canvas)
- `src/App.tsx`, `src/hooks.tsx`, `src/screens/*`, `src/components/*`: screens and parts
- `src/styles.css`, `src/tokens.css`, `src/base.css`: look and feel (Hallmark Halftone theme; every colour and font is a token)
- `public/`: icons
- `vite.config.ts`: build, PWA (manifest + service worker), CSP
- `tests/unit/`: Vitest; `tests/e2e/`: Playwright with labelled test data
- `.github/workflows/deploy.yml`: test, build and deploy to GitHub Pages

## Steps
- [x] Research (RESEARCH.md)
- [x] Plan (this file)
- [x] Core: look up by barcode or search, show spoons for serving and pack
- [x] Scan with camera and from a photo
- [x] Type from label (missing products), validation
- [x] Compare two products
- [x] Share card picture
- [x] Today's spoons, recent list, guess-first game
- [x] Offline (service worker), install
- [x] Design polish, dark mode, small screens
- [x] Tests: unit + browser (offline, not found, wrong input, small phone)
- [x] README
- [x] Move to React + TypeScript + Vite, Dexie, Workbox, GitHub Actions
- [x] Read the label with a photo (AI prefill, must confirm)
- [x] Optional own Groq key, kept on this phone only
- [x] Hallmark redesign (Halftone), phone-first and responsive
- [x] "Feels like sugar" refinement: realistic spoons, sugar pour, rounded type
- [x] Live demo on GitHub Pages: https://dhayanithi-545.github.io/SugarSpoon/

## Design: Hallmark redesign (Dec 2026)

The owner asked for a full Hallmark `redesign` (app scope). Content, routes, data flow and every test hook were kept; the system and the composition changed.

**Hallmark · v2.0.0**

- **Redesign** · full · app scope · 7 screens (#/, #/p/{code}, #/scan, #/add, #/compare, #/today, #/about)
- **Before** · Floor 80 FAIL · Reflex 72 · warm but generic: rounded cards with soft shadows, literal colours and pure white, tracked-caps labels, `overflow-x: hidden`, height/top animations, dashes and middle-dot meta in copy; the spoon tray and the 10-second read were right and stay
- **Keeps** · every link (33/33), field (9/9), handler (38/38) and figure (14/14) · all copy except the lines below · the spoon drawing and the pour · dark mode · live Open Food Facts data
- **Files** · edit: src/styles.css, src/App.tsx, src/screens/*.tsx, src/components/Search.tsx, src/components/GroqKey.tsx, src/share.ts, src/main.tsx, index.html, vite.config.ts, public/icon.* · create: src/tokens.css, src/base.css, .hallmark/preflight.json · delete: none
- **Theme** · Halftone, dealt 2/3 (cream stock, brown-black ink, one vermilion spot, Ultra over Chivo, 3px ink rules and square wells) · picked over Hum (too childish) and Sticker (too loud) because its world is "read the back of the pack" · fonts self-hosted (@fontsource, latin, ~61 KB, precached) so it stays offline-first with a `'self'` CSP
- **Screen** · a top bar with the wordmark and two links; phone-first single column, capped at 72rem with two columns from 60rem (home: scan on the left, search/today/recent on the right; result: spoons left, actions right, sticky) · states: loading (skeletons in the shape of the wells), empty, error, offline, full
- **Signature** · the spoon well: white sugar poured into steel spoons in an ink well, with "About **3** spoons" in Ultra and the number printed in the spot, read like the back of a pack
- **Material** · real: the app's own screens, live OFF products and photos (credited), WHO and ICMR-NIN citations · absent: logos, testimonials, usage numbers (none invented)
- **Responsive** · checked at 320, 375 and 390 px (e2e: no sideways scroll on every screen at 320x568), 1280/1440/1920 desktop; safe-area insets on the bar, toast and scanner; scanner full screen at every size with a landscape-phone layout
- **Reworded for copy gates** · "One serving · 15 g" to "One serving" + "15 g" (63) · "Typed by you — not checked" to "Typed by you, not checked" (19) · "Read by AI — please check" to "Read by AI: please check" (19) · "Groq API key — kept on this phone only" to "Groq API key, kept on this phone only" (19) · "You guessed 2 — it's 3" to "You guessed 2, and it’s 3" (19) · "Add it to Open Food Facts so everyone gets it (needs a free account)" to "Add it to Open Food Facts" + note "So everyone gets it. Needs a free account." (49a) · straight quotes to typographic (F1)
- **Sweep** · sloplint `--genre playful --scope app --render --kept`: before 80 FAIL / 72 REFLEX, after **0 FAIL · 0 REFLEX** · 1 waived (28b: the scanner video is the live camera) · 39b waived on the record (the 52px primary per screen, for kids and grandparents) · WARNs dismissed: 49 (long OFF text links wrap by design), F4 (one filled vermilion primary per screen; ink buttons are secondary, light/round buttons live only on the camera overlay) · finish-review: subagent, fix, 6 findings, 6 resolved (thin empty Today at desktop, Today row affordance, one colour per head on Compare, toast covering the figure, photo credit wrap, a wrapping button label)

## Design: "feels like sugar" refinement (Dec 2026)

The owner kept the colours (cream, ink, tomato) and asked for a page that feels like sugar while staying neat and uncluttered.

**Research takeaways**
1. Premium sugar packaging wins on restraint: flat colour, one confident type voice, no clutter. A Portuguese sugar redesign used "strong, flat colours and new typography" to stand out from bland rivals. ([RAR sugar, Volta](https://packagingoftheworld.com/2020/01/rar-sugar.html), [Pâtissière, The Dieline](https://thedieline.com/ptissire-is-luxury-sugar-for-the-aspiring-bake-show-winner/))
2. Patisserie sites use generous whitespace, soft rounded shapes and the product itself as the hero image. For us the hero is the spoon. ([Webflow bakery sites](https://webflow.com/blog/bakery-websites), [HubSpot bakery sites](https://blog.hubspot.com/website/bakery-websites))
3. For children and grandparents, rounded faces with even strokes stay legible: Fredoka for display, Nunito for body text (both SIL OFL). ([Fredoka](https://fonts.google.com/specimen/Fredoka/about), [kids fonts round-up](https://madegooddesigns.com/best-fonts-for-kids/))
4. The NHS Food Scanner keeps one sugar unit (a 4 g cube) and brings sugar "to life" in 3D for kids. A realistic spoon and pour follow the same idea. ([NHS Food Scanner](https://www.nhs.uk/healthier-families/food-facts/nhs-food-scanner-app/), [2025 pilot study](https://eprints.whiterose.ac.uk/id/eprint/228865/1/s12889-025-23400-0.pdf))
5. Granulated sugar up close is small faceted crystals with a few bright glints, so the texture is fine facets, and the sparkle is used sparingly (three glints per full spoon).

**Hallmark · v2.0.0 (refinement)**

- **Redesign** · restyle of the Halftone build by request: palette kept exactly; type, surfaces, spoon art and motion changed; routes, copy and wiring kept
- **Type** · Fredoka 600 (display) over Nunito 400/700 (body), self-hosted latin woff2, 49 KB total, precached for offline
- **Surfaces** · space instead of 3px rules; hairlines only between list groups; soft 20px wells and 14px controls; one soft shadow on photos
- **Signature** · real steel teaspoons in a dark, softly lit well: steel gradients, a specular rim and handle highlight, a soft shadow, an egg-shaped bowl with depth; granulated sugar as a domed heap with two layers of crystal facets, an ivory edge and three glints when full
- **Motion** · `src/pour.ts`: one canvas per tray, grains fall into each spoon (at most 160, or 60 on phones with 4 cores or less or 2 GB memory, halved again if frames run slow), the heap rises (transform), then a glint (opacity), staggered so the whole pour ends in about 2 s; it runs only on screen (IntersectionObserver, paused when scrolled away), a tray that is off screen at load shows its result at once, and reduced motion shows the final state instantly
- **Share card** · same realistic spoon drawn on the canvas, Fredoka and Nunito
- **Sweep** · sloplint `--genre playful --scope app --render --kept`: **0 FAIL · 0 REFLEX** · 1 waived (28b, the live camera has no poster) · kept: links 33/33, fields 9/9, handlers 38/38, figures 14/14 · fixed F19 (three weights only: 400, 600, 700) · WARNs dismissed: 49 (OFF text links wrap by design), F4 (one filled tomato primary per screen; ink buttons are secondary; light/round buttons are camera-only), kept-headings (reworded on the record for gate 63)

## Next up
v1 is done and live. Next: test on real phones (older iPhones, low-end Android), Hindi labels, and in-app adding to Open Food Facts with the user's own login.
