import { PERIODS } from "./constants.js";

// The colours of the energy dashboard of Home Assistant; mixed with the text colour, the house is readable on
// light and dark themes.
export const STYLE = `
  :host {
    --lox-grid: var(--energy-grid-consumption-color, #488fc2);
    --lox-solar: var(--energy-solar-color, #ff9800);
    --lox-storage: var(--energy-battery-out-color, #4db6ac);
    --lox-house: color-mix(in srgb, var(--deep-purple-color, #6e41ab) 65%, var(--primary-text-color));
  }
  .grid { --colour: var(--lox-grid); }
  .production { --colour: var(--lox-solar); }
  .storage { --colour: var(--lox-storage); }
  .house { --colour: var(--lox-house); }
  .tile .icon.grid { color: var(--colour); }
  dialog > .name { color: var(--secondary-text-color); font-size: 14px; }
  .back { position: absolute; top: 12px; left: 12px; width: 36px; height: 36px; border-radius: 50%; }
  .message { padding: 24px 0; text-align: center; color: var(--secondary-text-color); }

  .periods { display: flex; gap: 6px; margin-bottom: 12px; }
  .periods[hidden] { display: none; }
  .periods button { flex: 1; min-width: 0; padding: 8px 2px; font-size: 13px; }
  .periods button.current { outline: 2px solid var(--primary-color, #6fd34f); }

  .flow {
    --node: clamp(66px, 22vw, 84px);
    display: grid; grid-template-columns: var(--node) 1fr var(--node) 1fr var(--node); margin-top: 8px;
  }
  .node { position: relative; display: block; align-self: start; width: var(--node); padding: 0; border-radius: 42px; background: none; }
  .node:disabled, .row:disabled { opacity: 1; filter: none; }
  .node.production { grid-area: 1 / 3; }
  .node.grid { grid-area: 3 / 1; }
  .node.house { grid-area: 3 / 3; }
  .node.storage { grid-area: 3 / 5; }
  .circle {
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
    box-sizing: border-box; height: var(--node); border: 2.5px solid var(--colour); border-radius: 50%;
  }
  .circle ha-icon { color: var(--colour); --mdc-icon-size: 24px; }
  .node.idle { --colour: var(--secondary-text-color); }
  .node .value { font-size: clamp(12px, 3.6vw, 14px); font-weight: 500; white-space: pre; }
  .node.both .value { font-size: clamp(10px, 2.9vw, 12px); line-height: 1.25; }
  .node.both ha-icon { --mdc-icon-size: 20px; }
  .label { display: block; margin: 6px -12px 0; font-size: 13px; line-height: 1.3; text-align: center; color: var(--secondary-text-color); }
  /* The line to the consumers starts below the circle too. */
  .node.house .label { position: absolute; bottom: -12px; left: calc(100% - 14px); margin: 0; }
  /* The line to the house starts below the circle. */
  .node.production .label { position: absolute; top: 12px; left: 100%; margin: 0 0 0 8px; }

  /* Lines of two layers: the line itself and the dots moving along it. */
  .wire { position: relative; }
  .wire::before, .wire::after { content: ""; position: absolute; }
  .wire::before { background: var(--divider-color, rgba(127, 127, 127, .3)); }
  .wire.flowing::after {
    background: radial-gradient(circle, var(--colour) calc(var(--dot) / 2), transparent calc(var(--dot) / 2 + .5px)) center / var(--step) var(--repeat);
  }
  .wire.production { grid-area: 2 / 3; height: 72px; --step: 10px 18px; --repeat: repeat-y; }
  .wire.production::before { inset: 0 calc(50% - 1px); }
  .wire.production::after { inset: 0 calc(50% - 5px); animation: down 1.1s linear infinite; }
  .wire.grid { grid-area: 3 / 2; }
  .wire.storage { grid-area: 3 / 4; }
  .wire.trunk { grid-area: 3 / 3; min-height: 40px; margin-top: var(--node); --step: 10px 18px; }
  .wire.trunk, .drop { --colour: var(--lox-house); }
  .drop { --step: 10px 12px; }
  .wire.trunk, .drop { --repeat: repeat-y; }
  .wire.trunk::before, .drop::before { inset: 0 calc(50% - 1px); }
  .wire.trunk::after { inset: 0 calc(50% - 5px); animation: down 1.1s linear infinite; }
  .drop::after { inset: 0 calc(50% - 5px); animation: drop .75s linear infinite; }
  .wire.grid, .wire.storage { height: var(--node); --step: 18px 10px; --repeat: repeat-x; }
  .wire.grid::before, .wire.storage::before { inset: calc(50% - 1px) 0; }
  .wire.grid::after, .wire.storage::after { inset: calc(50% - 5px) 0; animation: right 1.1s linear infinite; }
  .wire.backwards::after { animation-direction: reverse; }
  @keyframes right { from { background-position: 0 50%; } to { background-position: 18px 50%; } }
  @keyframes down { from { background-position: 50% 0; } to { background-position: 50% 18px; } }
  @keyframes drop { from { background-position: 50% 0; } to { background-position: 50% 12px; } }
  @media (prefers-reduced-motion: reduce) { .wire::after { animation: none !important; } }

  /* Four in a row, so that the line from the house runs down between the second and the third to the next row.
     The last row is centred below it. */
  .consumers { --node: clamp(54px, 17vw, 72px); display: flex; flex-wrap: wrap; justify-content: center; margin-bottom: 4px; }
  .cell { position: relative; display: flex; flex-direction: column; align-items: center; box-sizing: border-box; width: 25%; padding-bottom: 12px; }
  .cell::before, .cell.through::after { content: ""; position: absolute; background: var(--divider-color, rgba(127, 127, 127, .3)); }
  .cell::before { top: 0; left: 0; right: 0; height: 2px; }
  .cell:nth-child(4n + 1)::before { left: 50%; }
  .cell:nth-child(4n)::before, .cell:last-child::before { right: 50%; }
  .cell.through::after { top: 0; bottom: 0; right: -1px; width: 2px; }
  .cell .drop { width: 10px; height: 24px; --dot: 6px; }
  .cell .node { align-self: center; --colour: var(--lox-house); }
  .cell .node.idle { --colour: var(--secondary-text-color); }
  .cell .circle { border-width: 2px; }
  .cell ha-icon { --mdc-icon-size: 20px; }
  .cell .value { font-size: clamp(11px, 3vw, 12px); }
  .cell .label {
    display: -webkit-box; margin: 4px -4px 0; overflow: hidden; font-size: 12px; overflow-wrap: anywhere;
    -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  }

  .rows { display: grid; gap: 6px; }
  .row { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 12px; text-align: left; }
  .row .icon {
    display: grid; place-items: center; flex: none; width: 36px; height: 36px; border-radius: 50%;
    color: var(--secondary-text-color); background: color-mix(in srgb, currentColor 18%, transparent);
  }
  .row .text { display: grid; flex: 1; min-width: 0; line-height: 1.35; }
  .row .title, .row .detail { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .row .detail { font-size: 12px; color: var(--secondary-text-color); }
  .row .value { font-size: 15px; font-weight: 500; white-space: pre; text-align: right; }
  .row .chevron { flex: none; margin: 0 -6px 0 -4px; color: var(--secondary-text-color); --mdc-icon-size: 20px; }
  .row:disabled .chevron { visibility: hidden; }
  .footer { margin-top: 12px; font-size: 13px; text-align: center; color: var(--secondary-text-color); }
`;

const circle = (name) =>
  `<button class="node ${name}"><span class="circle"><ha-icon></ha-icon><span class="value"></span></span><span class="label"></span></button>`;

export const CONTENT = `
    <button class="back" data-aria="back" hidden><ha-icon icon="mdi:arrow-left"></ha-icon></button>
    <div class="name"></div>
    <div class="periods" role="group" data-aria="energyPeriod">
      ${Object.entries(PERIODS).map(([period, text]) => `<button data-period="${period}" data-t="${text}"></button>`).join("")}
    </div>
    <div class="message" role="status"></div>
    <div class="flow">
      ${circle("production")}
      <div class="wire production"></div>
      ${circle("grid")}
      <div class="wire grid"></div>
      ${circle("house")}
      <div class="wire storage"></div>
      ${circle("storage")}
      <div class="wire trunk"></div>
    </div>
    <div class="consumers"></div>
    <div class="rows"></div>
    <div class="footer"></div>
`;
