export const STYLE = `
  .name { text-align: center; color: var(--secondary-text-color); font-size: 14px; }
  .status { text-align: center; font-size: 13px; margin: 4px 0 8px; color: var(--secondary-text-color); }
  .tile .icon.on { color: var(--state-light-active-color, var(--state-active-color, #ffc107)); }
  h3 { margin: 16px 0 6px; font-size: 13px; font-weight: 500; color: var(--secondary-text-color); text-transform: uppercase; }
  .master-box { margin-top: 12px; display: grid; gap: 6px; }
  .master-box .circuit { margin: 0; }
  .circuits-toggle { display: flex; align-items: center; justify-content: space-between; width: 100%; margin-top: 16px; padding: 12px; font-size: 13px; font-weight: 500; text-transform: uppercase; color: var(--secondary-text-color); }
  .circuits-toggle ha-icon { transition: transform .15s; }
  .circuits-toggle[aria-expanded="true"] ha-icon { transform: rotate(180deg); }
  .circuits-box .circuits { margin-top: 6px; }
  .presence { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; margin-top: 16px; padding: 14px 12px; text-align: left; }
  .presence .knob { font-size: 13px; color: var(--secondary-text-color); }
  .presence[aria-checked="true"] { background: color-mix(in srgb, var(--primary-color, #03a9f4) 25%, var(--lox-tile)); }
  .head { display: flex; align-items: center; justify-content: space-between; }
  .save-as { width: 100%; margin-top: 6px; padding: 12px; background: color-mix(in srgb, var(--primary-color, #03a9f4) 18%, transparent); }
  .save-dialog { width: min(480px, calc(100vw - 24px)); }
  .save-dialog .name { margin-bottom: 8px; font-size: 16px; text-align: center; }
  .save-list { display: grid; gap: 6px; margin-top: 8px; }
  .save-list button { padding: 12px; text-align: left; }
  .edit-toggle { padding: 6px 12px; font-size: 13px; }
  .mood-dialog { width: min(560px, calc(100vw - 24px)); }
  .mood-dialog .name { margin-bottom: 8px; font-size: 16px; text-align: center; }
  .mood-edit { display: grid; gap: 6px; margin-top: 8px; }
  .mood-row { display: grid; gap: 8px; padding: 10px 12px; border-radius: 10px; background: var(--lox-tile); }
  .mood-row.current { outline: 2px solid var(--primary-color, #6fd34f); }
  .mood-row input[type="text"] { font: inherit; color: inherit; width: 100%; box-sizing: border-box; padding: 8px; border: 0; border-radius: 8px; background: var(--ha-card-background, var(--card-background-color, #fff)); }
  .mood-row .name-static { padding: 8px 0; }
  .mood-row .hint { font-size: 12px; color: var(--secondary-text-color); }
  .mood-tools { display: flex; flex-wrap: wrap; gap: 6px; }
  .mood-tools button { display: grid; place-items: center; min-width: 40px; height: 40px; padding: 0 8px; background: var(--ha-card-background, var(--card-background-color, #fff)); }
  .mood-tools button.on { background: color-mix(in srgb, var(--primary-color, #03a9f4) 25%, transparent); }
  .save-dialog .hint { font-size: 13px; text-align: center; color: var(--secondary-text-color); }
  .mood-tools button.danger.confirm { background: var(--error-color, #db4437); color: #fff; font-size: 13px; }
  .moods { display: grid; gap: 6px; }
  .mood { display: flex; align-items: center; gap: 10px; padding: 14px; text-align: left; }
  .mood.current { outline: 2px solid var(--primary-color, #6fd34f); }
  .mood.current::after {
    content: attr(data-badge); margin-left: auto; padding: 4px 8px; border-radius: 6px;
    font-size: 12px; font-weight: 600; text-transform: uppercase;
    background: color-mix(in srgb, var(--success-color, #43a047) 18%, transparent);
    color: var(--success-color, #43a047);
  }
  .circuits { display: grid; gap: 6px; }
  .circuit { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 6px 12px; padding: 10px 12px; border-radius: 10px; background: var(--lox-tile); }
  .circuit .label { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .circuit .label span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .circuit .swatch { flex: none; width: 14px; height: 14px; border-radius: 50%; border: 1px solid var(--divider-color, #888); }
  .circuit .value { font-size: 13px; color: var(--secondary-text-color); }
  .circuit input[type="range"] { grid-column: 1 / -1; width: 100%; accent-color: var(--primary-color, #03a9f4); }
  .circuit .switch { min-width: 64px; padding: 8px 12px; background: var(--ha-card-background, var(--card-background-color, #fff)); }
  .circuit .switch.on { background: color-mix(in srgb, var(--primary-color, #03a9f4) 25%, transparent); font-weight: 600; }
  .circuit .tappable { cursor: pointer; }
  .colour-panel { grid-column: 1 / -1; display: grid; gap: 8px; }
  .colour-panel .tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .colour-panel .tabs button { padding: 8px; background: var(--ha-card-background, var(--card-background-color, #fff)); }
  .colour-panel .tabs button.on { outline: 2px solid var(--primary-color, #6fd34f); }
  .colour-panel .field { display: grid; gap: 2px; font-size: 13px; color: var(--secondary-text-color); }
  .colour-panel input[type="range"] { width: 100%; accent-color: var(--primary-color, #03a9f4); }
  .colour-panel input.hue { accent-color: auto; background: linear-gradient(to right, red, #ff0, lime, cyan, blue, #f0f, red); height: 8px; border-radius: 4px; appearance: none; }
  .colour-panel input.kelvin { background: linear-gradient(to right, #ffa94d, #fff, #9ec9ff); height: 8px; border-radius: 4px; appearance: none; }
  .colour-panel input.hue::-webkit-slider-thumb, .colour-panel input.kelvin::-webkit-slider-thumb { appearance: none; width: 20px; height: 20px; border-radius: 50%; background: #fff; border: 2px solid var(--primary-color, #03a9f4); }
  .colour-panel input.hue::-moz-range-thumb, .colour-panel input.kelvin::-moz-range-thumb { width: 18px; height: 18px; border-radius: 50%; background: #fff; border: 2px solid var(--primary-color, #03a9f4); }
  .colour-panel h4 { margin: 8px 0 4px; font-size: 13px; font-weight: 500; color: var(--secondary-text-color); text-transform: uppercase; }
  .fav-list, .seq-colours { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 6px; }
  .fav { position: relative; }
  .fav-pick { width: 36px; height: 36px; border-radius: 50%; border: 1px solid var(--divider-color, #888); }
  .fav-remove { position: absolute; top: -6px; right: -6px; width: 18px; height: 18px; padding: 0; font-size: 12px; line-height: 18px; border-radius: 50%; }
  .seq-colour { display: flex; align-items: center; gap: 2px; }
  .seq-colour input[type="color"] { width: 40px; height: 36px; padding: 0; border: 0; background: none; }
  .seq-remove, .seq-add { width: 28px; height: 28px; padding: 0; border-radius: 50%; }
  .seq-add { width: 36px; height: 36px; font-size: 20px; }
  .fav-save, .seq-start { width: 100%; padding: 8px; background: var(--ha-card-background, var(--card-background-color, #fff)); }
  .seq-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 13px; color: var(--secondary-text-color); }
  .seq-seconds { width: 90px; font: inherit; color: var(--primary-text-color); padding: 8px; border: 0; border-radius: 8px; background: var(--ha-card-background, var(--card-background-color, #fff)); }
  .seq-interval { font-size: 13px; color: var(--secondary-text-color); }
  .section { display: grid; gap: 8px; }
  .section-tabs { display: flex; gap: 6px; }
  .section-tabs button { flex: 1; padding: 8px 4px; font-size: 13px; background: var(--ha-card-background, var(--card-background-color, #fff)); }
  .section-tabs button.on { outline: 2px solid var(--primary-color, #6fd34f); font-weight: 600; }
  .daylight { display: grid; gap: 6px; }
  .daylight-start { width: 100%; padding: 8px; background: var(--ha-card-background, var(--card-background-color, #fff)); }
  .daylight select, .daylight input[type="time"] { font: inherit; color: var(--primary-text-color); padding: 8px; border: 0; border-radius: 8px; color-scheme: light dark; background: var(--ha-card-background, var(--card-background-color, #fff)); }
  .notice { margin-top: 12px; padding: 10px 12px; border-radius: 10px; font-size: 13px; background: var(--lox-tile); color: var(--secondary-text-color); }
`;

export const CONTENT = `
    <div class="name"></div>
    <div class="status"></div>
    <div class="notice" data-t="lightNeedsUpdate" hidden></div>
    <div class="master-box" hidden>
      <div class="circuit"><div class="label"><span data-t="masterBrightness"></span></div><span class="value"></span><input type="range"></div>
      <div class="master-colour"></div>
    </div>
    <div class="moods-box">
      <div class="head"><h3 data-t="moods"></h3><button class="edit-toggle" hidden></button></div>
      <div class="moods"></div>
      <button class="save-as" hidden></button>
    </div>
    <div class="circuits-box">
      <button class="circuits-toggle" aria-expanded="false"><span class="circuits-title"></span><ha-icon icon="mdi:chevron-down"></ha-icon></button>
      <div class="circuits"></div>
    </div>
    <button class="presence" role="switch" hidden><span data-t="lightPresenceDetection"></span><span class="knob"></span></button>
`;
