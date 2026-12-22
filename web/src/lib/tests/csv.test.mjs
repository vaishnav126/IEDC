import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCompiled } from '../games/test-utils.mjs';

const csv = loadCompiled('lib/csv.js');

test('csvEscape quotes values containing commas, quotes, CR, or LF', () => {
  assert.equal(csv.csvEscape('plain'), 'plain');
  assert.equal(csv.csvEscape('a,b'), '"a,b"');
  assert.equal(csv.csvEscape('say "hi"'), '"say ""hi"""');
  assert.equal(csv.csvEscape('line1\nline2'), '"line1\nline2"');
  assert.equal(csv.csvEscape('line1\rline2'), '"line1\rline2"');
});

test('csvEscape converts null/undefined to empty cells and keeps booleans/numbers', () => {
  assert.equal(csv.csvEscape(null), '');
  assert.equal(csv.csvEscape(undefined), '');
  assert.equal(csv.csvEscape(0), '0');
  assert.equal(csv.csvEscape(false), 'false');
  assert.equal(csv.csvEscape(42), '42');
});

test('toCsv joins header and rows with CRLF and does not add a BOM', () => {
  const out = csv.toCsv(['name', 'note'], [['Asha', 'a,b'], ['Ravi', null]]);
  assert.equal(out, 'name,note\r\nAsha,"a,b"\r\nRavi,');
  assert.equal(out.startsWith('\uFEFF'), false);
});

test('toCsvWithBom prefixes exactly one UTF-8 BOM', () => {
  const out = csv.toCsvWithBom(['name'], [['Asha']]);
  assert.equal(out, '\uFEFFname\r\nAsha');
  assert.equal(out.charCodeAt(0), 0xfeff);
  assert.equal(csv.CSV_UTF8_BOM, '\uFEFF');
});
