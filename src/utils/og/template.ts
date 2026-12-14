import { OG_HEIGHT, OG_WIDTH, type OgAssets, type OgCard } from './types.ts';

export interface SatoriNode {
  type: string;
  props: Record<string, unknown>;
}

const COLORS = {
  background: '#FAFAF9',
  surface: '#F0EEEB',
  foreground: '#1C1917',
  headings: '#0C0A09',
  muted: '#78716C',
  accent: '#D97706',
  border: '#D3D1D0',
  divider: '#E7E5E4',
} as const;

function el(type: string, style: Record<string, unknown>, children?: unknown): SatoriNode {
  return {
    type,
    props: children === undefined ? { style } : { style, children },
  };
}

function img(src: string, width: number, height: number, style: Record<string, unknown>): SatoriNode {
  return {
    type: 'img',
    props: { src, width, height, style },
  };
}

export function truncateWords(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, maxChars - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxChars * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

function titleFontSize(title: string, compact: boolean): number {
  const len = title.length;
  if (compact) {
    if (len <= 24) return 56;
    if (len <= 44) return 48;
    if (len <= 70) return 40;
    return 34;
  }
  if (len <= 28) return 66;
  if (len <= 52) return 56;
  if (len <= 80) return 46;
  return 40;
}

function footer(assets: OgAssets, rightText: string, pathText?: string, dividerWidth = '100%'): SatoriNode {
  return el(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderTop: `1px solid ${COLORS.divider}`,
      paddingTop: '24px',
      width: dividerWidth,
    },
    [
      el(
        'div',
        {
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
        },
        [
          img(assets.logoDataUri, 34, 34, { width: '34px', height: '34px' }),
          el(
            'div',
            {
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '21px',
              fontWeight: 500,
              color: COLORS.foreground,
            },
            pathText
              ? [
                  el('span', { color: COLORS.headings, fontWeight: 600 }, 'Aravind Balla'),
                  el('span', { color: COLORS.border }, '/'),
                  el('span', { color: COLORS.muted }, pathText),
                ]
              : [el('span', { color: COLORS.headings, fontWeight: 600 }, 'Aravind Balla')],
          ),
        ],
      ),
      ...(rightText
        ? [
            el(
              'div',
              {
                display: 'flex',
                alignItems: 'center',
                fontSize: '20px',
                fontWeight: 500,
                color: COLORS.muted,
              },
              rightText,
            ),
          ]
        : []),
    ],
  );
}

function shell(children: SatoriNode[], background?: SatoriNode): SatoriNode {
  return el(
    'div',
    {
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      overflow: 'hidden',
      width: `${OG_WIDTH}px`,
      height: `${OG_HEIGHT}px`,
      backgroundColor: COLORS.background,
      fontFamily: 'Funnel Sans',
      color: COLORS.foreground,
    },
    [
      ...(background ? [background] : []),
      el('div', {
        display: 'flex',
        width: '100%',
        height: '8px',
        backgroundColor: COLORS.accent,
        flexShrink: 0,
      }),
      el(
        'div',
        {
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          flex: 1,
          padding: '54px 72px 46px 72px',
        },
        children,
      ),
    ],
  );
}

function eyebrow(text: string): SatoriNode {
  return el(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      fontSize: '18px',
      fontWeight: 600,
      letterSpacing: '0.14em',
      color: COLORS.accent,
    },
    [
      el('div', {
        display: 'flex',
        width: '8px',
        height: '8px',
        borderRadius: '9999px',
        backgroundColor: COLORS.accent,
      }),
      el('span', {}, text),
    ],
  );
}

function buildHomeCard(card: Extract<OgCard, { kind: 'home' }>, assets: OgAssets): SatoriNode {
  return shell([
    el(
      'div',
      {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flex: 1,
        gap: '56px',
      },
      [
        el(
          'div',
          {
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            gap: '20px',
          },
          [
            eyebrow(card.eyebrow),
            el(
              'div',
              {
                display: 'flex',
                fontFamily: 'Funnel Display',
                fontSize: '76px',
                fontWeight: 700,
                lineHeight: 1.05,
                letterSpacing: '-0.03em',
                color: COLORS.headings,
              },
              card.title,
            ),
            el(
              'div',
              {
                display: 'flex',
                fontSize: '26px',
                fontWeight: 400,
                lineHeight: 1.45,
                color: COLORS.muted,
                maxWidth: '720px',
              },
              truncateWords(card.description, 150),
            ),
          ],
        ),
        el(
          'div',
          {
            display: 'flex',
            padding: '6px',
            borderRadius: '9999px',
            border: `2px solid ${COLORS.border}`,
            backgroundColor: COLORS.surface,
            flexShrink: 0,
          },
          img(assets.avatarDataUri, 204, 204, {
            width: '204px',
            height: '204px',
            borderRadius: '9999px',
            objectFit: 'cover',
          }),
        ),
      ],
    ),
    footer(assets, 'aravindballa.com'),
  ]);
}

function buildPageCard(card: Extract<OgCard, { kind: 'page' }>, assets: OgAssets): SatoriNode {
  return shell([
    eyebrow(card.eyebrow),
    el(
      'div',
      {
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        marginTop: '-12px',
      },
      [
        el(
          'div',
          {
            display: 'flex',
            fontFamily: 'Funnel Display',
            fontSize: '68px',
            fontWeight: 700,
            lineHeight: 1.08,
            letterSpacing: '-0.03em',
            color: COLORS.headings,
          },
          truncateWords(card.title, 70),
        ),
        el(
          'div',
          {
            display: 'flex',
            fontSize: '27px',
            fontWeight: 400,
            lineHeight: 1.45,
            color: COLORS.muted,
            maxWidth: '920px',
          },
          truncateWords(card.description, 150),
        ),
      ],
    ),
    footer(assets, `aravindballa.com${card.path}`),
  ]);
}

function buildArticleCard(card: Extract<OgCard, { kind: 'article' }>, assets: OgAssets): SatoriNode {
  const displayTitle = truncateWords(card.title, 110);
  const size = titleFontSize(displayTitle, false);
  const showDescription = Boolean(card.description?.trim()) && displayTitle.length <= 68;
  const visibleTags = card.tags.slice(0, 3);

  return shell([
    el(
      'div',
      {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
      },
      [
        eyebrow(card.eyebrow),
        visibleTags.length > 0
          ? el(
              'div',
              {
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
              },
              visibleTags.map((tag) =>
                el(
                  'div',
                  {
                    display: 'flex',
                    padding: '6px 14px',
                    borderRadius: '9999px',
                    backgroundColor: COLORS.surface,
                    border: `1px solid ${COLORS.border}`,
                    fontSize: '16px',
                    fontWeight: 500,
                    color: COLORS.muted,
                  },
                  tag,
                ),
              ),
            )
          : el('div', { display: 'flex' }),
      ],
    ),
    el(
      'div',
      {
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        marginTop: '-8px',
      },
      [
        el(
          'div',
          {
            display: 'flex',
            fontFamily: 'Funnel Display',
            fontSize: `${size}px`,
            fontWeight: 700,
            lineHeight: 1.12,
            letterSpacing: '-0.03em',
            color: COLORS.headings,
            maxWidth: '1040px',
          },
          displayTitle,
        ),
        ...(showDescription
          ? [
              el(
                'div',
                {
                  display: 'flex',
                  fontSize: '24px',
                  fontWeight: 400,
                  lineHeight: 1.45,
                  color: COLORS.muted,
                  maxWidth: '940px',
                },
                truncateWords(card.description!, 145),
              ),
            ]
          : []),
      ],
    ),
    footer(assets, card.meta, card.path.replace(/^\//, '')),
  ]);
}

export function fitCoverDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxWidth = 330,
  maxHeight = 500,
): { width: number; height: number } {
  const scale = Math.min(maxWidth / naturalWidth, maxHeight / naturalHeight);
  return {
    width: Math.max(1, Math.round(naturalWidth * scale)),
    height: Math.max(1, Math.round(naturalHeight * scale)),
  };
}

function buildBookCard(card: Extract<OgCard, { kind: 'book' }>, assets: OgAssets): SatoriNode {
  const hasCover = Boolean(assets.cover);
  const displayTitle = truncateWords(card.title, hasCover ? 85 : 110);
  const size = titleFontSize(displayTitle, hasCover);

  let coverBackground: SatoriNode | undefined;
  if (assets.cover) {
    const fitted = fitCoverDimensions(assets.cover.width, assets.cover.height);
    const bottomOffset = -Math.round(fitted.height * 0.16);
    coverBackground = el(
      'div',
      {
        display: 'flex',
        position: 'absolute',
        right: '54px',
        bottom: `${bottomOffset}px`,
        transform: 'rotate(-6deg)',
        borderRadius: '12px',
        border: '1px solid rgba(12, 10, 9, 0.12)',
        overflow: 'hidden',
        boxShadow: '0 24px 56px rgba(12, 10, 9, 0.2)',
        backgroundColor: COLORS.surface,
      },
      img(assets.cover.dataUri, fitted.width, fitted.height, {
        width: `${fitted.width}px`,
        height: `${fitted.height}px`,
      }),
    );
  }

  return shell(
    [
      el(
        'div',
        {
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          flex: 1,
          maxWidth: hasCover ? '700px' : '1040px',
          gap: '18px',
        },
        [
          eyebrow(card.eyebrow),
          el(
            'div',
            {
              display: 'flex',
              fontFamily: 'Funnel Display',
              fontSize: `${size}px`,
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: '-0.03em',
              color: COLORS.headings,
            },
            displayTitle,
          ),
          ...(card.author
            ? [
                el(
                  'div',
                  {
                    display: 'flex',
                    fontSize: '27px',
                    fontWeight: 400,
                    color: COLORS.muted,
                  },
                  truncateWords(card.author, 70),
                ),
              ]
            : []),
          ...(card.meta
            ? [
                el(
                  'div',
                  {
                    display: 'flex',
                    alignItems: 'center',
                    marginTop: '8px',
                    paddingLeft: '16px',
                    borderLeft: `3px solid ${COLORS.accent}`,
                    fontSize: '20px',
                    fontWeight: 500,
                    color: COLORS.foreground,
                  },
                  card.meta,
                ),
              ]
            : []),
        ],
      ),
      hasCover
        ? footer(assets, '', card.path.replace(/^\//, ''), '660px')
        : footer(assets, `aravindballa.com${card.path}`),
    ],
    coverBackground,
  );
}

export function buildOgTree(card: OgCard, assets: OgAssets): SatoriNode {
  switch (card.kind) {
    case 'home':
      return buildHomeCard(card, assets);
    case 'page':
      return buildPageCard(card, assets);
    case 'article':
      return buildArticleCard(card, assets);
    case 'book':
      return buildBookCard(card, assets);
  }
}
