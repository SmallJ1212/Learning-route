/**
 * Vertical pointer-based sorting for task cards.
 *
 * A dedicated drag handle avoids fighting page scrolling and card navigation.
 */
export function attachTaskSorting(
  container,
  { onReorder, onError } = {}
) {
  const itemSelector = "[data-task-id]";
  const handleSelector = "[data-drag-handle]";
  let drag = null;

  function cleanupListeners() {
    document.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("pointerup", onPointerUp);
    document.removeEventListener("pointercancel", onPointerCancel);
  }

  function finishDrag(commit) {
    if (!drag) {
      return;
    }

    const { item, placeholder, ghost, originalOrder } = drag;
    drag = null;
    cleanupListeners();
    document.body.classList.remove("is-sorting");
    container.classList.remove("is-sorting");
    ghost.remove();
    placeholder.replaceWith(item);
    item.hidden = false;

    if (!commit) {
      return;
    }

    const orderedIds = [...container.querySelectorAll(itemSelector)].map(
      (element) => element.dataset.taskId
    );

    if (orderedIds.join("|") === originalOrder.join("|")) {
      return;
    }

    try {
      Promise.resolve(onReorder?.(orderedIds)).catch((error) => {
        onError?.(error);
      });
    } catch (error) {
      onError?.(error);
    }
  }

  function restoreForMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }

    event.preventDefault();

    const deltaY = event.clientY - drag.startY;
    drag.ghost.style.transform = `translate3d(0, ${deltaY}px, 0)`;

    const items = [...container.querySelectorAll(itemSelector)].filter(
      (element) => element !== drag.item && !element.hidden
    );
    let before = null;

    for (const element of items) {
      const rect = element.getBoundingClientRect();

      if (event.clientY < rect.top + rect.height / 2) {
        before = element;
        break;
      }
    }

    if (before) {
      container.insertBefore(drag.placeholder, before);
    } else {
      container.append(drag.placeholder);
    }

    if (event.clientY < 72) {
      window.scrollBy(0, -10);
    } else if (event.clientY > window.innerHeight - 72) {
      window.scrollBy(0, 10);
    }
  }

  function onPointerMove(event) {
    restoreForMove(event);
  }

  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }

    finishDrag(true);
  }

  function onPointerCancel(event) {
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }

    finishDrag(false);
  }

  function onPointerDown(event) {
    if (event.button !== 0 || drag) {
      return;
    }

    const handle = event.target.closest(handleSelector);

    if (!handle || !container.contains(handle)) {
      return;
    }

    const item = handle.closest(itemSelector);

    if (!item || !container.contains(item)) {
      return;
    }

    event.preventDefault();

    const rect = item.getBoundingClientRect();
    const placeholder = document.createElement("div");
    placeholder.className = "sort-placeholder";
    placeholder.style.height = `${rect.height}px`;

    const ghost = item.cloneNode(true);
    ghost.classList.add("sort-ghost");
    ghost.setAttribute("aria-hidden", "true");
    ghost.setAttribute("inert", "");
    ghost.style.top = `${rect.top}px`;
    ghost.style.left = `${rect.left}px`;
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    document.body.append(ghost);

    const originalOrder = [...container.querySelectorAll(itemSelector)].map(
      (element) => element.dataset.taskId
    );

    item.hidden = true;
    item.after(placeholder);
    container.classList.add("is-sorting");
    document.body.classList.add("is-sorting");

    drag = {
      item,
      placeholder,
      ghost,
      startY: event.clientY,
      pointerId: event.pointerId,
      originalOrder
    };

    document.addEventListener("pointermove", onPointerMove, {
      passive: false
    });
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointercancel", onPointerCancel);
  }

  container.addEventListener("pointerdown", onPointerDown);

  return function destroy() {
    container.removeEventListener("pointerdown", onPointerDown);
    finishDrag(false);
  };
}
