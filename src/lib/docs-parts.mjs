// The docs, by reader: four parts, each from its first steps to what is looked up. The one list behind the bar across
// the top of the docs, the side menu, previous/next and the docs home; test/docs.test.mjs fails on a page it forgets.
// A page is named by its place under src/content/docs/, which is its address too; its title is the page's own.
//
// The folders (tutorials, how-to, reference, explanation) are the order the docs had until 2026-12-24. They stay, as
// addresses only: other sites and old releases link to them.

export const PARTS = [
  {
    name: 'Run a bot',
    says: 'Someone made a bot, and you want it to work for you. No Java, no blocks.',
    groups: [
      {
        pages: [
          'docs/how-to/install-studio',
          'docs/how-to/run-a-bot',
          'docs/how-to/set-up-android-games',
          'docs/how-to/follow-from-your-phone',
        ],
      },
    ],
  },
  {
    name: 'Make a bot',
    says: 'Build your own from blocks, teach it a game, and share it.',
    groups: [
      { label: 'First steps', pages: ['docs/tutorials/first-program', 'docs/tutorials/first-game-bot'] },
      {
        label: 'One job at a time',
        pages: [
          'docs/how-to/launch-a-game',
          'docs/how-to/map-a-game',
          'docs/how-to/add-a-plugin',
          'docs/how-to/publish-a-bot',
          'docs/how-to/read-your-bots-reports',
        ],
      },
      { label: 'To look up', pages: ['docs/reference/sdk-blocks', 'docs/reference/basics-blocks'] },
      { label: 'Why it works this way', pages: ['docs/explanation/blocks-are-java', 'docs/explanation/upgrades'] },
    ],
  },
  {
    name: 'Make a plugin',
    says: 'Write Java that gives Studio new blocks, values and windows.',
    groups: [
      { label: 'First steps', pages: ['docs/how-to/make-a-plugin'] },
      {
        label: 'Values',
        pages: [
          'docs/how-to/declare-values',
          'docs/how-to/edit-a-value',
          'docs/reference/managed-values',
          'docs/reference/slot-editors',
          'docs/explanation/values-are-java',
        ],
      },
      {
        label: 'What a plugin can add',
        pages: [
          'docs/reference/plugin-contract',
          'docs/reference/toolbar-items',
          'docs/reference/overlays',
          'docs/reference/assistant-tools',
          'docs/reference/plugin-services',
        ],
      },
      { label: 'A new release', pages: ['docs/reference/plugin-migrations'] },
    ],
  },
  {
    name: 'Tools and background',
    says: 'For everyone, whatever you are making.',
    groups: [
      {
        pages: [
          'docs/reference/cli',
          'docs/how-to/use-ai-tools',
          'docs/explanation/architecture',
          'docs/explanation/catalog',
        ],
      },
    ],
  },
];

/** A part's pages, in reading order. */
export const pagesOf = (part) => part.groups.flatMap((group) => group.pages);

export const firstPage = (part) => pagesOf(part)[0];

/** The part a page is in; undefined for the docs home and for a page that is not of the docs. */
export const partOf = (page) => PARTS.find((part) => pagesOf(part).includes(page));

export const addressOf = (page) => `/${page}/`;

/** Previous and next, without the one that would lead out of the part. */
export const keepPart = (part, { prev, next }) => {
  const inside = new Set(pagesOf(part).map(addressOf));
  const kept = (link) => (link && inside.has(link.href) ? link : undefined);
  return { prev: kept(prev), next: kept(next) };
};

/** Starlight's sidebar, whole: one group per part. src/docs-menu.ts keeps the page's own. */
export const sidebar = PARTS.map((part) => ({
  label: part.name,
  items: part.groups.flatMap(({ label, pages }) => (label ? [{ label, items: pages }] : pages)),
}));
