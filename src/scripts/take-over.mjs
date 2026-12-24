// Hands a Vue component the build drew to the browser. The page writes the component with no `client:` directive, inside
// an element holding its props as JSON, and its own script calls takeOver: Astro's islands start from inline scripts,
// which the account pages' Content-Security-Policy refuses (src/components/AccountHead.astro).

import { createSSRApp } from 'vue';

/**
 * @param {string} selector the elements that hold one drawn `component` each, and nothing else, with `data-props`
 * @param {import('vue').Component} component
 * @param {Record<string, unknown>} more props only the browser has, such as the page's account
 */
export function takeOver(selector, component, more = {}) {
  for (const holder of document.querySelectorAll(selector)) {
    if (!(holder instanceof HTMLElement)) continue;
    createSSRApp(component, { ...JSON.parse(holder.dataset.props ?? '{}'), ...more }).mount(holder);
  }
}
