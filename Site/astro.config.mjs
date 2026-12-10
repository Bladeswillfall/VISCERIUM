import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import starlight from '@astrojs/starlight';
import starlightChangelogs, { makeChangelogsSidebarLinks } from 'starlight-changelogs';
import starlightLinksValidator from 'starlight-links-validator';
import starlightScrollToTop from 'starlight-scroll-to-top';
import starlightTags from 'starlight-tags';
import { buildSitemapLastmodMap, sitemapPathname } from './src/lib/sitemap-lastmod.ts';
import { buildSidebar } from './sidebar.mjs';
import siteConfig from './site.config.mjs';
import { satteri } from '@astrojs/markdown-satteri';
import { glossaryEntries, glossaryVariablesPlugin } from './src/lib/glossary.mjs';
import { externalLinksPlugin } from './src/lib/external-links.mjs';

const siteDir = path.dirname(fileURLToPath(import.meta.url));
const sitemapLastmodByPathname = await buildSitemapLastmodMap(path.join(siteDir, 'src/content/docs'));

const feedHead = [
  {
    tag: 'link',
    attrs: {
      rel: 'alternate',
      type: 'application/rss+xml',
      title: `${siteConfig.feeds?.title ?? siteConfig.title} RSS`,
      href: '/rss.xml',
    },
  },
  {
    tag: 'link',
    attrs: {
      rel: 'alternate',
      type: 'application/atom+xml',
      title: `${siteConfig.feeds?.title ?? siteConfig.title} Atom`,
      href: '/atom.xml',
    },
  },
];

const fontStylesheetUrl = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400&family=Nothing+You+Could+Do&family=Source+Serif+4:opsz,wght@8..60,400..900&family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&family=IBM+Plex+Mono:wght@400;500;600&display=swap';
const fontHead = [
  {
    tag: 'link',
    attrs: {
      rel: 'preconnect',
      href: 'https://fonts.googleapis.com',
    },
  },
  {
    tag: 'link',
    attrs: {
      rel: 'preconnect',
      href: 'https://fonts.gstatic.com',
      crossorigin: '',
    },
  },
  {
    tag: 'link',
    attrs: {
      rel: 'stylesheet',
      href: fontStylesheetUrl,
      media: 'print',
      onload: "this.onload=null;this.media='all'",
    },
  },
];

const identityHead = siteConfig.identity?.githubProfileUrl
  ? [
      {
        tag: 'link',
        attrs: {
          rel: 'me authn',
          href: siteConfig.identity.githubProfileUrl,
        },
      },
    ]
  : [];

const webmentionHead = siteConfig.webmentions?.enabled
  ? [
      siteConfig.webmentions.endpoint
        ? {
            tag: 'link',
            attrs: {
              rel: 'webmention',
              href: siteConfig.webmentions.endpoint,
            },
          }
        : undefined,
      siteConfig.webmentions.pingbackEndpoint
        ? {
            tag: 'link',
            attrs: {
              rel: 'pingback',
              href: siteConfig.webmentions.pingbackEndpoint,
            },
          }
        : undefined,
    ].filter(Boolean)
  : [];

const faviconHead = [
  { tag: 'link', attrs: { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico', sizes: '16x16 32x32 48x48' } },
  { tag: 'link', attrs: { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicons/favicon-16x16.png' } },
  { tag: 'link', attrs: { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicons/favicon-32x32.png' } },
  { tag: 'link', attrs: { rel: 'icon', type: 'image/png', sizes: '48x48', href: '/favicons/favicon-48x48.png' } },
  { tag: 'link', attrs: { rel: 'icon', type: 'image/png', sizes: '96x96', href: '/favicons/favicon-96x96.png' } },
  { tag: 'link', attrs: { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' } },
  { tag: 'link', attrs: { rel: 'apple-touch-icon', sizes: '180x180', href: '/favicons/apple-touch-icon.png' } },
  { tag: 'link', attrs: { rel: 'mask-icon', href: '/favicons/safari-pinned-tab.svg', color: '#c8bfa8' } },
  { tag: 'link', attrs: { rel: 'manifest', href: '/site.webmanifest' } },
  { tag: 'meta', attrs: { name: 'theme-color', content: '#000000' } },
];

const socialImageUrl = new URL('/social/og-image-1200x630.png', siteConfig.site).href;
const socialHead = [
  { tag: 'meta', attrs: { property: 'og:image', content: socialImageUrl } },
  { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
  { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
  { tag: 'meta', attrs: { property: 'og:image:alt', content: 'VISCERIUM Codex: one timeline, four eras, infinite stories.' } },
  { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
  { tag: 'meta', attrs: { name: 'twitter:image', content: socialImageUrl } },
  { tag: 'meta', attrs: { name: 'twitter:image:alt', content: 'VISCERIUM Codex: one timeline, four eras, infinite stories.' } },
];

const cloudflareAnalyticsToken = siteConfig.analytics?.cloudflare?.token ?? '';
const cloudflareAnalyticsHead = siteConfig.analytics?.cloudflare?.enabled
  ? [
      {
        tag: 'script',
        attrs: {
          type: 'module',
          src: `https://static.cloudflareinsights.com/beacon.min.js?token=${encodeURIComponent(cloudflareAnalyticsToken)}`,
        },
      },
    ]
  : [];

const rybbitAnalyticsHead = siteConfig.analytics?.rybbit?.enabled
  ? [
      {
        tag: 'script',
        attrs: {
          src: `${siteConfig.analytics.rybbit.host}/api/script.js`,
          'data-site-id': siteConfig.analytics.rybbit.siteId,
          defer: true,
          fetchpriority: 'low',
        },
      },
    ]
  : [];

const searchVerificationHead = siteConfig.searchVerification?.google
  ? [
      {
        tag: 'meta',
        attrs: {
          name: 'google-site-verification',
          content: siteConfig.searchVerification.google,
        },
      },
    ]
  : [];

const readerPreferencesHead = [
  {
    tag: 'script',
    attrs: { id: 'reader-preferences-init' },
    content: `
      try {
        if (localStorage.getItem('viscerium-conceal-sensitive-media') === 'true') {
          document.documentElement.setAttribute('data-conceal-sensitive-media', '');
        }
        if (localStorage.getItem('viscerium-dyslexia-reading') === 'true') {
          document.documentElement.setAttribute('data-dyslexia-reading', '');
        }
        if (localStorage.getItem('viscerium-single-key-shortcuts') === 'true') {
          document.documentElement.setAttribute('data-reader-shortcuts', '');
        }
      } catch {}
    `,
  },
];

const githubEditLink = siteConfig.githubRepoUrl
  ? { baseUrl: `${siteConfig.githubRepoUrl}/edit/main/Vault/Lore/` }
  : undefined;
const githubSocial = siteConfig.githubRepoUrl
  ? [{ icon: 'github', label: 'GitHub', href: siteConfig.githubRepoUrl }]
  : [];

const sidebar = [
  { label: 'Index', link: '/index/' },
  { label: 'The Archive', link: '/archive/' },
  { label: 'Glossary', link: '/glossary/' },
  ...(await buildSidebar()),
  {
    label: 'Releases',
    collapsed: false,
    items: [
      ...makeChangelogsSidebarLinks([
        {
          type: 'latest',
          base: 'releases',
          label: 'Latest release',
        },
        {
          type: 'all',
          base: 'releases',
          label: 'All releases',
        },
      ]),
    ],
  },
];

export default defineConfig({
  site: siteConfig.site,
  markdown: { processor: satteri({ mdastPlugins: [glossaryVariablesPlugin()], hastPlugins: [externalLinksPlugin(siteConfig.site)] }) },
  redirects: { '/graph/': { destination: '/index/', status: 301 } },
  experimental: {
    incrementalBuild: true,
    parallelPrerender: { workers: 2 },
  },
  integrations: [
    starlight({
      title: siteConfig.title,
      description: siteConfig.description,
      disable404Route: true,
      locales: {
        root: {
          label: 'English',
          lang: siteConfig.i18n.defaultLocale,
        },
      },
      pagefind: false,
      routeMiddleware: './src/route-data.ts',
      customCss: [
        './src/styles/ion-layers.css',
        './src/styles/color-tokens.css',
        './src/styles/ion-expressive-code.css',
        './src/styles/typography.css',
        './src/styles/layout.css',
        './src/styles/codex-ui.css',
        './src/styles/header-controls.css',
        './src/styles/reader-settings.css',
        './src/styles/navigation.css',
        './src/styles/a11y.css',
        './src/styles/era-styles.css',
      ],
      components: {
        Header: './src/components/CodexHeader.astro',
        Sidebar: './src/components/IonSidebar.astro',
        Footer: './src/components/StarlightFooter.astro',
        PageFrame: './src/components/CodexPageFrame.astro',
        PageSidebar: './src/components/CodexPageSidebar.astro',
        PageTitle: './src/components/CodexPageTitle.astro',
        MarkdownContent: './src/components/CodexMarkdownContent.astro',
        TwoColumnContent: './src/components/CodexTwoColumnContent.astro',
      },
      editLink: githubEditLink,
      plugins: [
        // Custom Astro page anchors are checked against built HTML in the postbuild test.
        starlightLinksValidator({ exclude: glossaryEntries.map(({ id }) => `/glossary/#${id}`) }),
        starlightTags({ onInlineTagsNotFound: 'create' }),
        starlightChangelogs(),
        starlightScrollToTop(),
      ],
      sidebar,
      head: [...feedHead, ...fontHead, ...identityHead, ...webmentionHead, ...faviconHead, ...socialHead, ...cloudflareAnalyticsHead, ...rybbitAnalyticsHead, ...searchVerificationHead, ...readerPreferencesHead],
      social: githubSocial,
    }),
    sitemap({
      serialize(item) {
        const lastmod = sitemapLastmodByPathname.get(sitemapPathname(item.url));
        if (lastmod) item.lastmod = lastmod;
        return item;
      },
    }),
  ],
});
