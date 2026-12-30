# 水浸钢件的五个截面与焊缝峰位

[中文交互页](https://7w0nder5.github.io/018-echoloom/#steel) · [English replay](https://7w0nder5.github.io/018-echoloom/?lang=en#steel) · [Results in English](#reading-the-results) · [获取原始文件及复算](#replay)

选焊件 B 的 b 截面，深度容差保持 ±2 mm。上方反射的峰深为 19.75 mm。下方 30.00 mm 处还有一个峰，幅值比主峰低 **12.82 dB**。相对主峰下限从 −12 调到 −18 dB 后，多保留了这个峰和另外三个峰。查看对照区时，无论怎样调相对阈值，最强峰都会留下来。

## 三组工件的位置依据

| 工件与测量 | 独立的位置依据 | 纵波折射主峰 (x, z) / mm | 可以报告的结果 |
|---|---|---|---|
| 铝件 D 侧钻孔 | 名义中心 (46, 20) | (45.50, 20.00) | 二维距离 0.50 mm |
| 铝件 D 刻槽 | 名义中心 (46, 20) | (44.75, 18.75) | 二维距离 1.77 mm |
| 焊件 B 的 a 裂纹 | 设计质心深度 25.5 mm | (59.25, 23.75) | 深度差 −1.75 mm |
| 焊件 B 的 b 两条夹渣 | 设计质心深度 20 和 30 mm | (58.25, 19.75) | 上部 −0.25 mm，次峰 (59.50, 30.00) 与下部设计深度相同 |
| 焊件 B 的 c 裂纹 | 设计质心深度 20 mm | (58.50, 19.25) | 深度差 −0.75 mm |
| 不锈钢 A 作者指定的对照截面 | 无内部靶标 | (45.50, 5.00) | 最强峰在搜索区上边缘 |
| 不锈钢 A 应力腐蚀裂纹截面 | 无此截面配准后的质心标注 | (70.25, 20.75) | 峰值高于对照截面 21.68 dB |

D 的两份配置均提到 block D，合并为一组。[2019 论文表 I](https://doi.org/10.1109/TUFFC.2019.2909988)的孔和槽为实测，排除其中的仿真裂纹。[铝件复算](immersion.md)和本页钢件调用同一个[直线与折射成像函数](../src/immersion.mjs)。声速、触发延迟和姿态按各实验确定。

B 是一件铁素体钢焊件。[2020 论文](https://doi.org/10.1109/TUFFC.2020.3004982)图 8 和表 VI 的 E 列给出设计深度。按[原始数据说明](https://data.bris.ac.uk/datasets/1c46xjhyp8dz221zsfg622y8r9/readme.txt)选图 13 的三个截面。峰值对应反射最强处，可以来自端点、表面、旁瓣或其他声路。原文报告的阈值区域质心与这里的局部峰采用不同算法。没有把原文的重建结果当作实测真值。

A 的对照截面用于原论文的噪声估计。原作者对显微切片、CT 和超声做了近似配准，公开资料没有给出本次超声截面逐点对应的质心坐标。图 4 的 x = 65 mm 是试样中心线，不能代替裂纹位置。两个截面的峰值比也不能解释为信噪比或检出率。

## 改变峰值下限与容差

先在完整网格上提取峰，再读入设计深度。每个像素与 x、z 各 ±1.5 mm 的矩形邻域比较，网格边沿截断，同值按行优先保留局部首点。相对本幅最大幅值按 20 log₁₀ 计算 dB。每个设计深度最多取容差内的一个最强峰，窗口必须互不相交。所有其余保留峰均列为额外峰，物理归属未知。

下表是 B 三个截面的合计。每格依次给出匹配深度数 / 未匹配深度数 / 额外峰数。直线、折射使用相同通道和网格。

| 容差 | 下限 | 直线声路 | 折射声路 |
|---|---|---|---|
| ±2 mm | −6 dB | 1 / 3 / 11 | 3 / 1 / 1 |
| ±2 mm | −12 dB | 1 / 3 / 45 | 3 / 1 / 5 |
| ±2 mm | −18 dB | 3 / 1 / 101 | 4 / 0 / 15 |

下限固定为 −18 dB，把容差从 ±2 收窄到 ±1、±0.5 mm，折射图可匹配的深度从 4 个降到 3、2 个。容差是用于观察结果敏感性的参数，不能充当仪器精度或验收标准。仅按深度匹配也可能恰好命中无关回波。三个截面共享工件，未进行盲测或全焊缝扫查，不能估算检出概率。

## 从原始通道到局部峰

1. 按文件名整数乘 0.0125 mm 读取 y。A 的 y 为 −2.5、21.5 mm，取第 0 帧，探头位置 x = 55 mm。B 的 y 为 −57、−133.5、−201 mm，在 x = 400 × 0.0125 = 5 mm 处取第 10 帧定位前壁，第 11 帧重建内部，均从 0 计数。逐帧核对 `PROBE_POSITION`，解析发射与接收的 HDF5 引用，再核对全部 16,384 对阵元。
2. 128 阵元，间距 0.3 mm，中心频率 5 MHz，每道 3,000 点，25 MS/s。A 和 B 采用原论文表 I、IV 的水速 1.485、1.473 mm/μs，纵波声速 5.833、5.877 mm/μs，设备延迟 0.580、0.425 μs。采集起点分别为 55.4、51.92 μs。B 的采集期间水速随温度变化，本次固定表值。B 的高增益帧含接近满量程的强回波，不跨工件比较绝对幅值。
3. 低增益前壁与内部信号分别处理。先对内部互易通道取均值，保留含对角线的 8,256 道。四阶 Butterworth 带通 2–8 MHz，前后向滤波，补到 4,096 点取 Hilbert 解析信号。由前壁 128 道自收包络峰拟合单一平面的高度、倾角。焊件实际表面有起伏，局部平面会引入几何误差。
4. 首阵元投影为局部 x 原点，前壁为 z 零点。A 取 x = 45–75、z = 5–26 mm，B 取 x = 35–86、z = 5–35 mm。步长 0.25 mm，每幅分别为 10,285、24,805 像素。范围覆盖公开成像区的内部，并避开壁面。每像素对复数波形线性插值，互易项加倍，相干叠加后取模。所有像素要求完整孔径，未按设计深度裁剪或选峰。
5. 用独立的水平慢度二分法复算折射到时，展开完整互易矩阵，逐个核对入档峰值幅度。复核覆盖保留峰，未独立重算全部像素。网页默认逐点显示，保留原空间网格。可切换到每 2 × 2 网格取最大值的预览，两者均按 0.25 dB 量化，截断于 −48 dB。页面十字线和评分取自量化前的完整峰表。b 截面的 30.00 mm 峰低于主峰 12.819199 dB，显示时读作 12.75 dB。把门限设置为 −12.8 dB 时，这个峰不入表。放宽到 −12.82 dB 后入表。

[采集校验](../validation/interior.py) · [网格重建](../validation/interior.mjs) · [局部峰与评分](../src/interior.mjs) · [参考深度与交互](../web/interior.mjs) · [峰表和预览](../validation/interior.json)

## Upper edge

在 [B · b 截面](https://7w0nder5.github.io/018-echoloom/#steel)保留同一份前壁、内部回波、探头姿态和介质参数，把 z 起点从 5.00 改成 3.50 mm。其他成像边界不变，步长仍为 0.25 mm。折射声路对 205 × 127 个点完整重算，检查所有通道均覆盖。重叠区域的 24,805 个双精度浮点数逐字节一致，归一化基准保持为 (58.25, 19.75) mm 的主峰。

固定下限 −18 dB，前后各保留五个峰。主峰和 (59.50, 30.00) mm 处的峰都没变，原来在 z = 5.00 mm 的三个点都不再满足局部最大值条件。新表额外收录 (35.00, 3.50)、(49.50, 3.50)、(53.75, 4.50) mm。取两图上部 x = 35–61 mm 的区间并排显示，虚线标出原始上沿。两处新峰仍然触及上边缘。这个试验只能说明峰表对成像范围敏感，不能区分各峰对应的物理来源。

The extended grid shares the original amplitude reference. All 24,805 overlapping samples are byte-identical. At −18 dB, both grids retain five peaks. Three peaks at the old upper boundary drop out and three new ones enter. The independent check replays every retained peak on both grids.

## Reading the results

The two aluminium measurements share the block D label. Their longitudinal peaks lie 0.50 and 1.77 mm from the nominal (46, 20) mm centres. The independent ferritic weld B has three measured sections. Its strongest refracted peaks sit at 23.75, 19.75 and 19.25 mm. Compare these with **design depths only** in Table VI, column E of [Bevan et al.](https://research-information.bris.ac.uk/ws/files/241406218/post_acceptance_version.pdf). Treat both slag lines in b separately. The second peak lies at 30.00 mm and is 12.82 dB below the first. The table above counts matched depths, missed depths and unassigned peaks. At ±2 mm, changing the cutoff from −12 to −18 dB finds one additional depth and adds ten unassigned peaks. At −18 dB only two depths match within ±0.5 mm. A peak can come from an edge or clutter. Neither an assigned peak nor an unassigned one establishes a defect classification.

Stainless A provides the authors’ reference and stress corrosion crack sections. Their peak ratio is 21.68 dB, with the control maximum on the grid boundary. Micrographs and CT images were approximately registered in the paper. No centroid label was available for this exact slice. We exclude A from position scoring.

Each reconstruction uses 128 × 128 measured waveforms. A uses frame 0. B uses lower gain frame 10 for the wall and higher gain frame 11 at the same scan position for the interior. We average reciprocal signals, filter at 2–8 MHz, form analytic signals and sum interpolated complex samples over the entire aperture. Probe pose comes from front-wall arrivals. The planar approximation and fixed water speed limit accuracy on B. The same focusing code runs on both metals with experiment-specific material properties. Reference coordinates enter only after peak extraction. All windows extend 1.5 mm in each direction. Each disjoint depth interval receives at most one peak. The data support a retrospective comparison on selected sections. They do not estimate field detection probabilities.

## Replay

University of Bristol, Paul Wilcox, Anthony Croxford, Jie Zhang, Rhodri Bevan and Nicolas Budyn. Contains information licensed under the [Non-Commercial Government Licence v2.0](https://www.nationalarchives.gov.uk/doc/non-commercial-government-licence/version/2/). The data and derived information are for non-commercial use only. These independent calculations include no raw waveforms in the repository.

- [2019 aluminium data](https://doi.org/10.5523/bris.2plergoban2sh2dhqy1q122e1d) · [MAT files and separate replay](immersion.md)
- [2020 stainless steel and weld data](https://doi.org/10.5523/bris.1c46xjhyp8dz221zsfg622y8r9) · [Positions and gain settings](https://data.bris.ac.uk/datasets/1c46xjhyp8dz221zsfg622y8r9/readme.txt) · [File names, byte ranges and SHA-256](../validation/interior-files.json)

No raw data is needed for the peak tests, offline page or archive audit. Use Node 22 or 24. For raw replay we used Node 24, Python 3.12, NumPy 2.5.3, SciPy 1.18.1 and h5py 3.16.0.

```sh
node --test tests/interior.test.mjs tests/display.test.mjs
node validation/audit.mjs
python -B validation/interior.py --commands
```

The last command **prints** download commands without accessing the network. After checking the licence, run the printed commands in an empty data directory using curl with byte range support. On Windows use `curl.exe`. Keep the two complete A files and three byte ranges per B file in one directory. Complete B files with original names also work. Only the listed bytes are authenticated and exposed to h5py. A server ignoring ranges will exceed the stated size. Do not rename a partial response as a complete file.

Run from the repository or extracted archive, replacing `DATA_DIRECTORY` with that directory.

```sh
python -B validation/interior.py DATA_DIRECTORY
```

This verifies the acquisitions, rebuilds both images per section, checks every retained peak against a separate full-matrix sum and compares the saved source digests, peak tables and previews. To write a separate result add `--write NEW_FILE.json` with an unused path.
