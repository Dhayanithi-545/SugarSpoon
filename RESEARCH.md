# Sugar Spoons: Research Notes

Research date: 24 December 2026. Every link in this file was opened or seen in search results during the research. Lines marked "(tested)" were checked with live requests on that date.

---

## 1. Summary

- **The idea is sound and has been shown to work.** The UK NHS Food Scanner already shows sugar as 4 g cubes, and families like it. A 2025 pilot study found children found the cubes "useful and fun". No free, simple, India-first tool does only this one job well.
- **The real problem is data, not code.** Open Food Facts (OFF) has **27,032 products tagged India** (tested), and only **about 12,226** have completed nutrition facts (tested). Many Indian barcodes will return "not found". The app has to handle that well.
- **Recommended approach:** plain HTML/CSS/JS PWA on GitHub Pages, reading from the OFF API (free, no key, CORS open). Use the native `BarcodeDetector` where it exists, and the `barcode-detector` polyfill (v3.2.6, MIT) everywhere else, which mainly means iPhones. Use 1 spoon = 4 g. Cite WHO for the daily limit (about 25 g, or 6 teaspoons) and ICMR-NIN 2024 for India (under 5% of energy).
- **Missing products:** send users to add the product to OFF itself, so the data improves for everyone, rather than building a private database. Writing to OFF needs an account. An app-level account is allowed, but it has to be used carefully (see section 5.6).
- **Why come back:** a "today's spoons" tally, a history of scanned products that works offline, and swap suggestions. The share card brings in new users.

---

## 2. Existing apps and complaints

| App | What it does | What users complain about | What is missing for our idea |
|---|---|---|---|
| **NHS Food Scanner** (UK, formerly Change4Life) | Scan a barcode to see traffic lights for sugar, salt and fat, healthier "swaps", a "Good choice" badge, "living labels" in augmented reality, and scan history. Sugar is shown as cubes of 4 g. | A blogger found it "unravels" on items like peanut butter, and a loaf of bread was not recognised. One Mumsnet parent said it helped more with salt and fat than with sugar. App Store rating is about 4.2 from about 994 reviews (AppFollow). | UK only. No Indian products. Native app, not on the web. |
| **Yuka** | Scan food and cosmetics for a 0–100 health score. Has a premium tier. | Ratings feel inconsistent ("5 star foods coming up as poor"), the same product appears twice with different scores, and the numbers sometimes don't match the pack (Trustpilot, Substack). Household items not found. One AlternativeTo user comment says it is not available in India. | Gives one score, not sugar you can picture. Weak India coverage. |
| **Open Food Facts app** | Open-source scanner covering Nutri-Score, NOVA and more. Users can add products by photo. | Slow, scanning is inconsistent, coverage is limited, and creating an account is "unnecessarily glitchy" (App Store, justuseapp). "Ease of use is very bad" (AlternativeTo). App Store rating is 4.4 from about 130 reviews. | Too much information for a child or grandparent. Nothing visual about sugar. |
| **Fooducate** (US) | Food grades, nutrition coach, premium tier. | Forced sign-up before you can see nutrition, small food database (justuseapp sample reviews). | US-focused. Needs an account. |
| **TruthIn** (India, FoodPharmer is brand ambassador) | Scan for a 1–5 health rating, allergen and additive alerts, a tracker. Paid "Plus" tier ($0.99/month and up on the App Store). | "Haven't found 1 single item that had info", "Completely inaccurate product details", "keep it free" (US App Store, 4.5 from only 12 ratings). The founders found no central product database for India. | Paywall on some features, an abstract score, and an app install. |
| **FactsScan** (India) | Barcode scan plus AI matching, a 0–100 score, an A–E grade, and alternatives. As of April 2026: 93k downloads, about 30k monthly users, 31% retention, 19,939 products added by users and checked by the developers (NITI Aayog story). | Coverage of Tier-2 and Tier-3 brands is still growing. | A score rather than a picture. Private database. |
| **"Label Padhega India" / Know Your Food** | I could not find a separate scanner app under these names. "Label Padhega India" appears to be FoodPharmer's campaign, and FoodPharmer endorses TruthIn. | – | – |

**Common pattern:** every app scores the "healthiness" of the whole product. None makes sugar instantly visible in a way a child can grasp, and all of them struggle with Indian coverage and data accuracy.

---

## 3. Honest judgment

**Is it useful?** Yes, for one narrow job: "How much sugar is in this, in a way I can picture?" Teaspoons are concrete. The NHS app and its 2025 pilot study suggest the sugar-cube picture works with families. The web-app format (no install, open from a link) suits sharing on WhatsApp.

**Would people return?** Most people won't come back daily on their own. Scanner apps are used in bursts while shopping or out of curiosity. FactsScan reports **31% retention**, and that is a real, funded app. Realistic reasons to return:
1. Checking a new product they are about to buy for a child.
2. Comparing two options in the shop.
3. A "today's spoons" tally, for people trying to cut down.
4. Being sent a share card by a friend, which brings new users more than returning ones.

**What can kill it:**
1. **"Not found" on the first scan** of an Indian product. This is the biggest risk. In OFF, more than half of India-tagged products lack completed nutrition facts (12,226 of 27,032).
2. **Wrong numbers.** One wrong sugar value shared in a viral card destroys trust.
3. **iPhone camera friction.** There is no native barcode API on iOS Safari, so the polyfill must work well.
4. **Serving and pack confusion.** Wrong or missing `serving_size` / `product_quantity` gives silly results.
5. **OFF rate limits or downtime.** A search returned HTTP 503 during testing.
6. **Looking like medical advice.** Avoid judgement words. Show facts and a cited limit only.

---

## 4. Improvements

### Proposed
1. **Today's spoons tally**: add scanned items to a local daily total compared with the WHO 6-teaspoon line.
2. **Lower-sugar swaps**: the same OFF category, sorted by `sugars_100g`.
3. **Drinks shown per bottle**: for liquids, label "1 bottle (250 ml)" clearly. Treat ml ≈ g only when OFF gives no other information, and say so.
4. **Fixed 4 g spoon**, always stated on screen ("1 spoon = 4 g sugar").
5. **Offline cache** of scanned products (IndexedDB / localStorage) plus a service worker.
6. **Contribute missing products to OFF** instead of a private database.
7. **Photo of the nutrition label stored only on the phone** for products OFF doesn't have.
8. **Kid mode**: big spoons, no numbers, sound or animation.
9. **(Own idea) "Guess first" game**: the user guesses the number of spoons before it is revealed. It teaches, is fun to share, and gives a reason to scan again.
10. **(Own idea) Hindi and regional language labels** for the few words on screen.

### Chosen (build these)
- **#4 Fixed 4 g spoon.** Simple, matches the NHS cube and the Harvard rule of thumb, and divides easily. State it on screen.
- **#5 Offline cache plus history.** Cheap to build, and it makes repeat lookups and comparison instant. It also reduces load on OFF, which respects the rate limits.
- **#1 Today's spoons tally.** The best "second open" reason. Store it locally with no account. Measure it against WHO's 25 g / 6 tsp, with the citation shown.
- **#6 Contribute to OFF.** Open the OFF add-product page or app with the barcode pre-filled, or post through the API (see 5.6). This improves data for everyone and gets OFF's moderation for free.
- **#3 Drinks per bottle.** Drinks are the most shocking case (a cold drink), so label them clearly.
- **#9 Guess first.** Low cost, high sharing value.

### Rejected (for v1), and why
- **#2 Swaps.** OFF search is limited to 10 requests/min, category tags are messy for Indian products, and a search returned 503 during testing. Swaps would often be wrong or empty for India. Revisit later, perhaps only with the user's own scan history ("you scanned X with fewer spoons").
- **#7 Local label photo.** It costs phone storage and helps only that one user. The user would also have to type the numbers anyway, and those typed numbers can't be trusted or shared. Better to point them to OFF so their photo helps everyone.
- **#8 Separate kid mode.** The main screen should already be simple enough for a child. A second mode doubles the design work. Make the default screen kid-friendly instead.
- **#10 Languages.** Good idea, but defer it. Keep text minimal and in one strings file so it is easy to add later.
- **A private database of user entries.** Needs a backend, which breaks the "no backend" rule, and needs moderation we can't provide.

---

## 5. Data source details: Open Food Facts

Official docs: https://openfoodfacts.github.io/openfoodfacts-server/api/

### 5.1 Product by barcode (tested)
```
GET https://world.openfoodfacts.org/api/v2/product/{barcode}?fields=code,product_name,brands,quantity,product_quantity,product_quantity_unit,serving_size,serving_quantity,nutrition_data_per,nutriments,image_front_small_url
GET https://world.openfoodfacts.org/api/v3/product/{barcode}?fields=product_name,nutriments   (v3 also works; the docs show v3.6)
```
- v2 not found: `{"status":0,"status_verbose":"product not found"}`
- v3 found: `{"status":"success","result":{"id":"product_found"},"product":{...}}`

Live example: Parle-G 45 g pack, barcode `8901719134845` (tested):
```
"sugars_100g":25.5, "sugars_serving":3.83, "sugars_unit":"g",
"added-sugars_100g":25, "added-sugars_serving":3.75,
"serving_size":"15 g", "serving_quantity":15,
"product_quantity":45, "product_quantity_unit":"g", "quantity":"45gm",
"nutrition_data_per":"100g"
```
That works out to 3.83 g ≈ 1 spoon per serving, and 25.5 × 45 / 100 = 11.5 g ≈ 2.9 spoons per pack.

**Key fields:**
- `nutriments.sugars_100g`: total sugars per 100 g or 100 ml. This is the main number.
- `nutriments.sugars_serving`: per serving (may be missing).
- `nutriments.added-sugars_100g` / `added-sugars_serving`: often missing. **If missing, show "Added sugar: unknown". Never guess.**
- `serving_size` (text, e.g. "15 g", "1 bottle (250 ml)") and `serving_quantity` (number).
- `product_quantity` (number) plus `product_quantity_unit` ("g" or "ml"), and `quantity` (free text, e.g. "45gm").
- `nutrition_data_per`: "100g" or "serving" (which basis the label was entered on).

**Calculation rules:**
- Per serving = `sugars_serving`, or else `sugars_100g × serving_quantity / 100`.
- Per pack = `sugars_100g × product_quantity / 100`.
- If an input is missing, hide that row and say "pack size unknown". Don't invent a number.
- Flag values that can't be right (`sugars_100g` > 100, or sugars greater than carbohydrates) as "data looks wrong, check the pack".

### 5.2 Search
- **Search-a-licious (full text, best for typed names)** (tested, CORS allowed):
  `GET https://search.openfoodfacts.org/search?q=parle%20g&page_size=10&fields=code,product_name,brands,quantity`
  Returns `{"hits":[...],"count":62,...}`. Note: filtering with `countries_tags:"en:india"` gave a 400 error (field not in the index), so don't rely on a country filter there.
- **v2 structured search (filters only, no full text):**
  `GET https://world.openfoodfacts.org/api/v2/search?countries_tags_en=india&page_size=1&fields=code` returned `count: 27032` (tested).
  `...&states_tags=en:nutrition-facts-completed` returned `count: 12226` (tested).
- The docs say **search-as-you-type is not allowed**. Search only when the user presses the button.

### 5.3 Rate limits (from the docs)
- Product reads: **15 requests/min per IP**.
- Search (`/api/v*/search`, `/cgi/search.pl`): **10 requests/min per IP**.
- Global limits return HTTP 503. Going over the limits can get an IP banned. Requests coming from real users' phones are counted per user, which suits a no-backend PWA.
- Writes have no rate limit.

### 5.4 User-Agent and CORS
- The docs ask for a custom User-Agent: `AppName/Version (ContactEmail)`. **Browsers do not let JS set the `User-Agent` header.** OFF's CORS allow-list includes **`X-User-Agent`** (tested in the `Access-Control-Allow-Headers` response), so send `X-User-Agent: SugarSpoons/1.0 (contact)`. Or use plain GETs with no custom header, which avoids a preflight request.
- CORS (tested): `Access-Control-Allow-Origin: *` on world.openfoodfacts.org. Search-a-licious echoes the origin back. Both work from GitHub Pages.

### 5.5 Licence and attribution
- Database: **ODbL**. Contents: **DbCL**. Images: **CC BY-SA**.
- You must "mention the licence and attribute the authorship to Open Food Facts with a link to https://openfoodfacts.org" (or the product page). Derivative databases must be shared under the same terms.
- **Put an "Data: Open Food Facts (ODbL)" link on the result screen and on the share card.** OFF gives no guarantee that its data is accurate.

### 5.6 Adding or writing products
- **Writes require authentication** (docs: "The WRITE operations in the OFF API require authentication"). Use a username and password on POST, or a session cookie from the login API.
- Endpoint: `POST https://world.openfoodfacts.org/cgi/product_jqm2.pl` with `code`, `user_id`, `password`, and fields such as `nutriment_sugars`, `nutriment_sugars_unit`, `nutrition_data_per`, `serving_size`, `quantity`, `product_name`. The tutorial example uses `nutriment_sodium` / `nutriment_sodium_unit`. Images have a separate upload tutorial.
- **App-level path:** the docs say you can "create a global app account so your users can contribute without individual accounts". Send `app_name`, `app_version`, and **`app_uuid`** (a salted random UUID per user) so moderators can ban one bad user without banning the whole app. You must also fill in OFF's API usage form.
- **Problem for a static site:** an app account password placed in public JS can be read by anyone. **Recommendation for v1:** don't write from the app. On "not found", show a big **"Add it to Open Food Facts"** button that opens the OFF product page `https://world.openfoodfacts.org/product/{barcode}` or add form (exact add-form URL not verified, so test it) or deep-links to the OFF mobile app, which handles accounts and photo upload. Later, if wanted, add direct posting with the user's own OFF login. Never send email addresses (the docs say `user_id` must be the username, not the email).
- **Testing:** use staging `https://world.openfoodfacts.net` (HTTP basic auth `off:off`; separate accounts).

### 5.7 How wrong entries are handled
- OFF has a **Moderation Team** that can edit or delete vandalised products and wrong barcodes, and **Nutripatrol**, a reporting system where "flags" become tickets that all need human review (reports come from apps, the web and Robotoff AI). API docs: https://nutripatrol.openfoodfacts.org/api/docs (endpoint details not checked here).
- In our app: show the OFF product photo when there is one so the user can compare it with the pack, add a "Numbers wrong? Fix on Open Food Facts" link, and run the sanity checks from 5.1.

---

## 6. Sugar facts and sources

### Spoon size
- **4.2 g** is a level teaspoon of granulated sugar. Nutrition labels round this **down to 4 g** (Michigan State University Extension).
- Harvard Nutrition Source: "4 grams of sugar = 1 teaspoon".
- NHS Food Scanner counts each sugar cube as 4 g.
- **Decision: 1 spoon = 4 g, always shown as "1 spoon = 4 g of sugar".** Round to the nearest half spoon in the picture and show the exact grams beside it.

### Daily limits (show one; always cite it)
- **WHO (2015):** "reduce their daily intake of free sugars to less than 10% of their total energy intake" and "a further reduction to below 5% or roughly 25 grams (6 teaspoons) per day". Free sugars means sugars added to foods and drinks, plus those naturally in honey, syrups and fruit juices.
- **ICMR-NIN Dietary Guidelines for Indians 2024** (official NIN booklet, checked from the PDF): "Sugar should be less than 5% of the total energy per day for adults." and "No added sugar for children <2 years old." Guideline 15: "Minimize the consumption of high fat, sugar, salt (HFSS) and ultra-processed foods". The booklet does **not** give a gram figure. Newspapers convert it to about 20–25 g (based on 2,000 kcal: 5% = 100 kcal ÷ 4 kcal/g = 25 g).
- **AHA (USA):** added sugar no more than "100 calories per day, or about 6 teaspoons" for women, and "150 calories per day, or about 9 teaspoons" for men.

**Chosen line on screen:** "WHO suggests under about 6 teaspoons (25 g) of free sugar a day for adults. India's ICMR-NIN 2024 guideline: under 5% of daily energy." Include links. Don't apply the limit to children, apart from the ICMR "no added sugar under 2" fact. **Important:** the WHO limit is for *free/added* sugar, while most packs give only *total* sugar. Word the comparison as "total sugar in this item: X spoons", not "X% of your limit", unless added sugar is known.

**FSSAI:** coverage says FSSAI plans to use ICMR norms for "high fat, sugar, salt" front-of-pack labels (ThePrint headline). Not checked in detail. Don't cite FSSAI numbers yet.

---

## 7. Barcode scanning options

### Native `BarcodeDetector` (caniuse, checked Dec 2026)
- **Chrome Android:** supported.
- **Chrome / Edge desktop:** "partial" (works on some operating systems only. Don't rely on it).
- **Safari iOS and macOS:** **disabled by default** (behind a flag) in every version up to 27.x. So **no** for real users.
- **Firefox:** not supported (desktop or Android).
- So: native on Android Chrome; **polyfill needed for iPhone, Firefox and most desktops.**

### Fallback libraries (npm registry, checked 24 Dec 2026)
| Library | Latest | Published | Licence | Notes |
|---|---|---|---|---|
| **barcode-detector** (Sec-ant) | **3.2.6** | 2026-12-11 | MIT | Same API as `BarcodeDetector`. Built on `zxing-wasm` 3.1.9 (ZXing-C++ compiled to WASM). Supports `ean_13`, `ean_8`, `upc_a`, `upc_e` and more. **Recommended.** |
| zxing-wasm | 3.1.9 | 2026-12-11 | MIT | The engine underneath. The reader `.wasm` is about **0.96 MB** (tested download). |
| html5-qrcode | 2.3.9 | 2026-12-06 | Apache-2.0 | Includes a ready-made UI. Before this it went from 2023-04 (2.3.8) to 2026-12 with no release, so maintenance is patchy. |
| @zxing/browser | 0.2.1 | 2026-07-06 | MIT | Pure JS ZXing port. Larger and slower on EAN than the WASM engine. |

**CDN (jsDelivr; checked to return 200):**
```html
<script type="module">
  import { BarcodeDetector } from "https://cdn.jsdelivr.net/npm/barcode-detector@3.2.6/dist/es/ponyfill.min.js";
  // or, to only fill in when missing:
  // import "https://cdn.jsdelivr.net/npm/barcode-detector@3.2.6/dist/es/polyfill.min.js";
</script>
```
- The README notes that the `.wasm` loads from jsDelivr at runtime by default. To make it work offline, cache it in the service worker, or self-host it and point `prepareZXingModule` at your copy.
- Load the polyfill **only if** `!('BarcodeDetector' in window)` or `ean_13` isn't in `BarcodeDetector.getSupportedFormats()`, to save about 1 MB on Android.
- Camera: `getUserMedia({video:{facingMode:"environment"}})`. Needs HTTPS (GitHub Pages provides it). Run `detect(video)` about 5–10 times a second, and stop the camera after a hit.
- Always show the **typed-barcode box and name search** too, for when the camera is denied or the barcode is damaged.

---

## 8. Share card

- Draw on a `<canvas>` (for example 1080×1350): product name, big spoons, "X spoons = Y g sugar per pack", "1 spoon = 4 g", a source line ("Data: Open Food Facts, ODbL"), and the app URL. Then `canvas.toBlob(..., 'image/png')` → `new File([blob],'sugar-spoons.png',{type:'image/png'})`.
- `navigator.canShare({files:[file]})` → `navigator.share({files:[file], title, text})`. MDN: HTTPS only, not Baseline (some major browsers lack it). It returns false if file sharing isn't supported. Fall back to a download link (`<a download>`) when it's missing.
- **Don't draw OFF product photos onto the canvas.** OFF image CORS isn't checked here, and images are CC BY-SA and may contain trademarks. Draw text and spoons only, which avoids a "tainted canvas" error.

---

## 9. Tech choices and reasons

- **Plain HTML/CSS/vanilla JS, ES modules, no build step.** Matches the brief and is easy to host.
- **PWA:** `manifest.webmanifest` plus a service worker that caches the app shell and the polyfill/WASM, so it opens offline. Product results go in **IndexedDB** (or localStorage for a small history), keyed by barcode with a date. Re-fetch after about 30 days.
- **Data:** OFF v2 product endpoint (fields-limited) and search-a-licious for names. Make one request per user action, never search while typing, and back off on 429/503.
- **Scanning:** native `BarcodeDetector`, falling back to `barcode-detector@3.2.6` loaded only when needed.
- **Hosting: GitHub Pages.** Published site at most 1 GB, soft limit of 100 GB/month bandwidth, soft limit of 10 builds/hour. Not allowed as a host for commercial SaaS. Don't handle passwords there. A free, non-commercial tool is fine. HTTPS is available, which the camera and Web Share need.
- **No accounts, no analytics with personal data.** Tally and history stay on the phone.

---

## 10. Risks

| Risk | Mitigation |
|---|---|
| Indian product not in OFF | Friendly "not found" screen, typed search, "Add to Open Food Facts" button, and let the user type grams from the pack for a one-off view that is clearly marked "your numbers, not checked" and **not shareable**. |
| Wrong data | Sanity checks, show the OFF photo, "fix it" link, show the source on every card. |
| Total vs added sugar | Label "total sugar". Show "added sugar: unknown" when missing. |
| Seen as medical advice | No "bad/good" words. Cite WHO/ICMR with links. Add a short "Facts, not medical advice" line. |
| OFF rate limits / 503 | Cache, one call per action, retry message. |
| iOS camera issues | Polyfill plus typed fallback. Test on a real iPhone. |
| Serving size missing | Show the pack (or 100 g) only, and say so. |
| Liquids in ml | Use ml for drinks. Treat 100 ml as the 100 g basis as entered on OFF. Never convert density silently. |
| Credential leak if writing to OFF from static JS | Don't write from the app in v1. Link to the OFF site or app instead. |

---

## 11. Links

**Open Food Facts**
- API docs: https://openfoodfacts.github.io/openfoodfacts-server/api/
- API tutorial (read/write): https://openfoodfacts.github.io/openfoodfacts-server/api/tutorial-off-api/
- Nutripatrol: https://openfoodfacts.github.io/openfoodfacts-server/api/tutorials/reporting-issues-with-nutripatrol · https://openfoodfacts.github.io/openfoodfacts-documentation/docs/nutripatrol
- Moderation team: https://en.wiki.openfoodfacts.org/Moderation_Team
- Data accuracy FAQ: https://support.openfoodfacts.org/help/en-gb/9-open-food-facts/29-is-the-information-and-data-on-products-verified
- Terms of use / licence: https://world.openfoodfacts.org/terms-of-use
- India 10k milestone: https://blog.openfoodfacts.org/en/news/open-food-facts-india-database-reaches-10k-product-milestone
- India 20k (community blog): https://indiafoodstats.blogspot.com/2026/02/wikipedia-of-food-in-india-just-got.html
- Search-a-licious: https://search.openfoodfacts.org/search

**Sugar guidance**
- WHO 2015 free sugars: https://www.who.int/news/item/04-03-2015-who-calls-on-countries-to-reduce-sugars-intake-among-adults-and-children
- ICMR-NIN DGI 2024 booklet: https://nin.res.in/downloads/DGI_Booklet_English_CMYK.pdf
- ICMR-NIN DGI 2024 full (seen in results): https://www.nin.res.in/dietaryguidelines/pdfjs/locale/DGI24thJune2024fin.pdf
- AHA added sugars: https://www.heart.org/en/healthy-living/healthy-eating/eat-smart/sugar/added-sugars
- MSU grams to teaspoons: https://www.canr.msu.edu/news/how_to_convert_grams_of_sugars_into_teaspoons
- Harvard added sugar: https://nutritionsource.hsph.harvard.edu/carbohydrates/added-sugar/
- FSSAI/ICMR HFSS (news): https://theprint.in/health/fssai-to-adopt-icmr-nutrition-norms-for-defining-food-high-in-fat-sugar-salt-on-front-of-pack-labels/2657660/

**Existing apps**
- NHS Food Scanner: https://www.nhs.uk/healthier-families/food-facts/nhs-food-scanner-app/ · https://apps.apple.com/gb/app/nhs-food-scanner/id1182946415 · https://apps.appfollow.io/ios/nhs-food-scanner/1182946415?country=gb
- NHS scanner critique: https://blogs.ncl.ac.uk/pgrsociology/?p=483 · Mumsnet: https://www.mumsnet.com/talk/mumsnet_product_tests/3149695-Read-Mumsnetters-feedback-on-the-new-Change4Life-food-scanner-app?page=2
- NHS scanner pilot study 2025: https://eprints.whiterose.ac.uk/id/eprint/228865/1/s12889-025-23400-0.pdf
- Yuka: https://ie.trustpilot.com/review/yuka.io · https://justuseapp.com/en/app/1092799236/yuka-produkt-scanner/reviews · https://consumed.substack.com/p/why-i-dont-use-the-yuka-app-when · https://alternativeto.net/software/yuka/about/
- OFF app: https://apps.apple.com/app/id588797948 · https://justuseapp.com/en/app/588797948/open-food-facts-product-scan/problems · https://alternativeto.net/software/open-food-facts/about
- Fooducate: https://justuseapp.com/en/app/398436747/fooducate-nutrition-coach/reviews
- TruthIn: https://apps.apple.com/us/app/truthin/id6450003063 · https://thebetterindia.com/372834/truthin-app-healthy-food-choices-scan-barcode-easy-food-labels-foodpharmer
- FactsScan (NITI Aayog): https://frontiertech.niti.gov.in/story/helping-indians-eat-healthier-the-app-that-demystified-food-labels-in-its-first-year/

**Tech**
- BarcodeDetector support: https://caniuse.com/mdn-api_barcodedetector · MDN: https://developer.mozilla.org/docs/Web/API/Barcode_Detection_API
- barcode-detector polyfill: https://github.com/Sec-ant/barcode-detector · https://www.jsdelivr.com/package/npm/barcode-detector
- Web Share canShare: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare
- GitHub Pages limits: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
