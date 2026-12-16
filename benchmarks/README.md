# Compare tree layouts

Which matters more for your data, preserving the order of the rows or fitting the drawing into a smaller area? This script lets you compare the same four synthetic inputs using Map, [D3 Flextree](https://github.com/Klortho/d3-flextree) and [Dagre](https://github.com/dagrejs/dagre).

From the repository root:

```sh
pnpm install
pnpm build
cd benchmarks
pnpm install
pnpm compare
```

The comparison dependencies are local to this directory. They are never loaded by Map or the Leaf Atlas demo.

## What to look for

Every adapter takes flat parent IDs and variable rectangle sizes. It returns top-left coordinates in a top-down layout. The requested sibling gap is 20 and the rank gap is 40. The first run checks for missing rows, non-finite coordinates, a child above its parent or two overlapping rectangles.

- **ms** is the median of 21 runs after three warm-ups. The order of the engines rotates. This includes input conversion and each engine's own layout work, including any connector calculations it normally performs. No HTML, SVG rendering, I/O or overlap checks are timed.
- **width** and **height** describe the bounding box of the rectangles, rounded up. Edges and padding are excluded.
- **ordered** checks whether the centers of siblings increase from left to right in their input order. Reordering siblings is valid for general graph layout.

On the uneven 360-node fixture with these pinned versions, Map occupied 32,627 × 531 layout units, D3 Flextree 30,501 × 490 and Dagre 27,803 × 531. Map and D3 Flextree kept sibling order on that input. Dagre used less width and reordered siblings. On the 320-node chain, all three used 176 × 27,466.

Map reserves a full band for each subtree. This keeps families apart and simplifies placing variable-size items, at a possible cost in empty space. A contour-based layout can pack irregular trees more tightly. Dagre also addresses directed graphs that Map cannot represent. The measured timings depend on hardware, runtime and adapter choices. For a useful comparison, add your own tree to [the fixtures](layout.mjs) and test rendering separately.
