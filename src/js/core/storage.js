import { SCHEMA_VERSION, STORAGE_KEY } from "./constants.js";

/**
 * @typedef {Object} StorageLoadResult
 * @property {{ schemaVersion: number, tasks: any[] } | null} state
 * @property {Error | null} error
 */

function defaultTimestamp() {
  return new Date().toISOString();
}

/**
 * Normalize and validate a persisted tree without relying on recursive calls,
 * so unusually deep user data cannot overflow the call stack.
 *
 * @param {unknown} value
 * @returns {{ schemaVersion: number, tasks: any[] }}
 */
export function normalizeState(value) {
  if (!value || typeof value !== "object") {
    throw new Error("本地数据格式无效");
  }

  if (value.schemaVersion !== SCHEMA_VERSION) {
    throw new Error("本地数据版本不受支持");
  }

  if (!Array.isArray(value.tasks)) {
    throw new Error("本地任务列表格式无效");
  }

  const tasks = [];
  const seenIds = new Set();
  const queue = [];
  let cursor = 0;

  for (const rawTask of value.tasks) {
    queue.push({ raw: rawTask, target: tasks });
  }

  while (cursor < queue.length) {
    const { raw, target } = queue[cursor];
    cursor += 1;

    if (!raw || typeof raw !== "object") {
      throw new Error("本地节点格式无效");
    }

    const id = typeof raw.id === "string" ? raw.id.trim() : "";
    const title = typeof raw.title === "string" ? raw.title.trim() : "";

    if (!id || !title) {
      throw new Error("本地节点缺少必要字段");
    }

    if (seenIds.has(id)) {
      throw new Error("本地节点 ID 重复");
    }

    seenIds.add(id);

    if (!Array.isArray(raw.children)) {
      throw new Error("本地节点子项格式无效");
    }

    const node = {
      id,
      title,
      createdAt:
        typeof raw.createdAt === "string" ? raw.createdAt : defaultTimestamp(),
      updatedAt:
        typeof raw.updatedAt === "string" ? raw.updatedAt : defaultTimestamp(),
      done: Boolean(raw.done),
      children: []
    };

    target.push(node);

    for (const child of raw.children) {
      queue.push({ raw: child, target: node.children });
    }
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    tasks
  };
}

/**
 * Read the complete state from localStorage.
 * A corrupt value is copied to a separate recovery key before returning an
 * error, so the original text is not silently destroyed.
 *
 * @returns {StorageLoadResult}
 */
export function loadState() {
  let raw;

  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: null,
      error: new Error("浏览器本地存储不可用，本次修改可能无法保存。")
    };
  }

  if (raw === null) {
    return { state: null, error: null };
  }

  try {
    return {
      state: normalizeState(JSON.parse(raw)),
      error: null
    };
  } catch (error) {
    try {
      window.localStorage.setItem(
        `${STORAGE_KEY}_corrupt_${Date.now()}`,
        raw
      );
    } catch {
      // Recovery backup is best-effort; do not hide the original read failure.
    }

    return {
      state: null,
      error: new Error("本地数据读取失败，已尝试保留原始数据备份。", {
        cause: error
      })
    };
  }
}

/**
 * Persist the complete state. Throws on failure so callers can keep the
 * previous in-memory state instead of showing a false success.
 *
 * @param {{ schemaVersion: number, tasks: any[] }} state
 */
export function saveState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    throw new Error("保存失败，请检查浏览器存储空间后重试。");
  }
}

export const storage = Object.freeze({
  key: STORAGE_KEY,
  load: loadState,
  save: saveState
});
