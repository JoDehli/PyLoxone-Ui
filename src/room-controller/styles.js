export const STYLE = `
  .status { text-align: center; font-size: 13px; margin-top: 4px; }
  .name { text-align: center; color: var(--secondary-text-color); font-size: 14px; }
  .control-notes { margin: 2px 0 0; padding: 0; background: none; text-align: center; font-size: 13px; color: var(--secondary-text-color); }
  .actual { display: flex; line-height: 1; margin: 12px 0 20px; }
  .actual .int { font-size: 88px; }
  .actual .rest { display: flex; flex-direction: column; justify-content: space-between; padding: 6px 0 8px; }
  .actual .deg { font-size: 56px; line-height: .8; }
  .actual .dec { font-size: 36px; opacity: .55; }
  .buttons { display: flex; flex-wrap: wrap; gap: 8px; }
  .mode, .preset { display: flex; align-items: center; gap: 8px; padding: 10px 14px; }
  .mode { text-transform: uppercase; font-weight: 600; }
  .until { margin-top: 8px; font-size: 14px; color: var(--secondary-text-color); }
  .mode.heat { background: color-mix(in srgb, var(--lox-heat) 18%, transparent); }
  .mode.cool { background: color-mix(in srgb, var(--lox-cool) 18%, transparent); }
  .menu { display: grid; gap: 6px; margin-top: 8px; }
  .menu button { display: flex; align-items: center; gap: 10px; padding: 14px; text-align: left; }
  .menu button.current { outline: 2px solid var(--primary-color, #6fd34f); }
  .menu button.current::after {
    content: attr(data-badge); margin-left: auto; padding: 4px 8px; border-radius: 6px;
    font-size: 12px; font-weight: 600; text-transform: uppercase;
    background: color-mix(in srgb, var(--success-color, #43a047) 18%, transparent);
    color: var(--success-color, #43a047);
  }
  .menu button.end { justify-content: center; }
  .panel { display: grid; gap: 6px; }
  .panel .setpoint { margin-top: 0; }
  .menu .panel button { justify-content: center; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 4px 6px; }
  .row input[type="datetime-local"] {
    font: inherit; color: inherit; background: var(--lox-tile); color-scheme: light dark;
    border: 0; border-radius: 8px; padding: 8px;
  }
  .row input[type="checkbox"] { width: 22px; height: 22px; accent-color: var(--primary-color, #03a9f4); }
  .invalid input[type="datetime-local"] { outline: 2px solid var(--error-color, #db4437); }
  .setpoint { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px; margin-top: 8px; }
  .setpoint button { height: 64px; font-size: 30px; }
  .target { font-size: 32px; min-width: 80px; text-align: center; }
  .end-time { display: grid; gap: 6px; }
  .quick { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .menu .quick button { padding: 8px; font-size: 13px; }
  .sensors { text-align: center; font-size: 13px; margin-top: 4px; color: var(--secondary-text-color); }
  .comfort-toggle { width: 100%; margin-top: 8px; padding: 10px; }
  .comfort { display: grid; grid-template-columns: 1fr 10px 1fr; gap: 6px 10px; margin-top: 12px; }
  .scale {
    grid-column: 2; grid-row: 1 / 7; border-radius: 5px;
    background: linear-gradient(
      color-mix(in srgb, var(--lox-cool) 15%, transparent), var(--lox-cool) 47%,
      transparent 47%, transparent 53%,
      var(--lox-heat) 53%, color-mix(in srgb, var(--lox-heat) 15%, transparent));
  }
  .comfort-row { align-self: center; border-radius: 10px; background: var(--lox-tile); }
  /* As in Loxone, the protection values are clearly set apart at the top and bottom. */
  .comfort-row.outer-top { margin-bottom: 40px; }
  .comfort-row.outer-bottom { margin-top: 40px; }
  .comfort-row.open { outline: 2px solid var(--primary-color, #03a9f4); }
  .comfort-row .head { display: grid; gap: 4px; width: 100%; padding: 10px; text-align: left; background: none; }
  .comfort-row .line { display: flex; align-items: center; gap: 6px; font-size: 18px; }
  .comfort-row .line ha-icon { --mdc-icon-size: 18px; }
  .comfort-row .kind { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--secondary-text-color); }
  .comfort-row .dot { width: 10px; height: 10px; border-radius: 50%; background: var(--success-color, #43a047); }
  .comfort-row .dot-eco { background: var(--secondary-text-color, #9e9e9e); }
  .comfort-row .offset { font-size: 12px; color: var(--secondary-text-color); }
  .comfort-row .controls { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 0 8px 8px; }
  .comfort-row .controls button {
    height: 44px; font-size: 24px; background: var(--ha-card-background, var(--card-background-color, #fff));
  }
  .history { margin-top: 12px; --ha-card-box-shadow: none; --ha-card-border-width: 0; --ha-card-background: transparent; }
`;

// Content of the dialog; shared/card.js provides the tile and the close button.
export const CONTENT = `
    <div class="name"></div>
    <div class="status" hidden></div>
    <div class="sensors" hidden></div>
    <div class="actual">
      <span class="int"></span>
      <span class="rest"><span class="deg">°</span><span class="dec"></span></span>
    </div>
    <div class="buttons">
      <button class="mode"><ha-icon></ha-icon><span></span><ha-icon icon="mdi:chevron-right"></ha-icon></button>
      <button class="preset"><ha-icon></ha-icon><span></span><ha-icon icon="mdi:chevron-right"></ha-icon></button>
    </div>
    <div class="menu modes" hidden></div>
    <div class="menu presets" hidden></div>
    <div class="until" hidden></div>
    <div class="setpoint">
      <button class="minus" data-aria="colder">−</button>
      <div class="target"></div>
      <button class="plus" data-aria="warmer">+</button>
    </div>
    <button class="comfort-toggle" data-t="temperatures" hidden></button>
    <div class="comfort" hidden></div>
    <div class="history"></div>
`;
