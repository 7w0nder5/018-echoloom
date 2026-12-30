# EchoLoom · Ultrasonic array imaging lab

The default synthetic 3D scan reuses 8,500 delay addresses per plane across 386,100 trace contributions. Each site retains its own waveform. Run `node --test tests/volume.test.mjs` to compare against unshared interpolation with missing columns, irregular pitch and three table spacings.

[Open the workbench](https://7w0nder5.github.io/018-echoloom/?lang=en) · [Current source with offline HTML](https://github.com/7w0nder5/018-echoloom/archive/refs/heads/main.zip) · [中文](README.md)

In the default immersion experiment, straight paths put the strongest peak at (7, 25.5) mm, where the simulated specimen has no reflector. Reconstruct the same 400 traces with refracted travel times and the maximum moves to the programmed target at (2, 18) mm.

[![Shared-scale comparison of two reconstructions](docs/overview.png)](https://7w0nder5.github.io/018-echoloom/?lang=en#refraction)

**[Reproduce the simulation](tests/sound-speed.test.mjs)** · `node --test tests/sound-speed.test.mjs`

Reuse one 20×20 capture and vary the assumed lower-layer speed by ±5%. The strongest peak moves from 18 mm to 17 or 19 mm.

Click **EN** in the toolbar. Select a project from the top menu. Switching views in the side navigation retains the acquisition. The **Load example** button changes both the acquisition and the associated experiment. Click a heatmap to move the cursor, or enter coordinates in the control panel. Enable markers to reveal the supplied target positions.

In the [web app](https://7w0nder5.github.io/018-echoloom/?lang=en), press `/` or select the search icon. Search in English or Chinese, then use the arrow keys and `Enter`. Switching views keeps your data. Built-in examples open in a separate tab.

## Separate the cursor reading from the peak

Run `node cli.mjs pixel refraction -9 11` to inspect the response at a fixed point. Then run `node cli.mjs report refraction` to locate the strongest response over the grid. Check the coordinates and grid spacing before comparing amplitudes.

[Immersion case](examples/refraction.json) · [Ray solver](src/ray.mjs) · [Imaging](src/image.mjs) · [Results](docs/results.md)

## Explore

**[The second reflection in weld B](https://7w0nder5.github.io/018-echoloom/?lang=en#steel)** Select section b of weld B and keep the tolerance at ±2 mm. Click a row number in the peak table to move the crosshairs. The default image shows each 0.25 mm grid point. A separate [boundary comparison](docs/interior.md#upper-edge) extends the grid by six rows. The 30.00 mm peak is 12.82 dB below the 19.75 mm peak. Lowering the cutoff from −12 to −18 dB retains the second response alongside three unassigned peaks in that section.

Across three sections in one ferritic weld, the count changes from **3 matched design depths, 1 missed and 5 extra peaks** to **4 matched, 0 missed and 15 extra peaks**. A depth match alone cannot confirm a defect. Aluminium D has separate 2D centre distances. Stainless A provides a control for the peak amplitude comparison. [Measured data, terms and replay](docs/interior.md) · [Peak and scoring tests](tests/interior.test.mjs)

**[Front-wall timing after changing specimens](https://7w0nder5.github.io/018-echoloom/?lang=en#steel)** Scroll down to the immersion results. Reusing Sample A's probe geometry on B gives **843.34 ns** front-wall RMS on 2,080 held-out pairs. Adjusting only the intercept gives 437.01 ns. Re-estimating stand-off and tilt on B's even elements gives **19.86 ns**. Reversing the test gives 843.05 and 57.34 ns. Water speed, peak picking and the mirror model stay fixed. Only odd elements enter the score.

For two aluminium records, we also reconstructed 43,681 pixels from each 64-element half matrix. Refracted longitudinal peaks were **0.50 and 1.77 mm** from the nominal hole and notch centres, compared with 15.76 and 14.33 mm for straight rays. The shear view missed the notch by 21.51 mm. The two recordings count as a single group. [Data, licence and replay commands](docs/immersion.md) · [Regression tests](tests/immersion.test.mjs)

**[Held-out arrival times](https://7w0nder5.github.io/018-echoloom/?lang=en#steel)** On the public 18-element steel record, fit 64 outer-to-outer pairs. Hold back the 100 inner-to-inner pairs and exclude both directions of every mixed pair. With depth fixed at 25 mm and the 7.5–10.5 μs gate, fitting lateral position, speed and delay lowers training RMS from 284.18 to 259.84 ns. Held-out RMS rises from 57.23 to 207.71 ns. Switching to ±0.35 μs around nominal travel time moves three training peaks and drives the speed from the lower search limit to the upper limit. These are timing errors within one record. The depth was supplied, and no new specimen was tested.

Run `node cli.mjs steel-check outer broad` and `node cli.mjs steel-check outer tracked`. The [test](tests/steel-check.test.mjs) perturbs evaluation data and verifies unchanged fits. To reproduce from raw data follow the [steel CSV conversion](docs/formats.md), run `node validation/steel-peaks.mjs steel.csv`, then pass the original MAT file to [the independent SciPy check](validation/steel-check.py).

- [Probe alignment](https://7w0nder5.github.io/018-echoloom/?lang=en#drift) estimates element delays from an isolated target. Check the arrival-time residual before interpreting the refocused image.
- [Sparse firing](https://7w0nder5.github.io/018-echoloom/?lang=en#budget) compares equally spaced firing indices with a local exchange search. Inspect the aperture pattern and reconstructed sidelobes.
- [MUSIC](https://7w0nder5.github.io/018-echoloom/?lang=en#twin) uses the left singular vectors of the complex response at one frequency. Vary the assumed signal rank. Pseudospectrum heights have a different meaning from echo amplitude.
- [Linked slices](https://7w0nder5.github.io/018-echoloom/?lang=en#refraction/slice) and the [3D cloud](https://7w0nder5.github.io/018-echoloom/?lang=en#refraction/cloud) use an independent simulated pulse-echo raster. Export thresholded voxel centers and region labels as ASCII PLY.
- [Fixed point](https://7w0nder5.github.io/018-echoloom/?lang=en#digital) exposes actual I/Q sample groups at the cursor. An eight-lane SystemVerilog module interpolates signed 16-bit samples with eight fractional delay bits and a 19-bit accumulator.

The 39 bilingual views include interactive calculations and six fixed evidence views. The project list contains 30 synthetic cases and one empty template for the steel acquisition.

## Run locally

Extract the [offline archive](https://github.com/7w0nder5/018-echoloom/releases/download/v1.0.0/EchoLoom-1.0.0-offline.zip) and open EchoLoom.html in Microsoft Edge, or open [docs/index.html](docs/index.html) from source. No server or account is required. For the CLI, use Node.js 22 or newer.

```sh
node cli.mjs --help
node cli.mjs report refraction
node cli.mjs capture examples/refraction.json triplet.eloom
node cli.mjs scan triplet.eloom focused.csv fermat
node cli.mjs volume refraction 6 echoes.ply
node cli.mjs trial 30000000
node --test
node validation/audit.mjs
```

Units are mm, μs and MHz. Indices start at zero. Export JSON to retain acquisition parameters and .eloom to retain every complex sample. Real RF CSV has one row per sample. The header starts with time_us, then T0R0, T0R1 and the remaining transmit-major pairs. Select a matching project before import. The time grid must match its sample rate. IQ replay preserves complex data. Real-only import regenerates quadrature using a padded FFT.

## Evidence

The [steel benchmark](https://7w0nder5.github.io/018-echoloom/?lang=en#steel) uses measured data published by [Xiaoyu Sun at the University of Bristol](https://github.com/ultrasunix/total-focusing-method-2d-python-example/tree/a025fa204eba3687c14a6ee8352a1959435882f3). On a 0.1 mm grid, the strongest peak occurs at 24.9 mm. Local quadratic refinement gives 24.928 mm for a nominal 25 mm side-drilled hole. This single peak discrepancy cannot establish instrument accuracy. Raw data is not redistributed. Download the pinned MAT file, then use Python with NumPy and SciPy.

```sh
python validation/steel.py sdata-5mhz-els18-steel5850.mat steel.csv
node cli.mjs import steel steel.csv steel.eloom
node validation/steel.mjs steel.csv steel-replay.mjs
```

[Reverse-time migration](https://7w0nder5.github.io/018-echoloom/?lang=en#refraction/migration) compares backpropagation with delay-and-sum on the same baseline-subtracted synthetic acquisition. [Waveform fitting](https://7w0nder5.github.io/018-echoloom/?lang=en#refraction/inverse) evaluates 1,485 circular inclusion models on a coarser mesh. Thirty train pairs select the model. Fourteen held-out pairs from a separate transmitter exclude reciprocal overlap.

The [results](docs/results.md) include a continuous five-hour ray study and a paired detection benchmark with 3,000 calibration frames and 18,000 independent holdout scenes. The [validation guide](docs/validation.md) provides the reproduction commands. [Hardware checks](docs/hardware.md) cover 4,096 frames, reduced-width formal checks and synthesis.

The default model assumes longitudinal waves, a flat interface and linear point scattering. The scalar finite-difference solvers omit elastic mode conversion. No board-level acquisition or industrial acceptance qualification has been performed. Use for research and education.


---

[Project index](https://github.com/7w0nder5)　·　[CI runs](https://github.com/7w0nder5/018-echoloom/actions)
