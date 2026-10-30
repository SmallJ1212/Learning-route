/**
 * Small DOM helpers shared by views.
 *
 * The helper intentionally does not accept raw HTML. User-provided text must
 * always go through `text`, so later task/node titles cannot become markup.
 */
export function el(tagName, options = {}, children = []) {
  const node = document.createElement(tagName);

  if (options.className) {
    node.className = options.className;
  }

  if (options.text !== undefined && options.text !== null) {
    node.textContent = String(options.text);
  }

  if (options.attrs) {
    for (const [name, value] of Object.entries(options.attrs)) {
      if (value === false || value === null || value === undefined) {
        continue;
      }

      node.setAttribute(name, value === true ? '' : String(value));
    }
  }

  if (options.disabled !== undefined) {
    node.disabled = Boolean(options.disabled);
  }

  const childList = Array.isArray(children) ? children : [children];

  for (const child of childList) {
    if (child === null || child === undefined || child === false) {
      continue;
    }

    node.append(
      typeof child === "string" || typeof child === "number"
        ? document.createTextNode(String(child))
        : child
    );
  }

  return node;
}

export function clear(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

export function replaceContent(node, child) {
  clear(node);
  node.append(child);
}
