# PyLoxone UI Elements

[![PyLoxone installations](https://img.shields.io/badge/dynamic/json?color=41BDF5&logo=home-assistant&label=PyLoxone%20installations&cacheSeconds=15600&url=https://analytics.home-assistant.io/custom_integrations.json&query=$.loxone.total)](https://github.com/JoDehli/PyLoxone)
[![Latest PyLoxone release](https://img.shields.io/github/v/release/JoDehli/PyLoxone?label=PyLoxone)](https://github.com/JoDehli/PyLoxone/releases/latest)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

Home Assistant dashboard cards with a Loxone-like user experience, built for the
[PyLoxone](https://github.com/JoDehli/PyLoxone) integration. The cards follow your active
Home Assistant theme.

> [!IMPORTANT]
> **PyLoxone UI will be discontinued soon.** It is replaced by [PyLoxone Cards](https://github.com/kristoffer-tungland/pyloxone-cards) by [@kristoffer-tungland](https://github.com/kristoffer-tungland). PyLoxone UI gets no new features. The cards you have installed are not removed, but please use PyLoxone Cards for new dashboards and switch your existing ones. See the [discussion](https://github.com/JoDehli/PyLoxone/discussions/645).

## Switching to PyLoxone Cards

1. Install PyLoxone Cards, see its [installation](https://github.com/kristoffer-tungland/pyloxone-cards#installation). You can try the cards in the [live demo](https://kristoffer-tungland.github.io/pyloxone-cards/) first.
2. Replace your cards one by one. The card types have other names, and the options can differ. The entities stay the same.
3. When no dashboard uses PyLoxone UI anymore, remove it.

| PyLoxone UI | PyLoxone Cards |
|---|---|
| `custom:loxone-room-controller` | `custom:loxone-room-controller-card` |
| `custom:loxone-light-controller` | `custom:loxone-light-controller-card` |
| `custom:loxone-central-light` | `custom:loxone-light-overview-card` |
| `custom:loxone-hvac-controller` | `custom:loxone-hvac-card` |
| `custom:loxone-daytimer` | `custom:loxone-schedule-card` |
| `custom:loxone-cover` | `custom:loxone-blinds-card`, for gates `custom:loxone-gate-card` |
| `custom:loxone-energy-flow` | `custom:loxone-energy-flow-card` |

## Elements

| Card | For the Loxone control | Entity | What you can do |
|---|---|---|---|
| [Loxone Room Controller](#room-controller-card)<br>`custom:loxone-room-controller` | Intelligent Room Controller (`IRoomControllerV2`) | `climate` | operating and temperature mode, fixed setpoint, temperatures, history |
| [Loxone Light Controller](#light-controller-card)<br>`custom:loxone-light-controller` | Light Controller (`LightControllerV2`) | `light` | moods, master brightness and colour, light circuits, daylight |
| [Loxone Central Light](#central-light-card)<br>`custom:loxone-central-light` | Central lighting (`CentralLightController`) | `light` | all on and off, each light controller on or off, open it |
| [Loxone HVAC Controller](#hvac-controller-card)<br>`custom:loxone-hvac-controller` | HVAC Controller, Heating and Cooling Controller (`ClimateControllerUS`) | `sensor` | mode, outdoor temperature limits, demand, open the rooms |
| [Loxone Schedule](#schedule-card)<br>`custom:loxone-daytimer` | Schedule (`Daytimer`) | `sensor` | current entry, timer, activate an entry, weekly schedule |
| [Loxone Blind, Window and Gate](#blind-window-and-gate-card)<br>`custom:loxone-cover` | blind, shutter, curtain, awning (`Jalousie`), window (`Window`) and gate (`Gate`) | `cover` | move, stop, position, slats, shade, sun position automation |
| [Loxone Energy Flow](#energy-flow-card)<br>`custom:loxone-energy-flow` | Energy Flow Monitor (`EFM`) | `sensor` | power now and energy per day, week, month and year of grid, production, storage, house and consumers, prices |

All cards show the **note** entered for the control in Loxone and, except for the energy flow card, its
**activity log**. The **ⓘ** at the top left
opens the dialog of Home Assistant for the entity, for example to see its attributes. The user
interface is available in English, German and Czech, following your Home Assistant language.

The cards had German names up to version 0.6.2: `loxone-raumregelung`, `loxone-lichtsteuerung`,
`loxone-zentrallicht` and `loxone-beschattung`. Existing dashboards keep working with them, but please use
the names above for new cards.

If you want to support my work on PyLoxone you can buy me a coffee:

<a href="https://www.buymeacoffee.com/JoDehli" target="_blank"><img src="https://www.buymeacoffee.com/assets/img/custom_images/orange_img.png" alt="Buy Me A Coffee" height="41" width="174"></a>

## Requirements

- [PyLoxone](https://github.com/JoDehli/PyLoxone), set up and connected to your Miniserver. See the
  [PyLoxone quick start](https://github.com/JoDehli/PyLoxone#quick-start).
- At least one of the controls listed under [Elements](#elements).

| Feature | PyLoxone |
|---|---|
| Room controller card | 0.14.x (falls back to raw commands), better 0.15.0 or newer |
| Light controller card, activity log | 0.15.0 or newer |
| Note of a control, up and down of the blind card, presence detection, central light card | 0.16.0 or newer |
| Blocked directions and partial opening of a gate | 0.17.0 or newer |
| Weekly schedule of the room controller card | 0.17.0 or newer |
| HVAC controller card | 0.17.0 or newer |
| Schedule card | 0.18.0 or newer |
| Energy flow card | 0.18.0 or newer |

Where PyLoxone lacks an action, the card hides the part that needs it.

The cards send their commands through the actions PyLoxone offers for the controllers
(for example `loxone.select_mood` or `loxone.set_temperature_mode`), not as raw Miniserver
commands. With an older PyLoxone that lacks an action, the room controller card falls back to
`loxone.event_websocket_command`, see [Advanced usage](https://jodehli.github.io/PyLoxone/advanced/).

## Installation

### Marketplace (HACS)

1. In Home Assistant open **Settings → Marketplace** and choose **Add from link**.
2. Enter `https://github.com/JoDehli/PyLoxone-Ui` and add it, type **Dashboard**.
3. Install **PyLoxone UI**, reload the browser and add one of the [cards](#elements) to your dashboard
   (search for "Loxone" in the card picker).

On Home Assistant versions older than 2026.11, add the URL in HACS under
**⋮ → Custom repositories** instead.

### Manual

1. Copy `pyloxone-ui.js` to `/config/www/` in Home Assistant.
2. Go to **Settings → Dashboards → ⋮ → Resources** and add `/local/pyloxone-ui.js` as a
   **JavaScript module**.
3. Reload the page and add one of the [cards](#elements) to your dashboard.

After updating the file, change the resource URL (for example to `/local/pyloxone-ui.js?v=2`)
so that the browser loads the new version.

## Room controller card

<p>
  <img src="images/room-controller.png" alt="Room controller card: note, actual temperature, operating mode, history and activity log" width="260">
  <img src="images/room-controller-temperatures.png" alt="Room controller card with the comfort, eco and protection temperatures" width="260">
  <img src="images/room-controller-schedule.png" alt="Weekly schedule: one bar for each weekday and operating mode, with a legend" width="260">
  <img src="images/room-controller-schedule-entry.png" alt="Form for an entry of the schedule, with a note which other entry gets shorter" width="260">
</p>

Pick the room controller in the card editor, or use YAML:

```yaml
type: custom:loxone-room-controller
entity: climate.intelligente_raumregelung
name: Living room # optional
```

On the dashboard the card is a compact tile showing the temperature, the operating mode and the
status. Tap it to open the controls:

- **Operating mode:** auto, heating and cooling, heating, cooling or off.
- **Temperature mode:** comfort, eco or building protection until an end time of your choice
  (default: today 23:59, with quick picks), or back to the schedule. Tap the running mode to change
  its end time.
- **Fixed setpoint:** until an end time, or unlimited.
- **Status:** heating, cooling, or paused because a window is open; humidity and CO₂ if the
  controller has these sensors.
- **Note:** the note entered for the control in Loxone is shown under the room name (needs a PyLoxone with
  `loxone.get_control_notes`; without it nothing is shown).
- **History:** the last 24 hours, using Home Assistant's history graph.
- **Activity log:** what changed, when and by whom, as in the Loxone app. The texts come from the
  Miniserver in its language and include user names; everyone who can use the card can see them.
  This needs a PyLoxone version newer than 0.14.0; without it the button is hidden.
- **Temperatures:** comfort, eco, frost and heat protection. This needs a PyLoxone version newer
  than 0.14.0; with older versions the section is hidden.
- **Weekly schedule:** the week at a glance; tap a day or an operating mode to see, add, change or delete its
  entries. As in Loxone, one entry can apply to several days, and equal entries are changed together. Before
  saving, the card shows which other entries get shorter. Operating modes cannot be added, removed or reordered.
  This needs a PyLoxone that provides the attribute `schedule` (otherwise the button is hidden) and, for editing,
  the action `loxone.set_schedule`.

`−` and `+` behave as in Loxone: while the schedule is running, the new comfort temperature is
saved permanently.

## Light controller card

```yaml
type: custom:loxone-light-controller
entity: light.living_room_lights
name: Living room # optional
```

<p>
  <img src="images/light-controller.png" alt="Light controller card: note, master brightness and colour, moods, light circuits and presence detection" width="300">
</p>

The tile shows whether the light is on and which mood is active. Tap it to open:

- **Master brightness and colour:** one slider and one colour setting for all circuits (only with
  several circuits), with a colour changer and favourite colours. The Miniserver does not let
  Home Assistant read its favourite colours, so the card keeps its own list in the browser.
- **Moods:** pick a mood; the active one is marked. Edit opens a window that renames, reorders, deletes, saves the
  current lighting into a mood, and creates new moods. After you changed the lighting, Save as mood writes it into a mood.
- **Daylight:** white-tone circuits can follow the daylight; sunrise to sunset or custom times.
- **Light circuits:** switch circuits on and off, dim dimmers (colour circuits have an on/off button; tap the name to set colour or white tone and brightness).
- **Note:** the note entered for the control in Loxone is shown under the state (needs a PyLoxone with
  `loxone.get_control_notes`; without it nothing is shown).
- **Presence detection:** switch whether the controller reacts to its presence and motion detectors.
  Needs a PyLoxone with `loxone.set_presence_detection`; without it the switch is hidden.
- **Activity log:** as on the room controller card.

The card only talks to PyLoxone actions (`loxone.select_mood`, `loxone.set_circuit`, ...), never
to the Miniserver directly. It needs a PyLoxone version with the light controller actions;
without them (PyLoxone older than 0.15.0) the card shows only the tile and a hint.

## Central light card

```yaml
type: custom:loxone-central-light
entity: light.central_lighting
name: All lights # optional
```

<p>
  <img src="images/central-light.png" alt="Central light card: all on and off, and each light controller with its room, mood and on/off button" width="300">
</p>

The tile shows how many light controllers have their light on. Tap it to open:

- **All on** and **all off** for every member of the central lighting.
- **Light controllers:** each one, alphabetically, with its room, active mood and its own on/off button. Tap the name to open its
  [light controller](#light-controller-card). A light entity that is disabled in Home Assistant cannot
  be operated here.
- **Note** of the control and the **activity log**.

## HVAC controller card

```yaml
type: custom:loxone-hvac-controller
entity: sensor.hvac_controller
name: Heating and cooling   # optional
```

<p>
  <img src="images/hvac-controller.png" alt="HVAC controller card: current state, outdoor temperature with its limits, heating and cooling demand, mode and activity log" width="260">
  <img src="images/hvac-controller-limits.png" alt="Outdoor temperature zones with the limits for heating and cooling" width="260">
</p>

For the Loxone blocks **HVAC Controller** and **Heating and Cooling Controller**. Choose the main sensor of
the controller, not one of its percentage sensors.

- What the controller does at the moment, and why it does not heat or cool.
- **Outdoor**: the outdoor temperature and the zone it is in. **Edit limits** sets the outdoor temperature
  above which there is no heating and below which there is no cooling.
- **Rooms**: heating and cooling demand in percent with the switch-on threshold. **See all rooms** lists the
  rooms by demand with their actual and target temperature; a tap opens the room controller.
- **Mode**: Auto, Heating, Cooling or Off, as far as the controller supports it. A running mode timer is
  shown, but can only be started and stopped in the Loxone app.

What logic in Loxone Config controls is shown but cannot be changed here.

## Schedule card

```yaml
type: custom:loxone-daytimer
entity: sensor.heating_times
name: Heating times # optional
```

<p>
  <img src="images/daytimer.png" alt="Schedule card: current entry, entries of the day, form to start a timer and activity log" width="520">
  <img src="images/daytimer-schedule.png" alt="Weekly schedule with one bar for each weekday, and the form for an entry" width="520">
</p>

For the Loxone block **Schedule**, digital or analog. Tap the tile to open:

- **Today:** what applies now and until when, and the entries of the day. An entry with a lock only applies after
  it was activated; **Activate entry** does that.
- **Timer:** sets the output to a value of your choice until an end time, regardless of the schedule. **End timer**
  returns to the schedule.
- **Weekly schedule:** see, add, change or delete entries, as in the [room controller card](#room-controller-card).
  Operating modes cannot be added, removed or reordered.
- **Default value** of an analog schedule, which applies outside the entries. It can only be changed in Loxone.
- **Note** of the control and the **activity log**.

Today and the weekly schedule need a PyLoxone that provides the attribute `schedule` for this block, editing also
needs the action `loxone.daytimer_set_schedule`. Without them these parts are hidden or read only.

## Blind, window and gate card

```yaml
type: custom:loxone-cover
entity: cover.living_room_blind
name: Living room # optional
actions: true # optional, false hides the buttons on the tile
```

<p>
  <img src="images/blind.png" alt="Blind card: position, up and down, full travel, stop, shade and activity log" width="300">
</p>

For Loxone blinds, shutters, curtains, awnings (`Jalousie`), windows (`Window`) and gates (`Gate`). The values are
counted as in Loxone: closed or extended share for blinds, open share for windows and gates. Home Assistant
counts the open share for both.

- **Up and down** move while you hold the button, as in Loxone. **Full travel**, stop, and a position slider;
  slats for blinds. If the release does not reach Home Assistant, the blind runs on to its end position.
- **Shade** and **sun position automation** where the control has them.
- **Note** of the control and the **activity log**.

The tile already carries four buttons – **shade** (blinds only), **up**, **stop** and **down** – so a blind can
be moved without opening the card first. They travel fully, like the *full travel* buttons in the window,
and a full travel that would change nothing is greyed out (no **down** when the blind and its slats are
already closed). Turn them off in the card editor, or with `actions: false`, to keep only the plain tile.
Tiles narrower than 300 px never show them, so that the name stays readable.

Up and down need a PyLoxone with `loxone.step_cover`.

Gates have **open**, **stop** and **close**, but no short steps and no position slider. A direction that Loxone
blocks is greyed out if PyLoxone reports it (`prevent_open`, `prevent_close`). **Open partially** needs
a PyLoxone with `loxone.gate_partially_open` and a Miniserver with version 14.2.6.12 or newer.

## Energy flow card

```yaml
type: custom:loxone-energy-flow
entity: sensor.energy_flow
name: Energy flow # optional
```

For the Loxone **Energy Flow Monitor**. The tile shows the grid import or export. Tap it to open:

- **Grid, production and storage** around the **house**. The dots move in the direction of the energy; they stand
  still if the system is set to reduce motion. Production and storage are hidden if the monitor has none.
- **Consumers** as circles below the house, in the order of Loxone. **Other** is what no meter records, if this is
  switched on in Loxone Config.
- A tap on a **group** lists what is in it, a tap on a **device** opens it in Home Assistant.
- **Live, day, week, month, year**: the power now or the energy of the current day, week, month or year. Grid and
  storage then show both directions.
- **Prices** for import and export.

The energy per period, the values inside a group and the storage level are requested from the Miniserver while the
dialog is open. After an error the card asks again when you choose a period or view, or open the dialog again.

## Development

The sources are ES modules in `src/`:

| Path | Content |
|---|---|
| `src/index.js` | imports the cards |
| `src/shared/` | what every card uses: tile and dialog, sending commands, texts, editor |
| `src/room-controller/` | the room controller card |
| `src/light-controller/` | the light controller card |
| `src/cover/` | the blind, window and gate card |
| `src/central-light/` | the central light card |
| `src/hvac-controller/` | the HVAC controller card |
| `src/daytimer/` | the schedule card |
| `src/energy-flow/` | the energy flow card |
| `src/translations/` | one JSON file per language |

`pyloxone-ui.js` in the root is generated from them with [esbuild](https://esbuild.github.io/), so
do not edit it. You need Node.js:

```sh
npm ci
npm run build   # or: npm run watch
```

Commit the generated file together with your change.

### Translations

To add a language, copy `src/translations/en.json` to the language code Home Assistant uses (for
example `fr.json` or `pt-BR.json`), translate the values, list the file in
`src/translations/index.js` and run `npm run build`. Missing texts are shown in English.

## Help and links

- Problems and ideas for the cards: [issues of this repository](https://github.com/JoDehli/PyLoxone-Ui/issues)
- Problems with entities or the connection: [PyLoxone issues](https://github.com/JoDehli/PyLoxone/issues)
- [PyLoxone documentation](https://jodehli.github.io/PyLoxone/):
  [supported devices](https://jodehli.github.io/PyLoxone/supported-devices/),
  [setup and configuration](https://jodehli.github.io/PyLoxone/setup/)
- [Loxone Structure File](https://www.loxone.com/wp-content/uploads/datasheets/StructureFile.pdf):
  commands and states of each control

## License

[Apache License 2.0](LICENSE), like PyLoxone.

This is a community project. It is not affiliated with or endorsed by Loxone.
