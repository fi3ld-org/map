import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ReactFlow, Background, Controls, useReactFlow } from '@xyflow/react';
import { layoutTree } from '@fi3ld-org/map';
import { toFlow } from './to-flow';
import '@xyflow/react/style.css';
import './style.css';

const items = [
  { id: 'release', title: 'Release notes' },
  { id: 'design', parentId: 'release', title: 'Design' },
  { id: 'ux', parentId: 'design', title: 'Keyboard shortcuts' },
  { id: 'cover', parentId: 'design', title: 'Cover artwork' },
  { id: 'code', parentId: 'release', title: 'Engineering' },
  { id: 'web', parentId: 'code', title: 'Web' },
  { id: 'sync', parentId: 'web', title: 'Offline sync' },
  { id: 'layout', parentId: 'web', title: 'Mobile layout' },
  { id: 'api', parentId: 'code', title: 'API changes' },
];

// Refit only when the visible nodes change, so ordinary panning stays under user control.
function Fit({ width, height }: { width: number; height: number }) {
  const { fitBounds, viewportInitialized } = useReactFlow();
  useEffect(() => {
    if (viewportInitialized) void fitBounds({ x: 0, y: 0, width, height }, { padding: '6%' });
  }, [viewportInitialized, fitBounds, width, height]);
  return null;
}

function App() {
  const [collapsed, setCollapsed] = useState(new Set(['code', 'web']));
  const [reveal, setReveal] = useState(false);

  const { graph, bounds } = useMemo(() => {
    function toggle(id: string) {
      setReveal(false);
      const next = new Set(collapsed);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      setCollapsed(next);
    }

    const layout = layoutTree(items, {
      collapsed,
      revealId: reveal ? 'sync' : undefined,
      size: ({ data, childCount }) => ({
        width: data.title.length * 8 + (childCount ? 96 : 46),
        height: childCount ? 64 : 48,
      }),
      rankGap: 58,
      siblingGap: 16,
    });

    const graph = toFlow(layout, ({ id, data, childCount, hiddenCount }) => {
      if (!childCount)
        return <span className={reveal && id === 'sync' ? 'match' : ''}>{data.title}</span>;
      return (
        <button className="nodrag" onClick={() => toggle(id)} aria-expanded={!collapsed.has(id)}>
          {data.title} <small>{hiddenCount ? `+${hiddenCount}` : '−'}</small>
        </button>
      );
    });
    return { graph, bounds: layout.bounds };
  }, [collapsed, reveal]);

  return (
    <>
      <header>
        <div>
          <h1>Release notes</h1>
          <p>Toggle a section, or reveal one item through closed sections.</p>
        </div>
        <button onClick={() => setReveal(!reveal)} aria-pressed={reveal}>
          {reveal ? 'Clear result' : 'Find “Offline sync”'}
        </button>
      </header>
      <main>
        <ReactFlow
          {...graph}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          nodesFocusable={false}
          edgesFocusable={false}
          minZoom={0.15}
          maxZoom={1.8}
        >
          <Fit {...bounds} />
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
