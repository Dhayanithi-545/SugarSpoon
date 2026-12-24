// TEST DATA ONLY. These fake Open Food Facts answers are used by the browser tests and nowhere else.
// The first one copies the shape and numbers of the real Parle-G record (checked 24 Dec 2026).
import type { Page, Route } from '@playwright/test';
import { gs1CheckDigit } from '../../src/sugar';

const withCheck = (body: string) => body + gs1CheckDigit(body);

export const CODES = {
  biscuit: '8901719134845',
  drink: withCheck('890000000001'),
  noSugar: withCheck('890000000002'),
  missing: withCheck('890000000009'),
  uncached: withCheck('890000000005'),
};

export const PRODUCTS: Record<string, object> = {
  [CODES.biscuit]: {
    code: CODES.biscuit, product_name: 'TEST Parle-G Biscuit', brands: 'Parle', quantity: '45gm',
    product_quantity: 45, product_quantity_unit: 'g', serving_size: '15 g', serving_quantity: 15,
    nutrition_data_per: '100g', nutriscore_grade: 'd', nova_group: 4,
    image_front_url: 'https://images.openfoodfacts.org/images/products/test/front.jpg',
    nutriments: { sugars_100g: 25.5, sugars_serving: 3.83, 'added-sugars_100g': 25, 'added-sugars_serving': 3.75 },
  },
  [CODES.drink]: {
    code: CODES.drink, product_name: 'TEST Mango Drink', brands: 'Test Brand', quantity: '300 ml',
    product_quantity: 300, product_quantity_unit: 'ml', nutriments: { sugars_100g: 13 },
  },
  [CODES.noSugar]: {
    code: CODES.noSugar, product_name: 'TEST Plain Snack', brands: 'Test Brand', quantity: '100 g', nutriments: {},
  },
};

// 1×1 PNG for product photos
export const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');

export async function mockOff(page: Page, calls: string[] = []) {
  await page.route('https://world.openfoodfacts.org/api/v2/product/**', (route: Route) => {
    const code = new URL(route.request().url()).pathname.split('/').pop()!;
    calls.push(code);
    const product = PRODUCTS[code];
    return route.fulfill({
      status: product ? 200 : 404,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify(product ? { status: 1, product } : { status: 0, status_verbose: 'product not found' }),
    });
  });
  await page.route('https://search.openfoodfacts.org/search**', (route: Route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({
        count: 2,
        hits: [
          { code: CODES.biscuit, product_name: 'TEST Parle-G Biscuit', brands: ['xx:parle'], quantity: '45gm' },
          { code: CODES.drink, product_name: 'TEST Mango Drink', brands: 'Test Brand', quantity: '300 ml' },
        ],
      }),
    }),
  );
  await page.route('https://images.openfoodfacts.org/**', (route: Route) =>
    route.fulfill({ status: 200, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' }, body: PIXEL }),
  );
  return calls;
}
