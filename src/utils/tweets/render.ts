import type { Entity, MediaDetails, QuotedTweet, Tweet, TweetBase } from './fetch.ts';

export interface HastText {
  type: 'text';
  value: string;
}

export interface HastElement {
  type: 'element';
  tagName: string;
  properties: Record<string, string | number | boolean | string[] | undefined>;
  children: HastNode[];
}

export type HastNode = HastText | HastElement;

export interface HastRoot {
  type: 'root';
  children: HastNode[];
}

type EntityKind = 'hashtag' | 'mention' | 'url' | 'symbol' | 'media';
type IndexedEntity = Entity & { kind: EntityKind };

const text = (value: string): HastText => ({ type: 'text', value });
const element = (tagName: string, properties: HastElement['properties'] = {}, children: HastNode[] = []): HastElement => ({
  type: 'element',
  tagName,
  properties,
  children,
});
const decodeTweetText = (value: string) => value.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
const linkProperties = (href: string, className = 'tweet-link') => ({
  href,
  className: [className],
  target: '_blank',
  rel: 'noopener noreferrer',
});
const externalLink = (href: string, className: string, children: HastNode[]) => element('a', linkProperties(href, className), children);

function splitText(tweet: TweetBase, shouldStripMedia: boolean): HastNode[] {
  const chars = Array.from(tweet.text);
  const displayRange = tweet.display_text_range ?? [0, chars.length];
  const start = Math.max(0, Math.min(displayRange[0], chars.length));
  let end = Math.max(start, Math.min(displayRange[1], chars.length));
  const media = tweet.entities?.media ?? [];
  const trailingMedia = media.find(entity => entity.indices[0] >= start && entity.indices[0] < end && (shouldStripMedia || entity.indices[1] >= end));
  if (trailingMedia) {
    end = Math.max(start, Math.min(trailingMedia.indices[0], end));
  }

  const entities: IndexedEntity[] = [];
  const groups: [EntityKind, Entity[] | undefined][] = [
    ['hashtag', tweet.entities?.hashtags],
    ['mention', tweet.entities?.user_mentions],
    ['url', tweet.entities?.urls],
    ['symbol', tweet.entities?.symbols],
    ['media', media],
  ];
  for (const [kind, values] of groups) {
    for (const entity of values ?? []) {
      const [entityStart, entityEnd] = entity.indices;
      if (entityStart < start || entityEnd > end || entityEnd <= entityStart) continue;
      entities.push({ ...entity, kind });
    }
  }
  entities.sort((a, b) => a.indices[0] - b.indices[0] || a.indices[1] - b.indices[1]);

  const result: HastNode[] = [];
  let cursor = start;
  for (const entity of entities) {
    const [entityStart, entityEnd] = entity.indices;
    if (entityStart < cursor) continue;
    if (entityStart > cursor) result.push(text(decodeTweetText(chars.slice(cursor, entityStart).join(''))));
    const value = chars.slice(entityStart, entityEnd).join('');
    let href: string | undefined;
    let label = value;
    switch (entity.kind) {
      case 'hashtag':
        href = `https://x.com/hashtag/${encodeURIComponent(entity.text ?? value.replace(/^#/, ''))}`;
        break;
      case 'mention':
        href = `https://x.com/${encodeURIComponent(entity.screen_name ?? value.replace(/^@/, ''))}`;
        break;
      case 'url':
      case 'media':
        href = entity.expanded_url;
        label = entity.display_url ?? value;
        break;
      case 'symbol':
        href = `https://x.com/search?q=${encodeURIComponent(`$${entity.text ?? value.replace(/^\$/, '')}`)}`;
        break;
    }
    result.push(href ? externalLink(href, 'tweet-link', [text(decodeTweetText(label))]) : text(decodeTweetText(value)));
    cursor = entityEnd;
  }
  if (cursor < end) result.push(text(decodeTweetText(chars.slice(cursor, end).join(''))));
  return result;
}

export function parseTweetEntities(tweet: TweetBase): HastNode[] {
  const mediaDetails = 'mediaDetails' in tweet ? tweet.mediaDetails : undefined;
  return splitText(tweet, Array.isArray(mediaDetails) && mediaDetails.length > 0);
}

function xLogo(): HastElement {
  return element('svg', { viewBox: '0 0 24 24', fill: 'currentColor', ariaHidden: 'true', className: ['tweet-x-logo'] }, [
    element('path', { d: 'M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-5-7.5L5.3 22H2.2l7.3-8.4L1.8 2h6.5l4.5 6.9L18.9 2Zm-1.1 18h1.7L7.3 3.9H5.5L17.8 20Z' }),
  ]);
}

function verifiedIcon(): HastElement {
  return element('svg', { viewBox: '0 0 24 24', fill: 'currentColor', ariaHidden: 'true', className: ['tweet-verified'] }, [
    element('path', { d: 'M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91c-1.31.67-2.2 1.91-2.2 3.34s.89 2.67 2.2 3.34c-.46 1.39-.21 2.9.8 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z' }),
  ]);
}

function metricIcon(kind: 'like' | 'reply'): HastElement {
  const path = kind === 'like'
    ? 'M12 21s-8-4.4-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.6-8 11-8 11Z'
    : 'M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z';
  return element('svg', {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    ariaHidden: 'true',
    className: [`tweet-${kind}-icon`],
  }, [element('path', { d: path })]);
}

function authorHeader(tweet: TweetBase): HastElement {
  const user = tweet.user;
  const authorUrl = `https://x.com/${encodeURIComponent(user.screen_name)}`;
  const authorChildren: HastNode[] = [];
  if (user.profile_image_url_https) {
    authorChildren.push(element('img', {
      src: user.profile_image_url_https.replace('_normal.', '_bigger.'),
      alt: user.name,
      className: ['tweet-avatar'],
      width: 44,
      height: 44,
      loading: 'lazy',
      decoding: 'async',
    }));
  }
  const nameChildren: HastNode[] = [text(user.name)];
  if (user.is_blue_verified || user.verified) nameChildren.push(verifiedIcon());
  authorChildren.push(element('div', { className: ['tweet-author-meta'] }, [
    element('span', { className: ['tweet-author-name'] }, nameChildren),
    element('span', { className: ['tweet-author-handle'] }, [text(`@${user.screen_name}`)]),
  ]));

  return element('div', { className: ['tweet-header'] }, [
    externalLink(authorUrl, 'tweet-author', authorChildren),
    element('a', {
      ...linkProperties(`https://x.com/${encodeURIComponent(user.screen_name)}/status/${tweet.id_str}`, 'tweet-brand'),
      ariaLabel: 'View post on X',
    }, [xLogo()]),
  ]);
}

function quotedTweetElement(tweet: QuotedTweet): HastElement {
  const authorUrl = `https://x.com/${encodeURIComponent(tweet.user.screen_name)}/status/${tweet.id_str}`;
  const authorChildren: HastNode[] = [];
  if (tweet.user.profile_image_url_https) {
    authorChildren.push(element('img', {
      src: tweet.user.profile_image_url_https.replace('_normal.', '_bigger.'),
      alt: tweet.user.name,
      className: ['tweet-quote-avatar'],
      width: 20,
      height: 20,
      loading: 'lazy',
      decoding: 'async',
    }));
  }
  authorChildren.push(text(tweet.user.name), text(` @${tweet.user.screen_name}`));
  const header = element('div', { className: ['tweet-quote-header'] }, [
    externalLink(`https://x.com/${encodeURIComponent(tweet.user.screen_name)}`, 'tweet-quote-author', authorChildren),
    externalLink(authorUrl, 'tweet-quote-open', [text('View post')]),
  ]);
  const children: HastNode[] = [header, element('p', { className: ['tweet-quote-body'] }, parseTweetEntities(tweet))];
  const photo = tweet.mediaDetails?.find(media => media.type === 'photo' && media.media_url_https);
  if (photo?.media_url_https) {
    children.push(externalLink(authorUrl, 'tweet-quote-photo', [
      element('img', { src: photoUrl(photo.media_url_https), alt: photo.ext_alt_text ?? 'Quoted tweet image', loading: 'lazy', decoding: 'async' }),
    ]));
  }
  return element('div', { className: ['tweet-quote'] }, children);
}

function photoUrl(raw: string): string {
  try {
    const url = new URL(raw);
    const extension = url.pathname.match(/\.([a-z0-9]+)$/i)?.[1];
    if (!extension) return url.href;
    url.pathname = url.pathname.slice(0, -(extension.length + 1));
    url.searchParams.set('format', extension);
    url.searchParams.set('name', 'medium');
    return url.href;
  } catch {
    return raw;
  }
}

function mediaElement(media: MediaDetails, tweetUrl: string): HastElement | null {
  if (!media.media_url_https) return null;
  if (media.type === 'photo') {
    return externalLink(tweetUrl, 'tweet-media-item', [
      element('img', {
        src: photoUrl(media.media_url_https),
        alt: media.ext_alt_text || 'Tweet image',
        loading: 'lazy',
        decoding: 'async',
      }),
    ]);
  }
  if (media.type === 'video' || media.type === 'animated_gif') {
    const variants = (media.video_info?.variants ?? [])
      .filter(variant => variant.content_type === 'video/mp4' || /\.mp4(?:\?|$)/i.test(variant.url))
      .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));
    const mp4 = variants.length > 1 ? variants[1] : variants[0];
    if (!mp4) {
      return externalLink(tweetUrl, 'tweet-media-item', [
        element('img', { src: media.media_url_https, alt: media.ext_alt_text || 'Tweet video', loading: 'lazy', decoding: 'async' }),
      ]);
    }
    return element('video', { controls: true, playsInline: true, preload: 'metadata', poster: media.media_url_https, className: ['tweet-video'] }, [
      element('source', { src: mp4.url, type: 'video/mp4' }),
    ]);
  }
  return null;
}

function formatNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return value;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function buildTweetElement(tweet: Tweet): HastElement {
  const tweetUrl = `https://x.com/${encodeURIComponent(tweet.user.screen_name)}/status/${tweet.id_str}`;
  const children: HastNode[] = [authorHeader(tweet)];
  if (tweet.in_reply_to_screen_name) {
    const screenName = encodeURIComponent(tweet.in_reply_to_screen_name);
    const replyUrl = tweet.in_reply_to_status_id_str
      ? `https://x.com/${screenName}/status/${tweet.in_reply_to_status_id_str}`
      : `https://x.com/${screenName}`;
    children.push(element('div', { className: ['tweet-replying-to'] }, [
      text('Replying to '),
      externalLink(replyUrl, 'tweet-link', [text(`@${tweet.in_reply_to_screen_name}`)]),
    ]));
  }
  children.push(element('p', { className: ['tweet-body'] }, parseTweetEntities(tweet)));

  const media = (tweet.mediaDetails ?? []).slice(0, 4);
  if (media.length) {
    const renderedMedia = media.map(item => mediaElement(item, tweetUrl)).filter((item): item is HastElement => item !== null);
    if (renderedMedia.length) {
      children.push(element('div', { className: ['tweet-media', `tweet-media-${renderedMedia.length}`] }, renderedMedia));
    }
  }
  if (tweet.quoted_tweet) children.push(quotedTweetElement(tweet.quoted_tweet));
  const footerChildren: HastNode[] = [
    externalLink(tweetUrl, 'tweet-date', [
      element('time', { dateTime: tweet.created_at }, [text(formatDate(tweet.created_at))]),
    ]),
  ];
  const stats: HastNode[] = [];
  if ((tweet.favorite_count ?? 0) > 0) {
    stats.push(element('span', { className: ['tweet-stat'] }, [
      metricIcon('like'),
      text(formatNumber(tweet.favorite_count!)),
    ]));
  }
  if ((tweet.conversation_count ?? 0) > 0) {
    stats.push(element('span', { className: ['tweet-stat'] }, [
      metricIcon('reply'),
      text(formatNumber(tweet.conversation_count!)),
    ]));
  }
  if (stats.length) footerChildren.push(element('div', { className: ['tweet-stats'] }, stats));
  children.push(element('div', { className: ['tweet-footer'] }, footerChildren));

  return element('div', { className: ['tweet-embed', 'not-prose'] }, [
    element('article', { className: ['tweet-card'] }, children),
  ]);
}
