<h1>
  <img src="public/icon.svg" alt="Caliber" width="40" height="40" align="top" />
  Caliber
</h1>

A 3D mechanical watch builder with 19 working movements and an exploded view.

[![CI](https://img.shields.io/github/actions/workflow/status/jackdimarco/caliber/verify.yml?branch=main&label=CI)](https://github.com/jackdimarco/caliber/actions/workflows/verify.yml) ![Three.js](https://img.shields.io/badge/Three.js-WebGL2-000000?logo=threedotjs&logoColor=white) ![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)

<img src="docs/studio.gif" alt="Caliber assembling and exploding a mechanical watch" width="800" />

## Studio

Caliber builds a watch across five stages: **Movement**, **Dial**, **Hands**, **Case**, and **Strap**. Changing movement size or case profile restricts the remaining stages to parts that physically fit.

The axial slider separates 56 to 78 mechanical groups on the movement stage, or the case, hands, dial, intact movement, caseback, and folding strap on later stages. The studio also supports crown winding, rotating ceramic bezels, chronograph pushers, three lighting modes (**Dark**, **Light**, **Lume**), ticking audio, and PNG capture in Showcase mode.

## Movements

All 19 calibers share a 3 Hz (6 beats per second) gear train and Swiss lever escapement synced to local time. Each uncased movement has 165 to 261 named parts and 244 to 410 checked connections.

| Size Range  | Case Widths                   | Calibers                                   | Configurations                                                                 |
| ----------- | ----------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------ |
| **Classic** | 36 to 42 mm (27, 29 mm rect.) | `CB-01` through `CB-06`, `CB-13`           | Manual, automatic, date, GMT, moonphase, micro-rotor, chronograph, rectangular |
| **Compact** | 28 to 34 mm                   | `CB-07`, `CB-08`, `CB-08D`, `CB-11`        | Manual, automatic, date, moonphase                                             |
| **Petite**  | 24, 26 mm (20, 22 mm rect.)   | `CB-09`, `CB-09S`, `CB-10`, `CB-12` series | Two-hand, small seconds, rectangular, automatic, date, moonphase               |

Smaller plates scale balance inertia and hairspring thickness together to preserve the 6-beat rate. Dimensions and CSV part/connection registers are in [docs/movement-atlas.md](docs/movement-atlas.md); train ratios and spring assumptions are in [docs/cb-01.md](docs/cb-01.md).

## Architecture

Every part is generated procedurally in Three.js with no external CAD models, image textures, or environment maps. Solid metal parts and dial blanks use a custom extrusion path (`src/watch/extrusion.ts`), and GLSL shaders render brushed grain, Geneva stripes, perlage, blued steel, dial patterns, and depth-based shadows. Shaders compile asynchronously at startup while a WebGL sync fence gates the initial reveal, and picker swatches load from a single sprite sheet (`src/samples.webp`).

`tests/geometry/` and `scripts/fit.ts` construct the Three.js meshes headless in Node and check surface gaps and collisions with `three-mesh-bvh`. The suite checks that every visible solid connects back to the mainplate, matches the CSV registers in `docs/`, integrates the expected balance-wheel inertia for the 6-beat rate, and clears neighboring parts across escapement impulses, winding, stem withdrawal, calendar rollovers, and exploded views.

Fonts, ticking audio, and swatches bundle locally through Vite (`npm run build`), with builds saved in `localStorage`. The resulting `dist/` directory deploys as static assets on Cloudflare Workers (`wrangler.json`).

## Development

Requires Node.js 24+ and WebGL 2:

```bash
npm ci
npm run dev
```

`npm run verify` runs lint, typecheck, unit tests, headless 3D clearance tests (`npm run test:geometry`), build, and Playwright tests.

## License

MIT. See [LICENSE](LICENSE).
