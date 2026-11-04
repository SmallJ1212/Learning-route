import { normalizeState } from "../core/storage.js";

const BACKUP_APP = "study-tasks";
const BACKUP_VERSION = 1;
const MAX_BACKUP_SIZE = 5 * 1024 * 1024;

function timestampForFile(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");

  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    "-",
    pad(date.getHours()),
    pad(date.getMinutes())
  ].join("");
}

export function createBackupJson(state) {
  return JSON.stringify(
    {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      state: {
        schemaVersion: state.schemaVersion,
        tasks: state.tasks
      }
    },
    null,
    2
  );
}

export function parseBackupJson(text) {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("备份文件为空。");
  }

  if (text.length > MAX_BACKUP_SIZE) {
    throw new Error("备份文件过大，无法导入。");
  }

  let parsed;

  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("备份文件不是有效的 JSON。");
  }

  if (
    !parsed ||
    parsed.app !== BACKUP_APP ||
    parsed.version !== BACKUP_VERSION ||
    !parsed.state
  ) {
    throw new Error("不是有效的学习任务备份文件。");
  }

  return {
    state: normalizeState(parsed.state),
    exportedAt: parsed.exportedAt ?? null
  };
}

function nativeBridge() {
  return typeof window.AndroidBackup?.exportBackup === "function"
    ? window.AndroidBackup
    : null;
}

export async function exportBackup(state) {
  const json = createBackupJson(state);
  const fileName = `学习任务备份-${timestampForFile()}.json`;
  const bridge = nativeBridge();

  if (bridge) {
    bridge.exportBackup(fileName, json);
    return { native: true, fileName };
  }

  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { native: false, fileName };
}

function pickFileInBrowser() {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.style.display = "none";
    document.body.append(input);

    const finish = (value) => {
      input.remove();
      resolve(value);
    };

    input.addEventListener(
      "change",
      async () => {
        const file = input.files?.[0];

        if (!file) {
          finish(null);
          return;
        }

        if (file.size > MAX_BACKUP_SIZE) {
          finish({ error: new Error("备份文件过大，无法导入。") });
          return;
        }

        try {
          finish({ text: await file.text() });
        } catch {
          finish({ error: new Error("无法读取备份文件。") });
        }
      },
      { once: true }
    );

    input.addEventListener("cancel", () => finish(null), { once: true });
    input.click();
  });
}

export async function pickBackupText() {
  const bridge = nativeBridge();

  if (bridge) {
    return new Promise((resolve) => {
      window.__studyFlowBackupCallback = (text) => {
        delete window.__studyFlowBackupCallback;
        resolve(text ? { text } : null);
      };

      bridge.importBackup();
    });
  }

  return pickFileInBrowser();
}
