import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import cloudflare from "@astrojs/cloudflare";
import pagefind from "astro-pagefind";
import { unified } from "@astrojs/markdown-remark";
import { rehypeTweetEmbed } from "./src/utils/tweets/rehype.ts";

import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  site: "https://aravindballa.com",
  output: "server",
  compressHTML: true,
  session: false,
  adapter: cloudflare({
    imageService: "passthrough",
    prerenderEnvironment: "node",
  }),
  integrations: [mdx(), pagefind({
    indexConfig: {
      excludeSelectors: ["pre", "code"],
    },
  })],
  redirects: {
    "/api/rss.xml": "/rss.xml",
  },

  markdown: {
    processor: unified({ rehypePlugins: [rehypeTweetEmbed] }),
  },

  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      exclude: ["@resvg/resvg-js"],
    },
  },
});
