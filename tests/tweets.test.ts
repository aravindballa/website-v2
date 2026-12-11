import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { createTweetCache, fetchTweet, parseTweetUrl, type Tweet, type TweetBase } from '../src/utils/tweets/fetch.ts';
import { buildTweetElement, parseTweetEntities, type HastElement, type HastNode } from '../src/utils/tweets/render.ts';
import { rehypeTweetEmbed } from '../src/utils/tweets/rehype.ts';

const tweet = (id: string, overrides: Partial<Tweet> = {}): Tweet => ({
  __typename: 'Tweet',
  id_str: id,
  text: 'A rendered tweet',
  display_text_range: [0, 16],
  created_at: '2022-12-06T00:00:00.000Z',
  user: {
    name: 'Example Author',
    screen_name: 'example',
    profile_image_url_https: 'https://example.com/avatar_normal.jpg',
    is_blue_verified: true,
  },
  entities: {},
  favorite_count: 1200,
  conversation_count: 4,
  ...overrides,
});

const renderedText = (node: HastNode): string => node.type === 'text' ? node.value : node.children.map(renderedText).join('');
const elements = (node: HastNode): HastElement[] => node.type === 'element'
  ? [node, ...node.children.flatMap(elements)]
  : [];

test('parseTweetUrl accepts supported status URLs and rejects profiles or non-numeric IDs', () => {
  for (const url of [
    'https://twitter.com/alice/status/123',
    'https://www.x.com/alice/status/123?s=21',
    'https://mobile.twitter.com/alice/status/123?a=afb-k46NLih8QJFAs4w',
    'http://mobile.x.com/alice/status/123/photo/1#image',
  ]) {
    assert.equal(parseTweetUrl(url)?.id, '123');
  }
  assert.equal(parseTweetUrl('https://twitter.com/alice') , null);
  assert.equal(parseTweetUrl('https://x.com/alice/status/not-a-number'), null);
  assert.equal(parseTweetUrl('https://example.com/alice/status/123'), null);
  assert.equal(parseTweetUrl('ftp://x.com/alice/status/123'), null);
});

test('fetchTweet uses the syndication endpoint and returns null for unavailable responses', async () => {
  let request: URL | undefined;
  const result = await fetchTweet('1234567890123456789', {
    timeoutMs: 1000,
    fetcher: async (input, init) => {
      request = new URL(String(input));
      assert.ok(init?.signal);
      return Response.json(tweet('1234567890123456789'));
    },
  });
  assert.equal(result?.id_str, '1234567890123456789');
  assert.equal(request?.origin, 'https://cdn.syndication.twimg.com');
  assert.equal(request?.pathname, '/tweet-result');
  assert.equal(request?.searchParams.get('lang'), 'en');
  assert.equal(request?.searchParams.get('features')?.split(';').length, 14);
  assert.equal(
    request?.searchParams.get('token'),
    ((Number('1234567890123456789') / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, ''),
  );

  const warn = console.warn;
  console.warn = () => {};
  try {
    for (const response of [
      new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } }),
      new Response('{}', { headers: { 'content-type': 'text/plain' } }),
      new Response('not JSON', { headers: { 'content-type': 'application/json' } }),
      Response.json({}),
      Response.json({ __typename: 'TweetTombstone' }),
    ]) {
      assert.equal(await fetchTweet('123', { fetcher: async () => response }), null);
    }
    assert.equal(await fetchTweet('bad'), null);
    assert.equal(await fetchTweet('123', { fetcher: async () => { throw new Error('network'); } }), null);
  } finally {
    console.warn = warn;
  }
});

test('parseTweetEntities uses Unicode ranges, links entities, decodes text, and strips trailing media URLs', () => {
  const content = '😀 hi @dev #astro https://t.co/link end';
  const chars = Array.from(content);
  const index = (value: string) => Array.from(content.slice(0, content.indexOf(value))).length;
  const entities: TweetBase['entities'] = {
    user_mentions: [{ indices: [index('@dev'), index('@dev') + 4], screen_name: 'dev' }],
    hashtags: [{ indices: [index('#astro'), index('#astro') + 6], text: 'astro' }],
    urls: [{
      indices: [index('https://t.co/link'), index('https://t.co/link') + Array.from('https://t.co/link').length],
      url: 'https://t.co/link',
      expanded_url: 'https://example.com/article',
      display_url: 'example.com/article',
    }],
  };
  const parsed = parseTweetEntities({
    id_str: '1',
    text: content,
    display_text_range: [0, chars.length],
    created_at: '2022-01-01',
    user: { name: 'Example', screen_name: 'example' },
    entities,
  });
  const links = parsed.flatMap(elements).filter(node => node.tagName === 'a');
  assert.deepEqual(links.map(link => link.properties.href), [
    'https://x.com/dev',
    'https://x.com/hashtag/astro',
    'https://example.com/article',
  ]);
  assert.match(renderedText({ type: 'element', tagName: 'p', properties: {}, children: parsed }), /😀 hi @dev #astro example\.com\/article end/);

  const decoded = parseTweetEntities({
    id_str: '2',
    text: 'A &amp; &lt;B&gt;',
    created_at: '2022-01-01',
    user: { name: 'Example', screen_name: 'example' },
  });
  assert.equal(decoded.map(renderedText).join(''), 'A & <B>');

  const encodedAngle = parseTweetEntities({
    id_str: '4',
    text: '&amp;lt;',
    created_at: '2022-01-01',
    user: { name: 'Example', screen_name: 'example' },
  });
  assert.equal(encodedAngle.map(renderedText).join(''), '&lt;');

  const mediaText = 'image https://t.co/photo';
  const mediaStart = Array.from(mediaText.slice(0, mediaText.indexOf('https://'))).length;
  const mediaTweet = {
    id_str: '3',
    text: mediaText,
    display_text_range: [0, Array.from(mediaText).length],
    created_at: '2022-01-01',
    user: { name: 'Example', screen_name: 'example' },
    entities: { media: [{ indices: [mediaStart, Array.from(mediaText).length], url: 'https://t.co/photo' }] },
  } as TweetBase;
  const withoutMediaUrl = parseTweetEntities({ ...mediaTweet, mediaDetails: [{}] } as TweetBase);
  assert.equal(withoutMediaUrl.map(renderedText).join(''), 'image ');
  assert.equal(parseTweetEntities(mediaTweet).map(renderedText).join(''), 'image ');

  const textAfterMedia = `${mediaText} trailing`;
  const endAfterMedia = Array.from(mediaText).length;
  assert.equal(parseTweetEntities({
    ...mediaTweet,
    text: textAfterMedia,
    display_text_range: [0, Array.from(textAfterMedia).length],
    entities: { media: [{ indices: [mediaStart, endAfterMedia], url: 'https://t.co/photo' }] },
    mediaDetails: [{}],
  } as TweetBase).map(renderedText).join(''), 'image ');
});

test('rehypeTweetEmbed renders standalone tweet URLs and linked URLs only', async () => {
  const calls: string[] = [];
  const fetchTweet = async (id: string) => {
    calls.push(id);
    return tweet(id);
  };
  const processor = await createMarkdownProcessor({ rehypePlugins: [[rehypeTweetEmbed, { fetchTweet }]] });
  const bare = await processor.render('https://twitter.com/alice/status/101');
  assert.match(bare.code, /class="tweet-card"/);
  assert.deepEqual(calls, ['101']);

  const query = 'https://twitter.com/alice/status/102?a=afb-k46NLih8QJFAs4w';
  const linked = await processor.render(`[${query}](<${query}>)`);
  assert.match(linked.code, /class="tweet-card"/);
  assert.deepEqual(calls, ['101', '102']);

  const inline = await processor.render('I loved [this](https://twitter.com/alice/status/103).');
  assert.match(inline.code, /<a href="https:\/\/twitter\.com\/alice\/status\/103">this<\/a>/);
  assert.deepEqual(calls, ['101', '102']);

  const list = await processor.render('- https://twitter.com/alice/status/104');
  assert.match(list.code, /<li><a href="https:\/\/twitter\.com\/alice\/status\/104">https:\/\/twitter\.com\/alice\/status\/104<\/a><\/li>/);
  assert.deepEqual(calls, ['101', '102']);
});

test('rehypeTweetEmbed includes quoted tweets and photo media', async () => {
  const quoted = tweet('201', {
    quoted_tweet: {
      id_str: '202',
      text: 'Quoted text',
      display_text_range: [0, 11],
      created_at: '2022-12-01',
      user: { name: 'Quoted Author', screen_name: 'quoted' },
    },
    mediaDetails: [{
      type: 'photo',
      media_url_https: 'https://example.com/photo.jpg',
      ext_alt_text: 'A photo',
    }],
  });
  const processor = await createMarkdownProcessor({
    rehypePlugins: [[rehypeTweetEmbed, { fetchTweet: async () => quoted }]],
  });
  const result = await processor.render('https://x.com/example/status/201');
  assert.match(result.code, /class="tweet-quote"/);
  assert.match(result.code, /class="tweet-media tweet-media-1"/);
  assert.match(result.code, /alt="A photo"/);
});

test('reply links target the replied-to status when its ID is present', () => {
  const reply = buildTweetElement(tweet('203', {
    in_reply_to_screen_name: 'parent',
    in_reply_to_status_id_str: '202',
  }));
  assert.ok(elements(reply).some(node =>
    node.tagName === 'a' && node.properties.href === 'https://x.com/parent/status/202',
  ));
});

test('rehypeTweetEmbed preserves unavailable tweets as original Markdown', async () => {
  const processor = await createMarkdownProcessor({
    rehypePlugins: [[rehypeTweetEmbed, { fetchTweet: async () => null }]],
  });
  const url = 'https://twitter.com/alice/status/301?s=21';
  const result = await processor.render(`[${url}](<${url}>)`);
  assert.match(result.code, /<p><a href="https:\/\/twitter\.com\/alice\/status\/301\?s=21">/);
  assert.doesNotMatch(result.code, /class="tweet-card"/);
});

test('createTweetCache shares concurrent and repeated requests for the same ID', async () => {
  let calls = 0;
  const cached = createTweetCache(async id => {
    calls++;
    return tweet(id);
  });
  const results = await Promise.all([cached('401'), cached('401'), cached('401')]);
  assert.equal(calls, 1);
  assert.deepEqual(results.map(result => result?.id_str), ['401', '401', '401']);
});
