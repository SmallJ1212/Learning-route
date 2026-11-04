import { MAX_TITLE_LENGTH } from "./constants.js";
import { summarizeNode } from "./progress.js";
import { cloneState, countDescendants, findNode } from "./tree.js";
import {
  normalizeState,
  storage as defaultStorage
} from "./storage.js";

export class ActionError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = "ActionError";
    this.cause = cause;
  }
}

function nowIso() {
  return new Date().toISOString();
}

function createId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `n_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

function normalizeTitle(title) {
  const value = String(title ?? "").trim();

  if (!value) {
    throw new ActionError("请输入名称。");
  }

  if (value.length > MAX_TITLE_LENGTH) {
    throw new ActionError(`名称不能超过 ${MAX_TITLE_LENGTH} 个字符。`);
  }

  return value;
}

function createNode(title) {
  const timestamp = nowIso();

  return {
    id: createId(),
    title,
    createdAt: timestamp,
    updatedAt: timestamp,
    done: false,
    children: []
  };
}

/**
 * @param {{
 *   store: { getState: Function, replaceState: Function },
 *   storage?: { save: Function }
 * }} options
 */
export function createActions({ store, storage = defaultStorage } = {}) {
  if (!store || typeof store.getState !== "function") {
    throw new Error("createActions requires a store");
  }

  if (!storage || typeof storage.save !== "function") {
    throw new Error("createActions requires a storage.save function");
  }

  function getState() {
    return store.getState();
  }

  function commit(nextState) {
    try {
      storage.save(nextState);
    } catch (error) {
      throw new ActionError(
        error?.message ?? "保存失败，请稍后重试。",
        error
      );
    }

    store.replaceState(nextState);
  }

  function getNode(id) {
    return findNode(getState().tasks, id);
  }

  function getNodeContext(id) {
    const found = findNode(getState().tasks, id);

    if (!found) {
      return null;
    }

    const isRoot = found.parent === null;

    return {
      ...found,
      isRoot,
      path: [...found.ancestors, found.node],
      summary: summarizeNode(found.node, { isRoot })
    };
  }

  function addRootTask(title) {
    const nextState = cloneState(getState());
    const node = createNode(normalizeTitle(title));

    nextState.tasks.unshift(node);
    commit(nextState);

    return node;
  }

  function addChild(parentId, title) {
    const nextState = cloneState(getState());
    const found = findNode(nextState.tasks, parentId);

    if (!found) {
      throw new ActionError("找不到要添加子项的节点。");
    }

    const timestamp = nowIso();
    const child = createNode(normalizeTitle(title));

    found.node.children.push(child);
    found.node.done = false;
    found.node.updatedAt = timestamp;
    commit(nextState);

    return child;
  }

  function renameNode(id, title) {
    const nextState = cloneState(getState());
    const found = findNode(nextState.tasks, id);

    if (!found) {
      throw new ActionError("找不到要重命名的节点。");
    }

    found.node.title = normalizeTitle(title);
    found.node.updatedAt = nowIso();
    commit(nextState);

    return found.node;
  }

  function deleteNode(id) {
    const nextState = cloneState(getState());
    const found = findNode(nextState.tasks, id);

    if (!found) {
      throw new ActionError("找不到要删除的节点。");
    }

    const parent = found.parent;
    const parentId = parent?.id ?? null;
    const descendants = countDescendants(found.node);

    if (parent) {
      parent.children.splice(found.index, 1);
      parent.done = false;
      parent.updatedAt = nowIso();
    } else {
      nextState.tasks.splice(found.index, 1);
    }

    commit(nextState);

    return {
      parentId,
      title: found.node.title,
      descendants,
      wasRoot: parent === null
    };
  }

  function reorderRootTasks(orderedIds) {
    const state = getState();

    if (!Array.isArray(orderedIds)) {
      throw new ActionError("排序数据无效。");
    }

    if (orderedIds.length !== state.tasks.length) {
      throw new ActionError("排序数据不完整。");
    }

    const taskMap = new Map(state.tasks.map((task) => [task.id, task]));
    const seen = new Set();

    for (const id of orderedIds) {
      if (!taskMap.has(id) || seen.has(id)) {
        throw new ActionError("排序数据无效。");
      }

      seen.add(id);
    }

    const nextState = {
      ...state,
      tasks: orderedIds.map((id) => taskMap.get(id))
    };
    commit(nextState);

    return nextState.tasks;
  }

  function importState(nextState) {
    let normalized;

    try {
      normalized = normalizeState(nextState);
    } catch (error) {
      throw new ActionError(
        error?.message ?? "备份数据无效，无法导入。",
        error
      );
    }

    commit(normalized);
    return normalized;
  }

  function toggleLeaf(id) {
    const nextState = cloneState(getState());
    const found = findNode(nextState.tasks, id);

    if (!found) {
      throw new ActionError("找不到要更新的小进程。");
    }

    if (found.node.children.length > 0) {
      throw new ActionError("父节点不能直接勾选，请完成末级小进程。");
    }

    if (found.parent === null) {
      throw new ActionError("空任务按已完成显示，不能直接勾选。");
    }

    found.node.done = !found.node.done;
    found.node.updatedAt = nowIso();
    commit(nextState);

    return found.node.done;
  }

  return Object.freeze({
    getState,
    getNode,
    getNodeContext,
    addRootTask,
    addChild,
    renameNode,
    deleteNode,
    toggleLeaf,
    reorderRootTasks,
    importState
  });
}
