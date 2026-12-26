# Hestia

![Hestia with Plex in focus: a film's artwork fills the screen above a glass dock with apps](preview.jpg)

An Apple TV-style home screen for LG webOS TVs running [Glasshouse](https://github.com/rorygallagher2024/glasshouse): a glass app dock, full-screen artwork, focus sounds, and Plex's Continue Watching and recently added titles.

Hestia is written in TypeScript without a framework, because memory on a TV is tight. Packaging turns it into one plain JavaScript file, and that is all the TV runs.

## The Plex service
Hestia never holds a Plex token. It reads its titles from a small service on your network that does: [glasshouse-marquee in eshu](https://github.com/Alexnagel/eshu/tree/main/deployments/glasshouse-marquee), a single Node file. Without it, the dock, apps and inputs still work. The service answers:

| Request | Answer |
|---|---|
| `GET /v1/continue` | `{ items, tv, films }`: Continue Watching, recently added TV and recently added films |
| `GET /v1/img/<id>/<wide\|poster\|art\|logo>` | A picture for a title |
| `POST /v1/play/<id>` with `X-Marquee: 1` | Starts the title in the TV's Plex app |

It has to allow the origin `http://localhost:8080`, where Glasshouse serves launchers on the TV.

## Try it in a browser
    git clone https://github.com/Alexnagel/eshu ../eshu
    npm ci
    npm run dev      # http://127.0.0.1:8098, invented titles

The preview runs the real service against a pretend Plex, so it needs eshu next to this folder, or its path in `ESHU`.

Arrows move, Enter opens, hold Enter for options, Esc is Back. `/control?mode=ok|empty|idle|norecent|down|revoked` changes what Plex does.
`npm test` runs the checks in `dev/browser/check.ts` and `dev/browser/states.ts` in an installed Chrome. To run them by hand, load `/check.js` and `/states.js` in the page, then run `await runChecks()` and `await runStates()`.

## The code
`launcher/` holds the page, styles, fonts and settings as they go to the TV. `src/` holds the code:

| Files | What they do |
|---|---|
| `main.ts`, `settings.ts`, `glasshouse.ts` | Start Hestia, and connect it to Glasshouse |
| `state.ts` | Everything that changes while Hestia runs, such as what has focus |
| `apps.ts`, `titles.ts` | Load what is on the TV and in Plex |
| `page.ts`, `tiles.ts`, `view.ts` | Build the rows, and move them to follow focus |
| `shelf.ts`, `detail.ts`, `backdrop.ts` | The full-screen artwork and a title's page |
| `remote.ts`, `navigation.ts` | Turn key presses into moves |
| `menu.ts`, `moving.ts`, `opening.ts` | The options, moving apps, and opening things |
| `glass.ts`, `sound.ts`, `colours.ts` | The glass effect, the sounds, and colours taken from icons |
| `clock.ts`, `toast.ts`, `idle.ts` | The clock and weather, messages, and dimming |
| `dom.ts`, `format.ts`, `types.ts` | Helpers, texts, and what Glasshouse and Plex send |

`dev/` holds the browser preview and its checks.

## Put it on the TV
### With updates
Every release also publishes a `catalog.json`. Give Glasshouse its address once, and Hestia appears under Home > Community, with an Update button for each new version.

1. On the TV, add this to `/var/lib/tvweb/config.json` and restart Glasshouse:

   ```json
   "community": { "catalogs": ["https://github.com/Alexnagel/hestia/releases/latest/download/catalog.json"] }
   ```

2. Install Hestia under Home > Community, and choose it.
3. Set your service's URL in the launcher's settings. Updates keep the settings.

### From a file
1. Optional: put your service's URL in `.service-address` (not committed) to build it in. Otherwise set it in the launcher's settings afterwards.
2. Run `npm run package`.
3. In the Glasshouse dashboard, turn on installing from a file and upload `dist/hestia.zip` under Home > Launchers.

To go back, choose Glasshouse Home under Home > Launchers.

## Checks and versions
    npm ci
    npm run check      # types and formatting
    npm run format     # fixes the formatting
    npm test           # the browser checks

[semVersie](https://github.com/RonaldPhilipsen/semVersie) works out the version from the pull request's title. Merging to `main` then tags it and publishes a release with `hestia.zip` and `catalog.json`:

| Title starts with | Version |
| --- | --- |
| `fix:`, `perf:`, `refactor:` | patch |
| `feat:` | minor |
| any type with `!`, such as `feat!:` | major: needs a newer Glasshouse or a changed Plex service |
| `docs:`, `style:`, `test:`, `chore:`, `build:`, `ci:` | no release |

The version is only kept in the tag. The files in `launcher/` say `0.0.0`, and `npm run package` fills in the latest tag.

## Notes
- Sounds are generated in `src/sound.ts`. The audio output closes after 8 seconds of silence and before any app opens, so it can't hold a decoder that live TV needs.
- If moving around feels slow, set Glass to Frosted or Simple in the launcher's settings.
- Font: Inter, SIL Open Font License (`launcher/fonts/LICENSE-Inter.txt`).
- Licence: MIT (`LICENSE`), except for the font.
