export const STYLE = `
  dialog > .name { color: var(--secondary-text-color); font-size: 14px; }
  .back { position: absolute; top: 12px; left: 12px; width: 36px; height: 36px; border-radius: 50%; }
  .hint { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 10px; font-size: 13px; line-height: 1.4; background: var(--lox-tile); }
  .hint ha-icon { flex: none; }
  .warning { color: var(--warning-color, #ffa600); }
  .columns { display: flex; justify-content: center; gap: 12px; margin: 16px 0; }
  .column { display: flex; flex: 1; flex-direction: column; align-items: center; min-width: 0; }
  .heading { font-size: 16px; font-weight: 500; }
  .sub { display: flex; align-items: center; justify-content: center; gap: 4px; min-height: 40px; font-size: 12px; text-align: center; color: var(--secondary-text-color); }
  .info { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: none; --mdc-icon-size: 16px; }
  /* At the bottom, so that both buttons are at the same height. */
  .column > button { margin-top: auto; padding: 12px; font-weight: 500; }
  .column > button ha-icon { --mdc-icon-size: 18px; }
  .explanation { margin-bottom: 12px; padding: 10px 12px; border-radius: 10px; font-size: 13px; line-height: 1.5; white-space: pre-line; background: var(--lox-tile); }

  /* Three equal zones as in Loxone, not a scale: warm at the top, where cooling is allowed. */
  .track { border-radius: 99px; background: linear-gradient(180deg, var(--lox-cool), color-mix(in srgb, var(--lox-cool), var(--lox-heat)) 50%, var(--lox-heat)); }
  .outdoor { position: relative; width: 18px; height: 220px; margin-bottom: 12px; }
  .outdoor span { position: absolute; white-space: nowrap; font-size: 12px; transform: translateY(-50%); }
  .tick { left: 26px; color: var(--secondary-text-color); }
  .tick.heating { top: 33.33%; }
  .tick.cooling { top: 66.67%; }
  .marker { right: 24px; padding: 3px 8px; border-radius: 99px; font-weight: 500; background: var(--lox-tile); }
  .top { top: 16.67%; } .center { top: 50%; } .bottom { top: 83.33%; }

  .bars { display: flex; gap: 8px; height: 220px; }
  .bar { position: relative; width: 46px; overflow: hidden; border-radius: 10px; background: var(--lox-tile); }
  .fill { position: absolute; inset: auto 0 0; background: color-mix(in srgb, var(--primary-text-color) 18%, transparent); transition: height .3s; }
  .bar.active .fill { background: var(--bar); }
  .bar.cooling { --bar: var(--lox-cool); }
  .bar.heating { --bar: var(--lox-heat); }
  .bar ha-icon { position: absolute; top: 10px; left: 0; right: 0; margin: auto; width: 20px; height: 20px; --mdc-icon-size: 20px; color: var(--bar); }
  .bar.blocked ha-icon { color: var(--secondary-text-color); }
  .bar.active.high ha-icon { color: var(--primary-text-color); }
  .value { position: absolute; bottom: 8px; width: 100%; text-align: center; font-size: 13px; }
  .limit { position: absolute; left: 4px; right: 4px; height: 2px; background: var(--primary-text-color); }
  .threshold { margin: 6px 0 12px; font-size: 12px; color: var(--secondary-text-color); }

  .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 14px 12px; text-align: left; }
  .row:disabled { opacity: 1; filter: none; }
  .row:disabled ha-icon { display: none; }
  .row .end { display: flex; align-items: center; gap: 6px; color: var(--secondary-text-color); }

  .zones { display: grid; grid-template-columns: 1fr 26px minmax(72px, auto); margin-top: 12px; }
  .zones .track { grid-area: 1 / 2 / 4 / 3; }
  .zone { display: grid; align-content: center; gap: 4px; min-height: 120px; padding: 8px 12px 8px 0; font-size: 13px; }
  .zone + .zone { border-top: 1px solid var(--divider-color, rgba(127, 127, 127, .3)); }
  .zone.first { grid-area: 1 / 1; } .zone.second { grid-area: 2 / 1; } .zone.third { grid-area: 3 / 1; }
  .symbols { display: flex; gap: 4px; }
  .symbols .no { color: var(--secondary-text-color); }
  .edit { display: flex; align-items: center; justify-self: start; gap: 8px; padding: 6px 10px; margin-left: -10px; font-size: 18px; font-weight: 600; background: none; }
  .edit:disabled { opacity: 1; filter: none; }
  .edit:disabled ha-icon { display: none; }
  .edit ha-icon { --mdc-icon-size: 20px; }
  .by-logic { font-size: 12px; color: var(--secondary-text-color); }
  .here { grid-column: 3; align-self: center; padding-left: 10px; font-size: 12px; color: var(--secondary-text-color); }
  .here.top { grid-row: 1; } .here.center { grid-row: 2; } .here.bottom { grid-row: 3; }
  .here b { display: block; font-size: 16px; color: var(--primary-text-color); }
  .picker { margin-top: 12px; padding: 12px; border-radius: 10px; background: var(--lox-tile); }
  .picker-title { font-size: 13px; }
  .picker-line { display: flex; align-items: center; gap: 8px; margin: 8px 0; }
  .picker input { flex: 1; min-width: 0; accent-color: var(--primary-color, #03a9f4); }
  .picker button { background: color-mix(in srgb, var(--primary-text-color) 12%, transparent); }
  .picker .step { width: 40px; height: 40px; font-size: 20px; }
  .picker output { min-width: 52px; text-align: right; font-weight: 600; }
  .picker .save { width: 100%; padding: 12px; }

  .list { display: grid; gap: 6px; }
  .group { margin-top: 8px; font-size: 13px; font-weight: 500; color: var(--secondary-text-color); }
  .room-detail { display: block; font-size: 12px; color: var(--secondary-text-color); }
  .mode { justify-content: flex-start; }
  .mode:disabled ha-icon { display: inline-flex; }
  .mode[aria-checked="true"] { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: -2px; }
`;

export const CONTENT = `
    <button class="back" data-aria="back" hidden><ha-icon icon="mdi:arrow-left"></ha-icon></button>
    <div class="name"></div>
    <div class="view-main">
      <div class="hint status" hidden><ha-icon></ha-icon><div></div></div>
      <div class="columns">
        <div class="column outdoor-column">
          <div class="heading" data-t="hvacOutdoor"></div>
          <div class="sub outdoor-mode"></div>
          <div class="track outdoor">
            <span class="marker"></span><span class="tick heating"></span><span class="tick cooling"></span>
          </div>
          <button class="open-limits"><ha-icon class="warning" icon="mdi:alert-outline"></ha-icon> <span data-t="hvacEditLimits"></span></button>
        </div>
        <div class="column rooms-column">
          <div class="heading" data-t="hvacRooms"></div>
          <div class="sub"><span data-t="hvacDemandPer"></span><button class="info" data-aria="hvacDemandTitle" aria-expanded="false"><ha-icon icon="mdi:information-outline"></ha-icon></button></div>
          <div class="bars">
            <div class="bar cooling"><div class="fill"></div><ha-icon></ha-icon><div class="limit"></div><div class="value"></div></div>
            <div class="bar heating"><div class="fill"></div><ha-icon></ha-icon><div class="limit"></div><div class="value"></div></div>
          </div>
          <div class="threshold"></div>
          <button class="open-rooms" data-t="hvacAllRooms"></button>
        </div>
      </div>
      <div class="explanation" data-t="hvacDemandText" hidden></div>
      <button class="row open-modes"><span class="mode-label"></span><span class="end"><span class="mode-value"></span><ha-icon icon="mdi:chevron-right"></ha-icon></span></button>
    </div>
    <div class="view-limits" hidden>
      <div class="hint warning no-outdoor"><ha-icon icon="mdi:alert-outline"></ha-icon><div></div></div>
      <div class="zones">
        <div class="track"></div>
        <div class="zone first">
          <div class="symbols"><ha-icon class="cool" icon="mdi:snowflake"></ha-icon><ha-icon class="no" icon="mdi:fire-off"></ha-icon></div>
          <div data-t="hvacNoHeatingAbove"></div>
          <button class="edit" data-field="maximum_heating"><span></span><ha-icon icon="mdi:square-edit-outline"></ha-icon></button>
          <div class="by-logic" data-t="hvacByLogic"></div>
        </div>
        <div class="zone second"><div class="symbols"><ha-icon></ha-icon><ha-icon></ha-icon></div><div class="between"></div></div>
        <div class="zone third">
          <div class="symbols"><ha-icon class="no" icon="mdi:snowflake-off"></ha-icon><ha-icon class="heat" icon="mdi:fire"></ha-icon></div>
          <div data-t="hvacNoCoolingBelow"></div>
          <button class="edit" data-field="minimum_cooling"><span></span><ha-icon icon="mdi:square-edit-outline"></ha-icon></button>
          <div class="by-logic" data-t="hvacByLogic"></div>
        </div>
        <div class="here"><b></b><span></span></div>
      </div>
      <div class="picker" hidden>
        <div class="picker-title"></div>
        <div class="picker-line">
          <input type="range"><button class="step less" data-aria="colder">−</button><button class="step more" data-aria="warmer">+</button><output></output>
        </div>
        <button class="save" data-t="apply"></button>
      </div>
    </div>
    <div class="view-rooms list" hidden></div>
    <div class="view-modes list" role="radiogroup" hidden></div>
`;
