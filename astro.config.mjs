// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import vue from '@astrojs/vue';
import { DARK, LIGHT } from './src/lib/code-themes.mjs';
import { sidebar } from './src/lib/docs-parts.mjs';
import { DOWNLOAD, EXPLORE, EXPLORE_PLUGINS } from './src/lib/nav.mjs';
import { PAGES } from './src/lib/tools.mjs';

// The site lives at the organization's Pages root, under its own domain. The four project sites (/botmaker-studio/,
// /botmaker-cli/, /botmaker-dashboard/, /botmaker-remote-server/) are served from the same origin by
// their own repositories: nothing here may be emitted under those paths (test/reserved-paths.test.mjs).
//
// The docs are Starlight, under /docs/ because their content lives in src/content/docs/docs/. They wear the
// site's two looks: the same tokens (starlight.css maps Starlight's properties onto them), the site's header,
// and the site's theme toggle in place of Starlight's select, so one light/dark choice holds on every page.
export default defineConfig({
  site: PAGES,
  trailingSlash: 'always',
  redirects: {
    // The pages' names until 2026-12-24 (test/redirects.test.mjs). A plugin's own page keeps its address.
    '/install/': DOWNLOAD,
    '/gallery/': EXPLORE,
    '/plugins/': EXPLORE_PLUGINS,
    // A plugin's page was named by its id until the catalog's schema 5 (2026-10-27) named plugins by repository.
    '/plugins/com.botmaker.sdk/': '/plugins/BotMakerDev/botmaker-sdk/',
    '/plugins/com.botmaker.basics/': '/plugins/BotMakerDev/botmaker-plugin-basics/',
  },
  integrations: [
    // Drawn at build time, and taken over by the page's own script: src/scripts/take-over.mjs says why no island.
    vue(),
    starlight({
      title: 'BotMaker docs',
      disable404Route: true, // src/pages/404.astro is the site's
      description: 'BotMaker\'s docs, for running a bot, making a bot and making a plugin.',
      customCss: [
        '@fontsource-variable/archivo/wdth.css',
        '@fontsource-variable/jetbrains-mono/wght.css',
        './src/styles/tokens.css',
        './src/styles/header.css',
        './src/styles/starlight.css',
      ],
      components: {
        Header: './src/components/starlight/Header.astro',
        ThemeProvider: './src/components/starlight/ThemeProvider.astro',
        ThemeSelect: './src/components/starlight/ThemeSelect.astro',
        MobileMenuFooter: './src/components/starlight/MobileMenuFooter.astro',
      },
      // By reader: every part here, and each page's menu cut down to its own by the middleware.
      sidebar,
      routeMiddleware: './src/docs-menu.ts',
      expressiveCode: {
        // Light first, the dark one also by the system setting: without JavaScript no data-theme is set, and the
        // code blocks follow the system setting like the tokens do.
        themes: [LIGHT, DARK],
        useDarkModeMediaQuery: true,
        // A command shows whole, on two lines if need be; code keeps its lines and scrolls.
        defaultProps: { wrap: true, overridesByLang: { 'java,xml': { wrap: false } } },
        styleOverrides: {
          borderRadius: 'var(--radius)',
          codeFontFamily: 'var(--font-mono)',
          uiFontFamily: 'var(--font-body)',
          borderColor: 'var(--line)',
          // Flat, and no title bar of a grey the tokens do not have.
          frames: {
            frameBoxShadowCssValue: 'none',
            terminalTitlebarBackground: 'var(--soft)',
            terminalTitlebarBorderBottomColor: 'var(--line)',
          },
        },
      },
    }),
  ],
  // No script is inlined into a page: the account pages' Content-Security-Policy allows the site's own files and
  // the theme boot by its hash only (src/components/AccountHead.astro).
  vite: { build: { assetsInlineLimit: 0 } },
});
