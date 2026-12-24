// The account page as built: what it may run and reach, and what it says before any script. Run after `npm run build`,
// skipped without dist/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { KEY } from '../src/lib/theme.mjs';

const file = fileURLToPath(new URL('../dist/account/index.html', import.meta.url));
const skip = !existsSync(file) && 'dist/ not built';
const html = skip ? '' : readFileSync(file, 'utf8');
const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));

// Written out whole: a host or a source added here is a decision about everyone's account, never a side effect.
const POLICY = [
  "default-src 'self'",
  "script-src 'self' THEME https://apis.google.com https://www.gstatic.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://avatars.githubusercontent.com https://lh3.googleusercontent.com",
  "font-src 'self'",
  "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com"
    + ' https://www.googleapis.com wss://pilot.botmakerhub.com https://api.github.com https://raw.githubusercontent.com',
  'frame-src https://botmaker-pilot.firebaseapp.com https://accounts.google.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];

/** The scripts written in the page itself, not loaded from a file. */
const written = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
  .filter(([, attributes]) => !/\bsrc=/.test(attributes)).map(([, , code]) => code);

// The build rewrites the theme's functions, so its script is known by what it does, not by bootScript()'s text.
test('the theme\'s is the only script written in the page', { skip }, () => {
  assert.equal(written.length, 1);
  assert.ok(written[0].startsWith(`var KEY=${JSON.stringify(KEY)};`));
  assert.match(written[0], /prefers-color-scheme: dark/);
  assert.doesNotMatch(html, /<[^>]+\son\w+=/, 'a handler written on an element');
});

test('the page\'s policy is the one it had, with that script\'s hash', { skip }, () => {
  const theme = `'sha256-${createHash('sha256').update(written[0]).digest('base64')}'`;
  const [, policy] = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html);
  assert.deepEqual(policy.split('; '), POLICY.map((line) => line.replace('THEME', theme)));
});

test('before any script it has its title, and says that signing in needs one', { skip }, () => {
  assert.match(main, /<h1[^>]*>Your BotMaker account<\/h1>/);
  assert.match(main, /Checking whether you are signed in…|Sign-in is not set up on this copy of the website\./);
  assert.match(main, /<noscript>[\s\S]*needs JavaScript[\s\S]*<\/noscript>/);
  assert.doesNotMatch(main, /<button/, 'a button that could do nothing yet');
});
