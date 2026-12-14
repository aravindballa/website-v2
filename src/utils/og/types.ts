export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
export const OG_TEMPLATE_VERSION = 2;

export type OgCard =
  | {
      kind: 'home';
      title: string;
      eyebrow: string;
      description: string;
    }
  | {
      kind: 'page';
      eyebrow: string;
      title: string;
      description: string;
      path: string;
    }
  | {
      kind: 'article';
      eyebrow: 'WRITING' | 'MEMO';
      title: string;
      description?: string;
      meta: string;
      tags: string[];
      path: string;
    }
  | {
      kind: 'book';
      eyebrow: 'READING HIGHLIGHTS' | 'BOOK NOTES';
      title: string;
      author?: string;
      meta?: string;
      coverUrl?: string;
      path: string;
    };

export interface OgCoverImage {
  dataUri: string;
  width: number;
  height: number;
}

export interface OgAssets {
  logoDataUri: string;
  avatarDataUri: string;
  cover?: OgCoverImage;
}
