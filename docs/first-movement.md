# Meridian, from the movement outward

A new build opens on **Movement**. Choose a caliber, seat the dial and hands, fit the case and attach a strap. These notes focus on the hand-wound CB–01 and its automatic variant CB–01A. Each option changes the model immediately. A finished watch can be signed, edited and photographed. The [collection notes](movement-atlas.md) describe the full family and other architectures for research.

## Shared mechanical design

The original Meridian calibers share their train, display, winding stem, keyless works, escapement and small-seconds location at six. The case dimensions include 2.20 mm of additional height for the automatic. A central rotor turns two illustrated reversing wheels and a reduction train. Both designs are time-only.

The [CB–01 engineering sheet](cb-01.md) documents the current 3D component and connection checks. The remaining notes describe possible engineering work. The OM10 is an independent reference with a different layout. No OM10 geometry has been incorporated.

## Why consider the OM10 as a reference

Physical prototypes are documented in [the Swiss Society of Chronometry's report from HE-Arc](https://www.he-arc.ch/wp-content/uploads/2025/01/ING-ART241210-Bulletin-SSC-Openmovement-collabore-avec-les-ecoles-pour-perenniser-les-savoir-faire.pdf). The [OM10 project](https://openmovement.org/project/om10/) was designed with education and extensions in mind. The manual version exposes the train without a rotor in front of it.

The [March 2021 technical sheet, pages 1–3](https://openmovement.org/documents/OM10/OM10_Technical_Information_20210314.pdf) gives starting values. Check them against the exact assembly revision before modeling. The [release notes](https://openmovement.org/documents/OM10/OM10_Release_notes.pdf) record changes to pivots, jewel seats and other geometry.

| Published datum                                                                     | Design consequence                                                                                                                                 |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 30.80 mm overall diameter, 30.00 mm casing diameter, 4.50 mm manual movement height | Keep 39 mm as an exterior design target. Check the case seat, ring, clamps, stem height, dial, hand stack and crystals independently.              |
| Direct small seconds at nine, 8 mm from center                                      | Use the real fourth-wheel axis. With the normal crown orientation, moving just the hand to six breaks that connection.                             |
| 3.5 Hz, 25,200 beats per hour, Swiss lever                                          | Seven beats per second. Rebuild the train and escapement timing together.                                                                          |
| Manual version listed with 21 jewels and a simple calendar                          | Account for every jewel by function. Confirm the version's calendar hardware, window position and three crown positions before designing the dial. |

Preserve the discrepancy in reserve figures. The project brief targets at least 50 hours, the early technical sheet calculates 79 hours and HE-Arc reports 72 hours in 2024. These figures describe different evidence. Use a measured winding and run-down curve for the selected revision before claiming calibrated reserve.

## What we can verify today

The early sheet's tooth counts give independent checks for a simulation. These calculations use rotational speed magnitudes. External gears reverse direction, and a wheel and pinion on the same rigid arbor turn together.

| Check                                                                   | Expected result                                                                 |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Barrel driving the center pinion, 107 to 16                             | One barrel revolution in 6 h 41 min 15 s at a center speed of one turn per hour |
| Center through third to fourth, (75 / 10) × (72 / 9)                    | 60 fourth-wheel revolutions per hour                                            |
| Fourth to escape, 84 / 8                                                | 10.5 escape-wheel revolutions per minute                                        |
| 20 escape teeth at two beats per tooth on average                       | 420 beats per minute, or 7 per second                                           |
| Cannon pinion through minute wheel to hour wheel, (18 / 48) × (12 / 54) | Hour hand advances at one twelfth the minute hand's speed                       |

The ratios above belong to the reference. CB–01 uses a separate 3 Hz train. Its original fourth-wheel hub stopped short of a solid plate. The current study extends an arbor through a pierced plate and dial to the hand. A ray test checks the path and rejects a deliberately shifted dial. A separate test checks bridge posts against wheel sweeps. Neither establishes a working bearing fit, complete engagement or manufacturing tolerances. The fork follows the roller during engagement. Tests check the tooth and pallet profiles across both half swings. The impulse law and hairspring deformation remain approximations.

## Build and prove one assembly at a time

| Deliverable                  | Demonstration required before expanding                                                                                                                                                                                                                                                                                                                |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Reference audit              | Select one manual STEP revision. Record its terms, file hash, units, component tree, supplier parts and missing details. Reconcile it against the specification and a working specimen or authoritative drawings. Record unknowns explicitly.                                                                                                          |
| Small-seconds assembly       | Model the relevant plate and bridge, two bearing seats, pierced jewels, wheel and pinion, pivots, dial opening and hand fitting. Show both sides and a section. Check radial play, axial play, shaft engagement, vertical clearance and fit in the dial. A deliberately shifted jewel or dial must fail.                                               |
| Whole mechanical assembly    | Inventory the plate, bridges, locating pins, retainers, bearings, fasteners, barrel, train, escapement, oscillator, winding and setting works, display train and calendar. Every screw needs a seat, length, matching hole and retained part. Every component must be selectable, removable in the appropriate group and explainable.                  |
| Power and display            | Drive the ratchet and arbor through the stem, sliding and winding pinions, crown wheel and click. Distinguish winding the arbor from the drum driving the train. Test one-way retention, full wind, run-down, stop, restart, hand setting, quick correction and date rollover. Verify whether the chosen revision stops the balance on setting.        |
| One beat under magnification | Verify actual entry and exit pallet surfaces, roller jewel, fork, banking and escape teeth through both half-cycles. Attach the hairspring to a moving collet and fixed stud. Check locks, impulse, drop, clearances and energy direction. Inspect a slow recording with a watchmaker.                                                                 |
| Regulation and performance   | Compare beat rate, amplitude, beat error and reserve against independent measurements at multiple states of wind. Record operating conditions, instrument settings, tolerances and deviations. Keep estimated losses labeled. Compare frame intervals on ordinary integrated graphics and a physical phone at full assembly, macro and exploded views. |
| Case and teaching release    | Derive stem position, movement retention, dial feet, date opening, hand fittings and crystal clearance from the assembly. Have a beginner build the watch and explain why the seconds display sits at nine. Have a watchmaker review the movement and the lesson independently.                                                                        |

The beat sequence follows [Horopedia's Swiss lever explanation](https://horopedia.org/distribution-mechanism-swiss-lever-escapement/). Use its discussions of the [fourth wheel](https://horopedia.org/fourth-wheel-seconds-wheel/), [motion work](https://horopedia.org/minute-wheel-motion-work/), [setting mechanism](https://horopedia.org/hand-setting-mechanism/) and [regulating components](https://horopedia.org/regulation-components/) for terminology. Resolve all variant-specific details from the selected movement.

## How the exploded view works

The separation slider stays visible at every step. After the movement step, it separates the fitted assemblies while keeping the movement intact. On the movement step it separates 27 groups for CB–01 and 36 for CB–01A. Additional display modules and the micro-rotor have separate layers. The spacing prioritizes visual clarity. Engineering validation would require the individual physical occurrences and operating states described below.

Store part identity separately from rendered meshes. Each occurrence needs an ID, reference revision, purpose, material, dimensions with evidence, installed transform, mating features, allowed motion, dependencies and removal path. A rigid wheel-and-pinion assembly can have separately explained constituents. A pressed jewel stays with its bridge in ordinary disassembly. Its fit can be examined separately in a section.

- **Inspect** separates a paused snapshot. Keep the plate as the reference, move groups along their actual withdrawal directions, retain the selected part and show its destination. Use the scrubber to reverse the same paths. Exploding never changes the saved assembly or gear phase.
- **Assemble** changes which parts are fitted. Respect dependencies and release stored energy before disassembly. Show why a part cannot be installed or removed yet. A disconnected mechanism cannot continue to run as if supported.
- **Run** advances the supported mechanism. A local-time command initializes or resynchronizes the indicated time explicitly. After that, elapsed time advances the simulation. A watch that runs down must stay stopped until wound. A slow lesson uses its own snapshot so it cannot drain or reset the visitor's watch.

Test the installed and removed endpoints, intermediate swept clearances, repeated explode/rejoin cycles, missing supports, failed fits and exact state restoration. Include deliberate faults in the suite. Record unsolved interference rather than hiding it with render offsets.

## Architecture and evidence

Generate browser assets offline from approved geometry. Keep analytic mating surfaces and tolerances for validation and lighter render meshes for the bench. Preserve component IDs through tessellation, material assignment and batching. Keep camera and inspection transforms separate from the assembly and simulation. Load fine geometry before it fills the view, with no change of detail triggered by dragging.

Use a deterministic mechanism model independent of Three.js. Advance by events or bounded time steps, with verified fast-forward for long intervals. Simulate spring energy, torque transfer, unlocking and stopping. Derive indicator positions from the resulting train and setting state. A constrained mechanism model is appropriate for real time. Claims about friction, shock behavior, rate in different positions or manufacturing fit require separate evidence. A nice animation cannot establish them.

For each parameter distinguish **documented**, **measured**, **derived** and **estimated**. Record the source, revision, units, uncertainty and the assertion it supports. Track both geometry completeness and behavioral validation. Release only the claims that the evidence supports.

## The workspace

Keep the original eight-point Caliber mark and wordmark. Open on the live uncased movement. Use a quiet neutral surface, broad daylight, a warmer reflected light and space for small steel parts to stand out. Leave the center free of props. Keep a single building flow and use the same separation slider throughout.

## What photographic quality means here

The reference for interaction is the opening slider in [Mechanical Watch](https://ciechanow.ski/mechanical-watch/). The reference for the object is a watch under a macro lens. Study the physical processes behind [polished bevels, circular graining and bridge finishes](https://www.patek.com/en/manufacture/artisans-of-time/hand-finishing). Keep identification in the interface so a running assembly retains its natural metal and jewel colors.

- Inspect a screw filling the frame. Its slot should cast a shadow into the cut, the chamfer should catch a narrow moving highlight and the blued head should pass through both dark and brilliant blue as it turns.
- Orbit the movement under a stationary light. Brushing follows the tool direction, stripes stay on the bridge, polished bevels reflect the surrounding metal and each jewel shows the pivot through a curved oil sink.
- Separate and rejoin the layers. Contact shadows should soften and disappear with separation. Test a light sweep from both sides with no blown-out broad areas, shimmering teeth or visible level changes.
- Compare a fixed camera pose, scale, light and exposure with independently sourced macro photographs of the same finish. Review whole, exploded and component-scale captures on desktop and phone. Score visual fidelity independently of fit and timing. Current analytic reflections and jewel shading still require that comparison.

Movement choices determine physical compatibility. A style can suggest a movement and prioritize design choices. The same 6R35 appears in Seiko's [enamel Presage family](https://www.seikowatches.com/global-en/products/presage/special/rikiwatanabe/enamel_automatic.html) and [200 m Prospex divers](https://www.seikowatches.com/global-en/-/media/Images/GlobalEn/Seiko/Home/products/prospex/brochure2022/pdf/PROSPEX_savetheocean.pdf#page=4). A dive-style rendering carries no claim of compliance with [ISO 6425](https://www.iso.org/standard/66517.html).

Keep caliber identity, functions and watch style separate. Start each new build by choosing its movement. Keep future calibers in this same step and limit subsequent parts to the selected geometry and functions.

## Rights and attribution

The [association's conditions](https://openmovement.org/general-conditions/) identify published plans as [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) and separately discuss terms for 2D and 3D data. [STEP downloads](https://openmovement.org/member-downloads/) require membership. No member files were obtained for this proposal.

Review the terms attached to the exact STEP archive and any embedded supplier components before reuse. Confirm that public browser delivery of converted geometry and any intended export is covered. For an adaptation covered by CC BY-SA, preserve the title, creator, source, license link and change record and distribute the adaptation on compatible ShareAlike terms. Keep a provenance record for each asset. Use original lesson text, illustrations, case, dial and visual identity. Credit the movement by its real name without implying endorsement.

If rights or critical dimensions remain unresolved, keep the affected assets out of distribution and request clarification. Do not silently substitute invented dimensions or rename an imported movement. An original design still needs independent verification before being described as a real, tested caliber. Copyright, patent and branding questions are separate. See the [US Copyright Office](https://www.copyright.gov/circs/circ33.pdf) and [USPTO](https://www.uspto.gov/patents/basics/essentials). This proposal records research and design choices, not a legal clearance opinion.
