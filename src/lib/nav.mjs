// Where the site's links go: the header's sections, and the docs pages other pages point at. One list, so the
// site's header, the docs' header and the docs' phone menu cannot disagree, and a docs page that moves is
// changed here once.

export const DOWNLOAD = '/download/';
export const PHONE_APP = `${DOWNLOAD}#phone-app`;
export const EXPLORE = '/explore/';
export const EXPLORE_PLUGINS = `${EXPLORE}?kind=plugins`;

/** `also` holds the addresses of a section's pages that are not under its own. */
export const SECTIONS = [
  { href: DOWNLOAD, label: 'Download' },
  { href: EXPLORE, label: 'Explore', also: ['/plugins/', '/publishers/'] },
  { href: '/docs/', label: 'Docs' },
];

// Signing in is a visitor's own business, not a section of the site: a button beside GitHub's.
export const ACCOUNT = '/account/';

// The header's GitHub link: Studio's repository, the app the site is about (2026-10-24, the user's call).
export const GITHUB = 'https://github.com/BotMakerDev/botmaker-studio';

export const GUIDES = {
  addPlugin: '/docs/how-to/add-a-plugin/',
  firstProgram: '/docs/tutorials/first-program/',
  install: '/docs/how-to/install-studio/',
  makePlugin: '/docs/how-to/make-a-plugin/',
  phone: '/docs/how-to/follow-from-your-phone/',
  publishBot: '/docs/how-to/publish-a-bot/',
  runBot: '/docs/how-to/run-a-bot/',
};

/** Whether the page at `path` is in the section at `href`, or under one of the addresses it `also` has. */
export const isCurrent = (path, { href, also = [] }) => [href, ...also].some((address) => path.startsWith(address));
