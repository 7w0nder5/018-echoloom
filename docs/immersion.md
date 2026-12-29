# 换工件后，哪些参数能沿用？

[在线实测对照](https://7w0nder5.github.io/018-echoloom/#steel) · [English summary](../README.en.md) · [接触钢件](formats.md)

原有钢件实验验证接触检测。这次增加水浸检测，沿用同一套折射求解与复数回波插值。钢中的声速和触发偏移没有直接套到另一种材料或仪器上。下面分开回答两个问题。

## 一、装夹改变后，前壁到时还能预测吗？

在同一套水浸算法里固定水速 1.476 mm/μs。每道波形去均值后取 Hilbert 包络，保留整个采集窗内的最大值时刻，不做亚采样插值。四个记录的采样间隔均为 40 ns。采集起点和阵元间距读取各自的实验配置。每帧都从 0 开始编号。

1. 只用偶数阵元的自发自收通道，拟合到时随阵元编号变化的直线。以水速的一半把截距换成有效高度，把斜率换成每阵元高度差。未知公共延迟被吸收到有效高度中，无法单独得出机械距离。
2. 对第 i、j 个阵元，令 h 为拟合高度，x 为水平位置。镜像模型的到时为 `hypot(h_i + h_j, x_i − x_j) / c`。简单对照使用 `(h_i + h_j) / c`，忽略收发阵元间的横向间距。
3. 仅在两个编号均为奇数且 i ≤ j 的通道上评分。包含自发自收，互易对只算一次。所有跨组通道都排除。这里报告的是预测与包络最强峰的时间差，峰的物理归属没有逐道人工标注。

| 数据 | 拟合对数 | 留出对数 | 忽略间距 RMS / ns | 镜像 RMS / ns |
|---|---:|---:|---:|---:|
| 2019 侧钻孔 | 32 | 528 | 1194.97 | 36.50 |
| 2019 刻槽 | 32 | 528 | 1187.15 | 34.64 |
| 2020 A | 64 | 2080 | 1050.27 | 57.34 |
| 2020 B | 64 | 2080 | 1110.05 | 19.86 |

**直接迁移的检验。** A、B 是作者明确区分的实体试样，均使用 128 阵元、0.3 mm 间距、5 MHz 探头。每件取一帧。每个方向均在同一批 2,080 对目标通道上比较三种做法。第一列完全冻结源工件直线的斜率和截距。第二列只用目标工件 64 个偶数自收通道更新截距。第三列同时更新斜率和截距。目标工件的奇数阵元始终不参与调整。

| 方向 | 原安装参数 RMS / ns | 只更新截距 RMS / ns | 重新估计姿态 RMS / ns |
|---|---:|---:|---:|
| A → B | 843.34 | 437.01 | 19.86 |
| B → A | 843.05 | 440.65 | 57.34 |

即使阵元间距一致，公共平移也无法修正随阵元编号变化的误差。换件时可以先用前壁估计姿态，再用另一组通道检查剩余误差。模型仅描述局部平面，遇到曲面、多次反射或饱和应检查错峰。RMS 可以小于一个采样间隔，不能把它解释成仪器时间分辨率。两帧结果没有覆盖整个工件。前壁实验只比较到时。在[内部成像实验](interior.md)中，A 提供对照，B 使用同一位置的低增益帧确定姿态、高增益帧重建焊缝。

[镜像预测](../src/wall.mjs) · [四条记录](../src/wall-results.mjs) · [双向迁移](../validation/pose-transfer.json)

## 二、钢件以外的内部反射体能聚焦吗？

2019 论文表 I 明确侧钻孔和刻槽为实采，裂纹为有限元，后者排除。原始文件每帧 64 阵元、0.5 mm 间距、2.5 MHz、2,080 道上三角记录，每道 2,000 点。两份配置注释均出现 block D，无法确认两个单独工件。因此这里只记一个水浸铝件组、两条记录，另一个研究复用的同名记录没有重复计数。

两次固定采集延迟 0.595 μs、水速 1.476 mm/μs、铝纵波 6.32 mm/μs、横波 3.13 mm/μs，采用公开基础配置中的材料值，未采用按各件背壁调出的声速。四阶 Butterworth 带通 1–4 MHz，前后向滤波，补零至 4,096 点作 Hilbert 变换。只在前 12 μs 的 64 道自收回波中找前壁，估计倾角和首阵元高度。内部重建独立于第一节的到时比较，使用全部通道。

以首阵元投影为横坐标原点，前壁为深度零点。在 x = 0–90 mm、z = 5–35 mm 的固定范围内按 0.25 mm 采样。每幅图 43,681 个点，只有全孔径都在采集窗内才能参与。以复数解析信号的相干和取模，非对角通道按互易性赋双倍权重。所有图像均先取全域网格峰，再按论文表 I 的名义中心 (46, 20) mm 评分。目标坐标没有传入 [Node 成像程序](../validation/immersion.mjs)。

| 记录 | 声路 | 峰 x / mm | 峰 z / mm | 离名义中心 / mm |
|---|---|---:|---:|---:|
| 侧钻孔 | L-L 直线 | 56.50 | 31.75 | 15.76 |
| 侧钻孔 | L-L 折射 | 45.50 | 20.00 | 0.50 |
| 侧钻孔 | T-T 折射 | 46.00 | 19.75 | 0.25 |
| 刻槽 | L-L 直线 | 55.75 | 30.50 | 14.33 |
| 刻槽 | L-L 折射 | 44.75 | 18.75 | 1.77 |
| 刻槽 | T-T 折射 | 24.50 | 19.50 | 21.51 |

L、T 分别指铝中的纵波和横波。对于刻槽，横波最强峰远离目标。按最大幅值定位可能选中其他反射，不能只报命中的视图。名义中心存在取整，槽有有限尺寸，峰位到中心的距离不等于仪器精度。全域搜索仍是对已公开案例的回顾性分析。

[成像与姿态拟合](../src/immersion.mjs) · [六组峰位和数据摘要](../src/immersion-results.mjs) · [合成反例](../tests/immersion.test.mjs)

## 原始文件与使用条件 / Data and terms

University of Bristol, Paul Wilcox, Anthony Croxford, Jie Zhang, Rhodri Bevan and Nicolas Budyn. Contains information licensed under the [Non-Commercial Government Licence v2.0](https://www.nationalarchives.gov.uk/doc/non-commercial-government-licence/version/2/). The source data and information derived from them are for non-commercial use only. No raw traces are redistributed. These calculations are independent of the authors' published results.

- [2019 data](https://doi.org/10.5523/bris.2plergoban2sh2dhqy1q122e1d) · [Budyn et al., Table I](https://doi.org/10.1109/TUFFC.2019.2909988) · [acquisition notes](https://data.bris.ac.uk/datasets/2plergoban2sh2dhqy1q122e1d/readme.html)
  - [sdh_61.mat](https://data.bris.ac.uk/datasets/2plergoban2sh2dhqy1q122e1d/timetraces/sdh_61.mat) · [notch_61.mat](https://data.bris.ac.uk/datasets/2plergoban2sh2dhqy1q122e1d/timetraces/notch_61.mat)
  - [base configuration](https://data.bris.ac.uk/datasets/2plergoban2sh2dhqy1q122e1d/sdh_61.arim/conf.yaml) · [hole metadata](https://data.bris.ac.uk/datasets/2plergoban2sh2dhqy1q122e1d/sdh_61.arim/conf.d/05_alu_w_one_sdh.yaml) · [notch metadata](https://data.bris.ac.uk/datasets/2plergoban2sh2dhqy1q122e1d/notch_61.arim/conf.d/05_alu_w_notch.yaml)
- [2020 data](https://doi.org/10.5523/bris.1c46xjhyp8dz221zsfg622y8r9) · [Bevan et al.](https://doi.org/10.1109/TUFFC.2020.3004982) · [sample IDs and positions](https://data.bris.ac.uk/datasets/1c46xjhyp8dz221zsfg622y8r9/readme.txt)
  - [A, y = 21.5 mm](https://data.bris.ac.uk/datasets/1c46xjhyp8dz221zsfg622y8r9/Ultra_A/dataset_y1720.mfmc) · [B, y = −57 mm](https://data.bris.ac.uk/datasets/1c46xjhyp8dz221zsfg622y8r9/Ultra_B/dataset_y-4560.mfmc)

## 复算 / Replay

Save the four files above in one directory, keeping the published filenames. Only frame 0 is used for each MFMC file. For B, the first 35,041,840 bytes contain all channel laws and the entire first compressed frame. The B digest covers this prefix only. Reads outside that range fail. The other three digests cover complete files. Alternatively, obtain B's prefix directly in the data directory.

```sh
curl -fL --range 0-35041839 --max-filesize 35041840 -o dataset_y-4560.mfmc.prefix https://data.bris.ac.uk/datasets/1c46xjhyp8dz221zsfg622y8r9/Ultra_B/dataset_y-4560.mfmc
```

Run from the repository or extracted archive. Replace `DATA_DIRECTORY` with the local directory. Tested with Node 24, Python 3.12, NumPy 2.5.5, SciPy 1.18.1 and h5py 3.16.0. Only the last three commands need raw files. The MAT reconstruction uses NumPy and SciPy. The MFMC checks additionally need h5py.

```sh
node --test tests/immersion.test.mjs
node validation/audit.mjs
python -B validation/immersion.py DATA_DIRECTORY
python -B validation/wall.py DATA_DIRECTORY
python -B validation/pose-transfer.py DATA_DIRECTORY
```

[Immersion](../validation/immersion.py) checks all six peak amplitudes in double precision using horizontal slowness bisection for refraction and a fully expanded reciprocal matrix. The maximum difference was below 9 × 10⁻¹² in amplitude. This checks individual pixels, not the entire search. [Wall timing](../validation/wall.py) compares Node with an independent time-domain fit. [Pose transfer](../validation/pose-transfer.py) tests A → B and B → A with a frozen pose, an intercept update and a two-parameter local fit. Only the first case transfers the entire installation geometry unchanged. The measurements test front-wall timing. For internal imaging see the aluminium results above and the [stainless and ferritic steel experiment](interior.md).
