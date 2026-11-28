import assert from 'node:assert/strict';
import test from 'node:test';
import { capturePage, serializeLeanPage } from '../index.mjs';

// Pure DOM stand-ins keep these unit tests browser-free.
function fakeDocument(body) {
  const flatten = (node) => [node, ...node.childNodes.filter((child) => child.nodeType === 1).flatMap(flatten)];
  const document = {
    body,
    documentElement: { outerHTML: '<body>unit fixture</body>' },
    defaultView: { getComputedStyle: (node) => ({ display: 'block', opacity: '1', visibility: 'visible', ...node.computedStyle }) },
    getElementById: (id) => flatten(body).find((node) => node.attributes.some((attribute) => attribute.name === 'id' && attribute.value === id)),
    querySelectorAll: (selector) => flatten(body).filter((node) => selector === '*' || selector.split(',').includes(node.localName)),
  };
  for (const node of flatten(body)) {
    node.ownerDocument = document;
    node.querySelectorAll = (selector) => flatten(node).slice(1).filter((child) => selector === '*' || selector === child.localName);
  }
  return document;
}

function element(tag, children = [], attributes = {}, computedStyle = {}) {
  const node = { nodeType: 1, localName: tag, childNodes: children, attributes: Object.entries(attributes).map(([name, value]) => ({ name, value })), computedStyle };
  Object.defineProperty(node, 'textContent', { get: () => node.childNodes.map((child) => child.textContent).join('') });
  return node;
}
const text = (value) => ({ nodeType: 3, textContent: value });

function withDocument(body, operation) {
  const previousDocument = globalThis.document;
  const previousNode = globalThis.Node;
  globalThis.document = fakeDocument(body);
  globalThis.Node = { ELEMENT_NODE: 1, TEXT_NODE: 3 };
  try { return operation(); }
  finally {
    globalThis.document = previousDocument;
    globalThis.Node = previousNode;
  }
}

test('capture traverses visible SVG text and links rather than skipping the SVG subtree', () => {
  const svg = element('svg', [element('path', [], { d: 'GEOMETRY' }), element('text', [text('Chart text')]), element('a', [element('text', [text('Open chart')])], { href: '/chart' })]);
  withDocument(element('body', [svg]), () => {
    const capture = capturePage();
    const view = serializeLeanPage(capture.tree);
    assert.match(view.text, /Chart text/u);
    assert.match(view.text, /Open chart/u);
    assert.match(view.text, /href="\/chart"/u);
    assert.doesNotMatch(view.text, /GEOMETRY/u);
    assert.equal(view.controlHandles.length, 1);
  });
});

test('capture traverses hidden visibility parents to find explicitly visible descendants', () => {
  const visible = element('button', [text('Visible button')], {}, { visibility: 'visible' });
  const hidden = element('section', [text('Hidden own text'), visible], {}, { visibility: 'hidden' });
  const absent = element('section', [element('button', [text('Not rendered')])], {}, { display: 'none' });
  withDocument(element('body', [hidden, absent]), () => {
    const capture = capturePage();
    const view = serializeLeanPage(capture.tree);
    assert.match(view.text, /Visible button/u);
    assert.doesNotMatch(view.text, /Hidden own text|Not rendered/u);
    assert.equal(view.controlHandles.length, 1);
    assert.equal(capture.coverage.hiddenElements, 2);
  });
});

test('capture projects open-shadow slot content once and traverses accessible frames', () => {
  const button = element('button', [text('Slotted action')]);
  const slot = element('slot', [text('Unused fallback')]);
  slot.assignedNodes = () => [button];
  const widget = element('x-widget', [button]);
  widget.shadowRoot = { childNodes: [slot], querySelectorAll: () => [slot] };
  const sameOriginFrame = element('iframe');
  sameOriginFrame.contentDocument = fakeDocument(element('body', [element('a', [text('Frame link')], { href: '/frame' })]));
  const inaccessibleFrame = element('iframe');
  withDocument(element('body', [widget, sameOriginFrame, inaccessibleFrame]), () => {
    slot.ownerDocument = globalThis.document;
    slot.querySelectorAll = () => [];
    const capture = capturePage();
    const view = serializeLeanPage(capture.tree);
    assert.equal(capture.coverage.openShadowRoots, 1);
    assert.equal(capture.coverage.sameOriginFrames, 1);
    assert.equal(capture.coverage.inaccessibleFrames, 1);
    assert.equal((view.text.match(/Slotted action/gu) || []).length, 1);
    assert.doesNotMatch(view.text, /Unused fallback/u);
    assert.match(view.text, /Frame link/u);
    assert.equal(view.controlHandles.length, 2);
  });
});
