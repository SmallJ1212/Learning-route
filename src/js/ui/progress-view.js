import { el } from "./dom.js";

/**
 * @param {{
 *   total: number,
 *   completed: number,
 *   remaining: number,
 *   percent: number,
 *   isComplete: boolean
 * }} summary
 * @param {{ label?: string, metaLeft?: string }} [options]
 */
export function renderProgress(
  summary,
  { label = "学习进度", metaLeft = "" } = {}
) {
  const track = el("div", {
    className: "progress__track",
    attrs: {
      role: "progressbar",
      "aria-label": label,
      "aria-valuemin": "0",
      "aria-valuemax": "100",
      "aria-valuenow": String(summary.percent),
      "aria-valuetext": `${summary.percent}%${metaLeft ? `，${metaLeft}` : ""}`
    }
  });

  const fill = el("div", {
    className: `progress__fill${
      summary.isComplete ? " progress__fill--complete" : ""
    }`
  });
  fill.style.width = `${summary.percent}%`;
  track.append(fill);

  return el("div", { className: "progress" }, [
    track,
    el("div", { className: "progress__meta" }, [
      el("span", { text: metaLeft }),
      el("span", {
        className: "progress__percent",
        text: `${summary.percent}%`
      })
    ])
  ]);
}
