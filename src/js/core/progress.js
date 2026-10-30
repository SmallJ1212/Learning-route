/**
 * Progress is always derived from leaf nodes. A parent node never stores its
 * own completion state.
 *
 * @typedef {Object} ProgressSummary
 * @property {number} total
 * @property {number} completed
 * @property {number} remaining
 * @property {number} percent
 * @property {boolean} isComplete
 * @property {"empty-root" | "leaf" | "group"} mode
 */

/**
 * @param {any} node
 * @param {{ isRoot?: boolean }} [options]
 * @returns {ProgressSummary}
 */
export function summarizeNode(node, { isRoot = false } = {}) {
  if (!node) {
    return {
      total: 0,
      completed: 0,
      remaining: 0,
      percent: 100,
      isComplete: true,
      mode: "empty-root"
    };
  }

  if (node.children.length === 0) {
    if (isRoot) {
      return {
        total: 0,
        completed: 0,
        remaining: 0,
        percent: 100,
        isComplete: true,
        mode: "empty-root"
      };
    }

    const done = Boolean(node.done);

    return {
      total: 1,
      completed: done ? 1 : 0,
      remaining: done ? 0 : 1,
      percent: done ? 100 : 0,
      isComplete: done,
      mode: "leaf"
    };
  }

  let total = 0;
  let completed = 0;
  const stack = [...node.children];

  while (stack.length > 0) {
    const current = stack.pop();

    if (current.children.length === 0) {
      total += 1;

      if (current.done) {
        completed += 1;
      }
    } else {
      for (const child of current.children) {
        stack.push(child);
      }
    }
  }

  const remaining = total - completed;
  const percent = total === 0 ? 100 : Math.round((completed / total) * 100);

  return {
    total,
    completed,
    remaining,
    percent,
    isComplete: remaining === 0,
    mode: "group"
  };
}
