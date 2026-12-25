# Iris

An Apple TV-style home screen for LG webOS TVs running [Glasshouse](https://github.com/rorygallagher2024/glasshouse): a glass app dock, full-screen artwork, focus sounds, and Plex's Continue Watching and recently added titles.

Iris is plain HTML, CSS and JavaScript with no build step or runtime dependencies, because memory on a TV is tight.

## The Plex service
Iris never holds a Plex token. It reads its titles from a small service on your network that does: [glasshouse-marquee in eshu](https://github.com/Alexnagel/eshu/tree/main/deployments/glasshouse-marquee), a single Node file. Without it, the dock, apps and inputs still work. The service answers:

| Request | Answer |
|---|---|
| `GET /v1/continue` | `{ items, tv, films }`: Continue Watching, recently added TV and recently added films |
| `GET /v1/img/<id>/<wide\|poster\|art\|logo>` | A picture for a title |
| `POST /v1/play/<id>` with `X-Marquee: 1` | Starts the title in the TV's Plex app |

It has to allow the origin `http://localhost:8080`, where Glasshouse serves launchers on the TV.

## Try it in a browser
    git clone https://github.com/Alexnagel/eshu ../eshu
    npm run dev      # http://127.0.0.1:8098, invented titles

The preview runs the real service against a pretend Plex, so it needs eshu next to this folder, or its path in `ESHU`.

Arrows move, Enter opens, hold Enter for options, Esc is Back. `/control?mode=ok|empty|idle|norecent|down|revoked` changes what Plex does.
`npm test` runs the checks in `dev/check.js` and `dev/states.js` in an installed Chrome. To run them by hand, load those files in the page, then run `await runChecks()` and `await runStates()`.

## Put it on the TV
1. Optional: put your service's URL in `.service-address` (not committed) to build it in. Otherwise set it in the launcher's settings afterwards.
2. Run `npm run package`.
3. In the Glasshouse dashboard, turn on installing from a file and upload `dist/iris.zip` under Home > Launchers.

To go back, choose Glasshouse Home under Home > Launchers.

## Checks and versions
    npm ci
    npm run check                      # TypeScript over the plain JavaScript, and equal version numbers
    npm version patch|minor|major      # checks, updates every version number, commits and tags
    git push --follow-tags             # GitHub then publishes a release with iris.zip

TypeScript only checks the code; the TV runs the same files as in `launcher/`. The version follows [semantic versioning](https://semver.org): patch for fixes, minor for new features, and major when it needs a newer Glasshouse or a changed Plex service.

## Notes
- Sounds are generated in `launcher/sound.js`. The audio output closes after 8 seconds of silence and before any app opens, so it can't hold a decoder that live TV needs.
- If moving around feels slow, set Glass to Frosted or Simple in the launcher's settings.
- Font: Inter, SIL Open Font License (`launcher/fonts/LICENSE-Inter.txt`).
