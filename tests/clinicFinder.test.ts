// Unit tests for the free-testing finder. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { milesBetween, normalizeZip, tilesAround, nearest, type Clinic } from '../src/lib/clinicFinder.ts';

test('distance: known city pairs', () => {
  // New York to Los Angeles is about 2,450 miles; Manhattan to Brooklyn a few miles.
  const nyla = milesBetween(40.7128, -74.006, 34.0522, -118.2437);
  assert.ok(nyla > 2400 && nyla < 2500, String(nyla));
  assert.equal(milesBetween(40, -74, 40, -74), 0);
});

test('ZIP input', () => {
  assert.equal(normalizeZip('10458'), '10458');
  assert.equal(normalizeZip(' 10458 '), '10458');
  assert.equal(normalizeZip('10458-5871'), '10458');
  assert.equal(normalizeZip('00601'), '00601');
  for (const bad of ['', '1045', '104588', 'abcde', '10458-58', 'NY 10458']) assert.equal(normalizeZip(bad), null, bad);
});

test('tiles cover the search circle, including negative longitudes', () => {
  const t = tilesAround(40.5, -73.5, 25);
  assert.ok(t.includes('40_-74'));
  assert.ok(t.length >= 1 && t.length <= 9);
  const wide = tilesAround(40.5, -73.5, 100);
  assert.ok(wide.includes('39_-75') && wide.includes('41_-72'));
});

test('nearest: sorted, limited and within range', () => {
  const c = (name: string, lat: number, lon: number): Clinic => [name, '', '', '', '', '', lat, lon];
  const list = [c('far', 41.2, -74), c('near', 40.01, -74), c('mid', 40.2, -74), c('out', 45, -74)];
  const r = nearest(40, -74, list, 100, 2);
  assert.deepEqual(r.map((f) => f.clinic[0]), ['near', 'mid']);
  assert.equal(nearest(40, -74, list, 100).length, 3);
});

test('built data files look right', { skip: !existsSync('public/data/clinics/meta.json') }, () => {
  const meta = JSON.parse(readFileSync('public/data/clinics/meta.json', 'utf8'));
  assert.ok(meta.clinics > 5000 && meta.tiles.length > 100);
  const zips = JSON.parse(readFileSync('public/data/zip/10.json', 'utf8'));
  const [lat, lon] = zips['10458'];
  const tiles = tilesAround(lat, lon, 25).filter((t) => meta.tiles.includes(t));
  const clinics: Clinic[] = tiles.flatMap((t) => JSON.parse(readFileSync(`public/data/clinics/${t}.json`, 'utf8')));
  const found = nearest(lat, lon, clinics, 25);
  assert.equal(found.length, 10);
  assert.ok(found[0].miles < 3, 'a Bronx ZIP has a health center within 3 miles');
});
