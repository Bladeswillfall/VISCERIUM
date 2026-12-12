import cytoscape from 'cytoscape';

export const networkLayout = {
  name: 'cose',
  animate: false,
  randomize: true,
  padding: 48,
  nodeRepulsion: 9_000,
  nodeOverlap: 40,
  idealEdgeLength: 90,
  gravity: .18,
};

// The Index graph has no visible labels until a reader selects or hovers a node.
// Match its resting node dimensions for the build-time layout.
export function computeIndexPositions({ nodes, edges }) {
  if (!nodes.length) return {};
  const cy = cytoscape({
    headless: true,
    styleEnabled: true,
    elements: [
      ...nodes.map((node) => ({ data: {
        id: node.id,
        width: node.eras?.length > 1 ? node.eras.length * 16 : 14,
      } })),
      ...edges.map((edge, index) => ({ data: { id: `edge:${index}`, source: edge.source, target: edge.target } })),
    ],
    style: [{ selector: 'node', style: { width: 'data(width)', height: 14, label: '' } }],
    layout: { ...networkLayout, fit: false },
  });
  try {
    return Object.fromEntries(cy.nodes().map((node) => [node.id(), { ...node.position() }]));
  } finally {
    cy.destroy();
  }
}
