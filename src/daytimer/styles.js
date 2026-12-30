import { SCHEDULE_STYLE } from "../shared/schedule-styles.js";

export const STYLE = `${SCHEDULE_STYLE}
  .tile .icon.on, .symbol.on { color: var(--success-color, #43a047); }
  .tile .icon.attention, .symbol.attention { color: var(--warning-color, #fb8c00); }
  .name { text-align: center; color: var(--secondary-text-color); font-size: 14px; }
  .symbol {
    position: relative; display: grid; place-items: center; width: 88px; height: 88px; margin: 8px auto 12px;
    border-radius: 50%; color: var(--secondary-text-color); background: var(--lox-tile); --mdc-icon-size: 40px;
  }
  .badge {
    position: absolute; right: -6px; bottom: -6px; display: grid; place-items: center; width: 34px; height: 34px;
    border-radius: 50%; color: var(--warning-color, #fb8c00); --mdc-icon-size: 20px;
    background: var(--lox-tile); border: 3px solid var(--primary-background-color, #fff);
  }
  .status { text-align: center; font-size: 16px; }
  .day { margin-top: 16px; padding: 12px 20px; border-radius: 10px; background: var(--lox-tile); }
  .day-hours { display: flex; justify-content: space-between; margin: 0 -8px 10px; font-size: 11px; color: var(--secondary-text-color); }
  .day-bar { position: relative; height: 32px; }
  .day-bar .part { position: absolute; top: 0; bottom: 0; box-sizing: border-box; border-radius: 5px 5px 0 0; }
  /* As in Loxone, only what applies now is filled. */
  .part.on { --part: var(--success-color, #43a047); }
  .part.locked { --part: var(--warning-color, #fb8c00); }
  .part { background: color-mix(in srgb, var(--part) 14%, transparent); border-bottom: 2px solid var(--part); }
  .part.current { background: var(--part); }
  .lock {
    position: absolute; top: -8px; left: -10px; display: grid; place-items: center; width: 20px; height: 20px;
    border-radius: 50%; color: #fff; background: var(--part); --mdc-icon-size: 13px;
  }
  .day-name { margin-top: 10px; text-align: center; font-size: 14px; }
  .timer-running { margin-top: 16px; padding: 12px; border-radius: 10px; text-align: center; font-size: 14px; background: var(--lox-tile); }
  .activate, .start-timer, .stop-timer { width: 100%; margin-top: 8px; padding: 14px; }
  .day + .activate { margin-top: 16px; }
  .activate { color: var(--warning-color, #fb8c00); font-weight: 500; }
  .timer-form { display: grid; gap: 6px; margin-top: 8px; }
  .timer-form .choices { grid-template-columns: 1fr 1fr; }
  .timer-form .quick button { padding: 8px; font-size: 13px; }
  .timer-form .start { padding: 12px; }
  .row input[type="number"] {
    box-sizing: border-box; width: 120px; padding: 8px; font: inherit; text-align: right; color: inherit;
    background: var(--lox-tile); color-scheme: light dark; border: 0; border-radius: 8px;
  }
  .row input.invalid { outline: 2px solid var(--error-color, #db4437); }
  .default-value { margin-top: 8px; padding: 10px 12px; border-radius: 10px; background: var(--lox-tile); }
`;

// Content of the dialog; shared/card.js provides the tile and the close button.
export const CONTENT = `
    <div class="name"></div>
    <div class="symbol"><ha-icon icon="mdi:calendar-clock"></ha-icon><span class="badge" hidden><ha-icon></ha-icon></span></div>
    <div class="status" role="status"></div>
    <div class="day" hidden>
      <div class="day-hours" aria-hidden="true"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      <div class="day-bar"></div>
      <div class="day-name"></div>
    </div>
    <div class="timer-running" data-t="daytimerRunning" hidden></div>
    <button class="activate" data-t="daytimerActivate" hidden></button>
    <button class="start-timer" data-t="daytimerStart" aria-expanded="false" hidden></button>
    <div class="timer-form" hidden>
      <div class="choices output">
        <button class="choice" data-value="1"></button>
        <button class="choice" data-value="0"></button>
      </div>
      <label class="row number"><span data-t="daytimerValue"></span><input type="number" step="any"></label>
      <div class="end-time">
        <label class="row"><span data-t="end"></span><input type="datetime-local" class="until-input"></label>
        <div class="quick">
          <button data-quick="in1h" data-t="in1h"></button><button data-quick="in3h" data-t="in3h"></button>
          <button data-quick="tomorrow" data-t="tomorrow"></button>
        </div>
      </div>
      <button class="start" data-t="start"></button>
    </div>
    <button class="stop-timer" data-t="daytimerStop" hidden></button>
    <div class="row default-value" hidden><span data-t="daytimerDefault"></span><span class="default-number"></span></div>
`;
