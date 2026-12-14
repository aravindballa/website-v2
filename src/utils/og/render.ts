import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import satori, { type Font } from 'satori';
import { buildOgTree } from './template.ts';
import { OG_HEIGHT, OG_TEMPLATE_VERSION, OG_WIDTH, type OgAssets, type OgCard, type OgCoverImage } from './types.ts';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const CACHE_DIR = join(ROOT, '.astro', 'og-cache');
const COVER_CACHE_DIR = join(CACHE_DIR, 'covers');

const SUPPORTED_COVER_MIMES = new Set(['image/jpeg', 'image/png', 'image/gif']);

let fontsPromise: Promise<Font[]> | undefined;
let baseAssetsPromise: Promise<{ logoDataUri: string; avatarDataUri: string; assetHash: string }> | undefined;
let resvgPromise: Promise<typeof import('@resvg/resvg-js').Resvg> | undefined;

async function getResvg() {
  resvgPromise ??= import('@resvg/resvg-js').then((mod) => mod.Resvg);
  return resvgPromise;
}

async function loadFonts(): Promise<Font[]> {
  fontsPromise ??= (async () => {
    const displayDir = join(require.resolve('@fontsource/funnel-display/package.json'), '..', 'files');
    const sansDir = join(require.resolve('@fontsource/funnel-sans/package.json'), '..', 'files');
    const [display700, sans400, sans500, sans600] = await Promise.all([
      readFile(join(displayDir, 'funnel-display-latin-700-normal.woff')),
      readFile(join(sansDir, 'funnel-sans-latin-400-normal.woff')),
      readFile(join(sansDir, 'funnel-sans-latin-500-normal.woff')),
      readFile(join(sansDir, 'funnel-sans-latin-600-normal.woff')),
    ]);
    return [
      { name: 'Funnel Display', data: display700, weight: 700, style: 'normal' },
      { name: 'Funnel Sans', data: sans400, weight: 400, style: 'normal' },
      { name: 'Funnel Sans', data: sans500, weight: 500, style: 'normal' },
      { name: 'Funnel Sans', data: sans600, weight: 600, style: 'normal' },
    ];
  })();
  return fontsPromise;
}

async function loadBaseAssets() {
  baseAssetsPromise ??= (async () => {
    const [logoBytes, avatarBytes] = await Promise.all([
      readFile(join(ROOT, 'public', 'logo.png')),
      readFile(join(ROOT, 'public', 'avatar.jpg')),
    ]);
    const assetHash = createHash('sha256').update(logoBytes).update(avatarBytes).digest('hex').slice(0, 12);
    return {
      logoDataUri: `data:image/png;base64,${logoBytes.toString('base64')}`,
      avatarDataUri: `data:image/jpeg;base64,${avatarBytes.toString('base64')}`,
      assetHash,
    };
  })();
  return baseAssetsPromise;
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function readImageDimensions(bytes: Buffer, mime: string): { width: number; height: number } | undefined {
  if (mime === 'image/png' && bytes.length >= 24 && bytes.readUInt32BE(0) === 0x89504e47) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (mime === 'image/gif' && bytes.length >= 10 && bytes.toString('ascii', 0, 3) === 'GIF') {
    return { width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8) };
  }
  if (mime === 'image/jpeg' && bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 < bytes.length) {
      if (bytes[offset] !== 0xff) break;
      const marker = bytes[offset + 1];
      offset += 2;
      if (marker === 0xd8 || marker === 0x01) continue;
      if (marker === 0xd9 || marker === 0xda) break;
      const length = bytes.readUInt16BE(offset);
      if (length < 2 || offset + length > bytes.length) break;
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && offset + 7 < bytes.length) {
        return { height: bytes.readUInt16BE(offset + 3), width: bytes.readUInt16BE(offset + 5) };
      }
      offset += length;
    }
  }
  return undefined;
}

async function loadCoverImage(url: string): Promise<OgCoverImage | undefined> {
  if (!/^https?:\/\//.test(url)) return undefined;
  const cachePath = join(COVER_CACHE_DIR, `${sha256(url)}.json`);

  try {
    const cached = JSON.parse(await readFile(cachePath, 'utf8')) as OgCoverImage | null;
    return cached ?? undefined;
  } catch {
    // cache miss
  }

  let cover: OgCoverImage | null = null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
    if (response.ok) {
      const mime = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
      if (SUPPORTED_COVER_MIMES.has(mime)) {
        const bytes = Buffer.from(await response.arrayBuffer());
        const dims = readImageDimensions(bytes, mime);
        if (dims && dims.width > 0 && dims.height > 0 && bytes.length <= 5 * 1024 * 1024) {
          cover = {
            dataUri: `data:${mime};base64,${bytes.toString('base64')}`,
            width: dims.width,
            height: dims.height,
          };
        }
      }
    }
  } catch (error) {
    console.warn(`OG cover fetch failed for ${url}:`, error instanceof Error ? error.message : error);
  }

  try {
    await mkdir(COVER_CACHE_DIR, { recursive: true });
    await writeFile(cachePath, JSON.stringify(cover), 'utf8');
  } catch {
    // ignore cache write failures
  }

  return cover ?? undefined;
}

export async function renderOgPng(card: OgCard): Promise<Uint8Array> {
  const [fonts, baseAssets] = await Promise.all([loadFonts(), loadBaseAssets()]);
  const cover = card.kind === 'book' && card.coverUrl
    ? await loadCoverImage(card.coverUrl)
    : undefined;

  const cacheKey = sha256(
    JSON.stringify({
      v: OG_TEMPLATE_VERSION,
      assets: baseAssets.assetHash,
      card,
      coverHash: cover ? sha256(cover.dataUri).slice(0, 12) : null,
    }),
  );
  const cachePath = join(CACHE_DIR, `${cacheKey}.png`);

  try {
    return new Uint8Array(await readFile(cachePath));
  } catch {
    // cache miss
  }

  const assets: OgAssets = {
    logoDataUri: baseAssets.logoDataUri,
    avatarDataUri: baseAssets.avatarDataUri,
    cover,
  };
  const tree = buildOgTree(card, assets);
  const svg = await satori(tree as Parameters<typeof satori>[0], {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts,
  });

  const Resvg = await getResvg();
  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: OG_WIDTH },
  }).render().asPng();

  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(cachePath, png);
  } catch {
    // ignore cache write failures
  }

  return new Uint8Array(png);
}
