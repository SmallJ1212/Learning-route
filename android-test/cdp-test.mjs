const targets = await (await fetch("http://127.0.0.1:9222/json")).json();
const target = targets.find((item) => item.type === "page");

if (!target) {
  throw new Error("No WebView page target found");
}

const socket = new WebSocket(target.webSocketDebuggerUrl);
const pending = new Map();
let nextId = 0;

socket.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);

  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result);
  }
});

await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

await send("Runtime.enable");

const expression = String.raw`
(async () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const q = (selector) => document.querySelector(selector);
  const qa = (selector) => [...document.querySelectorAll(selector)];
  const titleOf = (row) => row.querySelector(".node-row__title")?.textContent?.trim() ?? "";

  async function waitFor(predicate, label, timeout = 5000) {
    const started = Date.now();

    while (Date.now() - started < timeout) {
      if (predicate()) return;
      await sleep(50);
    }

    throw new Error("Timed out waiting for " + label);
  }

  async function addChild(title) {
    q('[data-action="add-child"]').click();
    await waitFor(() => q("dialog[open] input.field__input"), "child sheet");
    const input = q("dialog[open] input.field__input");
    input.value = title;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    q("dialog[open] form").requestSubmit();
    await waitFor(() => !q("dialog[open]"), "child sheet closed");
    await waitFor(
      () => qa(".node-row__title").some((node) => node.textContent.trim() === title),
      "row " + title
    );
  }

  await waitFor(() => q(".home-page"), "home page");

  const result = {
    viewport: [innerWidth, innerHeight],
    initialHeading: q("h1")?.textContent?.trim() ?? null,
    initialEmpty: Boolean(q(".empty-state"))
  };

  q('[data-action="create-task"]').click();
  await waitFor(() => q("dialog[open] input.field__input"), "create task sheet");
  const createInput = q("dialog[open] input.field__input");
  createInput.value = "AndroidTest";
  createInput.dispatchEvent(new Event("input", { bubbles: true }));
  q("dialog[open] form").requestSubmit();
  await waitFor(() => q(".task-card"), "task card");

  result.createdTask = q(".task-card__title")?.textContent?.trim() ?? null;
  result.emptyRootPercent = q(".task-card .progress__percent")?.textContent?.trim() ?? null;
  result.emptyRootMeta = q(".task-card .progress__meta span")?.textContent?.trim() ?? null;

  q(".task-card__link").click();
  await waitFor(() => q(".node-page") && q("h1")?.textContent?.trim() === "AndroidTest", "task page");
  result.rootEmptyTitle = q(".empty-state__title")?.textContent?.trim() ?? null;
  result.rootEmptyPercent = q(".node-progress-card .progress__percent")?.textContent?.trim() ?? null;

  await addChild("Leaf A");
  await addChild("Leaf B");

  result.rowsAfterAdd = qa(".node-row__title").map((node) => node.textContent.trim());
  result.rootPercentAfterAdd = q(".node-progress-card .progress__percent")?.textContent?.trim() ?? null;

  const leafB = qa(".node-row").find((row) => titleOf(row) === "Leaf B");
  leafB.querySelector(".node-check").click();
  await waitFor(
    () => q(".node-progress-card .progress__percent")?.textContent?.trim() === "50%",
    "root 50 percent"
  );

  const leafA = qa(".node-row").find((row) => titleOf(row) === "Leaf A");
  const leafBAfter = qa(".node-row").find((row) => titleOf(row) === "Leaf B");

  result.afterCheckingSecond = {
    percent: q(".node-progress-card .progress__percent")?.textContent?.trim() ?? null,
    aChecked: leafA.querySelector(".node-check").checked,
    bChecked: leafBAfter.querySelector(".node-check").checked
  };

  const saved = JSON.parse(localStorage.getItem("study_tasks_data"));
  result.persistedTasks = saved.tasks.length;
  result.persistedLeaves = saved.tasks[0].children.map((child) => ({
    title: child.title,
    done: child.done
  }));

  return result;
})()
`;

const response = await send("Runtime.evaluate", {
  expression,
  awaitPromise: true,
  returnByValue: true,
  userGesture: true
});

if (response.exceptionDetails) {
  console.error(JSON.stringify(response.exceptionDetails, null, 2));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify(response.result.value, null, 2));
}

socket.close();
