# <img src="public/icon.svg" width="36" height="36" alt=""> Caliber

Caliber is a browser-based studio for building a mechanical watch. Choose a movement, fit the dial and hands, then add the case and strap. Drag to rotate the watch, zoom in to inspect a finish, or pull the assembly apart with the separation slider. Your current build stays in this browser.

## Run locally

Use Node.js 24, npm and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. For a first build, choose **Hand-wound**, drag the crown upward and watch the ratchet turn. Try the slider from the back of the movement to see how the bridges lift away from the train.

Turn on **Audio** in the studio menu to hear the escapement tick six times per second. Caliber remembers the setting and waits for your first interaction on return. Separating the watch or hiding the tab pauses the sound.

## How it works

- [Design](src/design.ts) and [sizing](src/sizing.ts) define the available parts and which combinations fit. The [builder](src/builder.ts) uses those rules for both assembly and later edits.
- [Drive](src/drive.ts) and [escapement](src/escapement.ts) describe the motion of the train. The hands follow device time. The model uses an ideal timebase and approximates contact and spring behavior. The [CB–01 notes](docs/cb-01.md) explain the assumptions and limits of the geometry checks.
- [Studio](src/studio.ts) renders the procedural [watch components](src/watch) with Three.js. The part picker uses a single sheet of rendered previews so it can display the choices without running a separate renderer for each one. Run `npm run samples` after changing their geometry or materials.

## Verify and build

Run `npx playwright install chromium` once for browser testing. On Windows the tests use installed Google Chrome when available.

- `npm run verify` runs lint, formatting checks, TypeScript, unit and mechanical tests, a production build and Playwright against that build.
- `npm run build` writes the static site to `dist/`. Use `npm run preview` to inspect it locally.

The build bundles [Three.js](https://threejs.org/) under the MIT license and [Inter](https://fontsource.org/fonts/inter) and [Cormorant Garamond](https://fontsource.org/fonts/cormorant-garamond) from Fontsource under the SIL Open Font License. Their license texts ship in `dist/licenses.txt`.

The ticking comes from [Junghans wristwatch by balogrichard](https://freesound.org/people/balogrichard/sounds/853137/), released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Caliber filters eight individual ticks from the contact microphone recording and spaces them at the movement’s beat rate.
