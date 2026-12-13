import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { buildSiteGraph } from '../../lib/graphs/site-graph.mjs';
import { computeIndexPositions } from '../../lib/graphs/site-graph-layout.mjs';

export const prerender = true;

export const GET: APIRoute = async () => {
  const graph = buildSiteGraph(await getCollection('docs'));
  return new Response(JSON.stringify({ ...graph, positions: computeIndexPositions(graph) }), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
