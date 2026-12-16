// Run with "node examples/outline.mjs" or "node examples/outline.mjs paris".
import { visibleTree } from '@fi3ld-org/map';

const places = [
  { id: 'eu', label: 'Europe' },
  { id: 'fr', parentId: 'eu', label: 'France' },
  { id: 'paris', parentId: 'fr', label: 'Paris' },
  { id: 'lyon', parentId: 'fr', label: 'Lyon' },
  { id: 'es', parentId: 'eu', label: 'Spain' },
  { id: 'madrid', parentId: 'es', label: 'Madrid' },
];

const rows = visibleTree(places, {
  collapsed: new Set(['fr']),
  revealId: process.argv[2],
});

for (const { depth, data, hiddenCount } of rows) {
  const count = hiddenCount ? ` (+${hiddenCount} hidden)` : '';
  console.log('  '.repeat(depth) + data.label + count);
}
