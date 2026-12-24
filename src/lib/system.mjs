// Which system the Download page opens on. A guess from the browser's platform string
// (`navigator.userAgentData?.platform ?? navigator.platform`); anything unknown is Linux, the one with a package.

/** @returns {'linux' | 'windows'} */
export function systemOf(platform) {
  return /^win/i.test(String(platform ?? '')) ? 'windows' : 'linux';
}
