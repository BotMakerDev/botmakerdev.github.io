// What there is to install, read once per build: each tool of src/data/tools.json with its latest version. The Download
// page shows the short way from it, and the docs' "Install Studio" every other one, so the two cannot disagree.
// Every version is fetched (versions.mjs) and every command derived (tools.mjs): nothing is typed by hand.
import data from '../data/tools.json';
import { OWNER, latestTag } from './versions.mjs';
import {
  allInOne, appImageSnippet, aptSnippet, assertOneSigningKey, assetUrl, aurListed, aurSnippet, dnfSnippet, download,
  fdroidRepo, installerSnippet, obtainiumLink, requiredTools,
} from './tools.mjs';

// The AUR lists nothing when it does not answer, so it is asked beside the versions, whose failure fails the build.
const [tools, listed] = await Promise.all([
  Promise.all(data.tools.map(async (tool) => ({ ...tool, version: await latestTag(tool.repo) }))),
  aurListed(data.tools.flatMap((tool) => (tool.aur ? [tool.aur] : []))),
  assertOneSigningKey(data.tools.filter((tool) => tool.package).map((tool) => tool.repo)),
]);

const named = (repo) => {
  const tool = tools.find((t) => t.repo === repo);
  if (!tool) throw new Error(`tools.json has no ${repo} entry`);
  return tool;
};
const releaseUrl = ({ repo, version }) => `https://github.com/${OWNER}/${repo}/releases/tag/${encodeURIComponent(version)}`;
/** Every version's page, the older ones too. */
const releasesUrl = ({ repo }) => `https://github.com/${OWNER}/${repo}/releases`;
const checksumsUrl =({ repo, version }) =>
  `https://github.com/${OWNER}/${repo}/releases/download/${encodeURIComponent(version)}/checksums_sha256.txt`;

const studioTool = named('botmaker-studio');
if (!studioTool.package || !studioTool.installer || !studioTool.aur) {
  throw new Error('tools.json names no package, installer or AUR package for botmaker-studio');
}
const studioNeeds = requiredTools(studioTool, tools);
// The AUR package pulls its requirements' AUR packages, so each one must have one, and the command shows only once the
// AUR lists them all.
for (const tool of studioNeeds) if (!tool.aur) throw new Error(`botmaker-studio requires ${tool.repo}, which names no AUR package`);
const appImage = download(studioTool, 'linux');

export const studio = {
  version: studioTool.version,
  release: releaseUrl(studioTool),
  releases: releasesUrl(studioTool),
  checksums: checksumsUrl(studioTool),
  oneCommand: installerSnippet(studioTool),
  dnf: dnfSnippet(studioTool, studioNeeds),
  apt: aptSnippet(studioTool, studioNeeds),
  /** The Arch command; undefined while the AUR does not list Studio and what it requires. */
  arch: [studioTool, ...studioNeeds].every((tool) => listed.has(tool.aur)) ? aurSnippet(studioTool) : undefined,
  appImage: { ...appImage, commands: appImageSnippet(appImage) },
  msi: download(studioTool, 'windows'),
};

const cliTool = named('botmaker-cli');
export const cli = {
  releases: releasesUrl(cliTool),
  dnf: dnfSnippet(cliTool),
  apt: aptSnippet(cliTool),
  arch: listed.has(cliTool.aur) ? aurSnippet(cliTool) : undefined,
};

/** Every packaged tool at once: `dnf`, `apt`, and the packages' `names`. */
export const everything = allInOne(tools);

const appTool = named('botmaker-app');
export const app = {
  version: appTool.version,
  releases: releasesUrl(appTool),
  fdroid: fdroidRepo(appTool),
  obtainium: obtainiumLink(appTool),
  file: { name: appTool.asset, url: assetUrl(appTool) },
};
