// Unit tests for src/sugar.ts. Run with: npm test
// All products below are TEST DATA shaped like Open Food Facts answers. The Parle-G numbers
// were copied from the real Open Food Facts record on 24 Dec 2026 to keep the test realistic.
import { test, assert } from 'vitest';
import {
  gs1CheckDigit, checkBarcode, looksLikeNumber, parseQuantity, normalizeProduct, hasSugar,
  spoonWords, formatHalf, formatGrams, formatSize, validateManual, manualToProduct,
  compareSentence, dayKey, lastDays,
} from '../../src/sugar';
import type { OffProduct, Unit } from '../../src/sugar';const norm = (p: OffProduct) => normalizeProduct(p)!;const reason = (s: string) => {  const c = checkBarcode(s);  return c.ok ? '' : c.reason;};

test('barcode check digits', () => {
  assert.equal(gs1CheckDigit('890171913484'), 5);
  assert.deepEqual(checkBarcode('8901719134845'), { ok: true, code: '8901719134845' });
  assert.equal(checkBarcode('8901058000290').ok, true); // EAN-13
  assert.equal(checkBarcode('96385074').ok, true); // EAN-8
  assert.equal(checkBarcode('036000291452').ok, true); // UPC-A
  assert.equal(checkBarcode('10012345678902').ok, true); // GTIN-14
  assert.equal(checkBarcode('8901 7191 3484 5').ok, true); // spaces ignored
  assert.equal(checkBarcode('8901719134846').ok, false); // wrong check digit
  assert.match(reason('8901719134846'), /doesn't look like a real barcode/);
  assert.match(reason('12345'), /5 digits/);
  assert.equal(checkBarcode('').ok, false);
  assert.equal(checkBarcode('abc').ok, false);
  assert.equal(looksLikeNumber('8901 719'), true);
  assert.equal(looksLikeNumber('parle g'), false);
  assert.equal(looksLikeNumber('  '), false);
});

test('quantity parsing', () => {
  assert.deepEqual(parseQuantity('45gm'), { amount: 45, unit: 'g' });
  assert.deepEqual(parseQuantity('150ml'), { amount: 150, unit: 'ml' });
  assert.deepEqual(parseQuantity('1 L'), { amount: 1000, unit: 'ml' });
  assert.deepEqual(parseQuantity('1.5l'), { amount: 1500, unit: 'ml' });
  assert.deepEqual(parseQuantity('6 x 200 ml'), { amount: 1200, unit: 'ml' });
  assert.deepEqual(parseQuantity('200 g (4x50g)'), { amount: 200, unit: 'g' });
  assert.deepEqual(parseQuantity('1 kg'), { amount: 1000, unit: 'g' });
  assert.deepEqual(parseQuantity('33 cl'), { amount: 330, unit: 'ml' });
  assert.deepEqual(parseQuantity('2,5 kg'), { amount: 2500, unit: 'g' });
  assert.deepEqual(parseQuantity('1 bottle (250 ml)'), { amount: 250, unit: 'ml' });
  assert.deepEqual(parseQuantity('500 Grams'), { amount: 500, unit: 'g' });
  assert.equal(parseQuantity('70'), null);
  assert.equal(parseQuantity(''), null);
  assert.equal(parseQuantity(undefined), null);
  assert.equal(parseQuantity('one pack'), null);
});

// TEST DATA (shape of a real Open Food Facts record)
const parleG = {
  code: '8901719134845', product_name: 'Parle-G Biscuit', brands: 'Parle', quantity: '45gm',
  product_quantity: 45, product_quantity_unit: 'g', serving_size: '15 g', serving_quantity: 15,
  nutrition_data_per: '100g',
  nutriments: { sugars_100g: 25.5, sugars_serving: 3.83, 'added-sugars_100g': 25, 'added-sugars_serving': 3.75 },
};

test('normalise: full product', () => {
  const p = norm(parleG);
  assert.equal(p.name, 'Parle-G Biscuit');
  assert.equal(p.brand, 'Parle');
  assert.equal(p.unit, 'g');
  assert.equal(p.servingQty, 15);
  assert.equal(p.packQty, 45);
  assert.equal(p.servingSugar, 3.83);
  assert.equal(p.packSugar, 11.48);
  assert.equal(p.addedPack, 11.25);
  assert.equal(p.prepared, false);
  assert.equal(p.source, 'off');
  assert.equal(hasSugar(p), true);
  assert.equal(spoonWords(p.servingSugar).text, 'About 1 spoon');
  assert.equal(spoonWords(p.packSugar).text, 'About 3 spoons');
});

test('normalise: prepared-only values (TEST DATA like Maggi)', () => {
  const p = norm({
    code: '8901058000290', product_name: 'maggi', brands: 'Nestlé', quantity: '70', serving_size: '70 g', serving_quantity: 70,
    nutriments: { sugars_prepared_100g: 1.8, sugars_prepared_serving: 1.26, 'added-sugars_prepared_100g': 1.3 },
  });
  assert.equal(p.prepared, true);
  assert.equal(p.per100, 1.8);
  assert.equal(p.servingSugar, 1.26);
  assert.equal(p.packSugar, null, 'no pack sum for prepared values');
  assert.equal(p.packQty, null, '"70" has no unit so pack size is unknown');
});

test('normalise: missing serving, pack from text, ml drink', () => {
  const p = norm({
    code: '1', product_name: 'Test Mango Drink', brands: ['Test Brand', 'Other'], quantity: '300 ml',
    nutriments: { sugars_100g: 13.4 },
  });
  assert.equal(p.unit, 'ml');
  assert.equal(p.brand, 'Test Brand');
  assert.equal(p.servingQty, null);
  assert.equal(p.servingSugar, null);
  assert.equal(p.packQty, 300);
  assert.equal(p.packSugar, 40.2);
  assert.equal(p.addedPack, null);
  assert.equal(spoonWords(p.packSugar).text, 'About 10 spoons');
});

test('normalise: per-serving only data gives per 100', () => {
  const p = norm({ code: '2', product_name: 'X', serving_quantity: 20, product_quantity: 100, nutriments: { sugars_serving: 5 } });
  assert.equal(p.per100, 25);
  assert.equal(p.packSugar, 25);
});

test('normalise: no sugar figure, bad data, added more than total', () => {
  const none = norm({ code: '3', product_name: 'Y', nutriments: {} });
  assert.equal(hasSugar(none), false);
  assert.equal(none.name, 'Y');
  const bad = norm({ code: '4', product_name: 'Z', nutriments: { sugars_100g: 250 } });
  assert.equal(bad.badData, true);
  assert.equal(hasSugar(bad), false);
  const added = norm({ code: '5', product_name: 'W', product_quantity: 100, nutriments: { sugars_100g: 10, 'added-sugars_100g': 20 } });
  assert.equal(added.added100, null);
  assert.equal(added.addedPack, null);
  assert.equal(norm({ code: '6', nutriments: { sugars_100g: '0' } }).name, 'Unnamed product');
  assert.equal(normalizeProduct(null), null);
});

test('rounding words', () => {
  assert.equal(spoonWords(0).text, 'No sugar');
  assert.equal(spoonWords(0.5).text, 'Less than ¼ spoon');
  assert.equal(spoonWords(1).text, 'About ½ spoon');
  assert.equal(spoonWords(2).text, 'About ½ spoon');
  assert.equal(spoonWords(4).text, 'About 1 spoon');
  assert.equal(spoonWords(6).text, 'About 1½ spoons');
  assert.equal(spoonWords(18).text, 'About 4½ spoons');
  assert.equal(spoonWords(null).text, 'Sugar unknown');
  assert.equal(spoonWords(null).spoons, null);
  assert.equal(formatHalf(0.5), '½');
  assert.equal(formatHalf(4.4), '4½');
  assert.equal(formatHalf(3), '3');
  assert.equal(formatGrams(3.83), '3.8 g');
  assert.equal(formatGrams(11.475), '11 g');
  assert.equal(formatGrams(0.25), '0.25 g');
  assert.equal(formatSize(1500, 'ml'), '1.5 L');
  assert.equal(formatSize(45, 'g'), '45 g');
});

test('manual entry validation', () => {
  const good = validateManual({ name: ' Test Laddoo ', code: '', sugar: '40', added: '', unit: 'g', serving: '25', pack: '200' });
  assert.equal(good.ok, true);
  assert.deepEqual(good.value, { name: 'Test Laddoo', code: '', unit: 'g', sugar: 40, added: null, serving: 25, pack: 200 });

  const bad = validateManual({ name: '', code: '123', sugar: '120', added: '', serving: '300', pack: '200' });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.code);
  assert.match(String(bad.errors.sugar), /between 0 and 100/);
  assert.match(String(bad.errors.serving), /bigger than the whole pack/);

  assert.match(String(validateManual({ name: 'a', sugar: '10', added: '12' }).errors.added), /more than total/);
  assert.match(String(validateManual({ name: 'a', sugar: '' }).errors.sugar), /Please type the sugar/);
  assert.match(String(validateManual({ name: 'a', sugar: 'lots' }).errors.sugar), /number/);
  assert.match(String(validateManual({ name: 'a', sugar: '5', pack: '0' }).errors.pack), /more than 0/);
  assert.equal(validateManual({ name: 'a', sugar: '25,5', unit: 'ml' }).value!.sugar, 25.5);
  assert.equal(validateManual({ name: 'a', sugar: '5', code: '8901719134845' }).value!.code, '8901719134845');
});

test('manual entry to product', () => {
  const v = validateManual({ name: 'Test Juice', sugar: '12', added: '8', unit: 'ml', serving: '200', pack: '1000' }).value!;
  const p = manualToProduct(v, 'm-1');
  assert.equal(p.source, 'mine');
  assert.equal(p.servingSugar, 24);
  assert.equal(p.packSugar, 120);
  assert.equal(p.addedPack, 80);
  assert.equal(p.unit, 'ml');
});

test('compare sentence', () => {
  const a = { name: 'A', per100: 10, unit: 'g' as const };
  const b = { name: 'B', per100: 20, unit: 'g' as Unit };
  assert.equal(compareSentence(a, b), 'B has about twice the sugar of A per 100 g.');
  assert.equal(compareSentence(a, { ...b, per100: 10.5 }), 'They have about the same sugar per 100 g.');
  assert.match(compareSentence(a, { ...b, unit: 'ml' }), /per 100 g or 100 ml/);
  assert.match(compareSentence(a, { ...b, per100: 0 }), /B has no sugar/);
  assert.match(compareSentence(a, { ...b, per100: null }), /can't compare/);
});

test('day keys', () => {
  assert.equal(dayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(dayKey(new Date(2026, 0, 6, 0, 1)), '2026-01-06');
  assert.deepEqual(lastDays(3, new Date(2026, 2, 1, 12)), ['2026-02-27', '2026-02-28', '2026-03-01']);
});
