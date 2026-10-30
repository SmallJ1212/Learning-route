import { el } from "./dom.js";

let dismissTimer = null;

/**
 * One lightweight message at a time. The region itself is aria-live so
 * screen-reader users hear the result without a focus jump.
 *
 * @param {string} message
 * @param {{ tone?: "info" | "success" | "danger", duration?: number }} [options]
 */
export function showToast(message, { tone = "info", duration } = {}) {
  const region = document.getElementById("toast-region");

  if (!region) {
    return;
  }

  if (dismissTimer) {
    window.clearTimeout(dismissTimer);
    dismissTimer = null;
  }

  region.replaceChildren();

  const toast = el("div", {
    className: `toast toast--${tone}`,
    text: message,
    attrs: {
      role: tone === "danger" ? "alert" : "status"
    }
  });

  region.append(toast);

  const timeout = duration ?? (tone === "danger" ? 4200 : 2400);

  dismissTimer = window.setTimeout(() => {
    toast.classList.add("toast--leaving");
    dismissTimer = window.setTimeout(() => {
      toast.remove();
      dismissTimer = null;
    }, 180);
  }, timeout);
}
