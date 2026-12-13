import { createActions } from "./core/actions.js";
import { createStore } from "./core/store.js";
import { loadState, storage } from "./core/storage.js";
import { createRouter } from "./router.js";
import { showToast } from "./ui/toast.js";
import { renderHome } from "./views/home.js";
import { renderNode } from "./views/node.js";
import { renderNotFound } from "./views/not-found.js";

const mount = document.getElementById("main-content");

if (!mount) {
  throw new Error("App mount element #main-content was not found");
}

const loaded = loadState();
const store = createStore(loaded.state ?? {});
const actions = createActions({ store, storage });
const app = {
  store,
  actions,
  toast: showToast
};

let router;

app.refresh = (options) => router.refresh(options);
app.navigate = (path, options) => router.navigate(path, options);

router = createRouter({
  mount,
  routes: [
    {
      path: "/",
      title: "学习路径",
      render: () => renderHome({ app })
    },
    {
      path: "/node/:id",
      title: "路径详情",
      render: ({ params }) => renderNode({ app, nodeId: params.id })
    }
  ],
  fallback: {
    title: "页面不存在",
    render: renderNotFound
  }
});

router.start();

const skipLink = document.querySelector(".skip-link");

if (skipLink) {
  skipLink.addEventListener("click", (event) => {
    event.preventDefault();
    mount.focus();
    mount.scrollIntoView({ block: "start" });
  });
}

const bootWarning = document.getElementById("boot-warning");

if (bootWarning) {
  bootWarning.hidden = true;
}

if (loaded.error) {
  showToast(loaded.error.message, { tone: "danger", duration: 5200 });
}

window.__STUDY_FLOW_BOOTED__ = true;
