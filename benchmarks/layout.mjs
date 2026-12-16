import { performance } from 'node:perf_hooks';
import { strict as assert } from 'node:assert';
import dagre from '@dagrejs/dagre';
import { flextree } from 'd3-flextree';
import { layoutTree } from '../dist/index.js';

// All adapters receive the same flat rows and return top-left rectangles.
// Heights vary across labels. The gap below each rank is the same in all runs.
const gap = 20;
const rankGap = 40;
const engines = {
  map(items) {
    return layoutTree(items, {
      direction: 'TB',
      size: ({ data }) => data,
      rankGap,
      siblingGap: gap,
      familyGap: gap,
    }).nodes;
  },
  flextree(items) {
    const rows = new Map(items.map((item) => [item.id, { ...item, children: [] }]));
    for (const row of rows.values()) if (row.parentId) rows.get(row.parentId).children.push(row);
    const layout = flextree({
      nodeSize: (n) => [n.data.width, n.data.height + rankGap],
      spacing: gap,
    });
    const tree = layout.hierarchy(rows.get(items[0].id));
    layout(tree);
    return tree.descendants().map(({ data, x, y }) => ({
      id: data.id,
      x: x - data.width / 2,
      y,
      width: data.width,
      height: data.height,
    }));
  },
  dagre(items) {
    const g = new dagre.graphlib.Graph().setGraph({
      rankdir: 'TB',
      nodesep: gap,
      ranksep: rankGap,
    });
    g.setDefaultEdgeLabel(() => ({}));
    for (const { id, parentId, width, height } of items) {
      g.setNode(id, { width, height });
      if (parentId) g.setEdge(parentId, id);
    }
    dagre.layout(g);
    return items.map(({ id, width, height }) => {
      const { x, y } = g.node(id);
      return { id, x: x - width / 2, y: y - height / 2, width, height };
    });
  },
};

function fixture(count, parent) {
  return Array.from({ length: count }, (_, i) => ({
    id: `n${i}`,
    parentId: i ? `n${parent(i)}` : null,
    width: 88 + ((i * 19) % 89),
    height: 32 + ((i * 7) % 29),
  }));
}

const fixtures = {
  Balanced: fixture(364, (i) => Math.floor((i - 1) / 3)),
  Wide: fixture(320, () => 0),
  Nested: fixture(320, (i) => i - 1),
  Uneven: fixture(360, (i) => (i < 25 ? 0 : i % 4 ? Math.floor(i / 4) : i - 1)),
};

function verify(input, boxes) {
  assert.equal(boxes.length, input.length);
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const rows = new Map();
  for (const item of input) {
    const b = byId.get(item.id);
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y));
    if (item.parentId) {
      const parent = byId.get(item.parentId);
      assert.ok(b.y >= parent.y + parent.height - 1e-6);
      if (!rows.has(item.parentId)) rows.set(item.parentId, []);
      rows.get(item.parentId).push(b.x + b.width / 2);
    }
  }
  for (const a of boxes)
    for (const b of boxes)
      if (a !== b) {
        assert.ok(
          a.x + a.width <= b.x + 1e-6 ||
            b.x + b.width <= a.x + 1e-6 ||
            a.y + a.height <= b.y + 1e-6 ||
            b.y + b.height <= a.y + 1e-6,
          `Overlap: ${a.id}, ${b.id}`,
        );
      }
  const span = (coord, size) =>
    Math.ceil(
      Math.max(...boxes.map((b) => b[coord] + b[size])) - Math.min(...boxes.map((b) => b[coord])),
    );
  return {
    width: span('x', 'width'),
    height: span('y', 'height'),
    ordered: [...rows.values()].every((group) => group.every((v, i) => !i || v > group[i - 1])),
  };
}

const results = [];
for (const [shape, input] of Object.entries(fixtures)) {
  const runs = Object.keys(engines);
  const samples = new Map(runs.map((name) => [name, []]));
  const metrics = {};
  for (let turn = 0; turn < 24; turn++) {
    runs.push(runs.shift());
    for (const name of runs) {
      const start = performance.now();
      const boxes = engines[name](input);
      const time = performance.now() - start;
      if (turn === 0) metrics[name] = verify(input, boxes);
      if (turn >= 3) samples.get(name).push(time);
    }
  }
  for (const [engine, times] of samples) {
    times.sort((a, b) => a - b);
    results.push({ shape, n: input.length, engine, ms: +times[10].toFixed(3), ...metrics[engine] });
  }
}
console.table(results);
