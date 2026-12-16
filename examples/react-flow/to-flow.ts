import { Position, type Edge, type Node } from '@xyflow/react';
import type { TreeItem, TreeLayout } from '@fi3ld-org/map';

// Default left-to-right layout with centered anchors. React Flow draws the curves.
export function toFlow<T extends TreeItem>(
  layout: TreeLayout<T>,
  label: (node: TreeLayout<T>['nodes'][number]) => React.ReactNode,
): { nodes: Node[]; edges: Edge[] } {
  return {
    nodes: layout.nodes.map((node) => ({
      id: node.id,
      // Coordinates are already absolute. React Flow's parentId would translate them again.
      position: { x: node.x, y: node.y },
      style: { width: node.width, height: node.height },
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
      type: node.parentId === null ? 'input' : node.childCount ? 'default' : 'output',
      data: { label: label(node) },
    })),
    // Each child in a tree has one incoming edge, so its ID alone is a stable key.
    edges: layout.edges.map(({ source, target }) => ({ id: target, source, target })),
  };
}
