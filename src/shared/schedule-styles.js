// The weekly schedule and the rows and inputs of its form; also used by the forms for an end time.
export const SCHEDULE_STYLE = `
  .schedule-toggle { width: 100%; margin-top: 8px; padding: 10px; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 4px 6px; }
  .row input[type="datetime-local"], .row input[type="time"] {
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
  .schedule-dialog .back { right: auto; left: 12px; }
  .schedule-row { display: flex; align-items: center; gap: 8px; width: 100%; padding: 10px 8px; text-align: left; background: none; }
  .schedule-row.active { background: color-mix(in srgb, var(--primary-color, #03a9f4) 15%, transparent); }
  .axis-row { padding: 0 8px; }
  .schedule-name {
    display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; flex: none; width: 68px;
    overflow: hidden; overflow-wrap: anywhere; font-size: 13px; line-height: 1.25;
  }
  .chevron { flex: none; width: 10px; font-size: 18px; line-height: 1; color: var(--secondary-text-color); }
  .schedule-track { position: relative; display: block; flex: 1; }
  .schedule-bar { position: relative; display: block; height: 20px; border-radius: 5px; overflow: hidden; }
  .schedule > .schedule-track .schedule-bar { height: 28px; }
  .schedule-bar .colour { position: absolute; top: 0; bottom: 0; box-sizing: border-box; border: solid var(--primary-background-color, #fff); border-width: 0 1px 0 0; }
  .schedule-bar .colour:last-child { border-width: 0; }
  .now-line { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; border-radius: 1px; background: var(--primary-text-color, #141414); }
  .schedule-axis { display: flex; flex: 1; justify-content: space-between; margin: 2px 0; font-size: 11px; color: var(--secondary-text-color); }
  .colour.kind-comfort { background: var(--success-color, #43a047); }
  .colour.kind-eco { background: color-mix(in srgb, var(--secondary-text-color, #727272) 45%, transparent); }
  .colour.kind-protection { background: #7e57c2; }
  .colour.kind-fixed { background: var(--warning-color, #fb8c00); }
  .colour.kind-unknown { background: var(--divider-color, #ccc); }
  .colour.kind-on { background: var(--success-color, #43a047); }
  .colour.kind-locked { background: var(--warning-color, #fb8c00); }
  .colour.kind-off { background: var(--lox-tile); }
  .schedule-bar .colour { overflow: hidden; font-size: 11px; line-height: 20px; text-align: center; white-space: nowrap; color: #fff; }
  .schedule-bar .kind-off { color: var(--secondary-text-color); }
  .schedule > .schedule-track .schedule-bar .colour { line-height: 28px; }
  /* Only applies once presence is detected. */
  .colour.presence { background-image: repeating-linear-gradient(45deg, transparent 0 4px, rgba(255, 255, 255, .45) 4px 7px); }
  .schedule-hint { margin: 12px 8px 4px; font-size: 12px; color: var(--secondary-text-color); }
  .schedule-legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 14px; margin-top: 12px; font-size: 12px; color: var(--secondary-text-color); }
  .schedule-legend:empty { display: none; }
  .schedule-legend .colour { display: inline-block; width: 9px; height: 9px; margin-right: 5px; border-radius: 50%; }
  .schedule-entry { display: flex; align-items: center; gap: 12px; margin-top: 6px; padding: 10px 12px; border-radius: 10px; background: var(--lox-tile); }
  .schedule-entry.default { padding: 4px 12px; background: none; }
  .schedule-entry .colour { flex: none; align-self: stretch; width: 6px; border-radius: 3px; }
  .schedule-text { display: grid; min-width: 0; line-height: 1.45; }
  .schedule-kind { font-size: 14px; }
  .schedule-time, .default .schedule-kind { color: var(--secondary-text-color); }
  .schedule-time { font-size: 12.5px; }
  button.schedule-entry { width: 100%; text-align: left; }
  .schedule-entry .chevron { margin-left: auto; }
  .schedule-add { width: 100%; margin-top: 10px; padding: 12px; }
  .schedule-editor fieldset { display: grid; gap: 6px; min-width: 0; margin: 0; padding: 0; border: 0; }
  .choices { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .choice { display: grid; justify-items: center; align-content: start; gap: 6px; min-width: 0; padding: 10px 4px; font-size: 13px; line-height: 1.25; overflow-wrap: anywhere; }
  .choice .colour { width: 12px; height: 12px; border-radius: 50%; }
  .chips { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
  .chip { min-width: 0; padding: 10px 2px; font-size: 13px; }
  .chip.special { grid-column: 1 / -1; }
  .choice[aria-pressed="true"], .chip[aria-pressed="true"] {
    outline: 2px solid var(--primary-color, #03a9f4); outline-offset: -2px;
    background: color-mix(in srgb, var(--primary-color, #03a9f4) 18%, transparent);
  }
  .choice:focus-visible, .chip:focus-visible { outline: 2px solid var(--primary-text-color, #141414); outline-offset: 2px; }
  .schedule-notice { display: grid; gap: 4px; margin-top: 10px; padding: 10px 12px; border-radius: 10px; font-size: 13px; line-height: 1.45; background: color-mix(in srgb, var(--warning-color, #fb8c00) 18%, transparent); }
  .schedule-notice.error { background: color-mix(in srgb, var(--error-color, #db4437) 18%, transparent); }
  .schedule-actions { display: flex; gap: 8px; margin-top: 10px; }
  .schedule-actions button { flex: 1; padding: 12px; font-weight: 500; }
  .schedule-actions .delete { color: var(--error-color, #db4437); background: color-mix(in srgb, var(--error-color, #db4437) 15%, transparent); }
  .schedule-actions .save { color: var(--text-primary-color, #fff); background: var(--primary-color, #03a9f4); }
`;
