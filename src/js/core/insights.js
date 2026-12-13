import { summarizeNode } from "./progress.js";

/**
 * Return the first unfinished leaf in display order.
 * The traversal preserves sibling order, so the next step matches the path UI.
 *
 * @param {any} root
 * @returns {any | null}
 */
export function findNextStep(root) {
  if (!root || root.children.length === 0) {
    return null;
  }

  const stack = [...root.children].reverse();

  while (stack.length > 0) {
    const node = stack.pop();

    if (node.children.length === 0) {
      if (!node.done) {
        return node;
      }
    } else {
      for (let index = node.children.length - 1; index >= 0; index -= 1) {
        stack.push(node.children[index]);
      }
    }
  }

  return null;
}

/**
 * Aggregate the figures used by the home dashboard.
 *
 * @param {any[]} tasks
 */
export function summarizeJourney(tasks) {
  let completedPaths = 0;
  let emptyPaths = 0;
  let totalSteps = 0;
  let completedSteps = 0;

  for (const task of tasks) {
    const summary = summarizeNode(task, { isRoot: true });

    if (summary.mode === "empty-root") {
      emptyPaths += 1;
      continue;
    }

    totalSteps += summary.total;
    completedSteps += summary.completed;

    if (summary.remaining === 0) {
      completedPaths += 1;
    }
  }

  return {
    totalPaths: tasks.length,
    activePaths: tasks.length - completedPaths,
    completedPaths,
    emptyPaths,
    totalSteps,
    completedSteps,
    overallPercent:
      totalSteps === 0 ? 0 : Math.round((completedSteps / totalSteps) * 100)
  };
}
