export const STYLE = `
  .name { text-align: center; color: var(--secondary-text-color); font-size: 14px; }
  .status { text-align: center; font-size: 13px; margin: 4px 0 8px; color: var(--secondary-text-color); }
  .tile .icon.on { color: var(--state-light-active-color, var(--state-active-color, #ffc107)); }
  .all { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .all button { padding: 14px 12px; }
  .members { display: grid; gap: 6px; margin-top: 12px; }
  .member { display: flex; gap: 6px; }
  .member button { padding: 12px; }
  .member-name { display: flex; flex: 1; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; text-align: left; }
  .member-text { display: grid; min-width: 0; }
  .member-text span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .member-mood { font-size: 12px; color: var(--secondary-text-color); }
  .member-name ha-icon { flex: none; color: var(--secondary-text-color); }
  /* Without a light entity the row stays readable, only without the arrow. */
  .member-name:disabled { opacity: 1; }
  .member-name:disabled ha-icon { visibility: hidden; }
  .member-switch { flex: none; min-width: 84px; font-size: 13px; }
  .member-switch[aria-checked="true"] { background: color-mix(in srgb, var(--primary-color, #03a9f4) 25%, var(--lox-tile)); font-weight: 600; }
`;

export const CONTENT = `
    <div class="name"></div>
    <div class="status"></div>
    <div class="all">
      <button class="all-on" data-t="centralAllOn"></button>
      <button class="all-off" data-t="centralAllOff"></button>
    </div>
    <div class="members"></div>
`;
