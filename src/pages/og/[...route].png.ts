import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { calculateReadingTime, formatReadingTime } from '../../utils/readingTime';
import { bookSlug, fetchBooks, formatDate as formatReadwiseDate, slugify, type ReadwiseBook } from '../../utils/readwise';
import { renderOgPng } from '../../utils/og/render';
import type { OgCard } from '../../utils/og/types';

export const prerender = true;

const STATIC_PAGE_CARDS: Record<string, OgCard> = {
  index: {
    kind: 'home',
    eyebrow: 'BUILDER · HYDERABAD',
    title: 'Aravind Balla',
    description: 'Full-stack developer, writer, and indie hacker.',
  },
  writings: {
    kind: 'page',
    eyebrow: 'WRITINGS',
    title: 'Writings',
    description: 'Thoughts on web development, productivity, and building products.',
    path: '/writings',
  },
  memos: {
    kind: 'page',
    eyebrow: 'MEMOS',
    title: 'Memos',
    description: 'Short notes and thoughts on things that excite me.',
    path: '/memos',
  },
  bookshelf: {
    kind: 'page',
    eyebrow: 'BOOKSHELF',
    title: 'Digital Bookshelf',
    description: 'Books I have read and my favorite Kindle highlights, synced via Readwise.',
    path: '/bookshelf',
  },
  speaking: {
    kind: 'page',
    eyebrow: 'SPEAKING',
    title: 'Speaking',
    description: 'Meetup and conference talks on topics that excite me.',
    path: '/speaking',
  },
  talks: {
    kind: 'page',
    eyebrow: 'TALKS',
    title: 'Talks',
    description: 'Conference talks and presentations by Aravind Balla.',
    path: '/talks',
  },
  links: {
    kind: 'page',
    eyebrow: 'LINKS',
    title: 'Links',
    description: 'Find Aravind Balla across Twitter/X, Instagram, Stackblocks, and Caffeineletter.',
    path: '/links',
  },
};

function formatPostDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function parseTags(raw?: string | null): string[] {
  return (raw ?? '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
}

export const getStaticPaths: GetStaticPaths = async () => {
  const paths: { params: { route: string }; props: { card: OgCard } }[] = [];
  const seen = new Set<string>();

  const add = (route: string, card: OgCard) => {
    if (seen.has(route)) return;
    seen.add(route);
    paths.push({ params: { route }, props: { card } });
  };

  for (const [route, card] of Object.entries(STATIC_PAGE_CARDS)) {
    add(route, card);
  }

  const [writings, memos, localBooks] = await Promise.all([
    getCollection('writings', ({ data }) => data.published !== false),
    getCollection('memos', ({ data }) => data.published !== false),
    getCollection('bookshelf', ({ data }) => data.published !== false),
  ]);

  for (const post of writings) {
    const readingTime = formatReadingTime(calculateReadingTime(post.body || ''));
    add(`writings/${post.id}`, {
      kind: 'article',
      eyebrow: 'WRITING',
      title: post.data.title,
      description: post.data.description || undefined,
      meta: `${formatPostDate(post.data.date)} · ${readingTime}`,
      tags: parseTags(post.data.tags),
      path: '/writings',
    });
  }

  for (const memo of memos) {
    const readingTime = formatReadingTime(calculateReadingTime(memo.body || ''));
    add(`memos/${memo.id}`, {
      kind: 'article',
      eyebrow: 'MEMO',
      title: memo.data.title,
      description: memo.data.description || undefined,
      meta: `${formatPostDate(memo.data.date)} · ${readingTime}`,
      tags: parseTags(memo.data.tags),
      path: '/memos',
    });
  }

  let readwiseBooks: ReadwiseBook[] = [];
  const readwiseToken = process.env.READWISE_TOKEN || import.meta.env.READWISE_TOKEN;
  if (readwiseToken) {
    try {
      readwiseBooks = (await fetchBooks(readwiseToken)).filter(
        (book) => book.author !== null && book.num_highlights > 0,
      );
    } catch (error) {
      console.warn('Skipping Readwise bookshelf OG generation:', error instanceof Error ? error.message : error);
    }
  }

  for (const book of localBooks) {
    const matchedReadwise = readwiseBooks.find((rw) => slugify(rw.title) === book.id);
    const metaParts = [
      book.data.date ? formatPostDate(book.data.date) : null,
      book.data.rating ? `Rated ${book.data.rating}/5` : null,
    ].filter(Boolean);
    add(`bookshelf/${book.id}`, {
      kind: 'book',
      eyebrow: 'BOOK NOTES',
      title: book.data.title,
      author: book.data.author ?? matchedReadwise?.author,
      meta: metaParts.join(' · ') || undefined,
      coverUrl: book.data.cover || matchedReadwise?.cover_image_url || undefined,
      path: '/bookshelf',
    });
  }

  for (const book of readwiseBooks) {
    const countLabel = `${book.num_highlights} ${book.num_highlights === 1 ? 'highlight' : 'highlights'}`;
    const meta = book.last_highlight_at
      ? `${countLabel} · Last read ${formatReadwiseDate(book.last_highlight_at)}`
      : countLabel;
    add(`bookshelf/${bookSlug(book)}`, {
      kind: 'book',
      eyebrow: 'READING HIGHLIGHTS',
      title: book.title,
      author: book.author,
      meta,
      coverUrl: book.cover_image_url || undefined,
      path: '/bookshelf',
    });
  }

  return paths;
};

export const GET: APIRoute = async ({ props }) => {
  const { card } = props as { card: OgCard };
  const png = await renderOgPng(card);
  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
