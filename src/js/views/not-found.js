import { el } from "../ui/dom.js";
import { icon } from "../ui/icons.js";

export function renderNotFound() {
  const page = el("section", {
    className: "page",
    attrs: { "aria-labelledby": "not-found-title" }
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
        text: "页面不存在",
        attrs: { id: "not-found-title" }
      })
    ]),
    el("span", { className: "appbar__spacer", attrs: { "aria-hidden": "true" } })
  ]);
  const content = el("div", { className: "page-content" }, [
    el("div", { className: "card not-found" }, [
      el("p", { className: "not-found__code", text: "404" }),
      el("p", {
        className: "not-found__text",
        text: "当前地址没有对应的页面，请返回首页继续。"
      }),
      el("div", { className: "not-found__actions" }, [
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
