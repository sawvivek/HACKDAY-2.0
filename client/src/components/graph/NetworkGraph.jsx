import { memo, useEffect, useMemo, useRef, useState } from 'react';
import cytoscape from 'cytoscape';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const BANK_BORDER_COLORS = {
  'Bank Alpha': '#22d3ee',
  'Bank Beta': '#60a5fa',
  'Bank Gamma': '#a78bfa',
  'Bank Delta': '#f59e0b',
  'Bank Epsilon': '#f472b6',
};

const RISK_FILL_COLORS = {
  High: '#dc2626',
  Medium: '#d97706',
  Low: '#059669',
};

const TYPE_FILL_COLORS = {
  Individual: '#1e293b',
  Merchant: '#0f766e',
  Payroll: '#1d4ed8',
  Utility: '#4338ca',
  Gateway: '#0369a1',
};

function buildCyStyles(themeMeta) {
  const focusStroke = themeMeta.isLight ? '#0f172a' : '#ffffff';
  const selectedBorder = themeMeta.isLight ? '#0284c7' : '#f8fafc';

  return [
    {
      selector: 'node',
      style: {
        'background-color': 'data(fillColor)',
        'border-color': 'data(borderColor)',
        'border-width': 3,
        label: 'data(label)',
        color: themeMeta.cyLabelColor,
        'font-size': 9,
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
        'text-valign': 'bottom',
        'text-margin-y': 5,
        'text-background-color': themeMeta.cyLabelBg,
        'text-background-opacity': 0.85,
        'text-background-padding': '2px',
        width: 'mapData(totalDegree, 1, 150, 24, 56)',
        height: 'mapData(totalDegree, 1, 150, 24, 56)',
      },
    },
    {
      selector: 'node[isFocus = 1]',
      style: {
        'border-width': 5,
        'border-color': focusStroke,
        'font-weight': 'bold',
        color: focusStroke,
      },
    },
    {
      selector: 'node:selected',
      style: {
        'border-width': 5,
        'border-color': selectedBorder,
        'overlay-color': themeMeta.cyCrossEdgeColor,
        'overlay-opacity': 0.25,
      },
    },
    {
      selector: 'edge',
      style: {
        width: 'mapData(transactionCount, 1, 20, 1.5, 5)',
        'line-color': themeMeta.cyEdgeColor,
        'target-arrow-color': themeMeta.cyEdgeColor,
        'target-arrow-shape': 'triangle',
        'arrow-scale': 0.9,
        'curve-style': 'bezier',
        opacity: 0.65,
      },
    },
    {
      selector: 'edge[isCrossBank = 1]',
      style: {
        'line-color': themeMeta.cyCrossEdgeColor,
        'target-arrow-color': themeMeta.cyCrossEdgeColor,
        'line-style': 'dashed',
        'line-dash-pattern': [6, 3],
        opacity: 0.9,
      },
    },
    {
      selector: 'edge:selected',
      style: {
        'line-color': '#fbbf24',
        'target-arrow-color': '#fbbf24',
        width: 4,
        opacity: 1,
      },
    },
  ];
}

function NetworkGraph({
  nodes = [],
  edges = [],
  layoutName = 'cose',
  focusAccountId = '',
  selectedNodeId = '',
  onSelectNode,
  onSelectEdge,
  heightClass = 'h-[580px]',
}) {
  const { themeMeta } = useTheme();
  const themeMetaRef = useRef(themeMeta);
  themeMetaRef.current = themeMeta;
  const containerRef = useRef(null);
  const cyRef = useRef(null);
  const [hoverInfo, setHoverInfo] = useState(null);

  const elements = useMemo(() => {
    const cyNodes = nodes.map((n) => {
      const fillColor = n.riskBand
        ? RISK_FILL_COLORS[n.riskBand] || '#059669'
        : TYPE_FILL_COLORS[n.accountType] || '#1e293b';

      return {
        data: {
          id: n.accountId,
          label: n.accountId,
          bank: n.bank,
          accountType: n.accountType,
          totalDegree: n.totalDegree || 1,
          inDegree: n.inDegree || 0,
          outDegree: n.outDegree || 0,
          totalVolume: n.totalVolume || 0,
          riskScore: n.riskScore ?? null,
          riskBand: n.riskBand ?? null,
          clusterId: n.clusterId ?? null,
          borderColor: BANK_BORDER_COLORS[n.bank] || '#38bdf8',
          fillColor,
          isFocus: n.accountId === focusAccountId ? 1 : 0,
        },
      };
    });

    const cyEdges = edges.map((e) => ({
      data: {
        id: e.id,
        source: e.source,
        target: e.target,
        transactionCount: e.transactionCount || 1,
        totalAmount: e.totalAmount || 0,
        avgAmount: e.avgAmount || 0,
        isCrossBank: e.isCrossBank ? 1 : 0,
        fromBank: e.fromBank,
        toBank: e.toBank,
        channels: (e.channels || []).join(', '),
        transactionIds: e.transactionIds || [],
      },
    }));

    return [...cyNodes, ...cyEdges];
  }, [nodes, edges, focusAccountId]);

  useEffect(() => {
    if (!containerRef.current) return undefined;

    if (cyRef.current) {
      cyRef.current.destroy();
      cyRef.current = null;
    }

    const layoutConfig =
      layoutName === 'cose'
        ? {
            name: 'cose',
            animate: false,
            nodeRepulsion: 6500,
            idealEdgeLength: 95,
            edgeElasticity: 100,
            padding: 32,
          }
        : layoutName === 'concentric'
          ? {
              name: 'concentric',
              concentric: (node) => node.data('totalDegree') || 1,
              levelWidth: () => 4,
              padding: 30,
            }
          : layoutName === 'breadthfirst'
            ? {
                name: 'breadthfirst',
                directed: true,
                padding: 30,
                spacingFactor: 1.25,
              }
            : { name: 'circle', padding: 30 };

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      minZoom: 0.2,
      maxZoom: 3.5,
      wheelSensitivity: 0.25,
      textureOnViewport: true,
      style: buildCyStyles(themeMetaRef.current),
      layout: layoutConfig,
    });

    cy.on('tap', 'node', (evt) => {
      onSelectNode?.(evt.target.data().id);
    });

    cy.on('tap', 'edge', (evt) => {
      onSelectEdge?.(evt.target.data());
    });

    cy.on('mouseover', 'node', (evt) => {
      const d = evt.target.data();
      const riskLabel = d.riskBand
        ? `Risk: ${d.riskBand} (${d.riskScore})`
        : 'Unscored';
      setHoverInfo({
        kind: 'node',
        title: `${d.id} • ${riskLabel}`,
        subtitle: `${d.bank} • ${d.accountType}${d.clusterId ? ` • ${d.clusterId}` : ''}`,
        meta: `In: ${d.inDegree} | Out: ${d.outDegree} | Vol: $${Number(
          d.totalVolume
        ).toLocaleString()}`,
      });
    });

    cy.on('mouseover', 'edge', (evt) => {
      const d = evt.target.data();
      setHoverInfo({
        kind: 'edge',
        title: `${d.source} → ${d.target}`,
        subtitle: `${d.fromBank} → ${d.toBank}${d.isCrossBank ? ' (Cross-Bank)' : ''}`,
        meta: `${d.transactionCount} txns • $${Number(
          d.totalAmount
        ).toLocaleString()} (${d.channels})`,
      });
    });

    cy.on('mouseout', 'node, edge', () => {
      setHoverInfo(null);
    });

    cyRef.current = cy;

    return () => {
      if (cyRef.current) {
        cyRef.current.destroy();
        cyRef.current = null;
      }
    };
  }, [elements, layoutName, onSelectNode, onSelectEdge]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.style(buildCyStyles(themeMeta));
  }, [themeMeta]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !selectedNodeId) return;
    cy.nodes().unselect();
    const target = cy.getElementById(selectedNodeId);
    if (target && target.length > 0) {
      target.select();
    }
  }, [selectedNodeId]);

  function handleZoom(factor) {
    const cy = cyRef.current;
    if (!cy) return;
    cy.zoom({
      level: cy.zoom() * factor,
      renderedPosition: {
        x: cy.width() / 2,
        y: cy.height() / 2,
      },
    });
  }

  function handleFit() {
    cyRef.current?.fit(undefined, 30);
  }

  return (
    <div
      className={`relative glass-card rounded-2xl overflow-hidden ${heightClass}`}
    >
      <div
        ref={containerRef}
        className="w-full h-full ng-graph-surface transition-colors duration-300"
      />

      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 pointer-events-none">
        <div className="px-3.5 py-1.5 rounded-full glass-panel text-[11px] text-slate-200">
          Showing <span className="text-white font-semibold">{nodes.length}</span>{' '}
          nodes &amp;{' '}
          <span className="text-white font-semibold">{edges.length}</span>{' '}
          aggregated edges
        </div>
      </div>

      <div className="absolute top-3 right-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => handleZoom(1.25)}
          title="Zoom In"
          className="btn-glass p-2 rounded-full cursor-pointer"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(0.8)}
          title="Zoom Out"
          className="btn-glass p-2 rounded-full cursor-pointer"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleFit}
          title="Fit Graph"
          className="btn-glass p-2 rounded-full cursor-pointer"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>

      {hoverInfo && (
        <div className="absolute bottom-14 left-3 max-w-sm px-3.5 py-2.5 rounded-2xl glass-panel border-cyan-300/40 pointer-events-none">
          <p className="text-xs font-mono font-semibold text-cyan-300">
            {hoverInfo.title}
          </p>
          <p className="text-[11px] text-slate-100">{hoverInfo.subtitle}</p>
          <p className="text-[11px] text-slate-300/80 mt-0.5">{hoverInfo.meta}</p>
        </div>
      )}

      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-full glass-panel text-[11px] text-slate-200 pointer-events-none">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
            High Risk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
            Medium Risk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            Low Risk
          </span>
          <span className="text-white/20">|</span>
          {Object.entries(BANK_BORDER_COLORS).map(([bank, color]) => (
            <span key={bank} className="inline-flex items-center gap-1">
              <span
                className="h-2.5 w-2.5 rounded-full border-2"
                style={{ borderColor: color }}
              />
              {bank.replace('Bank ', '')}
            </span>
          ))}
        </div>
        <span className="inline-flex items-center gap-1.5 text-cyan-200">
          <span className="w-4 border-t-2 border-dashed border-cyan-400" />
          Cross-bank edge
        </span>
      </div>
    </div>
  );
}

export default memo(NetworkGraph);
