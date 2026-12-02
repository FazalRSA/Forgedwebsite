import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { CAR_BRANDS } from './carBrands';

test('car makes: the six the owner asked for, in order, each id once', () => {
  assert.deepEqual(
    CAR_BRANDS.map((brand) => brand.name),
    ['Audi', 'Ferrari', 'Lamborghini', 'Porsche', 'Volkswagen', 'Mercedes-Benz']
  );
  assert.equal(new Set(CAR_BRANDS.map((brand) => brand.id)).size, CAR_BRANDS.length);
});

test('car makes: every logo named is a file in public/', () => {
  for (const brand of CAR_BRANDS) {
    if (!brand.logo) continue;
    assert.ok(brand.logo.startsWith('/images/car-brands/'), `${brand.name} logo is outside /images/car-brands/`);
    assert.ok(existsSync(join('public', brand.logo)), `${brand.name} logo ${brand.logo} is missing`);
  }
});
