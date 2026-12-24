import { SpoonKey } from '../components/Spoon';
import { GuessSwitch } from '../components/GuessSwitch';
import { GroqKeyField } from '../components/GroqKey';

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;

export function About() {
  return (
    <div className="about prose">
      <h1 tabIndex={-1}>About Sugar Spoons</h1>
      <p className="lead">Scan a packet and see its sugar as teaspoons. One look should explain it.</p>

      <h2>How it works</h2>
      <p>
        We read the barcode, look the product up on <a href="https://openfoodfacts.org" {...ext}>Open Food Facts</a> (a free, open
        food database made by volunteers), and turn the grams of sugar into spoons. We show one serving and the whole pack.
      </p>

      <h2>Why 4 g in a spoon?</h2>
      <SpoonKey />
      <p>
        A level teaspoon of sugar weighs about 4.2 g. Nutrition labels and the UK NHS round this to 4 g, which is easy to work
        with. So we always say “about”. (<a href="https://www.canr.msu.edu/news/how_to_convert_grams_of_sugars_into_teaspoons" {...ext}>MSU Extension</a>,{' '}
        <a href="https://nutritionsource.hsph.harvard.edu/carbohydrates/added-sugar/" {...ext}>Harvard Nutrition Source</a>)
      </p>

      <h2>Total sugar and added sugar</h2>
      <p>
        Labels always show <strong>total sugar</strong>. That includes sugar that is naturally in milk and fruit.{' '}
        <strong>Added sugar</strong> is put in by the maker. Many packs don't show it, so when it's missing we say “unknown” and
        never guess.
      </p>

      <h2>How much is too much?</h2>
      <p>
        The World Health Organization says adults and children should keep <em>free</em> sugars under 10% of their energy,
        and ideally under 5%, “or roughly 25 grams (6 teaspoons) per day”.{' '}
        <a href="https://www.who.int/news/item/04-03-2015-who-calls-on-countries-to-reduce-sugars-intake-among-adults-and-children" {...ext}>WHO, 2015</a>
      </p>
      <p>
        India's ICMR-NIN Dietary Guidelines (2024) say: “Sugar should be less than 5% of the total energy per day for adults.”{' '}
        <a href="https://nin.res.in/downloads/DGI_Booklet_English_CMYK.pdf" {...ext}>ICMR-NIN, 2024</a>
      </p>
      <p>
        These limits are for free sugars, but labels show total sugar. So we never say “% of your limit” — we just show the
        spoons and the 6-spoon line for scale.
      </p>

      <h2>Missing or wrong products</h2>
      <p>
        Many Indian products are not on Open Food Facts yet. You can type the numbers from the label. They are saved only on
        your phone and marked “Typed by you — not checked”, so a typing slip can't mislead anyone else. To help everyone, add
        the product on Open Food Facts (it needs a free account). If a number looks wrong, use “Fix it on Open Food Facts”.
        Their volunteers and moderators check changes.
      </p>

      <h2>Privacy</h2>
      <p>
        No accounts, no ads, no tracking. Everything you scan, log or type stays on this phone. What leaves it: the barcode
        number or search words, sent to Open Food Facts to look the product up — and, only if you use “Read the label with a
        photo”, that photo, sent to an AI label reader (ours, or Groq directly if you saved your own key) to find the numbers. You always check those numbers before
        saving.
      </p>

      <h2>Settings</h2>
      <div className="card">
        <GuessSwitch />
      </div>
      <div className="card">
        <GroqKeyField />
      </div>

      <h2>Credits</h2>
      <ul>
        <li>
          Food data: <a href="https://openfoodfacts.org" {...ext}>Open Food Facts</a>, under the{' '}
          <a href="https://opendatacommons.org/licenses/odbl/1-0/" {...ext}>Open Database Licence (ODbL)</a>. Product photos:
          Open Food Facts contributors, CC BY-SA. Open Food Facts does not guarantee the data is correct.
        </li>
        <li>
          Barcode reading on phones without a built-in scanner:{' '}
          <a href="https://github.com/Sec-ant/barcode-detector" {...ext}>barcode-detector</a> and zxing-wasm (MIT).
        </li>
        <li>
          Made with React, Vite, Dexie and Workbox. <a href="https://github.com/Dhayanithi-545/SugarSpoon" {...ext}>Source code</a> (MIT).
        </li>
      </ul>

      <p className="not-advice">Facts, not medical advice. Talk to a doctor or dietitian about your own diet.</p>
    </div>
  );
}
