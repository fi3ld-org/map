# Map

[![@fi3ld-org/map on npm](https://img.shields.io/npm/v/@fi3ld-org/map)](https://www.npmjs.com/package/@fi3ld-org/map)

Give Map a list of records with parent IDs. It returns **node rectangles, connector paths and the size of the diagram**. Use those coordinates to draw a file explorer, organization chart or interactive tree in HTML, SVG or Canvas.

Map runs in a browser or on a server. It has no runtime dependencies. The layout and visibility algorithms come from FI3LD, with the rendering and application state left to you.

[Explore Leaf Atlas in your browser](https://diciminuti.github.io/#map)

[![Leaf Atlas shows six illustrated trees grouped by leaf shape. The selected ginkgo has an enlarged illustration and a field note.](https://raw.githubusercontent.com/fi3ld-org/map/main/docs/preview.png)](https://diciminuti.github.io/#map)

[Vertical layout](https://raw.githubusercontent.com/fi3ld-org/map/main/docs/vertical.png) · [Phone layout](https://raw.githubusercontent.com/fi3ld-org/map/main/docs/mobile.png) · [Minimal interactive example](https://github.com/fi3ld-org/map/blob/main/examples/collapsible.html)

## Install

```sh
pnpm add @fi3ld-org/map
```

With npm, run `npm install @fi3ld-org/map`. Use Node.js 22.14 or newer.

## Use Map in another project

The ES module includes TypeScript declarations.

### Your first layout

```js
import { layoutTree } from '@fi3ld-org/map';

const items = [
  { id: 'garden', title: 'Garden' },
  { id: 'trees', parentId: 'garden', title: 'Trees' },
  { id: 'oak', parentId: 'trees', title: 'English oak' },
];

const { nodes, edges, bounds } = layoutTree(items, {
  collapsed: new Set(['trees']),
});

for (const node of nodes) {
  console.log(node.data.title, node.x, node.y, node.hiddenCount);
}
// Garden 0 0 0
// Trees 244 0 1
```

Place **Garden** at the origin and **Trees** 244 units to its right. The hidden count lets your UI indicate that opening **Trees** reveals another item. To expand the branch, call `layoutTree(items)` again without the collapsed ID.

### Render the result

- Use `bounds.width` and `bounds.height` for the drawing area. Add your own padding for outside strokes, shadows and focus rings.
- Draw each connector behind the nodes. In SVG, assign `edge.path` to a path element’s `d` attribute. For custom routing, use `edge.start` and `edge.end`.
- Position each node by its top-left corner `x, y` and use the returned `width` and `height`. In HTML, set `box-sizing: border-box` so borders and padding stay inside the measured rectangle.

The [small browser example](https://github.com/fi3ld-org/map/blob/main/examples/collapsible.html) uses native buttons and SVG. Open [the running example](http://127.0.0.1:4174/simple) while `pnpm demo` is active. The [full demo](https://github.com/fi3ld-org/map/blob/main/demo/app.ts) adds keyboard navigation, search, responsive sizing and zoom.

For a server-side example, run these commands from the cloned repository.

```sh
pnpm build
node examples/chart.mjs > chart.svg
node examples/outline.mjs
node examples/outline.mjs paris
```

[chart.mjs](https://github.com/fi3ld-org/map/blob/main/examples/chart.mjs) generates a standalone diagram. [outline.mjs](https://github.com/fi3ld-org/map/blob/main/examples/outline.mjs) uses the visibility algorithm alone to reveal a search match while keeping its siblings hidden.

### Using React Flow

[Run the React Flow example](https://github.com/fi3ld-org/map/blob/main/examples/react-flow/README.md) to search inside two collapsed branches without permanently opening either of them. The [adapter](https://github.com/fi3ld-org/map/blob/main/examples/react-flow/to-flow.ts) converts each visible item to a canvas node. [See the result](https://raw.githubusercontent.com/fi3ld-org/map/main/docs/react-flow.png).

Use Map for placement and React Flow for the interactive canvas. Create a [React Flow node](https://reactflow.dev/api-reference/types/node) for each rectangle with `position: { x, y }`, `style: { width, height }` and a [top-left origin](https://reactflow.dev/api-reference/types/node-origin). Leave `parentId` off the React Flow node because [subflows](https://reactflow.dev/learn/layouting/sub-flows) use parent-relative coordinates. Give each edge a stable ID, copy its `source` and `target`, and align the [handles](https://reactflow.dev/learn/customization/handles) with Map’s anchors.

### When to use another layout

Map works well when sibling order matters, a record has at most one parent and search needs to reveal an item in a collapsed tree. [D3 Flextree](https://github.com/Klortho/d3-flextree) can fit irregular subtrees closer together. [Dagre](https://github.com/dagrejs/dagre) handles directed graphs with multiple parents. [Run the comparison](https://github.com/fi3ld-org/map/blob/main/benchmarks/README.md) to check dimensions, ordering and computation time on four inputs.

## API

### Input records

Both functions accept a flat array. Each record needs a unique, non-empty string `id`. Set `parentId` to another record’s ID, or omit it or use `null` for a root. Multiple roots form a forest. Parents may occur after their children. Array order determines the order of roots and siblings.

The functions leave the records and options untouched. The `data` property on each returned node refers to your original record, preserving its TypeScript type.

### `visibleTree(items, options?)`

Returns an array in preorder, so every parent comes before its children. Pass these same options to `layoutTree` to filter before measuring.

| Option | Effect |
| --- | --- |
| `rootId` | Select one subtree. By default all roots are visible. |
| `includeAncestors` | Prepend the path to the selected root, excluding side branches. Defaults to `false`. |
| `collapsed` | A `ReadonlySet<string>` of IDs whose descendants should be hidden. Unknown IDs are ignored so a saved view can outlive a removed item. |
| `maxDepth` | Maximum edge distance from each selected root. Zero keeps only the root and any requested ancestors. Omit for unlimited depth. |
| `revealId` | Open only the steps needed to reach this item through closed or depth-limited branches. Existing collapse state is preserved. |

Each node has `id`, `data`, the visible `parentId`, and a zero-based `depth` that includes prepended ancestors. The `ancestor` flag marks those extra path nodes. `childCount` counts all direct children before filtering. `hiddenCount` counts the items omitted **at this node**, including the descendants of each omitted child. A visible child accounts for its own hidden items separately.

### `layoutTree(items, options?)`

Returns `{ nodes, edges, bounds }`. Each visible node also receives `x`, `y`, `width`, `height` and `anchor`. Each edge carries the `source` and `target` IDs, its endpoint coordinates and an SVG path string.

| Option | Meaning | Default |
| --- | --- | --- |
| `direction` | `'LR'` grows to the right. `'TB'` grows downward. | `'LR'` |
| `size` | A shared size or a function called once per visible node. | `{ width: 160, height: 48 }` |
| `rankGap` | Space between columns or rows. | 84 in LR, 72 in TB |
| `siblingGap` | Space between neighboring subtrees without forks. | 36 in LR, 56 in TB |
| `familyGap` | Space between roots or beside a subtree that forks. | Twice `siblingGap` |

For mixed-height cards, put the connector in the center of each header. Here the header is 44 units tall, even when the body opens.

```js
const chart = layoutTree(items, {
  size: ({ id }) => ({
    width: 190,
    height: id === 'trees' ? 120 : 44,
    anchor: 22,
  }),
});
```

The optional `anchor` is measured from the top in LR and from the left in TB. It defaults to the midpoint of that side. Provide sizes that fit your content and recalculate after fonts or content change. The library never reads the DOM.

## How placement works

Map measures each visible subtree from the leaves up, then places it from the roots down. It centers the parent’s connector between its first and last child connectors. A large neighboring branch can move the group while preserving the spacing inside it. Each row or column reserves space for its largest node. Individual nodes keep their requested dimensions.

The algorithm uses iterative traversals and linear space. Indexing and visibility visit the input in linear time. Placement scales with the number of visible nodes, plus the cost of your size callback. Map reserves the entire span of each subtree. This keeps families visually separate and can leave extra space around sparse branches. If your priority is fitting a dense overview into a small area, compare the result with a compact [tidy-tree layout](https://d3js.org/d3-hierarchy/tree).

## Run the demo locally

Use Node.js 22.14 or newer and pnpm 10.24.0.

```sh
git clone https://github.com/fi3ld-org/map.git
cd map
pnpm install
pnpm demo
```

Open [Leaf Atlas](http://127.0.0.1:4174/) at the address printed in the terminal. The demo serves its code and original SVG illustrations locally. Set `PORT` to choose another port.

Try collapsing **Lobed**, then search for `oak`. The branch opens and the illustrated plate changes. Switch to **Vertical** to see how the same data fits a different set of node sizes.

Use Tab to reach a node, the arrow keys to visit its neighbors, and Enter or Space to activate it. The keyboard button lists shortcuts and lets you turn off single-key commands. Drag the empty background with a mouse or a finger at any zoom level. Select **Fit to view** or press **0** to recenter.

<details>
<summary>Install a local build in another project</summary>

After installing dependencies in the clone, run `pnpm pack`. In a project next to `map/`, install the archive with either package manager.

```sh
pnpm add ../map/fi3ld-org-map-0.1.0.tgz
# or
npm install ../map/fi3ld-org-map-0.1.0.tgz
```

</details>

## Boundaries and checks

Map handles rooted trees and forests with one parent per record. It rejects duplicate or empty IDs, missing parents and cycles anywhere in the input, including hidden branches. Unknown roots or reveal targets, and a reveal outside the selected subtree, also throw. Supply finite positive dimensions, non-negative finite gaps, anchors within the node side and non-negative integer depth limits.

Filter private data **before** passing it to Map. Hiding a branch is a display choice. Your application owns permissions, interaction state, labels and rendering.

```sh
pnpm check
pnpm test
pnpm exec playwright install chromium
pnpm test:browser
pnpm screenshot
```

The [unit tests](https://github.com/fi3ld-org/map/tree/main/test) check malformed input, temporary reveals, forest ordering, variable sizes, non-overlap, 25,000-deep chains and 10,000 siblings. The [browser checks](https://github.com/fi3ld-org/map/blob/main/scripts/browser.mjs) exercise real keyboard, mouse and emulated touch input, compare SVG endpoints with displayed node bounds and run axe-core on several UI states. Automated scans cover only part of accessibility testing. The screenshot command repeats those checks and refreshes the images in `docs/`.

## License

[MIT](https://github.com/fi3ld-org/map/blob/main/LICENSE)
