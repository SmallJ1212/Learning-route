import { summarizeNode } from "../core/progress.js";
import { countDescendants } from "../core/tree.js";
import {
  exportBackup,
  parseBackupJson,
  pickBackupText
} from "../ui/backup.js";
import {
  openActionSheet,
  openConfirmDialog,
  openNodeForm
} from "../ui/dialog.js";
import { el } from "../ui/dom.js";
import { icon } from "../ui/icons.js";
import { renderProgress } from "../ui/progress-view.js";
import { attachTaskSorting } from "../ui/sortable.js";

function taskHref(id) {
  return `#/node/${encodeURIComponent(id)}`;
}

function taskFocusSelector(id) {
  return `[data-task-id="${id.replace(/"/g, '\\"')}"] .task-card__link`;
}

function describeTaskProgress(summary) {
  if (summary.mode === "empty-root") {
    return "已完成 · 暂无小进程";
  }

  if (summary.remaining === 0) {
    return `已完成 · 共 ${summary.total} 个末级步骤`;
  }

  return `剩余 ${summary.remaining} 项 · 已完成 ${summary.completed}/${summary.total}`;
}

function renderAppBar() {
  return el("header", { className: "mobile-appbar" }, [
    el("div", { className: "appbar__identity" }, [
      el("span", {
        className: "appbar__mark",
        attrs: { "aria-hidden": "true" }
      }, [icon("bookCheck")]),
      el("h1", {
        className: "appbar__title",
        text: "学习任务",
        attrs: { id: "home-title" }
      })
    ]),
    el("div", { className: "appbar__actions" }, [
      el(
        "button",
        {
          className: "icon-button",
          attrs: {
            type: "button",
            "data-action": "app-menu",
            "aria-haspopup": "dialog",
            "aria-label": "打开数据管理菜单"
          }
        },
        [icon("more")]
      )
    ])
  ]);
}

function renderTaskCard(task, { sortable }) {
  const summary = summarizeNode(task, { isRoot: true });
  const progressText = describeTaskProgress(summary);
  const card = el("article", {
    className: `card task-card${sortable ? " task-card--sortable" : ""}`,
    attrs: { "data-task-id": task.id }
  });

  if (sortable) {
    card.append(
      el(
        "button",
        {
          className: "drag-handle",
          attrs: {
            type: "button",
            "data-drag-handle": "",
            "aria-label": `拖动排序：${task.title}`,
            title: "拖动排序"
          }
        },
        [icon("grip")]
      )
    );
  }

  const link = el(
    "a",
    {
      className: "task-card__link",
      attrs: {
        href: taskHref(task.id),
        "aria-label": `打开任务：${task.title}；${progressText}`
      }
    },
    [
      el("h2", {
        className: "task-card__title",
        text: task.title
      }),
      renderProgress(summary, {
        label: `${task.title} 的学习进度`,
        metaLeft: progressText
      })
    ]
  );

  const menuButton = el(
    "button",
    {
      className: "icon-button task-card__menu",
      attrs: {
        type: "button",
        "data-action": "task-menu",
        "data-id": task.id,
        "aria-haspopup": "dialog",
        "aria-label": `打开“${task.title}”的操作菜单`
      }
    },
    [icon("more")]
  );

  card.append(link, menuButton);
  return card;
}

function renderEmptyState() {
  return el(
    "section",
    {
      className: "card empty-state empty-state--compact",
      attrs: { "aria-labelledby": "empty-state-title" }
    },
    [
      el("div", { className: "empty-state__icon" }, [icon("layers")]),
      el("h2", {
        className: "empty-state__title",
        text: "还没有学习任务",
        attrs: { id: "empty-state-title" }
      }),
      el("p", {
        className: "empty-state__text",
        text: "把任务拆成一层层小进程，逐级推进。所有数据只保存在本机。"
      }),
      el("div", { className: "button-row empty-state__actions" }, [
        el(
          "button",
          {
            className: "button button--primary",
            attrs: { type: "button", "data-action": "create-task" }
          },
          [icon("plus", "button__icon"), el("span", { text: "新建任务" })]
        )
      ])
    ]
  );
}

function renderLocalNote() {
  return el("p", { className: "local-note" }, [
    icon("lock", "local-note__icon"),
    el("span", { text: "数据仅保存在本机" })
  ]);
}

function openCreateTask(app) {
  openNodeForm({
    title: "新建学习任务",
    submitLabel: "创建",
    onSubmit: (title) => app.actions.addRootTask(title),
    onSuccess: (task) => {
      app.toast("学习任务已创建", { tone: "success" });
      app.refresh({ focusSelector: taskFocusSelector(task.id) });
    }
  });
}

function openRenameTask(app, task) {
  openNodeForm({
    title: "重命名任务",
    submitLabel: "保存",
    initialValue: task.title,
    onSubmit: (title) => app.actions.renameNode(task.id, title),
    onSuccess: () => {
      app.toast("任务名称已更新", { tone: "success" });
      app.refresh({ focusSelector: taskFocusSelector(task.id) });
    }
  });
}

function openDeleteTask(app, task) {
  const descendants = countDescendants(task);
  const message =
    descendants > 0
      ? `该任务下还有 ${descendants} 个下级小进程，将一并删除，且无法恢复。`
      : "删除后无法恢复。";

  openConfirmDialog({
    title: `删除“${task.title}”？`,
    message,
    confirmLabel: "删除任务",
    onConfirm: () => app.actions.deleteNode(task.id),
    onSuccess: () => {
      app.toast("任务已删除");
      app.refresh();
    }
  });
}

function openTaskMenu(app, task) {
  openActionSheet({
    title: task.title,
    actions: [
      {
        label: "重命名任务",
        iconName: "edit",
        onSelect: () => openRenameTask(app, task)
      },
      {
        label: "删除任务",
        iconName: "trash",
        tone: "danger",
        onSelect: () => openDeleteTask(app, task)
      }
    ]
  });
}

async function openExport(app) {
  try {
    const result = await exportBackup(app.store.getState());
    app.toast(
      result.native ? "请选择备份保存位置" : "备份文件已下载",
      { tone: "success", duration: 2800 }
    );
  } catch (error) {
    app.toast(error?.message ?? "导出失败，请重试。", {
      tone: "danger"
    });
  }
}

async function openImport(app) {
  try {
    const picked = await pickBackupText();

    if (!picked) {
      return;
    }

    if (picked.error) {
      throw picked.error;
    }

    const { state } = parseBackupJson(picked.text);
    const currentCount = app.store.getState().tasks.length;

    openConfirmDialog({
      title: "导入备份？",
      message: `将用备份中的 ${state.tasks.length} 个任务替换当前的 ${currentCount} 个任务，此操作无法撤销。`,
      confirmLabel: "导入",
      onConfirm: () => app.actions.importState(state),
      onSuccess: () => {
        app.toast("备份已导入", { tone: "success" });
        app.refresh({ focusSelector: "#home-title" });
      }
    });
  } catch (error) {
    app.toast(error?.message ?? "导入失败，请检查备份文件。", {
      tone: "danger"
    });
  }
}

function openAppMenu(app) {
  openActionSheet({
    title: "数据管理",
    actions: [
      {
        label: "导出数据",
        iconName: "download",
        onSelect: () => openExport(app)
      },
      {
        label: "导入数据",
        iconName: "upload",
        onSelect: () => openImport(app)
      }
    ]
  });
}

/**
 * @param {{
 *   app: {
 *     store: { getState: Function },
 *     actions: any,
 *     toast: Function,
 *     refresh: Function
 *   }
 * }} options
 */
export function renderHome({ app }) {
  const tasks = app.store.getState().tasks;
  const page = el("section", {
    className: "page home-page",
    attrs: { "aria-labelledby": "home-title" }
  });
  const content = el("div", { className: "page-content" });

  if (tasks.length === 0) {
    content.append(renderEmptyState(), renderLocalNote());
  } else {
    content.append(
      el("div", { className: "section-head" }, [
        el("h2", { className: "section-title", text: "全部任务" }),
        el("span", {
          className: "section-meta",
          text: `${tasks.length} 个`
        })
      ]),
      el(
        "div",
        { className: "task-list" },
        tasks.map((task) =>
          renderTaskCard(task, { sortable: tasks.length > 1 })
        )
      ),
      renderLocalNote()
    );
  }

  page.append(renderAppBar(), content);

  if (tasks.length > 0) {
    page.append(
      el(
        "button",
        {
          className: "fab",
          attrs: {
            type: "button",
            "data-action": "create-task",
            "aria-label": "新建学习任务"
          }
        },
        [icon("plus")]
      )
    );
  }

  if (tasks.length > 1) {
    attachTaskSorting(content.querySelector(".task-list"), {
      onReorder: (orderedIds) => {
        try {
          app.actions.reorderRootTasks(orderedIds);
        } catch (error) {
          app.toast(error?.message ?? "排序保存失败。", {
            tone: "danger"
          });
          app.refresh();
        }
      },
      onError: (error) => {
        app.toast(error?.message ?? "排序保存失败。", {
          tone: "danger"
        });
        app.refresh();
      }
    });
  }

  page.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-action]");

    if (!trigger) {
      return;
    }

    const { action } = trigger.dataset;

    if (action === "create-task") {
      openCreateTask(app);
      return;
    }

    if (action === "app-menu") {
      openAppMenu(app);
      return;
    }

    if (action === "task-menu") {
      const task = app.store
        .getState()
        .tasks.find((candidate) => candidate.id === trigger.dataset.id);

      if (task) {
        openTaskMenu(app, task);
      }
    }
  });

  return page;
}
