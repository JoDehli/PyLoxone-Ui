// Einträge der Temperaturmodi mit Endzeit, fixer Sollwert und "Beenden".
import { PRESET_NAMES, fixedSetpoint } from "./constants.js";
import { QUICK, endOfToday, toInput, toIso, toLoxoneTime } from "./time.js";
import { format, textSpan } from "../shared/format.js";

export const endTimeMethods = {
  // Eintrag mit aufklappbarem Bereich; content steht über "Ende" und "Start".
  _addExpandable(preset, iconName, label, content, onOpen, onStart) {
    const entry = document.createElement("button");
    entry.dataset.preset = preset;
    const icon = document.createElement("ha-icon");
    icon.setAttribute("icon", iconName);
    entry.append(icon, textSpan(label));

    const panel = document.createElement("div");
    panel.className = "panel";
    panel.hidden = true;
    const quick = Object.keys(QUICK)
      .map((key) => `<button data-quick="${key}" data-t="${key}"></button>`)
      .join("");
    panel.innerHTML = `<div class="extras" ${content ? "" : "hidden"}>${content}</div>
      <div class="end-time">
        <label class="row"><span data-t="end"></span><input type="datetime-local" class="until-input"></label>
        <div class="quick">${quick}</div>
      </div>
      <button class="start" data-t="start"></button>`;
    const input = panel.querySelector(".until-input");
    const endTime = panel.querySelector(".end-time");
    for (const button of panel.querySelectorAll("[data-quick]")) {
      button.addEventListener("click", () => {
        input.value = toInput(QUICK[button.dataset.quick]());
        endTime.classList.remove("invalid");
      });
    }

    entry.addEventListener("click", () => {
      // Beim laufenden Modus lässt sich nur das Ende ändern (nicht bei "Unbegrenzt").
      const change = entry.classList.contains("current");
      const until = this._attributes().override_until;
      if (change && !until) return;
      const open = panel.hidden;
      this._closePanels();
      if (!open) return;
      input.value = change ? toInput(new Date(until)) : endOfToday();
      input.min = toInput(new Date());
      endTime.classList.remove("invalid");
      endTime.hidden = false;
      panel.dataset.change = change ? "1" : "";
      panel.querySelector(".extras").hidden = change || !content;
      panel.querySelector(".start").dataset.t = change ? "apply" : "start";
      if (!change) onOpen(panel);
      panel.hidden = false;
      this._update();
    });
    panel.querySelector(".start").addEventListener("click", () => {
      const ok = panel.dataset.change ? this._changeEnd(input.value) : onStart(panel, input.value);
      if (!ok) {
        endTime.classList.add("invalid");
        return;
      }
      this._el.presets.hidden = true;
      this._closePanels();
      this._update();
    });

    this._el.presets.append(entry, panel);
    this._panels.push(panel);
    return { entry, panel };
  },

  // Wie im Loxone-Webinterface: dieselbe Übersteuerung mit neuem Ende erneut starten.
  _changeEnd(input) {
    const until = toLoxoneTime(input);
    if (until === null) return false;
    const active = Number(this._attributes().active_mode);
    // Beim fixen Sollwert steckt die Temperatur in der Kennung.
    const temperature = active >= 256 ? (Math.floor(active / 256) / 10).toFixed(6) : "NaN";
    this._act(
      "set_override_end",
      { until: toIso(until) },
      `override/${active}/${until}/${temperature}`,
      { override_until: toIso(until) }
    );
    return true;
  },

  _closePanels() {
    for (const panel of this._panels) panel.hidden = true;
  },

  _addPreset({ id, label, icon }) {
    this._addExpandable(id, icon, label, "", () => {}, (panel, value) => {
      const until = toLoxoneTime(value);
      // Das abschließende NaN (= keine eigene Temperatur) sendet auch Loxone.
      if (until !== null) {
        this._act(
          "set_temperature_mode",
          { mode: PRESET_NAMES[id], until: toIso(until) },
          `override/${id}/${until}/NaN`,
          { active_mode: id, override_until: toIso(until) }
        );
      }
      return until !== null;
    });
  },

  _addFixedSetpoint() {
    let value;
    const show = (panel) =>
      (panel.querySelector(".target").textContent = `${format(value, this._hass.locale?.language)}°`);
    const content = `
      <div class="setpoint">
        <button class="minus" data-aria="colder">−</button>
        <div class="target"></div>
        <button class="plus" data-aria="warmer">+</button>
      </div>
      <label class="row"><span data-t="unlimited"></span><input type="checkbox" class="unlimited"></label>`;

    const onOpen = (panel) => {
      const attr = this._attributes();
      // Vorschlag: aktueller Sollwert, auf 0,5° gerundet.
      const start = attr.temperature ?? attr.target_temp_low ?? attr.current_temperature ?? 22;
      value = Math.round(start * 2) / 2;
      show(panel);
      panel.querySelector(".unlimited").checked = false;
      panel.querySelector(".end-time").hidden = false;
    };

    const onStart = (panel, input) => {
      const operating = Number(this._attributes().operating_mode);
      if (panel.querySelector(".unlimited").checked) {
        // Unbegrenzt ist keine Übersteuerung, sondern die manuelle Betriebsart (0–2 wird 3–5).
        const temperature = value.toFixed(6);
        const manual = (operating % 3) + 3;
        const expected = { operating_mode: manual, active_mode: 3, temperature: value, override_until: null };
        // Die Aktion schaltet selbst auf die manuelle Betriebsart um.
        this._act("set_fixed_setpoint", { temperature: value }, () =>
          this._send(`setOperatingMode/${manual}`, expected)?.then(() =>
            this._send(`setManualTemperature/${temperature}`)
          ), expected);
        return true;
      }
      const until = toLoxoneTime(input);
      if (until !== null) {
        const code = fixedSetpoint(value, operating);
        const expected = { active_mode: code, temperature: value, override_until: toIso(until) };
        this._act(
          "set_fixed_setpoint",
          { temperature: value, until: toIso(until) },
          `override/${code}/${until}/${value.toFixed(6)}`,
          expected
        );
      }
      return until !== null;
    };

    const { entry, panel } = this._addExpandable(
      "fixed", "mdi:record-circle-outline", "fixed", content, onOpen, onStart
    );
    const change = (delta) => {
      const attr = this._attributes();
      value = Math.min(attr.max_temp ?? 40, Math.max(attr.min_temp ?? 5, value + delta));
      show(panel);
    };
    panel.querySelector(".minus").addEventListener("click", () => change(-0.5));
    panel.querySelector(".plus").addEventListener("click", () => change(0.5));
    panel.querySelector(".unlimited").addEventListener("change", (event) => {
      panel.querySelector(".end-time").hidden = event.target.checked;
    });
    this._el.fixedEntry = entry;
  },

  _addEndButton() {
    const button = document.createElement("button");
    button.className = "end";
    button.dataset.t = "stop";
    button.hidden = true;
    button.addEventListener("click", () => {
      this._el.presets.hidden = true;
      this._closePanels();
      this._act("return_to_schedule", {}, "stopOverride", { active_mode: null, override_until: null });
      this._update();
    });
    this._el.presets.append(button);
    return button;
  },

  _addEntry(menu, iconName, label, command) {
    const button = document.createElement("button");
    const icon = document.createElement("ha-icon");
    icon.setAttribute("icon", iconName);
    button.append(icon, textSpan(label));
    button.addEventListener("click", () => {
      menu.hidden = true;
      const [value, expected, action] = command();
      if (action) this._act(action[0], action[1], value, expected);
      else this._send(value, expected);
      this._update();
    });
    menu.append(button);
    return button;
  },
};
