// A docs page's menu is its own part of the docs (src/lib/docs-parts.mjs), not all of them; on the docs home it is the
// four parts. Previous and next, which Starlight takes from the whole menu, stop at the part's edges too.
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import { PARTS, addressOf, firstPage, keepPart, partOf } from './lib/docs-parts.mjs';

export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  const part = partOf(route.id);
  if (!part) {
    route.sidebar = PARTS.map((each) => ({
      type: 'link', label: each.name, href: addressOf(firstPage(each)), isCurrent: false, badge: undefined, attrs: {},
    }));
    return;
  }
  const group = route.sidebar.find((entry) => entry.type === 'group' && entry.label === part.name);
  if (group?.type !== 'group') throw new Error(`Starlight's sidebar has no group "${part.name}"`);
  route.sidebar = group.entries;
  route.pagination = keepPart(part, route.pagination);
});
