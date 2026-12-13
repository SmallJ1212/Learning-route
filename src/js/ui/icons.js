const ICONS = Object.freeze({
  layers: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="m12 4 8 4.5-8 4.5-8-4.5L12 4Z"></path>
      <path d="m4 12 8 4.5 8-4.5"></path>
      <path d="m4 15.5 8 4.5 8-4.5"></path>
    </svg>
  `,
  plus: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
      <path d="M12 5v14"></path>
      <path d="M5 12h14"></path>
    </svg>
  `,
  arrowLeft: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="m15 18-6-6 6-6"></path>
    </svg>
  `,
  home: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="m4 10 8-6 8 6"></path>
      <path d="M6.5 9v10h11V9"></path>
      <path d="M10 19v-5h4v5"></path>
    </svg>
  `,
  check: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="m5 12.5 4.2 4.2L19 7"></path>
    </svg>
  `,
  more: `
    <svg viewBox="0 0 24 24" fill="currentColor">
      <circle cx="5" cy="12" r="1.7"></circle>
      <circle cx="12" cy="12" r="1.7"></circle>
      <circle cx="19" cy="12" r="1.7"></circle>
    </svg>
  `,
  edit: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Z"></path>
      <path d="m14.5 6.5 3 3"></path>
    </svg>
  `,
  trash: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 7h16"></path>
      <path d="M9 7V5h6v2"></path>
      <path d="m6 7 1 13h10l1-13"></path>
      <path d="M10 11v5"></path>
      <path d="M14 11v5"></path>
    </svg>
  `,
  close: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
      <path d="m6 6 12 12"></path>
      <path d="M18 6 6 18"></path>
    </svg>
  `,
  lock: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="5" y="10" width="14" height="10" rx="2"></rect>
      <path d="M8 10V7a4 4 0 0 1 8 0v3"></path>
    </svg>
  `,
  award: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 4h8v4a4 4 0 0 1-8 0V4Z"></path>
      <path d="M8 6H5v2a3 3 0 0 0 3 3"></path>
      <path d="M16 6h3v2a3 3 0 0 1-3 3"></path>
      <path d="M12 12v5"></path>
      <path d="M9 21h6"></path>
      <path d="M10 17h4v4h-4z"></path>
    </svg>
  `,
  bookCheck: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 19V7.5A2.5 2.5 0 0 1 7.5 5H19v12.5A2.5 2.5 0 0 1 16.5 20H5Z"></path>
      <path d="M5 17.5h11.5"></path>
      <path d="m9 11 2 2 4-4"></path>
    </svg>
  `,
  grip: `
    <svg viewBox="0 0 24 24" fill="currentColor">
      <circle cx="9" cy="7" r="1.5"></circle>
      <circle cx="15" cy="7" r="1.5"></circle>
      <circle cx="9" cy="12" r="1.5"></circle>
      <circle cx="15" cy="12" r="1.5"></circle>
      <circle cx="9" cy="17" r="1.5"></circle>
      <circle cx="15" cy="17" r="1.5"></circle>
    </svg>
  `,
  download: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 4v11"></path>
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5"></path>
      <path d="M5 19h14"></path>
    </svg>
  `,
  upload: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 16V5"></path>
      <path d="m7.5 9.5 4.5-4.5 4.5 4.5"></path>
      <path d="M5 19h14"></path>
    </svg>
  `
});

export function icon(name, className = "icon") {
  const wrapper = document.createElement("span");
  wrapper.className = className;
  wrapper.setAttribute("aria-hidden", "true");
  wrapper.innerHTML = ICONS[name] ?? "";
  return wrapper;
}
