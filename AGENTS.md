# AGENTS.md

Guidance for AI agents and contributors working on this repository.

## What this is

PyLoxone UI is a set of Home Assistant dashboard cards that look and behave like the Loxone app. They work
on the entities of the [PyLoxone](https://github.com/JoDehli/PyLoxone) integration and are installed through
HACS as a single file, `pyloxone-ui.js`.

| Card | Folder | Loxone control |
|---|---|---|
| `loxone-room-controller` | `src/room-controller/` | `IRoomControllerV2` |
| `loxone-light-controller` | `src/light-controller/` | `LightControllerV2` |
| `loxone-central-light` | `src/central-light/` | `CentralLightController` |
| `loxone-hvac-controller` | `src/hvac-controller/` | `ClimateControllerUS`, `ClimateController` |
| `loxone-daytimer` | `src/daytimer/` | `Daytimer` |
| `loxone-cover` | `src/cover/` | `Jalousie`, `Window`, `Gate` |
| `loxone-energy-flow` | `src/energy-flow/` | `EFM`, `EnergyFlowMonitor` |

## What we use

- Plain JavaScript (ES modules) and web components with a shadow root. No framework, no TypeScript, no
  runtime dependencies.
- [esbuild](https://esbuild.github.io/) as the only development dependency; it bundles `src/` into
  `pyloxone-ui.js`.
- Elements that Home Assistant provides, such as `ha-card`, `ha-icon` and `ha-form`.

## Commands

```sh
npm ci           # install esbuild
npm run build    # write pyloxone-ui.js
npm run watch    # rebuild on every change
npm run check    # fail if pyloxone-ui.js does not match src/ (also runs in CI)
```

Never edit `pyloxone-ui.js` by hand. Run the build and commit the generated file together with the change.
There is no automated test suite: try changes in a browser or a development Home Assistant, and say what was
tested and what was not.

## Structure

- `src/index.js` imports the cards; each card registers itself in its `index.js`.
- A card folder has `card.js` (behaviour), `constants.js`, `styles.js` (CSS and dialog content) and `index.js`
  (editor schema and registration).
- `src/shared/` holds what all cards use. `LoxoneCard` in `src/shared/card.js` builds the tile and the dialog.
  Look there before writing something new.
- `src/translations/` holds one JSON file per language.

## Rules

### English only

Use English for everything in the repository: card names, files, classes, variables, comments, documentation,
commit messages and pull requests. No German names. The only exceptions are:

- the translations in `src/translations/`,
- the former German card names (`OLD_CARD`), which stay registered as aliases so that existing dashboards
  keep working. Do not remove them and do not add new ones in German.

### No raw websocket commands

Never control PyLoxone with raw websocket commands (`loxone.event_websocket_command`). Use the actions of
Home Assistant (for example `cover.stop_cover`) or PyLoxone (for example `loxone.select_mood`).

If PyLoxone has no action for something, add the action to PyLoxone first. Until the user's version has it, the
card hides the part that needs it; check with `this._hass.services?.loxone?.<action>`.

The room controller card still contains a fallback to raw commands for old PyLoxone versions (`_send` and the
`raw` argument of `_act`). It is legacy: do not extend it and do not use it in other cards.

### New controls start with a recording

Do not guess how a control works. Before building a card or a new feature, record the original in the Loxone web
interface with Chrome:

1. Open the web interface in a separate Chrome window with its own profile and remote debugging. The user signs
   in; never ask for credentials or store them.
2. Operate the control step by step. Only operate controls the user has released for testing, because they move
   real devices.
3. Record for each step what the interface shows (screenshots, texts, order of the elements) and the websocket
   messages it exchanges with the Miniserver: the commands sent and the states reported.
4. Compare this with the attributes and actions of PyLoxone, and add what is missing there.
5. Build the card to match the recording.

The recorded commands show what a PyLoxone action has to do; the card itself does not send them (see above).
Never commit recordings with addresses, tokens or other private data.

### User interface

- Follow Loxone in wording, order and behaviour. If a card deviates on purpose, say why in a comment.
- Take colours from the theme variables of Home Assistant, so that light, dark and translucent themes work.
- Put every visible text into `src/translations/`: `en.json` is required, German and Czech are maintained too.
  Icon buttons need an `aria-label` (`data-aria`).
- Handle `unavailable` entities and missing attributes without errors.
- Do not break existing dashboards: new options are optional and card names stay valid.

### Documentation

Update `README.md` when a card, an option or the required PyLoxone version changes.
