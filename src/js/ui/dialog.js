import { MAX_TITLE_LENGTH } from "../core/constants.js";
import { el } from "./dom.js";
import { icon } from "./icons.js";

let dialogSequence = 0;
let openDialogCount = 0;

function syncKeyboardInset() {
  const viewport = window.visualViewport;
  const inset = viewport
    ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
    : 0;

  document.documentElement.style.setProperty(
    "--keyboard-height",
    `${Math.round(inset)}px`
  );
}

if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", syncKeyboardInset, {
    passive: true
  });
  window.visualViewport.addEventListener("scroll", syncKeyboardInset, {
    passive: true
  });
}

window.addEventListener("resize", syncKeyboardInset, { passive: true });
syncKeyboardInset();

function nextId(prefix) {
  dialogSequence += 1;
  return `${prefix}-${dialogSequence}`;
}

function lockPageScroll() {
  openDialogCount += 1;

  if (openDialogCount === 1) {
    document.body.classList.add("has-dialog");
  }
}

function unlockPageScroll() {
  openDialogCount = Math.max(0, openDialogCount - 1);

  if (openDialogCount === 0) {
    document.body.classList.remove("has-dialog");
  }
}

function setError(node, message) {
  node.textContent = message;
  node.hidden = !message;
}

/**
 * Add a modal to the top layer and restore focus when it closes.
 *
 * @param {HTMLDialogElement} dialog
 * @param {{ initialFocus?: HTMLElement, closeOnBackdrop?: boolean, onClose?: Function }} [options]
 */
function presentDialog(
  dialog,
  { initialFocus, closeOnBackdrop = true, onClose } = {}
) {
  const previousFocus = document.activeElement;
  let closed = false;

  document.body.append(dialog);
  lockPageScroll();

  function cleanup() {
    if (closed) {
      return;
    }

    closed = true;
    unlockPageScroll();
    dialog.remove();
    window.setTimeout(syncKeyboardInset, 60);

    if (
      previousFocus instanceof HTMLElement &&
      document.contains(previousFocus)
    ) {
      previousFocus.focus({ preventScroll: true });
    }

    if (typeof onClose === "function") {
      onClose();
    }
  }

  function close() {
    if (dialog.open) {
      dialog.close();
    }

    // Do not depend solely on the native close event: some WebView/headless
    // combinations do not deliver it reliably for stacked dialogs.
    cleanup();
  }

  // Keep this as a fallback for any close initiated outside this helper.
  dialog.addEventListener("close", cleanup);

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });

  if (closeOnBackdrop) {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) {
        close();
      }
    });
  }

  dialog.showModal();

  window.requestAnimationFrame(() => {
    syncKeyboardInset();

    if (initialFocus instanceof HTMLElement && dialog.open) {
      initialFocus.focus({ preventScroll: true });
    }
  });

  return {
    close
  };
}

/**
 * Shared title form for creating and renaming nodes.
 *
 * @param {{
 *   title: string,
 *   submitLabel?: string,
 *   context?: string,
 *   note?: string,
 *   initialValue?: string,
 *   onSubmit: (title: string) => any,
 *   onSuccess?: (result: any) => void
 * }} options
 */
export function openNodeForm({
  title,
  submitLabel = "保存",
  context = "",
  note = "",
  initialValue = "",
  onSubmit,
  onSuccess
} = {}) {
  const titleId = nextId("sheet-title");
  const fieldId = nextId("node-title");
  const errorId = nextId("node-title-error");
  const dialog = el("dialog", {
    className: "sheet",
    attrs: {
      "aria-labelledby": titleId,
      "aria-describedby": context ? `${titleId}-context` : undefined
    }
  });
  dialog.tabIndex = -1;
  const form = el("form", {
    className: "sheet__form",
    attrs: { novalidate: "" }
  });
  const input = el("input", {
    className: "field__input",
    attrs: {
      id: fieldId,
      type: "text",
      name: "title",
      maxlength: String(MAX_TITLE_LENGTH),
      autocomplete: "off",
      enterkeyhint: "done",
      placeholder: "例如：第一章 函数与极限",
      "aria-describedby": `${errorId}${note ? ` ${titleId}-note` : ""}`
    }
  });

  input.value = initialValue;

  input.addEventListener("focus", () => {
    window.setTimeout(() => {
      syncKeyboardInset();
      input.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 260);
  });

  const cancelButton = el("button", {
    className: "button button--ghost sheet__action",
    attrs: { type: "button" }
  });
  cancelButton.textContent = "取消";

  const submitButton = el("button", {
    className: "button button--primary sheet__action",
    attrs: { type: "submit" }
  });
  submitButton.textContent = submitLabel;

  const error = el("p", {
    className: "field__error",
    attrs: {
      id: errorId,
      role: "alert"
    }
  });
  error.hidden = true;

  const header = el("header", { className: "sheet__header" }, [
    cancelButton,
    el("h2", {
      className: "sheet__title",
      text: title,
      attrs: { id: titleId }
    }),
    submitButton
  ]);

  const bodyChildren = [];

  if (context) {
    bodyChildren.push(
      el("p", {
        className: "sheet__context",
        text: context,
        attrs: { id: `${titleId}-context` }
      })
    );
  }

  bodyChildren.push(
    el("div", { className: "field" }, [
      el("label", {
        className: "field__label",
        text: "名称",
        attrs: { for: fieldId }
      }),
      input,
      el("p", {
        className: "field__hint",
        text: `1–${MAX_TITLE_LENGTH} 个字符`
      }),
      error
    ])
  );

  if (note) {
    bodyChildren.push(
      el("p", {
        className: "sheet__note",
        text: note,
        attrs: { id: `${titleId}-note` }
      })
    );
  }

  const body = el("div", { className: "sheet__body" }, bodyChildren);
  form.append(header, body);
  dialog.append(form);

  const modal = presentDialog(dialog, {
    initialFocus: dialog,
    closeOnBackdrop: false
  });

  function setBusy(busy) {
    submitButton.disabled = busy;
    input.disabled = busy;
  }

  cancelButton.addEventListener("click", () => {
    modal.close();
  });

  input.addEventListener("input", () => {
    if (!error.hidden) {
      setError(error, "");
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const value = input.value.trim();

    if (!value) {
      setError(error, "请输入名称。");
      input.focus();
      return;
    }

    if (value.length > MAX_TITLE_LENGTH) {
      setError(error, `名称不能超过 ${MAX_TITLE_LENGTH} 个字符。`);
      input.focus();
      return;
    }

    setError(error, "");
    setBusy(true);

    try {
      const result = await onSubmit(value);
      modal.close();
      window.setTimeout(() => onSuccess?.(result), 0);
    } catch (submitError) {
      setBusy(false);
      setError(error, submitError?.message ?? "保存失败，请重试。");
      input.focus();
    }
  });
}

/**
 * @param {{
 *   title: string,
 *   message: string,
 *   confirmLabel?: string,
 *   cancelLabel?: string,
 *   destructive?: boolean,
 *   onConfirm: () => any,
 *   onSuccess?: (result: any) => void
 * }} options
 */
export function openConfirmDialog({
  title,
  message,
  confirmLabel = "删除",
  cancelLabel = "取消",
  destructive = true,
  onConfirm,
  onSuccess
} = {}) {
  const titleId = nextId("dialog-title");
  const errorId = nextId("dialog-error");
  const dialog = el("dialog", {
    className: "dialog",
    attrs: {
      "aria-labelledby": titleId,
      "aria-describedby": `${titleId}-text`
    }
  });

  const cancelButton = el("button", {
    className: "button button--secondary",
    attrs: { type: "button" }
  });
  cancelButton.textContent = cancelLabel;

  const confirmButton = el("button", {
    className: `button ${
      destructive ? "button--danger" : "button--primary"
    }`,
    attrs: { type: "button" }
  });
  confirmButton.textContent = confirmLabel;

  const error = el("p", {
    className: "dialog__error",
    attrs: {
      id: errorId,
      role: "alert"
    }
  });
  error.hidden = true;

  dialog.append(
    el("div", { className: "dialog__body" }, [
      el("h2", {
        className: "dialog__title",
        text: title,
        attrs: { id: titleId }
      }),
      el("p", {
        className: "dialog__text",
        text: message,
        attrs: { id: `${titleId}-text` }
      }),
      error,
      el("div", { className: "dialog__actions" }, [
        cancelButton,
        confirmButton
      ])
    ])
  );

  const modal = presentDialog(dialog, {
    initialFocus: cancelButton,
    closeOnBackdrop: false
  });

  cancelButton.addEventListener("click", () => {
    modal.close();
  });

  confirmButton.addEventListener("click", async () => {
    confirmButton.disabled = true;
    setError(error, "");

    try {
      const result = await onConfirm();
      modal.close();
      window.setTimeout(() => onSuccess?.(result), 0);
    } catch (confirmError) {
      confirmButton.disabled = false;
      setError(error, confirmError?.message ?? "操作失败，请重试。");
    }
  });
}

/**
 * @param {{
 *   title: string,
 *   actions: Array<{
 *     label: string,
 *     iconName?: string,
 *     tone?: "default" | "danger",
 *     onSelect: Function
 *   }>
 * }} options
 */
export function openActionSheet({ title, actions = [] } = {}) {
  const titleId = nextId("actions-title");
  const dialog = el("dialog", {
    className: "sheet sheet--actions",
    attrs: { "aria-labelledby": titleId }
  });

  const closeButton = el(
    "button",
    {
      className: "icon-button",
      attrs: {
        type: "button",
        "aria-label": "关闭菜单"
      }
    },
    [icon("close")]
  );

  const list = el("div", { className: "action-list" });
  let firstAction = null;

  for (const action of actions) {
    const button = el(
      "button",
      {
        className: `action-item${
          action.tone === "danger" ? " action-item--danger" : ""
        }`,
        attrs: { type: "button" }
      },
      [
        action.iconName ? icon(action.iconName, "action-item__icon") : null,
        el("span", { text: action.label })
      ]
    );

    if (!firstAction) {
      firstAction = button;
    }

    button.addEventListener("click", () => {
      modal.close();
      window.setTimeout(() => action.onSelect?.(), 0);
    });

    list.append(button);
  }

  dialog.append(
    el("header", { className: "sheet__header" }, [
      el("span", { className: "sheet__header-spacer" }),
      el("h2", {
        className: "sheet__title",
        text: title,
        attrs: { id: titleId }
      }),
      closeButton
    ]),
    el("div", { className: "sheet__body" }, [
      list,
      el("button", {
        className: "button button--secondary button--block",
        text: "取消",
        attrs: { type: "button" }
      })
    ])
  );

  const cancelButton = dialog.querySelector(".button--secondary");
  const modal = presentDialog(dialog, {
    initialFocus: firstAction,
    closeOnBackdrop: true
  });

  closeButton.addEventListener("click", () => modal.close());
  cancelButton.addEventListener("click", () => modal.close());
}
