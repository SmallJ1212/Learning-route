import { summarizeNode } from "../core/progress.js";
import { countDescendants } from "../core/tree.js";
import {
  openActionSheet,
  openConfirmDialog,
  openNodeForm
} from "../ui/dialog.js";
import { el } from "../ui/dom.js";
import { icon } from "../ui/icons.js";
import { renderProgress } from "../ui/progress-view.js";

function nodeHref(id) {
  return `#/node/${encodeURIComponent(id)}`;
}

function quoteAttribute(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function rowFocusSelector(id) {
  return `[data-node-id="${quoteAttribute(id)}"] .node-row__link`;
}

function toggleSelector(id) {
  return `[data-node-toggle="${quoteAttribute(id)}"]`;
}

function leafButtonSelector(id) {
  return `[data-leaf-toggle="${quoteAttribute(id)}"]`;
}

function statusChip(summary) {
  if (summary.mode === "empty-root") {
    return el("span", { className: "chip", text: "待规划" });
  }

  if (summary.isComplete) {
    return el("span", { className: "chip chip--success", text: "已完成" });
  }

  return el("span", {
    className: "chip",
    text: summary.mode === "leaf" ? "未完成" : "进行中"
  });
}

function progressMeta(summary) {
  if (summary.mode === "empty-root") {
    return "暂无步骤，添加后开始计算进度";
  }

  if (summary.mode === "leaf") {
    return summary.isComplete ? "这个步骤已完成" : "这个步骤还没完成";
  }

  if (summary.remaining === 0) {
    return `全部完成 · 共 ${summary.total} 个步骤`;
  }

  return `还剩 ${summary.remaining} 步 · 已完成 ${summary.completed}/${summary.total}`;
}

function renderMiniProgress(summary, label) {
  const track = el("div", {
    className: "node-progress",
    attrs: {
      role: "progressbar",
      "aria-label": label,
      "aria-valuemin": "0",
      "aria-valuemax": "100",
      "aria-valuenow": String(summary.percent)
    }
  });
  const fill = el("div", {
    className: `node-progress__fill${
      summary.isComplete ? " node-progress__fill--complete" : ""
    }`
  });
  fill.style.width = `${summary.percent}%`;
  track.append(fill);
  return track;
}

function renderBreadcrumb(path) {
  const list = el("ol", { className: "breadcrumb__list" });
  const items = [];

  items.push({
    label: "首页",
    href: "#/"
  });

  if (path.length <= 3) {
    path.forEach((node, index) => {
      const isCurrent = index === path.length - 1;
      items.push({
        label: node.title,
        href: isCurrent ? null : nodeHref(node.id),
        current: isCurrent
      });
    });
  } else {
    items.push({ ellipsis: true });
    items.push({
      label: path[path.length - 2].title,
      href: nodeHref(path[path.length - 2].id)
    });
    items.push({
      label: path[path.length - 1].title,
      current: true
    });
  }

  items.forEach((item, index) => {
    const content = item.ellipsis
      ? el("span", {
          className: "breadcrumb__ellipsis",
          text: "…",
          attrs: { "aria-hidden": "true" }
        })
      : item.current
        ? el("span", {
            className: "breadcrumb__current",
            text: item.label,
            attrs: { "aria-current": "page", title: item.label }
          })
        : el("a", {
            className: "breadcrumb__link",
            text: item.label,
            attrs: { href: item.href, title: item.label }
          });

    list.append(el("li", { className: "breadcrumb__item" }, [content]));

    if (index < items.length - 1) {
      list.append(
        el("li", {
          className: "breadcrumb__separator",
          text: "/",
          attrs: { "aria-hidden": "true" }
        })
      );
    }
  });

  return el(
    "nav",
    {
      className: "breadcrumb",
      attrs: { "aria-label": "面包屑" }
    },
    [list]
  );
}

function renderNodeRow(child) {
  const summary = summarizeNode(child, { isRoot: false });
  const leaf = child.children.length === 0;
  const metaText = leaf
    ? child.done
      ? "已完成"
      : "未完成"
    : `还剩 ${summary.remaining} 步 · 已完成 ${summary.completed}/${summary.total}`;
  const row = el("li", {
    className: `node-row${leaf ? " node-row--leaf" : " node-row--group"}${
      leaf && child.done ? " node-row--done" : ""
    }`,
    attrs: { "data-node-id": child.id }
  });

  if (leaf) {
    const checkbox = el("input", {
      className: "node-check",
      attrs: {
        type: "checkbox",
        "data-node-toggle": child.id,
        "aria-label": `${child.title}，${
          child.done ? "已完成" : "未完成"
        }`
      }
    });
    checkbox.checked = child.done;
    row.append(checkbox);
  } else {
    row.append(
      el(
        "span",
        {
          className: `node-status${
            summary.isComplete ? " node-status--done" : ""
          }`,
          attrs: { "aria-hidden": "true" }
        },
        [icon(summary.isComplete ? "check" : "layers")]
      )
    );
  }

  const link = el("a", {
    className: "node-row__link",
    attrs: {
      href: nodeHref(child.id),
      "aria-label": `进入：${child.title}；${metaText}`
    }
  });

  link.append(
    el("span", { className: "node-row__title", text: child.title }),
    el("span", { className: "node-row__meta" }, [
      el("span", { text: metaText }),
      leaf
        ? el("span", {
            className: "node-row__chevron",
            attrs: { "aria-hidden": "true" }
          })
        : null
    ])
  );

  if (!leaf) {
    link.append(renderMiniProgress(summary, `${child.title} 的进度`));
  }

  const menuButton = el(
    "button",
    {
      className: "icon-button node-row__menu",
      attrs: {
        type: "button",
        "data-action": "row-menu",
        "data-id": child.id,
        "aria-haspopup": "dialog",
        "aria-label": `打开“${child.title}”的操作菜单`
      }
    },
    [icon("more")]
  );

  row.append(link, menuButton);
  return row;
}

function renderLeafPanel(node, summary) {
  const completed = summary.isComplete;

  return el(
    "section",
    {
      className: "card leaf-panel",
      attrs: { "aria-labelledby": "leaf-panel-title" }
    },
    [
      el(
        "div",
        {
          className: `leaf-panel__icon${
            completed ? " leaf-panel__icon--done" : ""
          }`,
          attrs: { "aria-hidden": "true" }
        },
        [icon(completed ? "check" : "layers")]
      ),
      el("div", { className: "leaf-panel__copy" }, [
        el("h2", {
          className: "leaf-panel__title",
          text: completed ? "这个步骤已完成" : "完成这个步骤",
          attrs: { id: "leaf-panel-title" }
        }),
        el("p", {
          className: "leaf-panel__text",
          text: completed
            ? "取消完成后，路径进度会立即重新计算。"
            : "完成后，路径进度会立即点亮，不需要按顺序进行。"
        })
      ]),
      el(
        "button",
        {
          className: `button button--block ${
            completed ? "button--secondary" : "button--primary"
          }`,
          attrs: {
            type: "button",
            "data-action": "toggle-leaf",
            "data-leaf-toggle": node.id
          }
        },
        [
          icon(completed ? "close" : "check", "button__icon"),
          el("span", { text: completed ? "取消完成" : "点亮这一步" })
        ]
      )
    ]
  );
}

function renderEmptyRootCard() {
  return el(
    "section",
    {
      className: "card empty-state empty-state--compact node-empty",
      attrs: { "aria-labelledby": "node-empty-title" }
    },
    [
      el("div", { className: "empty-state__icon" }, [icon("layers")]),
      el("h2", {
        className: "empty-state__title",
        text: "等待添加步骤",
        attrs: { id: "node-empty-title" }
      }),
      el("p", {
        className: "empty-state__text",
        text: "新建路径从 0% 开始。添加第一个步骤后，进度会开始计算。"
      })
    ]
  );
}

function renderFlowSection(context) {
  const section = el("section", {
    className: "node-section",
    attrs: { "aria-labelledby": "flow-title" }
  });

  section.append(
    el("div", { className: "section-head" }, [
      el("h2", {
        className: "section-title",
        text: "路径步骤",
        attrs: { id: "flow-title" }
      }),
      el("span", {
        className: "section-meta",
        text: `${context.node.children.length} 个步骤`
      })
    ]),
    el(
      "ul",
      { className: "node-list" },
      context.node.children.map((child) => renderNodeRow(child))
    )
  );

  return section;
}

function renderAddButton(primary = true) {
  return el(
    "button",
    {
      className: `button ${
        primary ? "button--primary" : "button--secondary"
      } button--block`,
      attrs: { type: "button", "data-action": "add-child" }
    },
    [icon("plus", "button__icon"), el("span", { text: "添加步骤" })]
  );
}

function renderMissingNode() {
  const page = el("section", {
    className: "page",
    attrs: { "aria-labelledby": "missing-title" }
  });
  const appbar = el("header", { className: "mobile-appbar" }, [
    el(
      "a",
      {
        className: "icon-button appbar__back",
        attrs: { href: "#/", "aria-label": "返回首页" }
      },
      [icon("arrowLeft")]
    ),
    el("div", { className: "appbar__center" }, [
      el("h1", {
        className: "appbar__title",
        text: "路径不存在",
        attrs: { id: "missing-title" }
      })
    ]),
    el("span", { className: "appbar__spacer", attrs: { "aria-hidden": "true" } })
  ]);
  const content = el("div", { className: "page-content" }, [
    el("div", { className: "card empty-state empty-state--compact" }, [
      el("div", { className: "empty-state__icon" }, [icon("layers")]),
      el("p", {
        className: "empty-state__text",
        text: "该路径可能已被删除，或链接中的节点 ID 无效。"
      }),
      el("div", { className: "button-row empty-state__actions" }, [
        el(
          "a",
          {
            className: "button button--secondary",
            attrs: { href: "#/" }
          },
          [icon("home", "button__icon"), el("span", { text: "返回首页" })]
        )
      ])
    ])
  ]);

  page.append(appbar, content);
  return page;
}

function openAddChild(app, context) {
  const note =
    context.node.children.length === 0 && context.node.done
      ? "添加后该节点会变成父节点，原有完成状态不再参与进度。"
      : "";

  openNodeForm({
    title: "添加步骤",
    submitLabel: "添加",
    context: `添加到“${context.node.title}”`,
    initialValue: "",
    note,
    onSubmit: (title) => app.actions.addChild(context.node.id, title),
    onSuccess: (child) => {
      app.toast("步骤已添加", { tone: "success" });
      app.refresh({ focusSelector: rowFocusSelector(child.id) });
    }
  });
}

function openRenameNode(app, targetContext, currentContext) {
  const isRoot = targetContext.isRoot;
  const focusTarget =
    targetContext.node.id === currentContext.node.id
      ? null
      : rowFocusSelector(targetContext.node.id);

  openNodeForm({
    title: isRoot ? "重命名路径" : "重命名步骤",
    submitLabel: "保存",
    initialValue: targetContext.node.title,
    onSubmit: (title) =>
      app.actions.renameNode(targetContext.node.id, title),
    onSuccess: () => {
      app.toast("名称已更新", { tone: "success" });

      if (focusTarget) {
        app.refresh({ focusSelector: focusTarget });
      } else {
        app.refresh();
      }
    }
  });
}

function openDeleteNode(app, targetContext, currentContext) {
  const descendants = countDescendants(targetContext.node);
  const label = targetContext.isRoot ? "路径" : "步骤";
  const message =
    descendants > 0
      ? `该${label}下还有 ${descendants} 个下级步骤，将一并删除，且无法恢复。`
      : "删除后无法恢复。";

  openConfirmDialog({
    title: `删除“${targetContext.node.title}”？`,
    message,
    confirmLabel: `删除${label}`,
    onConfirm: () => app.actions.deleteNode(targetContext.node.id),
    onSuccess: () => {
      app.toast("已删除");

      if (targetContext.node.id === currentContext.node.id) {
        if (currentContext.parent) {
          app.navigate(nodeHref(currentContext.parent.id), { replace: true });
        } else {
          app.navigate("/", { replace: true });
        }
      } else {
        app.refresh();
      }
    }
  });
}

function openNodeMenu(app, targetContext, currentContext) {
  const label = targetContext.isRoot ? "路径" : "步骤";

  openActionSheet({
    title: targetContext.node.title,
    actions: [
      {
        label: `重命名${label}`,
        iconName: "edit",
        onSelect: () => openRenameNode(app, targetContext, currentContext)
      },
      {
        label: `删除${label}`,
        iconName: "trash",
        tone: "danger",
        onSelect: () => openDeleteNode(app, targetContext, currentContext)
      }
    ]
  });
}

async function toggleNode(app, id, focusSelector) {
  try {
    app.actions.toggleLeaf(id);
    app.refresh({ focusSelector });
  } catch (error) {
    app.toast(error?.message ?? "更新失败，请重试。", {
      tone: "danger"
    });
    app.refresh();
  }
}

/**
 * @param {{ app: any, nodeId: string }} options
 */
export function renderNode({ app, nodeId }) {
  const context = app.actions.getNodeContext(nodeId);

  if (!context) {
    return renderMissingNode();
  }

  const page = el("section", {
    className: "page node-page",
    attrs: { "aria-labelledby": "node-page-title" }
  });

  const backButton = el(
    "a",
    {
      className: "icon-button appbar__back",
      attrs: {
        href: context.parent ? nodeHref(context.parent.id) : "#/",
        "aria-label": context.parent ? "返回上级" : "返回首页"
      }
    },
    [icon("arrowLeft")]
  );

  const menuButton = el(
    "button",
    {
      className: "icon-button",
      attrs: {
        type: "button",
        "data-action": "node-menu",
        "aria-haspopup": "dialog",
        "aria-label": `打开“${context.node.title}”的操作菜单`
      }
    },
    [icon("more")]
  );

  const appbar = el("header", { className: "mobile-appbar" }, [
    backButton,
    el("div", { className: "appbar__center" }, [
      el("h1", {
        className: "appbar__title",
        text: context.node.title,
        attrs: { id: "node-page-title" }
      })
    ]),
    menuButton
  ]);

  const progressCard = el(
    "section",
    {
      className: "card node-progress-card",
      attrs: { "aria-label": "路径进度" }
    },
    [
      el("div", { className: "node-progress-card__head" }, [
        el("div", { className: "node-progress-card__labels" }, [
          el("p", { className: "section-eyebrow", text: "路径进度" }),
          el("div", { className: "node-progress-card__value" }, [
            String(context.summary.percent),
            el("small", { text: "%" })
          ])
        ]),
        statusChip(context.summary)
      ]),
      renderProgress(context.summary, {
        label: `${context.node.title} 的路径进度`,
        metaLeft: progressMeta(context.summary)
      })
    ]
  );

  const content = el("div", { className: "page-content" }, [
    renderBreadcrumb(context.path),
    progressCard
  ]);

  if (context.node.children.length > 0) {
    content.append(renderFlowSection(context));
  } else if (context.isRoot) {
    content.append(renderEmptyRootCard());
  } else {
    content.append(renderLeafPanel(context.node, context.summary));
  }

  const actionBar = el("div", { className: "node-action-bar" }, [
    renderAddButton(!(context.node.children.length === 0 && !context.isRoot))
  ]);

  page.append(appbar, content, actionBar);

  page.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-action]");

    if (!trigger) {
      return;
    }

    const { action } = trigger.dataset;

    if (action === "add-child") {
      openAddChild(app, context);
      return;
    }

    if (action === "node-menu") {
      openNodeMenu(app, context, context);
      return;
    }

    if (action === "row-menu") {
      const targetContext = app.actions.getNodeContext(trigger.dataset.id);

      if (targetContext) {
        openNodeMenu(app, targetContext, context);
      }

      return;
    }

    if (action === "toggle-leaf") {
      toggleNode(app, context.node.id, leafButtonSelector(context.node.id));
    }
  });

  page.addEventListener("change", (event) => {
    const checkbox = event.target.closest("input[data-node-toggle]");

    if (!checkbox) {
      return;
    }

    const id = checkbox.dataset.nodeToggle;
    toggleNode(app, id, toggleSelector(id));
  });

  return page;
}
