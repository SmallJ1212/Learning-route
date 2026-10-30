/**
 * Minimal application state container.
 *
 * This module intentionally contains no task mutations yet. It provides the
 * single state boundary that later CRUD, tree traversal, progress and storage
 * modules will use.
 *
 * @typedef {Object} StepNode
 * @property {string} id
 * @property {string} title
 * @property {string} createdAt
 * @property {string} updatedAt
 * @property {boolean} done
 * @property {StepNode[]} children
 *
 * @typedef {Object} AppState
 * @property {number} schemaVersion
 * @property {StepNode[]} tasks
 */

/** @returns {AppState} */
export function createInitialState() {
  return {
    schemaVersion: 1,
    tasks: []
  };
}

/**
 * @param {Partial<AppState>} [seed]
 */
export function createStore(seed = {}) {
  let state = {
    ...createInitialState(),
    ...seed,
    tasks: Array.isArray(seed.tasks) ? seed.tasks : []
  };

  const listeners = new Set();

  function getState() {
    return state;
  }

  /**
   * @param {(state: AppState) => void} listener
   * @returns {() => void}
   */
  function subscribe(listener) {
    if (typeof listener !== "function") {
      throw new TypeError("store.subscribe expects a function");
    }

    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }

  /**
   * Replace the complete state object and notify subscribers.
   * Later mutations should produce a new state object rather than editing the
   * current one in place.
   *
   * @param {AppState} nextState
   */
  function replaceState(nextState) {
    if (!nextState || typeof nextState !== "object") {
      throw new TypeError("store.replaceState expects an object");
    }

    state = nextState;

    for (const listener of listeners) {
      listener(state);
    }
  }

  return Object.freeze({
    getState,
    subscribe,
    replaceState
  });
}
