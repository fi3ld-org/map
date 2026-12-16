import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { layoutTree } from '@fi3ld-org/map';

const mixed = [
  { id: 'collection', width: 100, height: 60 },
  { id: 'a', parentId: 'collection', width: 80, height: 180 },
  { id: '1', parentId: 'a', width: 80, height: 72 },
  { id: '2', parentId: 'a', width: 54, height: 48 },
  { id: 'b', parentId: 'collection', width: 290, height: 30 },
  { id: '3', parentId: 'b', width: 220, height: 44 },
  { id: '4', parentId: 'b', width: 140, height: 240 },
  { id: '5', parentId: '4', width: 100, height: 60 },
  { id: '6', parentId: '4', width: 80, height: 74 },
  { id: '7', parentId: '4', width: 96, height: 62 },
  { id: '8', parentId: '4', width: 54, height: 48 },
  { id: 'extra', width: 54, height: 48 },
];
const size = ({ data }) => ({ width: data.width, height: data.height, anchor: 15 });

function checkGeometry({ nodes, edges, bounds }, direction) {
  const horizontal = direction === 'LR';
  const byId = new Map(nodes.map(node => [node.id, node]));
  const crossStart = node => horizontal ? node.y : node.x;
  const crossEnd = node => crossStart(node) + (horizontal ? node.height : node.width);
  const anchor = node => crossStart(node) + node.anchor;
  const siblings = new Map();
  for (const node of nodes) {
    const group = siblings.get(node.parentId) ?? [];
    group.push(node);
    siblings.set(node.parentId, group);
    assert.ok(node.x >= 0 && node.y >= 0);
    assert.ok(node.x + node.width <= bounds.width);
    assert.ok(node.y + node.height <= bounds.height);
  }
  assert.equal(edges.length, nodes.length - siblings.get(null).length);
  for (const { source, target, start, end, path } of edges) {
    const a = byId.get(source);
    const b = byId.get(target);
    assert.equal(b.parentId, a.id);
    assert.equal(b.depth, a.depth + 1);
    assert.deepEqual(start, horizontal ? { x: a.x + a.width, y: anchor(a) }
      : { x: anchor(a), y: a.y + a.height });
    assert.deepEqual(end, horizontal ? { x: b.x, y: anchor(b) } : { x: anchor(b), y: b.y });
    assert.ok(horizontal ? end.x >= start.x : end.y >= start.y);
    assert.ok(path.startsWith(`M${start.x} ${start.y} C`) && path.endsWith(` ${end.x} ${end.y}`));
  }
  const intervals = new Map();
  for (const node of nodes.toReversed()) {
    const children = siblings.get(node.id) ?? [];
    const descendants = children.map(child => intervals.get(child.id));
    intervals.set(node.id, {
      min: Math.min(crossStart(node), ...descendants.map(d => d.min)),
      max: Math.max(crossEnd(node), ...descendants.map(d => d.max)),
    });
    if (children.length) {
      const midpoint = (anchor(children[0]) + anchor(children.at(-1))) / 2;
      assert.ok(Math.abs(anchor(node) - midpoint) < 1e-8, 'parent aligns with outer child anchors');
    }
  }
  for (const group of siblings.values()) {
    for (let i = 1; i < group.length; i++) {
      const prev = intervals.get(group[i - 1].id);
      const next = intervals.get(group[i].id);
      assert.ok(prev.max <= next.min + 1e-8, 'ordered families occupy disjoint intervals');
    }
  }
  for (const [i, a] of nodes.entries()) {
    for (const b of nodes.slice(i + 1)) {
      assert.ok(
        a.x + a.width <= b.x || b.x + b.width <= a.x ||
        a.y + a.height <= b.y || b.y + b.height <= a.y,
        `${a.id} should not overlap ${b.id}`,
      );
    }
  }
}

for (const direction of ['LR', 'TB']) {
  test(`${direction} keeps custom sizes, ports, spacing and separate roots`, () => {
    const layout = layoutTree(mixed, { direction, size });
    checkGeometry(layout, direction);
    assert.deepEqual(layoutTree(mixed, { direction, size }), layout);
    for (const node of layout.nodes) {
      assert.equal(node.width, node.data.width);
      assert.equal(node.height, node.data.height);
    }
    const distance = ({ nodes }) => {
      const a = nodes.find(n => n.id === '1');
      const b = nodes.find(n => n.id === '2');
      return direction === 'LR' ? b.y - a.y - a.height : b.x - a.x - a.width;
    };
    assert.equal(distance(layout), direction === 'LR' ? 36 : 56);
    const closed = layoutTree(mixed, { direction, size, collapsed: new Set(['b']) });
    checkGeometry(closed, direction);
    assert.equal(distance(closed), distance(layout), 'a neighboring branch cannot stretch siblings');
  });

  test(`${direction} handles uneven generated forests and mixed collapse`, () => {
    let seed = 121;
    const random = n => {
      seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
      return Math.floor(seed / 2 ** 32 * n);
    };
    for (let pass = 0; pass < 30; pass++) {
      const rows = Array.from({ length: 100 }, (_, i) => ({
        id: String(i), parentId: i && random(10) ? String(random(i)) : null,
        width: 1 + random(600) / 2, height: 1 + random(380) / 2,
      }));
      const collapsed = new Set(rows.filter(() => random(6) === 0).map(row => row.id));
      const layout = layoutTree(rows, {
        direction, size: ({ data }) => data, collapsed, revealId: '75',
        rankGap: random(15), siblingGap: random(10), familyGap: random(12),
      });
      checkGeometry(layout, direction);
    }
  });
}

test('empty forests, singletons and zero gaps have tight bounds', () => {
  assert.deepEqual(layoutTree([]), { nodes: [], edges: [], bounds: { width: 0, height: 0 } });
  assert.deepEqual(layoutTree([{ id: 'a' }]).bounds, { width: 160, height: 48 });
  const result = layoutTree([{ id: 'a' }, { id: 'b', parentId: 'a' }, { id: 'c', parentId: 'a' }], {
    size: { width: 1, height: 1 }, rankGap: 0, siblingGap: 0,
  });
  assert.deepEqual(result.bounds, { width: 2, height: 2 });
  checkGeometry(result, 'LR');
});

test('invalid dimensions, anchors and options fail explicitly', () => {
  const draw = options => () => layoutTree([{ id: 'r' }, { id: 's', parentId: 'r' }], options);
  assert.throws(draw({ direction: 'RL' }), /direction/);
  for (const bad of [0, -1, NaN, Infinity]) {
    assert.throws(draw({ size: { width: bad, height: 1 } }), /Size/);
    assert.throws(draw({ size: () => ({ height: bad, width: 1 }) }), /Size/);
  }
  for (const anchor of [-1, 2, NaN, Infinity]) {
    assert.throws(draw({ size: { width: 1, height: 1, anchor } }), /Anchor/);
  }
  for (const key of ['rankGap', 'familyGap', 'siblingGap']) {
    assert.throws(draw({ [key]: -1 }), new RegExp(key));
    assert.throws(draw({ [key]: Infinity }), new RegExp(key));
  }
  assert.throws(draw({ size: { width: Number.MAX_VALUE, height: 1 } }), /bounds/);
});

test('wide forests measure exactly once per visible node', () => {
  const items = [{ id: 'root' }];
  for (let i = 0; i < 10_000; i++) items.push({ id: String(i), parentId: 'root' });
  let calls = 0;
  const measure = () => { calls++; return { width: 100, height: 30 }; };
  const visible = layoutTree(items, { size: measure });
  assert.equal(calls, 10_001);
  assert.equal(visible.edges.length, 10_000);
  const closed = layoutTree(items, { size: measure, collapsed: new Set(['root']) });
  assert.equal(calls, 10_002);
  assert.equal(closed.nodes[0].hiddenCount, 10_000);
});

test('deep chains avoid recursion in indexing, reveal, counts and placement', () => {
  const items = Array.from({ length: 25_000 }, (_, i) => ({
    id: String(i), parentId: i ? String(i - 1) : null,
  }));
  const result = layoutTree(items, { revealId: '24999', maxDepth: 0 });
  assert.equal(result.nodes.at(-1).depth, items.length - 1);
  assert.equal(result.bounds.height, 48);
  assert.equal(layoutTree(items, { maxDepth: 0 }).nodes[0].hiddenCount, 24_999);
});
