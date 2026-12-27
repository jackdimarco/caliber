# The Caliber movement collection

The Meridian family includes the following original mechanical studies. Each uses the same 3 Hz base train. Selecting a caliber changes the visible layers of the exploded movement and determines which openings, registers, hands and controls appear later in the build.

| Caliber | Winding       | Display and mechanism                                          |                   Parts |                   Connections | Exploded groups |
| ------- | ------------- | -------------------------------------------------------------- | ----------------------: | ----------------------------: | --------------: |
| CB–01   | Manual        | Small seconds at six on the fourth arbor                       |  [165](cb-01-parts.csv) |  [244](cb-01-connections.csv) |              56 |
| CB–01A  | Central rotor | Small seconds and a pair of reversing wheels                   | [237](cb-01a-parts.csv) | [378](cb-01a-connections.csv) |              73 |
| CB–02   | Central rotor | Center seconds via a 36/24/36 transfer                         |  [248](cb-02-parts.csv) |  [394](cb-02-connections.csv) |              77 |
| CB–02D  | Central rotor | Center seconds and a 31-position date ring at three or six     | [255](cb-02d-parts.csv) | [402](cb-02d-connections.csv) |              78 |
| CB–03   | Central rotor | Center seconds and a local 24-hour hand                        |  [246](cb-03-parts.csv) |  [390](cb-03-connections.csv) |              78 |
| CB–04   | Central rotor | Center seconds and a twin-moon disc on a 59-tooth wheel        |  [257](cb-04-parts.csv) |  [404](cb-04-connections.csv) |              78 |
| CB–05   | Micro-rotor   | Center seconds, offset bearing and a one-way winding train     |  [213](cb-05-parts.csv) |  [332](cb-05-connections.csv) |              67 |
| CB–06   | Manual        | Small seconds, elapsed seconds, 30-minute and 12-hour counters |  [229](cb-06-parts.csv) |  [346](cb-06-connections.csv) |              61 |
| CB–07   | Manual        | Small seconds driven by a long fourth arbor at six             |  [169](cb-07-parts.csv) |  [250](cb-07-connections.csv) |              56 |
| CB–08   | Central rotor | Pierced rotor, two reversing wheels and center seconds         |  [252](cb-08-parts.csv) |  [400](cb-08-connections.csv) |              77 |
| CB–08D  | Central rotor | Center seconds and an indexed 31-position date ring            | [259](cb-08d-parts.csv) | [408](cb-08d-connections.csv) |              78 |
| CB–09   | Manual        | Two hands with a short fourth arbor below the dial             |  [169](cb-09-parts.csv) |  [250](cb-09-connections.csv) |              56 |
| CB–09S  | Manual        | Direct small seconds at six on an extended fourth arbor        | [169](cb-09s-parts.csv) | [250](cb-09s-connections.csv) |              56 |
| CB–10   | Manual        | Rectangular plate with two bolted braces and two hands         |  [175](cb-10-parts.csv) |  [260](cb-10-connections.csv) |              56 |
| CB–11   | Central rotor | Center seconds and a 59-tooth twin-moon display                |  [261](cb-11-parts.csv) |  [410](cb-11-connections.csv) |              78 |
| CB–12   | Central rotor | Four-window carrier, two reversing wheels and center seconds   |  [252](cb-12-parts.csv) |  [400](cb-12-connections.csv) |              77 |
| CB–12D  | Central rotor | Center seconds with a date aperture at three or six            | [259](cb-12d-parts.csv) | [408](cb-12d-connections.csv) |              78 |
| CB–12L  | Central rotor | Center seconds and a 59-tooth wheel with two moons             | [261](cb-12l-parts.csv) | [410](cb-12l-connections.csv) |              78 |
| CB–13   | Manual        | Classic rectangular plate with two bolted braces and two hands |  [175](cb-13-parts.csv) |  [260](cb-13-connections.csv) |              56 |

Each count is for a complete uncased movement. Shared components appear in each applicable register. A group can lift several parts together. The parts files include stock, function and measured bounds. Each connection file lists both part IDs, the joint type, measured surface distance, gap limit and whether triangles intersect in the reference pose.

## Movement dimensions and case fit

| Movement              | Plate        | Case width            | Strap at the lugs | Axial scale |
| --------------------- | ------------ | --------------------- | ----------------- | ----------- |
| CB–01 through CB–06   | 33.656 mm    | 36, 38, 39, 41, 42 mm | 19 or 20 mm       | 1           |
| CB–07                 | 24 mm        | 28, 30, 32, 34 mm     | 14, 15 or 16 mm   | 0.792       |
| CB–08, CB–08D, CB–11  | 25 mm        | 28, 30, 32, 34 mm     | 14, 15 or 16 mm   | 0.822       |
| CB–12, CB–12D, CB–12L | 19.5 mm      | 24, 26 mm             | 11 or 12 mm       | 0.715       |
| CB–09, CB–09S         | 18 mm        | 24, 26 mm             | 11 or 12 mm       | 0.673       |
| CB–10                 | 16 × 22 mm   | 20, 22 mm             | 10 or 11 mm       | 0.620       |
| CB–13                 | 23 × 30.5 mm | 27, 29 mm             | 16 or 17 mm       | 0.760       |

The movement fixes the train dimensions. Changing case size adjusts the shell, chapter, stem extension, lugs and strap ends around that train. The calendar and moon apertures keep their original positions relative to the discs. Each compact plate has a pierced barrel bridge and two steel locating pins that enter bronze sockets in the dial seat. Both rectangular plates carry two transverse braces with four screws. Before the lugs, CB–10 fits 20 × 26.3 and 22 × 28.3 mm cases. CB–13 fits 27 × 36 and 29 × 38 mm cases. The other compact movements support both round and shaped openings.

CB–09S replaces the short fourth arbor of CB–09 with one that extends through the recessed seconds register. Its axis sits 4.81 mm below the center. The CB–12 family uses a 19.5 mm round plate with a separate central seconds transfer. A four-window steel carrier supports the tungsten rim. The date and lunar mechanisms sit on the dial side and retain the same stem height as CB–12. Both case widths accept each of these movements.

The smaller plates share the original train geometry and ratios. The radial factor q is the plate width divided by 33.656 mm. The separate axial factor h sets the stack height. Scaling a balance in this way multiplies the polar inertia by q⁴h. Spring length scales by q, strip height by h and strip thickness by q⁵ᐟ³. This gives the same q⁴h factor for bending stiffness, preserving the nominal frequency and the modeled swing while changing stored energy. The tests compare the inertia integrated from each balance mesh with the design value and the resulting beat rate with six beats per second. Ball diameter follows the radial factor along all three axes.

## Winding and transmission

The [base train](cb-01.md) uses a hand-wound barrel with a hook. Self-winding versions use a slipping bridle. The central rotor rides on 13 balls and drives two 40-tooth inputs from a 14-tooth pinion. Opposed pawls alternate between holding and overrunning. The offset rotor has 12 balls and winds in one direction through a pair of sprung fingers. Both use 10/74 and 10/72 reductions. The bearing cages orbit at the rolling rate for a fixed inner race. Ball spin uses the nominal race separation.

The model integrates gravity and damping for each swinging mass. The table gives estimates from the meshes with material densities assigned in `scripts/inertia.ts`. These measurements include the rotating fittings. Decorative surfaces and overlaps within fitted parts can bias the volume estimates.

| Winding assembly |    Mass | Center of mass from pivot |      Polar inertia |
| ---------------- | ------: | ------------------------: | -----------------: |
| Central          | 1.936 g |                  7.244 mm | 2.581 × 10⁻⁷ kg m² |
| Compact central  | 0.891 g |                  5.342 mm | 6.485 × 10⁻⁸ kg m² |
| Petite central   | 0.464 g |                  4.195 mm | 2.078 × 10⁻⁸ kg m² |
| Offset           | 0.596 g |                  1.874 mm | 9.298 × 10⁻⁹ kg m² |

The moment arm and polar inertia set the acceleration for a given tilt. Damping is an animation assumption. The simulation omits bearing drag as a function of load, shock, and the torque reflected from the mainspring.

## Displays

The displays follow the device's local clock. The date jumps to the device's civil date, including after short months. The GMT hand turns at half the speed of the hour hand and completes one revolution per local day. The lunar disc uses a mean cycle of 29.530588853 days from the [January 6, 2000 new moon](https://eclipse.gsfc.nasa.gov/phase/phases1901.html) at 18:14 UTC. It approximates the [lunar phase](https://science.nasa.gov/moon/daily-moon-guide/) with a 59-tooth wheel. At local midnight it advances to the nearest tooth for the new civil date, sampled at noon UTC. Occasionally the disc holds its position for one extra day to correct the difference between a 29.5-day wheel and the mean lunar period. The chronograph accumulates monotonic time in the current session and displays it on the same six-beat cadence as the movement.

The [date mechanism](https://horopedia.org/simple-date-display/) preloads during the last hour and the finger and jumper index the ring over the last 380 ms. The clock corrects short months directly. The GMT train uses 20/40 and 30/30 pairs. The [chronograph](https://horopedia.org/chronograph/) takes seconds from the fourth arbor. A rear clutch drives the central hand. On the dial side, a second clutch drives a 20/101/20 transfer followed by 20/80 and 8/60 pairs for the 30-minute counter. A third clutch connects the 12-hour counter to a 24/28/24 train. The column wheel advances on each toggle. During reset a guided hammer brings three pads against the rotating heart cams.

The device clock supplies civil time and the nominal beat. The [shared power model](cb-01.md#what-moves-the-balance) uses the relative positions of drum and arbor to estimate swing. The calendar roller, lunar jumper and reset pads follow the modeled profiles. The timing of each stroke, pawl lift and clutch engagement is prescribed. The chronograph follows a monotonic timer and returns the hands by the shortest arc. The model does not solve the impulse from a pusher through each contact, calendar correction gearing or independent GMT setting. No caliber has been validated for manufacture.

## Reproducing the checks

Run `npm run inventory` to regenerate the parts and connections files for every caliber. Run `npm run test:geometry` to compare the registers with the models and check fit and motion. `npm run verify` includes these checks and exercises the production build in a browser.

- Every caliber uses the [same inspection rules](cb-01.md#reproducing-the-checks). The test checks every component’s path to the mainplate, each declared gap and all pairs of potentially intersecting surfaces.
- For each caliber the tests sample 16 operating poses spanning both half swings, 145 crown clutch positions and 17 slider positions through withdrawal and reassembly. They check for collisions and compare every visible object's final transform with its starting transform.
- Additional tests measure all four oscillating mass designs, check rolling motion and reversal, sample the displays across midnight, and measure the chronograph’s brake, three clutch gaps and return of its hammer. Display tests also cover the device calendar over ten years.
- These are nominal geometry and sampled motion checks. They cannot establish physical tolerances, reliable energy transfer or the feasibility of a service sequence.

## References

The [first movement notes](first-movement.md) describe the references behind CB–01 and CB–01A. Those two movements share a train and differ in how they wind the mainspring. A change to the case, dial or finish keeps the same movement identity. For examples of other winding layouts, see Horopedia’s [rotor guide](https://horopedia.org/oscillating-weight-rotor/) and Seiko’s [description of paired winding arms](https://www.seikowatches.com/us-en/products/presage/presage-movement-info).
