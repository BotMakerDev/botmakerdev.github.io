// The docs' code blocks in the two looks: Expressive Code's themes, made from the Java colours tokens.css gives the
// home page's demo (--code-bg, --kw, --fn, --st). Expressive Code needs literal colours to work out contrast, so
// they are repeated here; a change to those tokens changes these too (test/contrast.test.mjs fails until it does).

const theme = (name, type, c) => ({
  name,
  type,
  colors: { 'editor.background': c.bg, 'editor.foreground': c.fg },
  tokenColors: [
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: c.muted, fontStyle: 'italic' } },
    { scope: ['keyword', 'storage', 'storage.type', 'storage.modifier', 'constant.language'], settings: { foreground: c.kw } },
    { scope: ['entity.name.function', 'support.function', 'entity.name.type', 'support.class', 'entity.name.class'],
      settings: { foreground: c.fn } },
    { scope: ['string', 'string.quoted'], settings: { foreground: c.st } },
    { scope: ['constant.numeric'], settings: { foreground: c.fn } },
    { scope: ['variable.parameter', 'variable.other.option'], settings: { foreground: c.fg } },
  ],
});

export const LIGHT = theme('botmaker-light', 'light', {
  bg: '#f1f3f6', fg: '#15171c', muted: '#59606c', kw: '#8b3a8f', fn: '#1c63a8', st: '#1a6b3c',
});

export const DARK = theme('botmaker-dark', 'dark', {
  bg: '#1b1e24', fg: '#eceef1', muted: '#a0a7b3', kw: '#d9a4ea', fn: '#86c5f5', st: '#7ddc9f',
});
