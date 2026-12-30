# EchoLoom · Ultrasonic array imaging lab

EchoLoom reconstructs ultrasonic images from array recordings. The immersion simulation lets you compare two travel-time models on the same echoes. The steel benchmark uses public weld measurements from the University of Bristol. All plots and readings are available offline in English and Chinese.

[Open the workbench](https://7w0nder5.github.io/018-echoloom/?lang=en) · [Current source with offline HTML](https://github.com/7w0nder5/018-echoloom/archive/refs/heads/main.zip) · [中文](README.md)

In the default immersion simulation the strongest peak falls at (7, 25.5) mm when the model assumes straight paths. There is no reflector there. Correcting for refraction at each element moves the peak to a known target at (2, 18) mm. The amplitude at the left reflector, (−9, 11) mm, rises from 0.0186 to 0.6250. Both reconstructions use the same 400 traces.

[![Shared-scale comparison of two reconstructions](docs/overview.png)](https://7w0nder5.github.io/018-echoloom/?lang=en#refraction)

**[Reproduce the simulation](tests/sound-speed.test.mjs)** · `node --test tests/sound-speed.test.mjs`

The test keeps one 20×20 capture fixed. Lowering the assumed sound speed in the specimen by 5% shifts the strongest peak from 18 mm to 17 mm. Raising it by 5% from the original value shifts the peak to 19 mm.

If the toolbar is in Chinese, click **EN**. Choose a project from the top menu. Click either heatmap or enter coordinates to move the cursor. Turn on **Markers** to see the three target positions in the default simulation.

Press `/` in the [web app](https://7w0nder5.github.io/018-echoloom/?lang=en) or click the search icon. Enter an English or Chinese name or a number, then use the arrow keys and `Enter`. Switching views keeps the current capture. Examples in search results open in a separate tab. The **Load example** button in a view replaces both the current capture and the experiment.

## Separate the cursor reading from the peak

Run `node cli.mjs pixel refraction -9 11` to inspect the response at a fixed point. Then run `node cli.mjs report refraction` to locate the strongest response over the grid. Check the coordinates and grid spacing before comparing amplitudes.

[Immersion case](examples/refraction.json) · [Ray solver](src/ray.mjs) · [Imaging](src/image.mjs) · [Results](docs/results.md)

## Explore

**[The second reflection in weld B](https://7w0nder5.github.io/018-echoloom/?lang=en#steel)**

Choose section b of weld B and keep the depth tolerance at ±2 mm. The image shows two deep reflections, but the default −12 dB cutoff keeps only the peak at 19.75 mm. The 30.00 mm peak is 12.819199 dB (about 12.82 dB) below the maximum. Change the cutoff from −12.8 to −12.82 dB to see the second peak enter the table. At −18 dB three more peaks appear. Click their row numbers to move the crosshairs.

All three extra peaks sit on the first row at 5 mm depth. The default image shows each 0.25 mm grid point. The [boundary comparison](docs/interior.md#upper-edge) adds six rows above the original grid. All 24,805 amplitudes in the overlap stayed the same. Stronger neighbors in the new rows displaced all three peaks at 5 mm.

At −12 dB the three sections of this ferritic weld match 3 of the 4 design depths, miss 1 and contain 5 extra peaks. At −18 dB they match all 4 and miss none, with 15 extra peaks. A depth match alone cannot confirm a defect. For aluminium D, each offset is the distance in two dimensions from a peak to the nominal centre of the hole or notch. For stainless steel A, compare the peak amplitudes of the crack and control sections. [Measured data, terms and replay](docs/interior.md) · [Peak and scoring tests](tests/interior.test.mjs)

**[Front-wall timing after changing specimens](https://7w0nder5.github.io/018-echoloom/?lang=en#steel)**

Scroll down to the immersion results. Applying the probe geometry from A to B gives an RMS timing error of **843.34 ns** on 2,080 held-out pairs. Adjusting only the intercept reduces the error to 437.01 ns. Estimating both stand-off and tilt from the even-numbered elements on B reduces it to **19.86 ns**. In the reverse direction the error falls from 843.05 to 57.34 ns. Both tests use the same water speed, peak selection rule and mirror model. Only odd-numbered elements contribute to the score.

For two aluminium records, we also reconstructed 43,681 pixels from each 64-element half matrix. Refracted longitudinal peaks were **0.50 and 1.77 mm** from the nominal hole and notch centres, compared with 15.76 and 14.33 mm for straight rays. The shear view missed the notch by 21.51 mm. The two recordings count as a single group. [Data, licence and replay commands](docs/immersion.md) · [Regression tests](tests/immersion.test.mjs)

**[Held-out arrival times](https://7w0nder5.github.io/018-echoloom/?lang=en#steel)**

On the public 18-element steel record, use the 64 pairs from the outer elements to fit the model. Reserve the 100 inner pairs for testing and exclude both directions of every mixed pair. With the hole depth fixed at 25 mm and the gate set to 7.5–10.5 μs, fitting lateral position, speed and delay lowers the RMS error from 284.18 to 259.84 ns on the fitting pairs. On the held-out pairs the error rises from 57.23 to 207.71 ns. A narrower gate of ±0.35 μs around the nominal arrival changes three training peaks and moves the fitted speed from the lower search limit to the upper one. This test uses one record with a known hole depth. It does not measure localization accuracy on a new specimen.

Run `node cli.mjs steel-check outer broad` and `node cli.mjs steel-check outer tracked`. The [test](tests/steel-check.test.mjs) perturbs evaluation data and verifies unchanged fits. To reproduce from raw data follow the [steel CSV conversion](docs/formats.md), run `node validation/steel-peaks.mjs steel.csv`, then pass the original MAT file to [the independent SciPy check](validation/steel-check.py).

- [Probe alignment](https://7w0nder5.github.io/018-echoloom/?lang=en#drift) estimates element delays from an isolated target. Check the arrival-time residual before interpreting the refocused image.
- [Sparse firing](https://7w0nder5.github.io/018-echoloom/?lang=en#budget) compares equally spaced firing indices with a local exchange search. Inspect the aperture pattern and reconstructed sidelobes.
- [MUSIC](https://7w0nder5.github.io/018-echoloom/?lang=en#twin) uses the left singular vectors of the complex response at one frequency. Vary the assumed signal rank. Pseudospectrum heights have a different meaning from echo amplitude.
- [Linked slices](https://7w0nder5.github.io/018-echoloom/?lang=en#refraction/slice) and the [3D cloud](https://7w0nder5.github.io/018-echoloom/?lang=en#refraction/cloud) use a separate simulated pulse-echo raster. Export the voxels that pass the amplitude threshold as an ASCII PLY file with coordinates and region labels.

  The default 3D scan groups 386,100 trace contributions per plane into 8,500 shared delay addresses. Each station retains its own waveform. Run `node --test tests/volume.test.mjs` to check against interpolation computed separately at each station with missing columns, irregular pitch and three table spacings.
- [Fixed point](https://7w0nder5.github.io/018-echoloom/?lang=en#digital) exposes actual I/Q sample groups at the cursor. An eight-lane SystemVerilog module interpolates signed 16-bit samples with eight fractional delay bits and a 19-bit accumulator.

The 39 bilingual views include interactive calculations and six views based on saved validation records. The project menu lists 30 simulations and one empty template for importing a steel acquisition.

## Run locally

Open [docs/index.html](docs/index.html) from the source tree for the current version. To reproduce version 1.0.0, extract the [offline archive](https://github.com/7w0nder5/018-echoloom/releases/download/v1.0.0/EchoLoom-1.0.0-offline.zip) and open EchoLoom.html in Microsoft Edge. Neither version needs a server or an account. The CLI requires Node.js 22 or newer.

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

[Reverse-time migration](https://7w0nder5.github.io/018-echoloom/?lang=en#refraction/migration) compares backpropagation with delay-and-sum after subtracting the same intact baseline from the simulated echoes. [Waveform fitting](https://7w0nder5.github.io/018-echoloom/?lang=en#refraction/inverse) evaluates 1,485 circular inclusion models on a coarser mesh. The fit uses 30 pairs. Excluding their reciprocals leaves 14 test pairs from a separate transmitter.

The [results](docs/results.md) include a continuous five-hour ray study and a paired detection benchmark with 3,000 calibration frames and 18,000 independent holdout scenes. The [validation guide](docs/validation.md) provides the reproduction commands. [Hardware checks](docs/hardware.md) cover 4,096 frames, reduced-width formal checks and synthesis.

The default model assumes longitudinal waves, a flat interface and linear point scattering. The scalar finite-difference solvers omit elastic mode conversion. No board-level acquisition or industrial acceptance qualification has been performed. Use for research and education.


---

[Project index](https://github.com/7w0nder5)　·　[CI runs](https://github.com/7w0nder5/018-echoloom/actions)
