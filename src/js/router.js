function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * @param {string} path
 */
function compileRoutePath(path) {
  if (path === "/") {
    return {
      regex: /^\/?$/,
      keys: []
    };
  }

  const keys = [];
  const source = path
    .split("/")
    .map((segment) => {
      if (segment.startsWith(":")) {
        keys.push(segment.slice(1));
        return "([^/]+)";
      }

      return escapeRegExp(segment);
    })
    .join("/");

  return {
    regex: new RegExp(`^${source}/?$`),
    keys
  };
}

/**
 * @param {string} rawHash
 */
export function normalizePath(rawHash) {
  const rawPath = rawHash.replace(/^#/, "");

  if (!rawPath) {
    return "/";
  }

  return rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
}

/**
 * @param {Array<{ path: string, render: Function, title?: string }>} routes
 * @param {string} path
 */
function matchRoute(routes, path) {
  for (const route of routes) {
    const match = route.regex.exec(path);

    if (!match) {
      continue;
    }

    const params = {};

    route.keys.forEach((key, index) => {
      const value = match[index + 1];

      try {
        params[key] = decodeURIComponent(value);
      } catch {
        params[key] = value;
      }
    });

    return { route, params };
  }

  return null;
}

/**
 * Create a small hash router. Views own their markup; the router only handles
 * matching, mounting, document title, scroll and focus.
 *
 * @param {{
 *   mount: HTMLElement,
 *   routes: Array<{ path: string, render: Function, title?: string }>,
 *   fallback?: { render: Function, title?: string },
 *   onRouteChange?: Function
 * }} options
 */
export function createRouter({ mount, routes, fallback, onRouteChange } = {}) {
  if (!(mount instanceof Element)) {
    throw new Error("createRouter requires a mount element");
  }

  if (!Array.isArray(routes)) {
    throw new Error("createRouter requires a routes array");
  }

  const compiledRoutes = routes.map((route) => ({
    ...route,
    ...compileRoutePath(route.path)
  }));

  let started = false;

  function renderFailure(error) {
    console.error("Route render failed:", error);

    const section = document.createElement("section");
    section.className = "card not-found";

    const code = document.createElement("p");
    code.className = "not-found__code";
    code.textContent = "ERROR";

    const title = document.createElement("h1");
    title.className = "not-found__title";
    title.textContent = "页面加载失败";

    const text = document.createElement("p");
    text.className = "not-found__text";
    text.textContent = "请刷新页面重试；如果问题持续，请查看浏览器控制台。";

    const actions = document.createElement("div");
    actions.className = "not-found__actions";

    const home = document.createElement("a");
    home.className = "button button--secondary";
    home.href = "#/";
    home.textContent = "返回首页";

    actions.append(home);
    section.append(code, title, text, actions);
    return section;
  }

  function applyRoute(path, { focusSelector } = {}) {
    const matched = matchRoute(compiledRoutes, path);
    const route = matched?.route ?? fallback;
    const params = matched?.params ?? {};
    let view;

    try {
      view = route ? route.render({ path, params }) : renderFailure(
        new Error("No matching route and no fallback route")
      );
    } catch (error) {
      view = renderFailure(error);
    }

    if (!(view instanceof Node)) {
      view = renderFailure(new Error("Route render must return a DOM Node"));
    }

    mount.replaceChildren(view);

    const pageTitle = route?.title ?? "学习任务";
    document.title =
      pageTitle === "学习任务" ? pageTitle : `${pageTitle} · 学习任务`;

    window.scrollTo({ top: 0, behavior: "auto" });

    let focusTarget = null;

    if (focusSelector) {
      try {
        focusTarget = view.querySelector(focusSelector);
      } catch {
        focusTarget = null;
      }
    }

    if (focusTarget instanceof HTMLElement) {
      if (
        !focusTarget.matches(
          "a[href], button, input, select, textarea, [tabindex]"
        )
      ) {
        focusTarget.tabIndex = -1;
      }

      focusTarget.focus({ preventScroll: true });
      focusTarget.scrollIntoView({ block: "center", behavior: "auto" });
    } else {
      const heading = view.querySelector?.("h1");

      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }

    if (typeof onRouteChange === "function") {
      onRouteChange({ path, route, params });
    }
  }

  function handleRouteChange() {
    applyRoute(normalizePath(window.location.hash));
  }

  function start() {
    if (started) {
      return api;
    }

    started = true;
    window.addEventListener("hashchange", handleRouteChange);

    if (!window.location.hash) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}#/`
      );
    }

    handleRouteChange();
    return api;
  }

  function navigate(path, { replace = false } = {}) {
    const nextPath = path.startsWith("#") ? path.slice(1) : path;
    const normalized = nextPath.startsWith("/") ? nextPath : `/${nextPath}`;

    if (replace) {
      window.history.replaceState(null, "", `#${normalized}`);
      applyRoute(normalized);
      return;
    }

    if (normalizePath(window.location.hash) === normalized) {
      applyRoute(normalized);
      return;
    }

    window.location.hash = normalized;
  }

  function refresh(options = {}) {
    applyRoute(normalizePath(window.location.hash), options);
  }

  function destroy() {
    window.removeEventListener("hashchange", handleRouteChange);
    started = false;
  }

  const api = Object.freeze({
    start,
    navigate,
    refresh,
    destroy
  });

  return api;
}
