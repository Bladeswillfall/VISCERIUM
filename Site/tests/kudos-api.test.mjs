import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMMUNITY_UUID_RE,
  VISITOR_UUID_RE,
  fetchCommunityRecord,
  hashVisitor,
  onRequestGet,
} from '../functions/api/kudos/[community_id].js';

test('kudos identifiers accept UUIDv4 values only', () => {
  const valid = '11111111-1111-4111-8111-111111111111';
  assert.equal(COMMUNITY_UUID_RE.test(valid), true);
  assert.equal(VISITOR_UUID_RE.test(valid), true);
  assert.equal(COMMUNITY_UUID_RE.test('11111111-1111-3111-8111-111111111111'), false);
  assert.equal(COMMUNITY_UUID_RE.test('not-a-uuid'), false);
});

test('visitor HMACs are stable and do not expose the visitor UUID', async () => {
  const visitor = '11111111-1111-4111-8111-111111111111';
  const first = await hashVisitor('fixture-secret', visitor);
  const second = await hashVisitor('fixture-secret', visitor);
  const different = await hashVisitor('different-secret', visitor);

  assert.equal(first, second);
  assert.notEqual(first, different);
  assert.equal(first.includes(visitor), false);
  assert.match(first, /^[0-9a-f]{64}$/);
});

test('community records are read through the Pages assets binding', async () => {
  const communityId = '11111111-1111-4111-8111-111111111111';
  let requestedPath;
  const context = {
    request: new Request(`https://preview.example/api/kudos/${communityId}`),
    env: {
      ASSETS: {
        async fetch(input) {
          requestedPath = new URL(input).pathname;
          return new Response(
            `<main data-viscerium-community-id="${communityId}" data-viscerium-community-url="https://www.viscerium.co.uk/degel-system/degel/"></main>`,
          );
        },
      },
    },
  };

  const record = await fetchCommunityRecord(context, communityId);
  assert.equal(requestedPath, `/community/${communityId}/`);
  assert.deepEqual(record, {
    communityId,
    currentUrl: 'https://www.viscerium.co.uk/degel-system/degel/',
  });
});

test('a public Kudos count does not require a visitor identifier or HMAC key', async () => {
  const communityId = '11111111-1111-4111-8111-111111111111';
  const currentUrl = 'https://www.viscerium.co.uk/degel-system/degel/';
  const context = {
    params: { community_id: communityId },
    request: new Request(`https://preview.example/api/kudos/${communityId}`),
    env: {
      DB: {
        prepare(sql) {
          return {
            bind(...args) {
              return {
                async first() {
                  if (sql.includes('FROM community_pages')) return { current_url: currentUrl, updated_at: 1 };
                  if (sql.includes('AS native')) {
                    assert.equal(args[2], null);
                    return { native: 2, liked: 0 };
                  }
                  throw new Error('Unexpected query');
                },
                async all() { return { results: [] }; },
              };
            },
          };
        },
      },
    },
  };
  const response = await onRequestGet(context);
  assert.equal(response.status, 200);
  const state = await response.json();
  assert.equal(state.native, 2);
  assert.equal(state.liked, false);
});

test('a malformed supplied visitor identifier is still rejected', async () => {
  const communityId = '11111111-1111-4111-8111-111111111111';
  const response = await onRequestGet({
    params: { community_id: communityId },
    request: new Request(`https://preview.example/api/kudos/${communityId}`, {
      headers: { 'X-Viscerium-Visitor': 'invalid' },
    }),
    env: {},
  });
  assert.equal(response.status, 400);
});
