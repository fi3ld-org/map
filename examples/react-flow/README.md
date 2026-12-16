# Map with React Flow

This example connects an ordered tree to React Flow. Try finding **Offline sync** while **Engineering** and **Web** are both closed. The result appears with its ancestors. Neither sibling is revealed. Clear the result and both branches are still closed.

![The path to Offline sync is visible with one item still hidden under each of Engineering and Web.](../../docs/react-flow.png)

From the repository root, build Map locally. This example links that build, so it needs no published package.

```sh
pnpm install
pnpm build
cd examples/react-flow
pnpm install
pnpm demo
```

Open the address printed by Vite. Try panning the background, using the zoom buttons and toggling a section with Space.

## Which library does what?

- [Map](../../src/layout.ts) handles visibility, sibling order, hidden counts, rectangle positions and overall bounds.
- [The app](main.tsx) keeps the set of collapsed IDs separate from the temporary search result. It supplies the button labels and sizes.
- [The adapter](to-flow.ts) translates the layout to React Flow nodes and edges. Copy it for a left-to-right tree with centered handles. For vertical trees, switch source and target positions to bottom and top.
- [React Flow](https://reactflow.dev/learn/layouting/layouting) renders the canvas and connections. It manages pan and zoom. This example uses React Flow's own edges, so it doesn't need Map's SVG paths.

Map returns absolute coordinates. Passing a node's `parentId` on to React Flow would position it relative to its parent a second time. Each edge already identifies that relationship.

To verify the integration, run `pnpm build`, `pnpm exec playwright install chromium` and `pnpm test` here. Run `pnpm test --capture` to recreate the screenshot.
