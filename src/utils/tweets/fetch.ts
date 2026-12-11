export interface Entity {
  indices: [number, number];
  text?: string;
  url?: string;
  expanded_url?: string;
  display_url?: string;
  screen_name?: string;
  name?: string;
  id_str?: string;
}

export interface TweetEntities {
  hashtags?: Entity[];
  user_mentions?: Entity[];
  urls?: Entity[];
  symbols?: Entity[];
  media?: Entity[];
}

export interface TweetUser {
  name: string;
  screen_name: string;
  profile_image_url_https?: string;
  is_blue_verified?: boolean;
  verified?: boolean;
}

export interface MediaDetails {
  type?: 'photo' | 'video' | 'animated_gif' | string;
  media_url_https?: string;
  ext_alt_text?: string;
  video_info?: {
    variants?: {
      bitrate?: number;
      content_type?: string;
      url: string;
    }[];
  };
}

export interface TweetBase {
  id_str: string;
  text: string;
  display_text_range?: [number, number];
  created_at: string;
  user: TweetUser;
  entities?: TweetEntities;
}

export interface QuotedTweet extends TweetBase {
  mediaDetails?: MediaDetails[];
  favorite_count?: number;
  conversation_count?: number;
}

export interface Tweet extends TweetBase {
  __typename?: string;
  favorite_count?: number;
  conversation_count?: number;
  in_reply_to_screen_name?: string;
  in_reply_to_status_id_str?: string;
  mediaDetails?: MediaDetails[];
  quoted_tweet?: QuotedTweet;
}

const syndicationUrl = 'https://cdn.syndication.twimg.com/tweet-result';
const features = [
  'tfw_timeline_list:',
  'tfw_follower_count_sunset:true',
  'tfw_tweet_edit_backend:on',
  'tfw_refsrc_session:on',
  'tfw_fosnr_soft_interventions_enabled:on',
  'tfw_show_birdwatch_pivots_enabled:on',
  'tfw_show_business_verified_badge:on',
  'tfw_duplicate_scribes_to_settings:on',
  'tfw_use_profile_image_shape_enabled:on',
  'tfw_show_blue_verified_badge:on',
  'tfw_legacy_timeline_sunset:true',
  'tfw_show_gov_verified_badge:on',
  'tfw_show_business_affiliate_badge:on',
  'tfw_tweet_edit_frontend:on',
].join(';');

export function parseTweetUrl(raw: string): { id: string; url: string } | null {
  try {
    const parsed = new URL(raw.trim());
    const hostname = parsed.hostname.toLowerCase();
    const allowedHosts = ['twitter.com', 'www.twitter.com', 'mobile.twitter.com', 'x.com', 'www.x.com', 'mobile.x.com'];
    if (!['http:', 'https:'].includes(parsed.protocol) || !allowedHosts.includes(hostname)) return null;
    const match = parsed.pathname.match(/^\/[^/]+\/status\/(\d+)(?:\/.*)?$/);
    if (!match) return null;
    return { id: match[1], url: parsed.href };
  } catch {
    return null;
  }
}

export async function fetchTweet(
  id: string,
  options: { fetcher?: typeof fetch; timeoutMs?: number } = {},
): Promise<Tweet | null> {
  if (!/^\d{1,40}$/.test(id)) {
    console.warn(`[tweets] invalid ID: ${id}`);
    return null;
  }

  const url = new URL(syndicationUrl);
  url.searchParams.set('id', id);
  url.searchParams.set('lang', 'en');
  url.searchParams.set('features', features);
  url.searchParams.set('token', ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, ''));

  try {
    const response = await (options.fetcher ?? fetch)(url, {
      signal: AbortSignal.timeout(options.timeoutMs ?? 8000),
    });
    if (!response.ok) {
      console.warn(`[tweets] ${id}: HTTP ${response.status}`);
      return null;
    }
    if (!response.headers.get('content-type')?.includes('application/json')) {
      console.warn(`[tweets] ${id}: non-JSON response`);
      return null;
    }

    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      console.warn(`[tweets] ${id}: invalid response`);
      return null;
    }
    if (Object.keys(data).length === 0 || (data as Tweet).__typename === 'TweetTombstone') {
      console.warn(`[tweets] ${id}: unavailable`);
      return null;
    }
    return data as Tweet;
  } catch (error) {
    const reason = error instanceof Error ? error.name : 'fetch error';
    console.warn(`[tweets] ${id}: ${reason}`);
    return null;
  }
}

export function createTweetCache(
  fetcher: (id: string) => Promise<Tweet | null> = id => fetchTweet(id),
): (id: string) => Promise<Tweet | null> {
  const cache = new Map<string, Promise<Tweet | null>>();
  return id => {
    let tweet = cache.get(id);
    if (!tweet) {
      tweet = Promise.resolve().then(() => fetcher(id)).catch(error => {
        const reason = error instanceof Error ? error.name : 'fetch error';
        console.warn(`[tweets] ${id}: ${reason}`);
        return null;
      });
      cache.set(id, tweet);
    }
    return tweet;
  };
}

export const getCachedTweet = createTweetCache(id => fetchTweet(id));
