import { summarizeJourney, findNextStep } from "../core/insights.js";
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
import { attachTaskSorting } from "../ui/sortable.js";

function taskHref(id) {
  return `#/node/${encodeURIComponent(id)}`;
}

function taskFocusSelector(id) {
  return `[data-task-id="${id.replace(/"/g, '\\"')}"] .path-card__link`;
}

function renderAppBar() {
  return el("header", { className: "mobile-appbar" }, [
    el("div", { className: "appbar__identity" }, [
      el(
        "span",
        {
          className: "appbar__mark",
          attrs: { "aria-hidden": "true" }
        },
        [icon("bookCheck")]
      ),
      el("h1", {
        className: "appbar__title",
        text: "学习路径",
        attrs: { id: "home-title" }
      })
    ]),
    el("div", { className: "appbar__actions" }, [
      el(
        "button",
        {
          className: "icon-button appbar__add",
          attrs: {
            type: "button",
            "data-action": "create-task",
            "aria-label": "新建学习路径"
          }
        },
        [icon("plus")]
      ),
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

function renderOverallRing(percent, hasSteps) {
  const ring = el("div", {
    className: `completion-ring${hasSteps && percent === 100 ? " is-complete" : ""}`,
    attrs: {
      role: "img",
      "aria-label": `总完成度 ${percent}%`
    }
  });
  ring.style.setProperty("--value", String(percent));
  ring.append(
    el("div", { className: "completion-ring__inner" }, [
      el("strong", { className: "completion-ring__value" }, [
        String(percent),
        el("small", { text: "%" })
      ]),
      el("span", {
        className: "completion-ring__label",
        text: "总完成度"
      })
    ])
  );
  return ring;
}

function renderJourneyHero(insights) {
  return el("section", {
    className: "journey-hero",
    attrs: { "aria-labelledby": "journey-title" }
  }, [
    el("div", { className: "journey-hero__copy" }, [
      el("p", { className: "eyebrow" }, [
        el("span", {
          className: "eyebrow__dot",
          attrs: { "aria-hidden": "true" }
        }),
        el("span", { text: "学习总览" })
      ]),
      el("h2", {
        className: "journey-hero__title",
        text: "学习进度",
        attrs: { id: "journey-title" }
      }),
      el("p", {
        className: "journey-hero__meta",
        text: `${insights.totalPaths} 条路径 · ${insights.totalSteps} 个步骤`
      })
    ]),
    renderOverallRing(insights.overallPercent, insights.totalSteps > 0)
  ]);
}

function renderStatTile(label, value, unit = "", accent = false) {
  return el(
    "div",
    { className: `stat-tile${accent ? " stat-tile--accent" : ""}` },
    [
      el("span", { className: "stat-tile__label", text: label }),
      el("strong", { className: "stat-tile__value" }, [
        String(value),
        unit ? el("small", { text: unit }) : null
      ])
    ]
  );
}

function renderStats(insights) {
  return el(
    "section",
    {
      className: "journey-stats",
      attrs: { "aria-label": "学习成果统计" }
    },
    [
      renderStatTile("进行中", insights.activePaths, " 条"),
      renderStatTile("已完成", insights.completedPaths, " 条"),
      renderStatTile(
        "已点亮",
        insights.completedSteps,
        ` / ${insights.totalSteps}`,
        true
      )
    ]
  );
}

function pathCopy(task, summary, nextStep) {
  if (summary.mode === "empty-root") {
    return {
      next: "添加第一个步骤",
      meta: "0 个步骤",
      cta: "添加"
    };
  }

  if (summary.remaining === 0) {
    return {
      next: "路径已完成，回看你的成果",
      meta: `全部 ${summary.total} 步完成`,
      cta: "回看"
    };
  }

  return {
    next: nextStep ? `下一步 · ${nextStep.title}` : "继续完成剩余步骤",
    meta: `${summary.completed}/${summary.total} 步已完成`,
    cta: "继续"
  };
}

function renderPathCard(task, index, { sortable }) {
  const summary = summarizeNode(task, { isRoot: true });
  const nextStep = findNextStep(task);
  const copy = pathCopy(task, summary, nextStep);
  const isDone = summary.mode !== "empty-root" && summary.remaining === 0;
  const isEmpty = summary.mode === "empty-root";
  const card = el("article", {
    className: `card path-card${
      isDone ? " path-card--done" : ""
    }${isEmpty ? " path-card--empty" : ""}`,
    attrs: { "data-task-id": task.id }
  });

  card.append(
    el("span", {
      className: "path-card__index",
      text: String(index + 1).padStart(2, "0"),
      attrs: { "aria-hidden": "true" }
    })
  );

  const bar = el(
    "div",
    {
      className: "path-card__bar",
      attrs: {
        role: "progressbar",
        "aria-label": `${task.title} 的完成度`,
        "aria-valuemin": "0",
        "aria-valuemax": "100",
        "aria-valuenow": String(summary.percent)
      }
    },
    [
      el("div", {
        className: "path-card__fill",
        attrs: { style: `width: ${summary.percent}%` }
      })
    ]
  );

  const link = el(
    "a",
    {
      className: "path-card__link",
      attrs: {
        href: taskHref(task.id),
        "aria-label": `打开学习路径：${task.title}；完成度 ${summary.percent}%；${copy.next}`
      }
    },
    [
      el("div", { className: "path-card__head" }, [
        el("div", { className: "path-card__titles" }, [
          el("h3", {
            className: "path-card__title",
            text: task.title
          }),
          el("p", {
            className: "path-card__next",
            text: copy.next
          })
        ]),
        el("span", { className: "path-card__percent" }, [
          String(summary.percent),
          el("small", { text: "%" })
        ])
      ]),
      bar,
      el("div", { className: "path-card__foot" }, [
        el("span", { className: "path-card__meta", text: copy.meta }),
        el("span", { className: "path-card__cta", text: copy.cta })
      ])
    ]
  );

  const menuButton = el(
    "button",
    {
      className: "icon-button path-card__menu",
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

  return card;
}

function renderPathSection(tasks) {
  return el(
    "section",
    {
      className: "path-section",
      attrs: { "aria-labelledby": "paths-title" }
    },
    [
      el("div", { className: "section-head" }, [
        el("h2", {
          className: "section-title",
          text: "我的学习路径",
          attrs: { id: "paths-title" }
        }),
        el("span", {
          className: "section-meta",
          text: tasks.length > 1 ? "拖动排序" : `共 ${tasks.length} 条`
        })
      ]),
      tasks.length === 0
        ? el("p", {
            className: "path-empty card",
            text: "当前没有进行中的路径。"
          })
        : el(
            "div",
            { className: "path-list" },
            tasks.map((task, index) =>
              renderPathCard(task, index, { sortable: tasks.length > 1 })
            )
          )
    ]
  );
}

function renderResultsSection(completedTasks, insights) {
  const section = el("section", {
    className: "results-section",
    attrs: { "aria-labelledby": "results-title" }
  });

  section.append(
    el("div", { className: "section-head" }, [
      el("h2", {
        className: "section-title",
        text: "成果",
        attrs: { id: "results-title" }
      }),
      el("span", {
        className: "section-meta",
        text: `${completedTasks.length} 条已完成`
      })
    ])
  );

  if (completedTasks.length === 0) {
    section.append(
      el("p", {
        className: "results-empty",
        text: "完成路径后会显示在这里。"
      })
    );
    return section;
  }

  section.append(
    el("p", {
      className: "results-summary",
      text: `已完成 ${completedTasks.length} 条路径 · 点亮 ${insights.completedSteps} 个步骤`
    }),
    el(
      "div",
      { className: "result-list" },
      completedTasks.map((task) =>
        el(
          "a",
          {
            className: "result-row",
            attrs: {
              href: taskHref(task.id),
              "aria-label": `查看已完成路径：${task.title}`
            }
          },
          [
            icon("check", "result-row__check"),
            el("span", {
              className: "result-row__title",
              text: task.title
            }),
            el("span", { className: "result-row__percent", text: "100%" })
          ]
        )
      )
    )
  );

  return section;
}

function renderEmptyJourney() {
  return el(
    "section",
    {
      className: "card empty-state empty-state--compact empty-journey",
      attrs: { "aria-labelledby": "empty-state-title" }
    },
    [
      el("div", { className: "empty-state__icon" }, [icon("layers")]),
      el("h2", {
        className: "empty-state__title",
        text: "从第一条学习路径开始",
        attrs: { id: "empty-state-title" }
      }),
      el("p", {
        className: "empty-state__text",
        text: "新建路径从 0% 开始，添加步骤后开始计算进度。"
      }),
      el("div", { className: "button-row empty-state__actions" }, [
        el(
          "button",
          {
            className: "button button--primary",
            attrs: { type: "button", "data-action": "create-task" }
          },
          [icon("plus", "button__icon"), el("span", { text: "新建学习路径" })]
        )
      ])
    ]
  );
}

function renderLocalNote() {
  return el("p", { className: "local-note" }, [
    icon("lock", "local-note__icon"),
    el("span", { text: "离线运行 · 数据仅保存在本机" })
  ]);
}

function openCreateTask(app) {
  openNodeForm({
    title: "新建学习路径",
    submitLabel: "创建",
    onSubmit: (title) => app.actions.addRootTask(title),
    onSuccess: (task) => {
      app.toast("学习路径已创建", { tone: "success" });
      app.refresh({ focusSelector: taskFocusSelector(task.id) });
    }
  });
}

function openRenameTask(app, task) {
  openNodeForm({
    title: "重命名路径",
    submitLabel: "保存",
    initialValue: task.title,
    onSubmit: (title) => app.actions.renameNode(task.id, title),
    onSuccess: () => {
      app.toast("路径名称已更新", { tone: "success" });
      app.refresh({ focusSelector: taskFocusSelector(task.id) });
    }
  });
}

function openDeleteTask(app, task) {
  const descendants = countDescendants(task);
  const message =
    descendants > 0
      ? `该路径下还有 ${descendants} 个下级步骤，将一并删除，且无法恢复。`
      : "删除后无法恢复。";

  openConfirmDialog({
    title: `删除“${task.title}”？`,
    message,
    confirmLabel: "删除路径",
    onConfirm: () => app.actions.deleteNode(task.id),
    onSuccess: () => {
      app.toast("路径已删除");
      app.refresh();
    }
  });
}

function openTaskMenu(app, task) {
  openActionSheet({
    title: task.title,
    actions: [
      {
        label: "重命名路径",
        iconName: "edit",
        onSelect: () => openRenameTask(app, task)
      },
      {
        label: "删除路径",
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
    app.toast(result.native ? "请选择备份保存位置" : "备份文件已下载", {
      tone: "success",
      duration: 2800
    });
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
      message: `将用备份中的 ${state.tasks.length} 条路径替换当前的 ${currentCount} 条路径，此操作无法撤销。`,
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
  const insights = summarizeJourney(tasks);
  const activeTasks = tasks.filter((task) => {
    const summary = summarizeNode(task, { isRoot: true });
    return summary.mode === "empty-root" || summary.remaining > 0;
  });
  const completedTasks = tasks.filter((task) => {
    const summary = summarizeNode(task, { isRoot: true });
    return summary.mode !== "empty-root" && summary.remaining === 0;
  });
  const page = el("section", {
    className: "page home-page",
    attrs: { "aria-labelledby": "home-title" }
  });
  const content = el("div", { className: "page-content" });

  content.append(renderJourneyHero(insights), renderStats(insights));

  if (tasks.length === 0) {
    content.append(renderEmptyJourney(), renderLocalNote());
  } else {
    if (completedTasks.length > 0) {
      content.append(renderResultsSection(completedTasks, insights));
    }

    content.append(renderPathSection(activeTasks), renderLocalNote());
  }

  page.append(renderAppBar(), content);

  if (activeTasks.length > 1) {
    attachTaskSorting(content.querySelector(".path-list"), {
      onReorder: (orderedIds) => {
        try {
          const allTasks = app.store.getState().tasks;
          const activeIds = new Set(activeTasks.map((task) => task.id));
          let cursor = 0;
          const fullOrder = allTasks.map((task) =>
            activeIds.has(task.id) ? orderedIds[cursor++] : task.id
          );

          app.actions.reorderRootTasks(fullOrder);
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
