/**
 * Tree utilities. Nodes are plain JSON objects:
 * { id, title, createdAt, updatedAt, done, children[] }.
 */

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

/**
 * Find a node and its direct parent. The traversal is iterative so deep user
 * trees do not consume the JavaScript call stack.
 *
 * @param {any[]} tasks
 * @param {string} id
 * @returns {{
 *   node: any,
 *   parent: any | null,
 *   ancestors: any[],
 *   index: number
 * } | null}
 */
export function findNode(tasks, id) {
  const stack = [];

  for (let index = tasks.length - 1; index >= 0; index -= 1) {
    stack.push({
      node: tasks[index],
      parent: null,
      ancestors: [],
      index
    });
  }

  while (stack.length > 0) {
    const entry = stack.pop();

    if (entry.node.id === id) {
      return entry;
    }

    const children = entry.node.children;

    for (let index = children.length - 1; index >= 0; index -= 1) {
      stack.push({
        node: children[index],
        parent: entry.node,
        ancestors: [...entry.ancestors, entry.node],
        index
      });
    }
  }

  return null;
}

/**
 * @param {any[]} tasks
 * @param {string} id
 * @returns {any[] | null}
 */
export function findPath(tasks, id) {
  const found = findNode(tasks, id);

  if (!found) {
    return null;
  }

  return [...found.ancestors, found.node];
}

/**
 * Count all descendants of a node (excluding the node itself).
 *
 * @param {any} node
 * @returns {number}
 */
export function countDescendants(node) {
  let count = 0;
  const stack = [...node.children];

  while (stack.length > 0) {
    const current = stack.pop();
    count += 1;

    for (const child of current.children) {
      stack.push(child);
    }
  }

  return count;
}

/**
 * @param {any} node
 */
export function isLeaf(node) {
  return node.children.length === 0;
}
