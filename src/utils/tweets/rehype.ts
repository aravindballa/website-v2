import type { RehypePlugin } from '@astrojs/markdown-remark';
import { getCachedTweet, parseTweetUrl, type Tweet } from './fetch.ts';
import { buildTweetElement, type HastElement, type HastNode, type HastRoot } from './render.ts';

interface RehypeOptions {
  fetchTweet?: (id: string) => Promise<Tweet | null>;
}

function plainText(node: HastNode): string {
  if (node.type === 'text') return node.value;
  return node.children.map(plainText).join('');
}

function isElement(node: HastNode): node is HastElement {
  return node.type === 'element';
}

export const rehypeTweetEmbed: RehypePlugin<[RehypeOptions?]> = (options = {}) => {
  const fetchTweet = options.fetchTweet ?? getCachedTweet;
  return async tree => {
    const root = tree as unknown as HastRoot;
    const matches: { index: number; id: string }[] = [];
    root.children.forEach((node, index) => {
      if (!isElement(node) || node.tagName !== 'p') return;
      const meaningfulChildren = node.children.filter(child => child.type !== 'text' || child.value.trim());
      if (meaningfulChildren.length !== 1) return;

      const child = meaningfulChildren[0];
      let candidate: { id: string; url: string } | null = null;
      if (child.type === 'text') {
        candidate = parseTweetUrl(child.value.trim());
      } else if (child.tagName === 'a' && typeof child.properties.href === 'string') {
        const href = parseTweetUrl(child.properties.href);
        const label = parseTweetUrl(plainText(child).trim());
        if (href && label?.id === href.id) candidate = href;
      }
      if (candidate) matches.push({ index, id: candidate.id });
    });

    const tweets = await Promise.all(matches.map(match => fetchTweet(match.id)));
    matches.forEach((match, index) => {
      const tweet = tweets[index];
      if (tweet) root.children[match.index] = buildTweetElement(tweet);
    });
    return tree;
  };
};
