#!/usr/bin/env bash
# Fetches every address the built site names — links and the addresses inside its install snippets alike —
# and fails if one of them does not answer. Links inside the site are checked against the built files.
#
#   tools/check-links.sh [dist]
#
# This site is mostly links. A repository renamed, a Pages site turned off or a `.repo` file that moved
# must fail this job rather than fail a reader, which is why the snippets are checked and not only the
# <a href>s: a broken `.repo` address is a `dnf install` that 404s on a machine.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST="${1:-${HERE}/dist}"
[ -d "${DIST}" ] || { echo "::error::no built site at ${DIST} (run npm run build)" >&2; exit 1; }

mapfile -t pages < <(find "${DIST}" -name '*.html' | sort)
[ "${#pages[@]}" -gt 0 ] || { echo "::error::no pages in ${DIST}" >&2; exit 1; }

# The pages' text without the bodies of their scripts: a script builds addresses from parts
# (`https://github.com/${repo}`), which are not addresses, and the one whole address in one, the catalog's, is
# fetched by the build itself. The opening tags stay, so a script's src is still checked.
# A Content-Security-Policy <meta> names hosts the page may reach, not addresses: it goes too. The docs' code blocks
# keep their text for the copy button with a DEL between lines, which ends an address like a line break.
page_text() {
  perl -0777 -pe 's#(<script\b[^>]*>).*?</script>#$1</script>#gs; s#<meta http-equiv="Content-Security-Policy"[^>]*>##g; s/\x7f/\n/g' \
    "${pages[@]}"
}

# Both forms in one sweep: href="…" and a bare address inside a <pre><code> snippet.
# An address inside an attribute's JSON (the gallery's data-rows) ends at its escaped quote.
mapfile -t urls < <(page_text | grep -oE 'https?://[^"'"'"' <)]+' | sed 's/&quot;.*$//; s/[.,]$//' \
  | grep -vE '^https?://(www\.)?w3\.org/' | sort -u)

# The site's own pages and files: every href or src starting with one slash.
mapfile -t locals < <(page_text | grep -oE '(href|src)="/[^/"][^"]*"|(href|src)="/"' \
  | sed -E 's/^(href|src)="//; s/"$//; s/[?#].*$//' | sort -u)

# The docs name their own pages by full address too (the canonical link, og:url). Those are this build's pages,
# checked against the built files: fetched, they would answer for the site already published, or 404 before it
# is. The project sites under the same origin (every tool in src/data/tools.json without "site": false, and the
# F-Droid repository) are other repositories' and stay fetched.
SELF='https://botmakerhub.com'
PROJECTS="^/(fdroid|$(node -e 'const t = require(process.argv[1]).tools;
  console.log(t.filter((x) => x.site !== false).map((x) => x.repo).join("|"))' "${HERE}/src/data/tools.json"))(/|$)"
remote=()
for url in "${urls[@]}"; do
  path="${url#"${SELF}"}"
  if [ "${path}" != "${url}" ] && [[ "${path}" == /* ]] && ! [[ "${path}" =~ ${PROJECTS} ]]; then
    locals+=("${path%%[?#]*}")
  else
    remote+=("${url}")
  fi
done
urls=("${remote[@]}")
[ "${#locals[@]}" -eq 0 ] || mapfile -t locals < <(printf '%s\n' "${locals[@]}" | sort -u)

# An apt archive root is not a document: GitHub Pages serves no directory index, so `<pages>/deb`
# answers 404 while being a perfectly good `deb …` line. Check what apt itself fetches first — the
# signed index — which also proves the archive is really there and really signed.
probe_for() {
  case "$1" in
    */deb) printf '%s/dists/stable/InRelease' "$1" ;;
    *)     printf '%s' "$1" ;;
  esac
}

check_url() {
  local probe code range=()
  probe="$(probe_for "$1")"
  # -L because every github.com address redirects at least once, and a repository that was renamed
  # redirects too — which is a link that works, and the reason this is not a HEAD-and-expect-200.
  # A release file or an app (the Download page's buttons) is up to hundreds of megabytes: only its first byte is
  # asked for, which the file's host answers with 206.
  [[ "${probe}" == */releases/*download/* || "${probe}" == *.apk ]] && range=(-r 0-0)
  code="$(curl -sSL "${range[@]}" -o /dev/null -w '%{http_code}' --retry 2 --retry-delay 3 --max-time 30 "${probe}" || echo 000)"
  if [ "${code}" = "200" ] || { [ "${#range[@]}" -gt 0 ] && [ "${code}" = "206" ]; }; then
    printf 'ok   %s\n' "${probe}"
  else
    printf 'FAIL %s (HTTP %s)\n' "${probe}" "${code}"
  fi
}
export -f probe_for check_url

# Six at a time: a slow address holds up only its own row.
stopped=0
fetched="$(printf '%s\n' "${urls[@]}" | xargs -d '\n' -P 6 -I{} bash -c 'check_url "$1"' _ {})" || stopped=$?
printf '%s\n' "${fetched}"
[ "${stopped}" -eq 0 ] || { echo "::error::the link check itself stopped (xargs: ${stopped})"; exit 1; }
failed="$(grep -c '^FAIL' <<<"${fetched}" || true)"

for path in "${locals[@]}"; do
  file="${DIST}${path}"
  # A page is its folder's index.html; the one exception is Starlight's 404, which names itself /404/ and is
  # 404.html, the file Pages serves for a miss.
  if [ "${path}" = '/404/' ]; then
    file="${DIST}/404.html"
  elif [[ "${path}" == */ ]]; then
    file="${file}index.html"
  fi
  if [ -f "${file}" ]; then
    printf 'ok   %s\n' "${path}"
  else
    printf 'FAIL %s (no %s)\n' "${path}" "${file#"${HERE}"/}"
    failed=$((failed + 1))
  fi
done

total=$(( ${#urls[@]} + ${#locals[@]} ))
if [ "${failed}" -gt 0 ]; then
  echo "::error::${failed} of ${total} addresses on the site do not answer"
  exit 1
fi
echo "${total} addresses, all answering"
