import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const siteRoot = new URL('../', import.meta.url);

async function read(relativePath) {
  return readFile(new URL(relativePath, siteRoot), 'utf8');
}

test('core and artefact fonts use fingerprinted local WOFF2 files without a provider stylesheet', async () => {
  const [config, typography, artifact, frame] = await Promise.all([
    read('astro.config.mjs'),
    read('src/styles/typography.css'),
    read('public/fonts/artifact.css'),
    read('src/components/CodexPageFrame.astro'),
  ]);

  assert.doesNotMatch([config, typography, artifact, frame].join('\n'), /fonts\.(googleapis|gstatic)\.com/i);
  assert.match(config, /customCss:\s*\[[^\]]*src\/styles\/typography\.css/);
  assert.match(frame, /['"]\/fonts\/artifact\.css['"]/);
  for (const css of [typography, artifact]) {
    assert.doesNotMatch(css, /@import\b/i);
    const faces = css.match(/@font-face\s*\{[^}]+\}/g);
    assert.ok(faces?.length);
    for (const face of faces) {
      const source = face.match(/src:\s*url\(['"]?(\/fonts\/versioned\/[\w-]+\/[\w-]+\.([a-f0-9]{12})\.woff2)['"]?\)/);
      assert.ok(source, face);
      const [, path, fingerprint] = source;
      const bytes = await readFile(new URL('public' + path, siteRoot));
      // Immutable URLs use the first 12 digits of the Git blob ID.
      const hash = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
      assert.equal(hash.slice(0, 12), fingerprint, path);
    }
  }
});

test('static assets receive a useful repeat-visit cache lifetime', async () => {
  const headers = await read('public/_headers');

  assert.match(
    headers,
    /\/assets\/\*\s+Cache-Control:\s+public,\s+max-age=2592000/,
  );
  assert.match(
    headers,
    /\/_astro\/\*\s+Cache-Control:\s+public,\s+max-age=31536000,\s+immutable/,
  );
  assert.match(headers, /\/fonts\/versioned\/\*\s+Cache-Control:\s+public,\s+max-age=31536000,\s+immutable/);
  assert.doesNotMatch(headers, /\/fonts\/(?:\*|artifact\.css)\s+Cache-Control:[^\n]*immutable/);
});
