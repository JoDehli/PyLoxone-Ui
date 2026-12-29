export const STYLE = `
  /* Tile: text on the left, the four buttons on the right, as in the tile of Home Assistant. */
  :host ha-card { display: flex; align-items: center; container-type: inline-size; }
  .tile { flex: 1 1 auto; min-width: 0; }
  .tile-actions {
    display: flex; align-items: center; gap: 2px; flex: none; padding-right: 8px;
  }
  .tile-actions button {
    display: grid; place-items: center; width: 34px; height: 34px; padding: 0;
    border-radius: 50%; background: transparent; color: var(--secondary-text-color);
  }
  .tile-actions button:hover { background: var(--lox-tile); }
  .tile-actions button:active { background: color-mix(in srgb, var(--primary-color, #03a9f4) 25%, var(--lox-tile)); }
  .tile-actions ha-icon { --mdc-icon-size: 20px; }
  /* Otherwise narrow tiles would have no room for the name. */
  @container (max-width: 299px) { .tile-actions { display: none; } }
  .name { text-align: center; color: var(--secondary-text-color); font-size: 14px; }
  .tile .icon.on { color: var(--state-cover-active-color, var(--state-active-color, #926bc7)); }
  .auto-line, .info, .locked { text-align: center; font-size: 13px; margin-top: 4px; color: var(--secondary-text-color); }
  .locked { color: var(--error-color, #db4437); }
  .control-notes { background: none; margin: 8px 0 0; padding: 0 12px; font-size: 13px; color: var(--secondary-text-color); }
  .status { margin: 8px 0 12px; padding: 14px; border-radius: 10px; text-align: center; font-size: 14px; background: var(--lox-tile); }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 6px; }
  .pair button, .wide { padding: 14px; font-weight: 600; }
  .wide { width: 100%; margin-bottom: 6px; }
  .steps button { touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .steps button:active { background: color-mix(in srgb, var(--primary-color, #03a9f4) 25%, var(--lox-tile)); }
  .slider { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; margin-top: 6px; padding: 10px 12px; border-radius: 10px; background: var(--lox-tile); font-size: 14px; }
  .slider .value { font-size: 13px; color: var(--secondary-text-color); }
  .slider input { grid-column: 1 / -1; width: 100%; accent-color: var(--primary-color, #03a9f4); }
  .auto { display: flex; align-items: center; justify-content: space-between; width: 100%; margin-top: 12px; padding: 14px 12px; text-align: left; }
  .auto .knob { font-size: 13px; color: var(--secondary-text-color); }
  .auto[aria-checked="true"] { background: color-mix(in srgb, var(--primary-color, #03a9f4) 25%, var(--lox-tile)); }
`;

const slider = (name, key) => `
    <label class="slider ${name}">
      <span data-t="${key}"></span><span class="value"></span>
      <input type="range" min="0" max="100" step="1">
    </label>`;

// Content of the dialog; shared/card.js provides the tile and the close button.
export const CONTENT = `
    <div class="name"></div>
    <div class="auto-line" hidden></div>
    <div class="info" hidden></div>
    <div class="locked" hidden></div>
    <div class="status"></div>
    <div class="pair steps"><button class="step-up"></button><button class="step-down"></button></div>
    <div class="pair full"><button class="full-up"></button><button class="full-down"></button></div>
    <button class="wide partial" data-t="gatePartial"></button>
    <button class="wide stop" data-t="coverStop"></button>
    <button class="wide shade" data-t="coverShade"></button>
    ${slider("position", "coverPosition")}
    ${slider("tilt", "coverTilt")}
    <button class="auto" role="switch"><span data-t="coverAutomatic"></span><span class="knob"></span></button>
`;
