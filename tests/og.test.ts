import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { buildOgTree, fitCoverDimensions, truncateWords, type SatoriNode } from '../src/utils/og/template.ts';
import { readImageDimensions, renderOgPng } from '../src/utils/og/render.ts';
import { OG_HEIGHT, OG_WIDTH, type OgAssets } from '../src/utils/og/types.ts';

const MOCK_ASSETS: OgAssets = {
  logoDataUri: 'data:image/png;base64,iVBORw0KGgo=',
  avatarDataUri: 'data:image/jpeg;base64,/9j/4AAQ',
};

function collectStrings(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(collectStrings);
  if (node && typeof node === 'object' && 'props' in node) {
    return collectStrings((node as SatoriNode).props.children);
  }
  return [];
}

function collectImgs(node: unknown): SatoriNode[] {
  if (Array.isArray(node)) return node.flatMap(collectImgs);
  if (node && typeof node === 'object' && 'type' in node && 'props' in node) {
    const el = node as SatoriNode;
    return [
      ...(el.type === 'img' ? [el] : []),
      ...collectImgs(el.props.children),
    ];
  }
  return [];
}

function pngDimensions(bytes: Uint8Array): { width: number; height: number } {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < signature.length; i++) {
    assert.equal(bytes[i], signature[i], `invalid PNG magic byte at ${i}`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    width: view.getUint32(16),
    height: view.getUint32(20),
  };
}

test('truncateWords keeps short text intact and truncates at word boundaries', () => {
  assert.equal(truncateWords('Hello   world', 20), 'Hello world');
  assert.equal(truncateWords('One two three four five', 15), 'One two three…');
  assert.equal(truncateWords('Supercalifragilisticexpialidocious', 10), 'Supercali…');
});

test('buildOgTree renders article card with max 3 tags and hides description for long titles', () => {
  const shortTitleTree = buildOgTree(
    {
      kind: 'article',
      eyebrow: 'WRITING',
      title: 'Short Title',
      description: 'Helpful summary',
      meta: 'May 1, 2026 · 3 min read',
      tags: ['one', 'two', 'three', 'four'],
      path: '/writings',
    },
    MOCK_ASSETS,
  );
  const shortText = collectStrings(shortTitleTree);
  assert.ok(shortText.includes('Helpful summary'));
  assert.ok(shortText.includes('three'));
  assert.ok(!shortText.includes('four'));

  const longTitleTree = buildOgTree(
    {
      kind: 'article',
      eyebrow: 'MEMO',
      title: 'A much longer memo title that spans over seventy characters easily without breaking layout',
      description: 'Should be omitted when title is long',
      meta: 'May 1, 2026 · 2 min read',
      tags: [],
      path: '/memos',
    },
    MOCK_ASSETS,
  );
  assert.ok(!collectStrings(longTitleTree).includes('Should be omitted when title is long'));
});

test('buildOgTree includes book cover image with preserved aspect ratio when cover is present', () => {
  const bookCard = {
    kind: 'book' as const,
    eyebrow: 'READING HIGHLIGHTS' as const,
    title: 'Show Your Work!',
    author: 'Austin Kleon',
    meta: '24 highlights · Last read May 2026',
    path: '/bookshelf',
  };

  const withoutCover = collectImgs(buildOgTree(bookCard, MOCK_ASSETS));
  assert.equal(withoutCover.length, 1);

  const withCover = collectImgs(
    buildOgTree(bookCard, {
      ...MOCK_ASSETS,
      cover: { dataUri: 'data:image/png;base64,iVBORw0KGgo=', width: 400, height: 600 },
    }),
  );
  assert.equal(withCover.length, 2);
  const coverImg = withCover[0];
  const ratio = Number(coverImg.props.width) / Number(coverImg.props.height);
  assert.ok(Math.abs(ratio - 400 / 600) < 0.01);

  const squareFit = fitCoverDimensions(800, 800);
  assert.equal(squareFit.width, squareFit.height);

  const tallFit = fitCoverDimensions(200, 1000, 330, 500);
  assert.deepEqual(tallFit, { width: 100, height: 500 });
});

test('readImageDimensions parses PNG, GIF, and JPEG headers', async () => {
  const [logoPng, avatarJpg] = await Promise.all([
    readFile('public/logo.png'),
    readFile('public/avatar.jpg'),
  ]);
  assert.deepEqual(readImageDimensions(logoPng, 'image/png'), { width: 201, height: 201 });
  assert.deepEqual(readImageDimensions(avatarJpg, 'image/jpeg'), { width: 2000, height: 2001 });

  const gif = Buffer.alloc(10);
  gif.write('GIF89a', 0, 'ascii');
  gif.writeUInt16LE(250, 6);
  gif.writeUInt16LE(375, 8);
  assert.deepEqual(readImageDimensions(gif, 'image/gif'), { width: 250, height: 375 });

  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x07, 0x08, 0x01, 0xf4, 0x01, 0x40, 0xff, 0xd9]);
  assert.deepEqual(readImageDimensions(jpeg, 'image/jpeg'), { width: 320, height: 500 });
});

test('renderOgPng outputs a valid 1200x630 PNG and caches identical renders', async () => {
  const card = {
    kind: 'book' as const,
    eyebrow: 'READING HIGHLIGHTS' as const,
    title: 'The Pragmatic Programmer',
    author: 'David Thomas, Andrew Hunt',
    meta: '42 highlights · Last read April 2026',
    path: '/bookshelf',
  };

  const first = await renderOgPng(card);
  assert.deepEqual(pngDimensions(first), { width: OG_WIDTH, height: OG_HEIGHT });

  const second = await renderOgPng(card);
  assert.deepEqual(second, first);
});
