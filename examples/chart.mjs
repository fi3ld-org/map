// Generate a standalone SVG with "node examples/chart.mjs > chart.svg".
import { layoutTree } from '@fi3ld-org/map';

const teams = [
  { id: 'studio', label: 'Studio' },
  { id: 'design', parentId: 'studio', label: 'Design' },
  { id: 'engineering', parentId: 'studio', label: 'Engineering' },
  { id: 'product', parentId: 'studio', label: 'Research & testing' },
];
const { nodes, edges, bounds } = layoutTree(teams, {
  direction: 'TB',
  size: ({ data }) => ({ width: data.label.length * 9 + 32, height: 48 }),
  siblingGap: 16,
  rankGap: 52,
});

function text(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

const margin = 8;
const width = bounds.width + margin * 2;
const height = bounds.height + margin * 2;

console.log(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-margin} ${-margin} ${width} ${height}">
  <title>Studio teams</title>`);
for (const edge of edges) {
  console.log(`  <path d="${edge.path}" stroke="#517356" stroke-width="2" fill="none"/>`);
}
for (const { data, x, y, width, height } of nodes) {
  console.log(`  <g transform="translate(${x} ${y})">
    <rect width="${width}" height="${height}" rx="7" fill="#ecf1e4" stroke="#517356"/>
    <text x="${width / 2}" y="${height / 2 + 5}" text-anchor="middle" fill="#17392c" font-family="monospace" font-size="14">${text(data.label)}</text>
  </g>`);
}
console.log('</svg>');
