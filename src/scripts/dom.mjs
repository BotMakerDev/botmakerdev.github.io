// The one element builder the gallery's scripts share: attributes by name, children as nodes or text. Text lands as a
// text node, never as HTML.

/**
 * @param {Document} doc
 * @param {string} tag
 * @param {Record<string, string>} attrs `class` sets the class name; any other is an attribute
 * @param {...(Node | string)} children
 */
export function el(doc, tag, attrs = {}, ...children) {
  const node = doc.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (name === 'class') node.className = value;
    else node.setAttribute(name, value);
  }
  node.append(...children);
  return node;
}
