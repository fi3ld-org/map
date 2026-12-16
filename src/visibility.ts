/** Input order determines root and sibling order. Parents may occur after their children. */
export interface TreeItem {
  readonly id: string;
  readonly parentId?: string | null;
}

export interface VisibilityOptions {
  /** Limit the forest to one subtree. */
  rootId?: string;
  /** Prepend the path to rootId, omitting siblings along that path. */
  includeAncestors?: boolean;
  /** Hide descendants of these nodes. Stale IDs are ignored. */
  collapsed?: ReadonlySet<string>;
  /** Edge distance from each selected root, excluding any prepended ancestors. */
  maxDepth?: number;
  /** Temporarily expose the path to this item through collapsed or depth-limited branches. */
  revealId?: string;
}

export interface VisibleNode<T> {
  readonly id: string;
  /** Parent in this view. The original parent is still available on data. */
  readonly parentId: string | null;
  /** Zero-based depth in the view, including prepended ancestors. */
  readonly depth: number;
  readonly data: T;
  readonly ancestor: boolean;
  /** Number of direct children before filtering. */
  readonly childCount: number;
  /** Number of items removed at this node, including descendants of omitted children. */
  readonly hiddenCount: number;
}

interface Branch<T> {
  id: string;
  parentId: string | null;
  data: T;
  children: Branch<T>[];
  size: number;
}

function indexForest<T extends TreeItem>(items: readonly T[]) {
  const byId = new Map<string, Branch<T>>();
  const roots: Branch<T>[] = [];
  for (const data of items) {
    const { id, parentId = null } = data;
    if (typeof id !== 'string' || id.length === 0) {
      throw new TypeError('Each item needs a non-empty string id');
    }
    if (byId.has(id)) throw new Error(`Duplicate id "${id}"`);
    byId.set(id, { id, parentId, data, children: [], size: 1 });
  }
  for (const branch of byId.values()) {
    if (branch.parentId === null) {
      roots.push(branch);
    } else {
      const parent = byId.get(branch.parentId);
      if (!parent) throw new Error(`Missing parent "${branch.parentId}" for "${branch.id}"`);
      parent.children.push(branch);
    }
  }

  // Each item has at most one parent, so only cyclic components have no path to a root.
  // Validate the entire input, even when the caller displays a narrow subtree.
  const order = roots.slice();
  for (const branch of order) {
    for (const child of branch.children) order.push(child);
  }
  if (order.length !== items.length) {
    const reachable = new Set(order);
    let branch = [...byId.values()].find(item => !reachable.has(item))!;
    const seen = new Set<string>();
    while (!seen.has(branch.id)) {
      seen.add(branch.id);
      branch = byId.get(branch.parentId!)!;
    }
    throw new Error(`Cycle through "${branch.id}"`);
  }

  // Compute counts once so that a hidden subtree never needs a second traversal.
  for (let i = order.length - 1; i >= 0; i--) {
    const branch = order[i]!;
    if (branch.parentId !== null) byId.get(branch.parentId)!.size += branch.size;
  }
  return { byId, roots };
}

/** Return visible items in preorder. No fields are added to the caller's records. */
export function visibleTree<T extends TreeItem>(
  items: readonly T[],
  options: VisibilityOptions = {},
): VisibleNode<T>[] {
  const { rootId, revealId, maxDepth } = options;
  if (maxDepth !== undefined && (!Number.isSafeInteger(maxDepth) || maxDepth < 0)) {
    throw new RangeError('maxDepth must be a non-negative integer');
  }
  const { byId, roots } = indexForest(items);
  const lookup = (id: string) => {
    const branch = byId.get(id);
    if (!branch) throw new Error(`Unknown id "${id}"`);
    return branch;
  };
  const root = rootId === undefined ? undefined : lookup(rootId);
  const revealed = new Set<string>();
  if (revealId !== undefined) {
    let branch = lookup(revealId);
    for (;;) {
      revealed.add(branch.id);
      if (branch === root || branch.parentId === null) break;
      branch = lookup(branch.parentId);
    }
    if (root && branch !== root) {
      throw new Error(`Cannot reveal "${revealId}" outside subtree "${root.id}"`);
    }
  }

  const nodes: VisibleNode<T>[] = [];
  if (root && options.includeAncestors) {
    const ancestors: Branch<T>[] = [];
    let branch = root;
    while (branch.parentId !== null) {
      branch = lookup(branch.parentId);
      ancestors.push(branch);
    }
    ancestors.reverse().forEach(({ id, parentId, data, children, size }, depth) => {
      const next = ancestors[depth + 1] ?? root;
      nodes.push({
        id, parentId, depth, data, ancestor: true, childCount: children.length,
        hiddenCount: size - next.size - 1,
      });
    });
  }

  const prefix = nodes.length;
  const stack = (root ? [root] : roots).map(branch => ({ branch, depth: prefix })).reverse();
  while (stack.length) {
    const { branch, depth } = stack.pop()!;
    const { id, parentId, data, children } = branch;
    const closed = options.collapsed?.has(id) ||
      (maxDepth !== undefined && depth - prefix >= maxDepth);
    let hiddenCount = 0;
    for (let i = children.length - 1; i >= 0; i--) {
      const child = children[i]!;
      if (closed && !revealed.has(child.id)) hiddenCount += child.size;
      else stack.push({ branch: child, depth: depth + 1 });
    }
    nodes.push({
      id, parentId: depth === 0 ? null : parentId, depth, data,
      ancestor: false, childCount: children.length, hiddenCount,
    });
  }
  return nodes;
}
