import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

const example = (name, ...args) =>
  execFileSync(process.execPath, [`examples/${name}.mjs`, ...args], { encoding: 'utf8' });

test('outline shows a hidden count, then reveals one path', () => {
  assert.equal(example('outline'), 'Europe\n  France (+2 hidden)\n  Spain\n    Madrid\n');
  assert.equal(example('outline', 'paris'), 'Europe\n  France (+1 hidden)\n    Paris\n  Spain\n    Madrid\n');
});

test('server-side SVG includes one path per edge and escapes text', () => {
  const svg = example('chart');
  assert.equal(svg.match(/<path /g).length, 3);
  assert.equal(svg.match(/<rect /g).length, 4);
  assert.match(svg, /Research &amp; testing/);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
});
