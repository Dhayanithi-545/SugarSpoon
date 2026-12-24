# Sugar Spoons

**Scan a packet and see its sugar as teaspoons filling up.**

Live demo: https://dhayanithi-545.github.io/SugarSpoon/

![Sugar Spoons icon](public/icon-192.png)

## The problem

Labels say "Sugars 25.5 g per 100 g". Most people (and almost every child) can't picture that. Teaspoons are easy to
picture. A 45 g pack of biscuits with "about 3 spoons" of sugar is something anyone understands in a few seconds.

Existing scanner apps give a health score or a long list of numbers, often need an account, and many Indian products
are missing. Sugar Spoons does one job: show the sugar as spoons, clearly, for free, with no account.

## What it does

- **Scan a barcode** with the camera (full-screen viewfinder, torch button where the phone supports it, a little buzz
  when it finds the code), or **scan from a photo**, or **type a name or the barcode number**.
- **See the sugar as spoons** for one serving and for the whole pack (or whole bottle for drinks, in ml). The spoons
  fill up with a pouring animation. Big words say "About 3 spoons", with the exact grams beside it.
  The key "1 spoon = 4 g of sugar" is always on screen.
- **Total and added sugar** are kept apart. Added sugar is shown only when the label gives it; otherwise "unknown".
- **For scale:** the WHO 6-spoon line, with the source.
- **Open Food Facts extras:** the product's front photo (with credit) and Nutri-Score / NOVA when Open Food Facts has
  them, clearly labelled as their data.
- **"I had this"** adds a serving or the whole pack to **Today's spoons**, drawn against the WHO 6-spoon line, with the
  last 7 days as bars. The day resets at local midnight.
- **Compare** two products, per 100 g (fair) and per pack (what you actually eat), with a plain sentence like
  "A has about twice the sugar of B per 100 g".
- **Share picture:** a 1080×1350 PNG card with spoons, the numbers, the data credit and the app address.
- **Read the label with a photo** (for products Open Food Facts doesn't have): photograph the nutrition table and the
  form fills itself in. Every number the reader found is marked **"Read by AI — please check"**, and you must tick
  "I checked these numbers against the label" before saving. The saved entry is still "Typed by you — not checked"
  and stays on your phone.
- **Guess first game** (switch on Home or About): guess the spoons before they are shown.
- **Works offline** and **installs** like an app (PWA). Anything you've looked at opens without internet.
- Realistic steel teaspoons with granulated sugar that pours in (light on cheap phones, still for people who turn motion
  off), in a warm cream, ink and tomato look with soft rounded type. Phone-first, from a 320 px phone to a wide desktop.
- Light and dark mode, big touch targets, works on a 320 px wide phone, screen-reader labels on every picture,
  and less motion when the phone asks for it.

## Run it from a fresh clone

You need Node.js 20 or newer.

```bash
git clone https://github.com/Dhayanithi-545/SugarSpoon.git
cd SugarSpoon
npm install
npm run dev        # open the address it prints (http://localhost:5173/SugarSpoon/)
```

Build the production site into `dist/` and preview it:

```bash
npm run build
npm run preview    # http://localhost:4173/SugarSpoon/
```

The `dist/` folder is a plain static site; any static host works. The camera needs **https** or **localhost**.

## Test it

```bash
npm test                         # unit tests (Vitest): barcode check digits, sizes, sugar sums, words, form checks,
                                 # cleaning the label reader's answer
npm run test:e2e                 # browser tests (Playwright) against the production build
PW_CHANNEL=msedge npm run test:e2e   # use an installed Edge (or "chrome") if Playwright's Chromium isn't installed
```

The browser tests never touch the real Open Food Facts: every call is answered with clearly labelled **test data** in
`tests/e2e/fixtures.ts`. They cover: barcode lookup words and spoons, search, not found → type from label → saved
with a badge, wrong barcode numbers, offline (saved product shows; new one explains), compare, today's log, the guess
game, the share picture, reading a label photo (prefill, marks, confirm, failure, unreadable photo and your own Groq key —
with mocked readers), no sideways scrolling at 320×568 on every screen, and opening/closing the scanner.

Every push to `main` runs the unit tests and the build on GitHub Actions and deploys to GitHub Pages
(`.github/workflows/deploy.yml`).

## How it handles missing and wrong products

Open Food Facts is the source of truth. Many Indian products are still missing from it, so:

- **Not found:** the app says so plainly and offers three ways forward:
  1. **Type it from the label** — or **read the label with a photo**, which fills the form for you to check. Enter the sugar per 100 g (or 100 ml), and optionally added sugar, serving size and
     pack size. It is saved **only on this phone**, always marked **"Typed by you — not checked"**, and can't be
     turned into a share picture. Keeping it private means one typing mistake can't mislead anyone else.
  2. **Add it to Open Food Facts** (needs a free account there), so everyone gets it. Their volunteers and moderators
     check changes.
  3. **Search by name**, in case the barcode is different.
- **Checks on typed numbers:** sugar must be 0–100 per 100, added sugar can't be more than total sugar, the serving
  can't be bigger than the pack, and a barcode must have 8, 12, 13 or 14 digits with a correct check digit.
- **Checks on Open Food Facts data:** impossible values (for example more than 100 g sugar in 100 g) are not shown.
  Added sugar that is more than total sugar is treated as unknown. Missing serving or pack sizes are never guessed —
  that card says "Serving size not given". Some products only have values "as prepared" (for example instant noodles);
  the app shows the serving and says "Values are for the food as prepared", and doesn't work out a pack total.
- **"Wrong? Fix it on Open Food Facts"** links to the product page there.

## Read the label with a photo (how it works)

1. The photo is shrunk and compressed on the phone to a JPEG of at most 1.5 MB.
2. It is sent as `{ "image": "data:image/jpeg;base64,..." }` to a small server function,
   `${VITE_SUPABASE_URL}/functions/v1/sugar-label` (a Supabase Edge Function that uses a vision model on Groq), with the
   public *publishable* key in the `apikey` header (and as the `Authorization` bearer).
3. It answers `{ ok: true, data: { sugars_per_100, added_sugars_per_100, unit, serving_size, pack_size, product_name,
   confidence, notes }, meta: { ai_generated, provider, model, cached, request_id } }`, with `null` for anything it
   couldn't read. Errors come back as `{ ok: false, error: { code, message } }` with a 4xx or 5xx status. Too many reads
   (429) shows "try again in a minute" and keeps the button; only a network error, 404 or 5xx hides it for the visit.
4. The app checks every value (sugar 0–100, added not above total, serving not above pack) and drops anything impossible.
   It only **prefills** the form; nothing is saved until you check the numbers and confirm.

**Use my own Groq key (optional, in About).** Anyone can paste their own free Groq API key. It is stored only in this
browser (IndexedDB) and sent only to Groq. The app then calls Groq's OpenAI-compatible chat API directly
(`https://api.groq.com/openai/v1/chat/completions`, model `qwen/qwen3.8-27b`, the vision model listed in Groq's docs in
December 2026; Llama 4 Scout was deprecated in July 2026) with the same JSON answer shape. It is used when the app has
no reader set up, or if the app's reader fails.

The Supabase project is shared with the owner's other apps. Sugar Spoons only calls the `sugar-label` function and has
no tables (any future tables will use the `ss_` prefix).

The app's own reader button only appears when the site was built with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (set as
GitHub Actions secrets; for local use put them in a `.env.local` file). If the reader fails once, the button hides
for that visit and a friendly message asks you to type the numbers. AI can misread labels, which is why its numbers
are always marked and must be confirmed.

## Total sugar vs added sugar

Labels always show **total sugar**. That includes sugar naturally in milk and fruit. **Added sugar** is sugar the maker
puts in. The WHO limit is about **free** sugars (added sugar plus honey, syrups and fruit juice). Because most labels
only give total sugar, the app never says "% of your limit". It shows the spoons, and the 6-spoon line only for scale.

## Why 1 spoon = 4 g

A level teaspoon of sugar is about 4.2 g. Nutrition labels, the NHS Food Scanner and the Harvard Nutrition Source use
4 g. It is easy to divide, so the app always says "about".

## Sources

- WHO (2015): free sugars "less than 10% of total energy intake" and "a further reduction to below 5% or roughly
  25 grams (6 teaspoons) per day" —
  https://www.who.int/news/item/04-03-2015-who-calls-on-countries-to-reduce-sugars-intake-among-adults-and-children
- ICMR-NIN Dietary Guidelines for Indians (2024): "Sugar should be less than 5% of the total energy per day for
  adults." — https://nin.res.in/downloads/DGI_Booklet_English_CMYK.pdf
- Grams to teaspoons: https://www.canr.msu.edu/news/how_to_convert_grams_of_sugars_into_teaspoons ,
  https://nutritionsource.hsph.harvard.edu/carbohydrates/added-sugar/

More research notes are in [RESEARCH.md](RESEARCH.md); decisions are in [PLAN.md](PLAN.md).

## Data credits and licences

- Food data: [Open Food Facts](https://openfoodfacts.org), under the
  [Open Database Licence (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/). Product photos: Open Food Facts
  contributors, CC BY-SA. Open Food Facts does not guarantee the data is correct. The credit is shown on every result
  and on every share picture (which never includes their photos).
- Barcode reading on phones without a built-in scanner: [barcode-detector](https://github.com/Sec-ant/barcode-detector)
  and zxing-wasm (MIT). The reader file is served from this site, not a CDN.
- Built with React, Vite, TypeScript, Dexie (IndexedDB) and Workbox (via vite-plugin-pwa).
- Fonts: [Fredoka](https://fonts.google.com/specimen/Fredoka) and [Nunito](https://fonts.google.com/specimen/Nunito) (SIL Open
  Font Licence), served from this site via @fontsource so nothing is fetched from a font server.
- This project's code: MIT, see [LICENSE](LICENSE).

## Privacy

No accounts, no ads, no tracking, no analytics. Everything you scan, log or type stays on your phone (in IndexedDB).
What leaves it: the barcode number or search words, sent to Open Food Facts to look the product up; requests for
product photos from Open Food Facts; and — only if you choose "Read the label with a photo" — that one label photo,
sent to the label reader (Supabase + Groq), or straight to Groq if you saved your own key, to find the numbers. AI is
used only for that optional button. Your own Groq key, if you add one, never leaves the phone except to Groq. The site sets a strict Content Security Policy and
`no-referrer`.

## Limits

- **Coverage:** Open Food Facts had about **27,000 products tagged India**, and only about **12,000** with complete
  nutrition facts (checked December 2026). Expect "not found" for many local brands.
- **iPhone:** Safari has no built-in barcode scanner, so the app loads a fallback reader (about 1 MB, once, then cached).
  It works, but can be slower than on Android Chrome. "Scan from a photo" and typing the number always work.
- **Rate limits:** Open Food Facts allows about 15 product lookups and 10 searches per minute per phone. The app saves
  every product it looks up, searches only when you press Find, and shows a friendly "busy" message if the limit is hit.
- The Today total uses **total** sugar, so it is a rough guide, not a medical measure.
- **Facts, not medical advice.**

## Next steps

- Hindi and other Indian languages for the few words on screen.
- Let people add a missing product to Open Food Facts from inside the app with their own login.
- "Lower sugar than this" ideas from your own scan history.
- Test on more real phones, especially older iPhones and low-end Android phones.
