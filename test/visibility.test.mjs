import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { layoutTree, visibleTree } from '@fi3ld-org/map';

const forest = Object.freeze([
  { id: 'moss', parentId: 'shade' },
  { id: 'trees', parentId: 'garden' },
  { id: 'grove', parentId: null },
  { id: 'fig', parentId: 'trees' },
  { id: 'garden' },
  { id: 'shade', parentId: 'garden' },
  { id: 'oak', parentId: 'trees' },
  { id: 'acorn', parentId: 'oak' },
  { id: 'pine', parentId: 'trees' },
].map(row => Object.freeze(row)));

const ids = options => visibleTree(forest, options).map(node => node.id);

test('input order governs roots and siblings, even when children precede parents', () => {
  assert.deepEqual(ids(), ['grove', 'garden', 'trees', 'fig', 'oak', 'acorn', 'pine', 'shade', 'moss']);
  const visible = visibleTree(forest, { rootId: 'trees' });
  assert.equal(visible[0].parentId, null);
  assert.equal(visible[0].data.parentId, 'garden');
  assert.equal(visible[0].data, forest[1]);
  assert.equal(visible[0].childCount, 3);
  assert.equal(visible[0].hiddenCount, 0);
});

test('collapsed counts include hidden subtrees once, even with nested closures', () => {
  const collapsed = new Set(['trees', 'oak', 'old']);
  const visible = visibleTree(forest, { collapsed });
  assert.deepEqual(visible.map(n => [n.id, n.hiddenCount]), [
    ['grove', 0], ['garden', 0], ['trees', 4], ['shade', 0], ['moss', 0],
  ]);
  assert.deepEqual(ids({ collapsed: new Set(['garden']) }), ['grove', 'garden']);
});

test('ancestors omit side branches without consuming subtree depth', () => {
  const options = { rootId: 'oak', includeAncestors: true, maxDepth: 0 };
  const nodes = visibleTree(forest, options);
  assert.deepEqual(nodes.map(n => [n.id, n.depth, n.ancestor, n.hiddenCount]), [
    ['garden', 0, true, 2], ['trees', 1, true, 2], ['oak', 2, false, 1],
  ]);
  assert.deepEqual(ids({ ...options, maxDepth: 1 }), ['garden', 'trees', 'oak', 'acorn']);
  assert.deepEqual(ids({ maxDepth: 0 }), ['grove', 'garden']);
});

test('reveal exposes just the necessary path through closure and depth limits', () => {
  const options = { maxDepth: 1, collapsed: new Set(['trees', 'oak']) };
  const before = visibleTree(forest, options);
  const reveal = visibleTree(forest, { ...options, revealId: 'acorn' });
  assert.deepEqual(reveal.map(n => [n.id, n.hiddenCount]), [
    ['grove', 0], ['garden', 0], ['trees', 2], ['oak', 0], ['acorn', 0], ['shade', 1],
  ]);
  assert.deepEqual(options.collapsed, new Set(['trees', 'oak']));
  assert.deepEqual(visibleTree(forest, options), before);
  assert.deepEqual(ids({ rootId: 'garden', maxDepth: 0, revealId: 'oak' }), ['garden', 'trees', 'oak']);
});

test('reject invalid forests before filtering or measuring', () => {
  let calls = 0;
  const root = { id: 'valid' };
  const invalid = rows => () => layoutTree([root, ...rows], {
    rootId: root.id,
    size() { calls++; return { width: 10, height: 10 }; },
  });
  assert.throws(invalid([{ id: '' }]), /non-empty/);
  assert.throws(invalid([{ id: 1 }]), /non-empty/);
  assert.throws(invalid([{ id: 'a', parentId: 'gone' }]), /Missing parent "gone" for "a"/);
  assert.throws(invalid([root]), /Duplicate id/);
  assert.throws(invalid([{ id: 'x', parentId: 'x' }]), /Cycle through "x"/);
  assert.throws(invalid([
    { id: 'tail', parentId: 'a' }, { id: 'a', parentId: 'b' }, { id: 'b', parentId: 'a' },
  ]), /Cycle through "[ab]"/);
  assert.equal(calls, 0);
  assert.throws(() => ids({ rootId: 'x' }), /Unknown id/);
  assert.throws(() => ids({ revealId: 'x' }), /Unknown id/);
  assert.throws(() => ids({ rootId: 'trees', revealId: 'shade' }), /outside subtree/);
  for (const maxDepth of [NaN, -1, 2.5, Infinity]) {
    assert.throws(() => ids({ maxDepth }), /maxDepth/);
  }
});

test('user IDs stay opaque, including names with special object keys', () => {
  const items = [{ id: '__proto__' }, { id: 'constructor', parentId: '__proto__' }];
  assert.deepEqual(visibleTree(items).map(n => n.id), ['__proto__', 'constructor']);
});
