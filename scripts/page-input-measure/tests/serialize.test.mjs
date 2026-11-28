import assert from 'node:assert/strict';
import test from 'node:test';
import { findListGroups, serializeLeanPage, checkProjectionCoverage } from '../index.mjs';

let sequence = 0;
const text = (value) => ({ text: value });
const element = (tag, children = [], attributes = {}, state = {}) => ({ tag, handle: `t${++sequence}`, attributes, children, ...state });
const row = (number) => element('article', [element('h3', [text(`Result ${number}`)]), element('p', [text(`Price ${number + 10}`)]), element('button', [text(`Buy ${number}`)])]);

test('keeps text, input current values, semantic nesting and actionable handles', () => {
  const search = element('input', [], { type: 'search', name: 'q', value: 'old' }, { value: 'current' });
  const custom = element('div', [text('Custom button')], { role: 'button', 'aria-label': 'Do it', class: 'noise' });
  const root = element('main', [element('div', [element('section', [text('Visible text'), search, custom])])]);
  const result = serializeLeanPage(root);
  assert.match(result.text, /main @t\d+\n section @t\d+\n  Visible text\n  input @t\d+ type="search" name="q" value="current"/u);
  assert.match(result.text, /role="button" aria-label="Do it"/u);
  assert.deepEqual(result.controlHandles.sort(), [search.handle, custom.handle].sort());
  assert.equal(Object.values(result.categories).reduce((sum, value) => sum + value, 0), result.characters);
  assert.equal(result.collapsedWrappers, 1);
});

test('shortens only records and retains controls before, after and outside the list', () => {
  const before = element('input', [], { type: 'search' }, { value: '' });
  const after = element('button', [text('Next page')]);
  const root = element('main', [before, element('section', Array.from({ length: 14 }, (_, i) => row(i + 1))), after]);
  const all = serializeLeanPage(root);
  const five = serializeLeanPage(root, { listLimit: 5 });
  const ten = serializeLeanPage(root, { listLimit: 10 });
  assert.equal(five.lists.length, 1);
  assert.equal(five.lists[0].captured, 14);
  assert.equal(five.lists[0].shown, 5);
  assert.equal(ten.lists[0].shown, 10);
  assert.match(five.text, /14 records captured, 5 shown; 9 more captured; request more list1/u);
  assert.doesNotMatch(five.text, /Result 6/u);
  assert.match(five.text, /Next page/u);
  assert.ok(five.controlHandles.includes(before.handle));
  assert.ok(five.controlHandles.includes(after.handle));
  assert.equal(checkProjectionCoverage(root, five).missingControlsOutsideLists, 0);
  assert.equal(all.controlHandles.length - five.controlHandles.length, 9);
  assert.ok(five.characters < ten.characters && ten.characters < all.characters);
});

test('retains navigation lists and repeated standalone filter controls', () => {
  const nav = element('nav', [element('ul', Array.from({ length: 12 }, (_, i) => element('li', [element('a', [text(`Section ${i}`)], { href: `/section/${i}` })])))]);
  const filters = element('section', Array.from({ length: 12 }, (_, i) => element('label', [element('input', [], { type: 'checkbox' }, { checked: false }), text(`Filter ${i}`)])));
  const root = element('main', [nav, filters]);
  const result = serializeLeanPage(root, { listLimit: 5 });
  assert.equal(findListGroups(root).size, 0);
  assert.equal(result.controlHandles.length, 24);
  assert.match(result.text, /Section 11/u);
  assert.match(result.text, /Filter 11/u);
});

test('finds a repeated multi-row record without hiding the final paging row', () => {
  const children = [];
  for (let i = 1; i <= 12; i += 1) {
    children.push(element('tr', [element('td', [text(`${i}.`)]), element('td', [element('a', [text(`Story ${i}`)], { href: `/item/${i}` })])]));
    children.push(element('tr', [element('td', [text(`${i * 3} points`), element('a', [text('comments')], { href: `/comments/${i}` })])]));
    children.push(element('tr'));
  }
  const next = element('tr', [element('td', [element('a', [text('More')], { href: '/next' })])]);
  children.push(next);
  const result = serializeLeanPage(element('table', [element('tbody', children)]), { listLimit: 5 });
  assert.equal(result.lists[0].recordWidth, 3);
  assert.equal(result.lists[0].captured, 12);
  assert.match(result.text, /Story 5/u);
  assert.doesNotMatch(result.text, /Story 6/u);
  assert.match(result.text, /More/u);
});

test('redacts sensitive current values and URL secrets; strips blobs, style, class and tracking data', () => {
  const root = element('main', [
    element('input', [], { type: 'password', value: 'raw-password', name: 'password' }, { value: 'PASSWORD-SECRET' }),
    element('textarea', [], { name: 'api_key' }, { value: 'KEY-SECRET' }),
    element('input', [], { autocomplete: 'cc-number' }, { value: 'CARD-SECRET' }),
    element('a', [text('Safe link')], { href: 'https://user:URL-PASSWORD@example.test/path?q=sofa&token=TOKEN-SECRET&code=AUTH-SECRET&key=QUERY-SECRET&utm_source=TRACKING#FRAGMENT', 'data-token': 'DATA-SECRET', style: 'STYLE-NOISE', class: 'CLASS-NOISE' }),
    element('img', [], { src: 'data:image/png;base64,IMAGE-BLOB', alt: 'Product image' }),
    element('svg', [], { d: 'SVG-BLOB' }),
  ]);
  const result = serializeLeanPage(root);
  assert.doesNotMatch(result.text, /PASSWORD-SECRET|KEY-SECRET|CARD-SECRET|URL-PASSWORD|TOKEN-SECRET|AUTH-SECRET|QUERY-SECRET|TRACKING|FRAGMENT|DATA-SECRET|STYLE-NOISE|CLASS-NOISE|IMAGE-BLOB|SVG-BLOB|raw-password/u);
  assert.equal((result.text.match(/\[redacted\]/gu) || []).length, 3);
  assert.match(result.text, /href="https:\/\/example.test\/path\?q=sofa"/u);
  assert.match(result.text, /alt="Product image"/u);
});

test('shortens long URLs while preserving their target domain and ending', () => {
  const href = `https://example.test/${'x'.repeat(300)}/useful-ending`;
  const result = serializeLeanPage(element('a', [text('Link')], { href }));
  assert.match(result.text, /https:\/\/example.test\//u);
  assert.match(result.text, /….*useful-ending/u);
  assert.doesNotMatch(result.text, /x{100}/u);
});

test('includes iframe availability and retains composed shadow content supplied by capture', () => {
  const root = element('main', [element('iframe', [], { src: 'https://external.test/' }, { frameUnavailable: true }), element('x-widget', [element('button', [text('Shadow action')])])]);
  const result = serializeLeanPage(root);
  assert.match(result.text, /content=unavailable-cross-origin-or-unloaded/u);
  assert.match(result.text, /Shadow action/u);
});

test('rejects invalid list limits', () => {
  assert.throws(() => serializeLeanPage(element('main'), { listLimit: 0 }), /positive integer/u);
  assert.throws(() => serializeLeanPage(element('main'), { listLimit: 1.5 }), /positive integer/u);
});

test('preserves SVG text and nested interactive descendants while discarding path geometry', () => {
  const button = element('a', [element('text', [text('SVG link')])], { href: '/svg-action' });
  const root = element('svg', [element('path', [], { d: 'GEOMETRY-BLOB' }), element('text', [text('Chart label')]), button]);
  const result = serializeLeanPage(root);
  assert.match(result.text, /Chart label/u);
  assert.match(result.text, /SVG link/u);
  assert.doesNotMatch(result.text, /GEOMETRY-BLOB/u);
  assert.ok(result.controlHandles.includes(button.handle));
  assert.equal(checkProjectionCoverage(root, result).exactUnlimited, true);
});

test('collapses visibility-hidden parents while retaining their visible descendants', () => {
  const button = element('button', [text('Visible child')]);
  const root = element('section', [element('a', [button], { href: '/hidden' }, { visible: false })], {}, { visible: false });
  const result = serializeLeanPage(root);
  assert.match(result.text, /Visible child/u);
  assert.doesNotMatch(result.text, /href=/u);
  assert.deepEqual(result.controlHandles, [button.handle]);
  assert.equal(checkProjectionCoverage(root, result).exactUnlimited, true);
});

test('coverage detects missing text and controls rather than treating size reduction as success', () => {
  const root = element('main', [element('a', [text('Required evidence')], { href: '/target' })]);
  const result = serializeLeanPage(root);
  const broken = { ...result, textFragments: [], controlHandles: [] };
  const coverage = checkProjectionCoverage(root, broken);
  assert.equal(coverage.exactUnlimited, false);
  assert.equal(coverage.missingTextFragments, 1);
  assert.equal(coverage.missingControls, 1);
});

test('groups shared-class sibling records with variable optional descendants', () => {
  const records = Array.from({ length: 14 }, (_, i) => element('div', [
    element('h3', [text(`Variable result ${i}`)]),
    ...(i % 2 ? [element('p', [text('Optional details')])] : []),
    element('a', [text('Open result')], { href: `/item/${i}` }),
  ], { class: 'shared-card' }));
  const result = serializeLeanPage(element('main', records), { listLimit: 10 });
  assert.equal(result.lists[0].captured, 14);
  assert.equal(result.lists[0].shown, 10);
  assert.equal(result.lists[0].recordWidth, 1);
  assert.doesNotMatch(result.text, /shared-card|Variable result 10/u);
  assert.equal(checkProjectionCoverage(element('main', records), result).missingControlsOutsideLists, 0);
});

test('does not treat repeated button-only containers as data records', () => {
  const children = Array.from({ length: 14 }, (_, i) => element('div', [element('button', [element('span', [text(`Filter ${i}`)]), element('span', [text('Select a value')])])], { class: 'shared-filter' }));
  const root = element('main', children);
  const result = serializeLeanPage(root, { listLimit: 5 });
  assert.equal(result.lists.length, 0);
  assert.equal(result.controlHandles.length, 14);
});

test('keeps structural grouping when equivalent records have different CSS classes', () => {
  const children = Array.from({ length: 14 }, (_, i) => ({ ...row(i), attributes: { class: `row row-${i}` } }));
  const result = serializeLeanPage(element('main', children), { listLimit: 5 });
  assert.equal(result.lists[0].captured, 14);
  assert.equal(result.lists[0].shown, 5);
});
