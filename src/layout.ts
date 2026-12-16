import { visibleTree, type TreeItem, type VisibilityOptions, type VisibleNode } from './visibility.js';

export type Direction = 'LR' | 'TB';

export interface NodeSize {
  width: number;
  height: number;
  /** Connector offset from the top in LR or the left in TB. Defaults to the midpoint. */
  anchor?: number;
}

export interface LayoutOptions<T> extends VisibilityOptions {
  /** Left to right (default) or top to bottom. */
  direction?: Direction;
  /** One size for every visible record, or measure each visible record once. */
  size?: NodeSize | ((node: VisibleNode<T>) => NodeSize);
  /** Space between columns in LR or rows in TB. */
  rankGap?: number;
  /** Space between neighboring subtrees that contain no fork. */
  siblingGap?: number;
  /** Space between roots or beside a subtree that forks. Defaults to twice siblingGap. */
  familyGap?: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface LayoutNode<T> extends VisibleNode<T>, Point {
  width: number;
  height: number;
  anchor: number;
}

export interface LayoutEdge {
  source: string;
  target: string;
  start: Point;
  end: Point;
  /** Cubic Bézier path in the same coordinates as the nodes, ready for an SVG d attribute. */
  path: string;
}

export interface TreeLayout<T> {
  nodes: LayoutNode<T>[];
  edges: LayoutEdge[];
  bounds: { width: number; height: number };
}

interface Subtree<T> {
  node: LayoutNode<T>;
  children: Subtree<T>[];
  crossSize: number;
  extent: number;
  anchor: number;
  hasFork: boolean;
  start: number;
}

function connect<T>(a: LayoutNode<T>, b: LayoutNode<T>, horizontal: boolean): LayoutEdge {
  const start = horizontal
    ? { x: a.x + a.width, y: a.y + a.anchor }
    : { x: a.x + a.anchor, y: a.y + a.height };
  const end = horizontal
    ? { x: b.x, y: b.y + b.anchor }
    : { x: b.x + b.anchor, y: b.y };
  const x = start.x + (end.x - start.x) / 2;
  const y = start.y + (end.y - start.y) / 2;
  const handles = horizontal
    ? `${x} ${start.y} ${x} ${end.y}`
    : `${start.x} ${y} ${end.x} ${y}`;
  return {
    source: a.id, target: b.id, start, end,
    path: `M${start.x} ${start.y} C${handles} ${end.x} ${end.y}`,
  };
}

function checkGap(name: string, value: number) {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be finite and non-negative`);
  }
}

/**
 * Measure ordered subtrees bottom-up, then place them top-down.
 * Each family reserves a complete interval perpendicular to the layout direction.
 */
export function layoutTree<T extends TreeItem>(
  items: readonly T[],
  options: LayoutOptions<T> = {},
): TreeLayout<T> {
  const { direction = 'LR', size = { width: 160, height: 48 } } = options;
  if (direction !== 'LR' && direction !== 'TB') throw new TypeError('direction must be LR or TB');
  const horizontal = direction === 'LR';
  const {
    rankGap = horizontal ? 84 : 72,
    siblingGap = horizontal ? 36 : 56,
    familyGap = siblingGap * 2,
  } = options;
  checkGap('rankGap', rankGap);
  checkGap('siblingGap', siblingGap);
  checkGap('familyGap', familyGap);

  const subtrees = new Map<string, Subtree<T>>();
  const rankSizes: number[] = [];
  const trees = visibleTree(items, options).map((visible): Subtree<T> => {
    const { id, depth, parentId } = visible;
    const measured = typeof size === 'function' ? size(visible) : size;
    const { width, height } = measured;
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      throw new RangeError(`Size for "${id}" must have finite, positive width and height`);
    }
    const crossSize = horizontal ? height : width;
    const { anchor = crossSize / 2 } = measured;
    if (!Number.isFinite(anchor) || anchor < 0 || anchor > crossSize) {
      throw new RangeError(`Anchor for "${id}" must be between 0 and ${crossSize}`);
    }

    rankSizes[depth] = Math.max(rankSizes[depth] ?? 0, horizontal ? width : height);
    const tree: Subtree<T> = {
      node: { ...visible, x: 0, y: 0, width, height, anchor },
      children: [], crossSize, extent: 0, anchor: 0, hasFork: false, start: 0,
    };
    if (parentId !== null) subtrees.get(parentId)!.children.push(tree);
    subtrees.set(id, tree);
    return tree;
  });

  // One common start per rank. A short node keeps its requested size.
  let rankStart = 0;
  const ranks = rankSizes.map(length => {
    const start = rankStart;
    rankStart += length + rankGap;
    return start;
  });

  // A larger neighboring family may shift this subtree but cannot stretch its inner gaps.
  for (let i = trees.length - 1; i >= 0; i--) {
    const tree = trees[i]!;
    const { node, children, crossSize } = tree;
    let extent = 0;
    let previous: Subtree<T> | undefined;
    for (const child of children) {
      if (previous) extent += previous.hasFork || child.hasFork ? familyGap : siblingGap;
      child.start = extent;
      extent += child.extent;
      previous = child;
    }

    const first = children[0];
    const last = previous;
    const anchor = first && last
      ? (first.anchor + last.start + last.anchor) / 2
      : node.anchor;
    // A tall parent can extend above its children. Translate the entire family together.
    const nodeStart = anchor - node.anchor;
    const offset = Math.max(0, -nodeStart);
    tree.extent = Math.max(extent, nodeStart + crossSize) + offset;
    tree.anchor = anchor + offset;
    tree.hasFork = children.length > 1 || children.some(child => child.hasFork);
    for (const child of children) child.start += offset;
  }

  let nextRoot = 0;
  const bounds = { width: 0, height: 0 };
  const edges: LayoutEdge[] = [];
  const nodes = trees.map(tree => {
    const { node } = tree;
    if (node.parentId === null) {
      tree.start = nextRoot;
      nextRoot += tree.extent + familyGap;
    }
    for (const child of tree.children) child.start += tree.start;
    const cross = tree.start + (tree.anchor - node.anchor);
    const rank = ranks[node.depth]!;
    node.x = horizontal ? rank : cross;
    node.y = horizontal ? cross : rank;
    bounds.width = Math.max(bounds.width, node.x + node.width);
    bounds.height = Math.max(bounds.height, node.y + node.height);
    if (node.parentId !== null) {
      edges.push(connect(subtrees.get(node.parentId)!.node, node, horizontal));
    }
    return node;
  });
  if (!Number.isFinite(bounds.width) || !Number.isFinite(bounds.height)) {
    throw new RangeError('Layout bounds exceed the numeric range');
  }
  return { nodes, edges, bounds };
}
