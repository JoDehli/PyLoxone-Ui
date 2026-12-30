// Tile, dialog and buttons shared by all cards.
// All colours come from the active Home Assistant theme; the value after the comma is only the fallback.
export const BASE_STYLE = `
  :host {
    --lox-heat: var(--state-climate-heat-color, #ff7d32);
    --lox-cool: var(--state-climate-cool-color, #3ba7ff);
    --lox-tile: var(--secondary-background-color, #e8e8e8);
  }
  :host([embedded]) ha-card { display: none; }
  ha-card { display: block; height: 100%; color: var(--primary-text-color); }
  .tile {
    display: flex; align-items: center; gap: 10px; width: 100%; height: 100%; min-height: 56px;
    padding: 10px; text-align: left; background: none; border-radius: inherit;
  }
  .tile .icon {
    display: grid; place-items: center; flex: none; width: 36px; height: 36px; border-radius: 50%;
    color: var(--secondary-text-color); background: color-mix(in srgb, currentColor 18%, transparent);
  }
  .tile .icon.heat { color: var(--lox-heat); }
  .tile .icon.cool { color: var(--lox-cool); }
  .tile .text { display: grid; min-width: 0; line-height: 1.35; }
  .tile .text span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .title { font-size: 14px; font-weight: 500; }
  .state { font-size: 12px; color: var(--secondary-text-color); }
  dialog {
    box-sizing: border-box; width: min(420px, calc(100vw - 24px)); max-height: 90vh; overflow: auto;
    padding: 16px; border: 0; border-radius: var(--ha-card-border-radius, 12px);
    color: var(--primary-text-color);
    /* Themes often set ha-card-background to a translucent colour (tiles above a background image).
       The content of the dialog would then be hard to read, so the card colour lies on top of an opaque
       surface instead of replacing it. */
    background-color: var(--primary-background-color, var(--card-background-color, #fff));
    background-image: linear-gradient(var(--ha-card-background, transparent), var(--ha-card-background, transparent));
  }
  dialog::backdrop { background: rgba(0, 0, 0, .55); }
  /* Header: the name centred, the X at the same height in the corner. */
  .close { position: absolute; top: 12px; right: 12px; width: 36px; height: 36px; font-size: 20px; border-radius: 50%; }
  .more-info {
    position: absolute; top: 12px; left: 12px; display: grid; place-items: center; width: 36px; height: 36px;
    border-radius: 50%; color: var(--secondary-text-color); background: none; --mdc-icon-size: 20px;
  }
  /* A view with a back button has it in the same corner. */
  dialog:has(> .back:not([hidden])) > .more-info { display: none; }
  dialog > .name { display: flex; align-items: center; justify-content: center; min-height: 36px; margin: -4px 0 8px; padding: 0 44px; }
  .heat { color: var(--lox-heat); }
  .cool { color: var(--lox-cool); }
  button {
    font: inherit; color: inherit; border: 0; border-radius: 10px;
    background: var(--lox-tile); cursor: pointer;
  }
  button:hover { filter: brightness(.95); }
  button:disabled { opacity: .4; cursor: default; }
  .history-dialog { width: min(720px, calc(100vw - 24px)); }
  .history-dialog .name { margin-bottom: 8px; font-size: 16px; text-align: center; }
  .ranges { display: flex; gap: 6px; }
  .ranges button { flex: 1; padding: 10px; }
  .ranges button.current { outline: 2px solid var(--primary-color, #6fd34f); }
  .history-dialog .chart { margin-top: 12px; --ha-card-box-shadow: none; --ha-card-border-width: 0; --ha-card-background: transparent; }
  .control-notes { margin: 8px 0 12px; padding: 10px 12px; border-radius: 10px; font-size: 14px; line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere; background: var(--lox-tile); }
  .log { margin-top: 12px; }
  .log[data-unsupported] { display: none; }
  .log-toggle { width: 100%; padding: 10px; }
  .log-dialog { width: min(560px, calc(100vw - 24px)); }
  .log-dialog .name { margin-bottom: 8px; font-size: 16px; text-align: center; }
  .log-list { display: grid; gap: 6px; margin-top: 8px; }
  .log-day { margin-top: 6px; font-size: 13px; font-weight: 500; }
  .log-entry { display: flex; gap: 12px; padding: 10px 12px; border-radius: 10px; background: var(--lox-tile); }
  .log-time { flex: none; font-size: 12px; line-height: 1.6; color: var(--secondary-text-color); }
  .log-body { min-width: 0; font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; }
  .log-impact, .log-message { color: var(--secondary-text-color); }
  [hidden] { display: none !important; }
`;
