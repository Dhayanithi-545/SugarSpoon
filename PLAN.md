# Sugar Spoons: Plan

This file says what we are building, why, and what is done. Keep it updated so work can carry on if a session stops.

## The one-line idea
Scan a packet and see its sugar as teaspoons filling up. One look should explain it.

## Decisions (and why)

| Decision | Why |
|---|---|
| **Plain HTML, CSS and JavaScript, no build step.** | Runs from a fresh clone with any static server. Few files, easy to explain. |
| **Installable web app (PWA), hosted on GitHub Pages.** | Free, no install from a store, works on Android and iPhone. A service worker keeps it working offline. |
| **Data from Open Food Facts (OFF), read only, no key.** | Free, open (ODbL), and allows calls from the browser. It is the biggest open food database. |
| **1 spoon = 4 g of sugar, shown on every result.** | Matches NHS sugar cubes and the Harvard rule of thumb. It is easy to divide. A level teaspoon is about 4.2 g, so we say "about". |
| **Headline number is total sugar.** Added sugar is shown on its own line, or "unknown". | Labels always give total sugar, but added sugar is often missing. We never guess added sugar. |
| **Daily limit cites WHO (2015): ideally under 25 g, about 6 teaspoons, of free sugars.** | It is the most widely trusted source. The ICMR-NIN 2024 line (under 5% of energy) is shown as the Indian source. We say clearly that the limit is for free sugars and the label shows total sugar. |
| **Missing products: "Type it from the label".** The user types sugar per 100 g and pack size. It is saved **only on that phone** and marked "Typed by you, not checked". A button sends them to OFF to add it for everyone. | We can't run a shared database without a server and moderators. Keeping typed entries private means one person's mistake can't mislead others. OFF already has human moderation. |
| **Stopping wrong entries.** Typed values are checked (sugar per 100 g between 0 and 100, added sugar not above total, serving not above pack, barcode check digit valid). | Catches typing slips before they are saved. |
| **Barcode scanning uses the phone's built-in scanner when it has one, otherwise a small open-source scanner (`barcode-detector` 3.2.6, MIT) loads only when needed.** There is also "Scan from a photo". | Chrome on Android has a built-in scanner. iPhone Safari does not, so it needs the fallback. A photo works even when the live camera is hard to use. |
| **No AI, no accounts, no tracking, no ads.** | Matches the brief. Nothing leaves the phone except the barcode or search words sent to OFF. |
| **System fonts only.** | Fast, works offline, and sends no requests to font servers. |

## Improvements chosen (beyond the brief)
1. **Today's spoons:** tap "I had this" to add a serving or the whole pack to today's total, shown against the WHO 6-spoon line. This is the main reason to come back.
2. **Recent products and offline memory:** anything you looked up opens instantly, even with no internet.
3. **Drinks shown per bottle**, labelled in ml.
4. **"Guess first" game (optional switch):** guess the spoons before they are shown. It teaches and is fun to share.
5. **Fair compare:** compare two products per 100 g (fair) and per pack (what you actually eat).
6. **Rounding people can read:** "about 3 spoons" (to the nearest half spoon), with exact grams shown smaller.

Rejected for now (see RESEARCH.md for reasons): lower-sugar swaps, saving label photos, a separate kid mode, extra languages, and a shared product database.

## Files
- `index.html`: page structure
- `style.css`: look and feel
- `sugar.js`: sugar maths and data cleaning (pure functions, unit tested)
- `app.js`: screens, scanning, storage, share card
- `sw.js`: offline support
- `manifest.webmanifest`, `icon.svg`: install as an app
- `tests/`: unit tests and browser tests

## Steps
- [x] Research (RESEARCH.md)
- [x] Plan (this file)
- [ ] Core: look up by barcode or search, show spoons for serving and pack
- [ ] Scan with camera and from a photo
- [ ] Type from label (missing products), validation
- [ ] Compare two products
- [ ] Share card picture
- [ ] Today's spoons, recent list, guess-first game
- [ ] Offline (service worker), install
- [ ] Design polish, dark mode, small screens
- [ ] Tests: unit + browser (offline, not found, wrong input, small phone)
- [ ] README
- [ ] Live demo on GitHub Pages

## Next up
Core feature.
