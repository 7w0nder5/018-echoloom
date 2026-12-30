# 验证与复现

[返回项目](../README.md) · [算法](methods.md) · [实测来源与转换](formats.md) · [两试样五截面复算](interior.md) · [硬件验证](hardware.md)

正式结果见[计算记录汇总](results.md)。下列命令均在仓库根目录运行。命令行使用 Node.js 22 或更新版本。重算单独放在新的输出目录，避免改写发行证据。

## 一分钟内可做的检查

```sh
node --test
node --test tests/interior.test.mjs
node validation/audit.mjs
node cli.mjs trial 30000000
node cli.mjs report refraction
node cli.mjs wave
```

快速审查检查原始配置、源码 SHA-256、分钟记录与累计量、最差样本、直方图、留出数据的见证样本、硬件和独立计算记录，并核对浏览器测过的网页。它不会重做五小时计算或启动外部仿真器。CI 在三个系统上运行测试、重建、证据审查和离线打包。完整 RTL 和 Edge 验证由单独的本地脚本承担。

## A　折射主测

```sh
node validation/soak.mjs run-five-hours 18001 30000000
```

[程序](../validation/soak.mjs)使用单调计时，另记 UTC 与进程 CPU。每满一分钟追加一条记录。每个种子产生一个长度 16 的线阵和一个反射点。上层厚度均匀取 1–25 mm，深度 2–50 mm，横坐标 −24 至 24 mm。速度范围为 1.4–3.0 和 3.1–6.5 mm/μs。间距范围 0.25–1.2 mm，频率 2–10 MHz，每周期 3 至 12 个样点。范围用于压力测试，不表达真实材料的先验分布。

每条路径分别求界面交点和水平慢度。后者使用单独的 55 轮二分。每批强制检查传播时间差小于 10⁻⁹ μs，切向慢度差小于 10⁻¹⁰ μs/mm，费马时间超过直线时间的量小于 10⁻¹⁰ μs。失败写入 failure.json 并终止。五个模型使用相同目标坐标与输入。归一化双程幅度是 16 个单程相量均值的模平方，解析合并了全部有序收发对。程序没有为每对另做一次完整波形仿真。

一分钟见证样本由起始种子加累计样本数减一确定。重新计时后吞吐量和终止种子会受机器影响。固定种子得到的数值才是逐例比较的依据。

## B　独立留出实验

```sh
node validation/blind.mjs run-holdout 180
node validation/operating.mjs run-curves
```

每种方法单独使用 3,000 份空帧，取全图最大值的第 99 百分位作为门限。标定种子从 1400000000 开始，留出种子从 1500000000 开始。每组重新设置上层厚度、目标坐标、时偏标准差与噪声。每个留出种子配对使用五档反射幅度，保留相同背景噪声、时偏与成像网格。空帧把同一个点的幅度置零，确保随机序列和采集长度可比。

固定 12 阵元、0.75 mm 间距、5 MHz 载频、24 MHz 采样，网格 65 × 57。各方法为直线近似、折射 TFM、相干权重、仅对角、三次插值和试件声速高估 2%。空帧中超门限计误报。有反射体时，峰值未超过门限计漏检，超过但离真值超过 1 mm 计定位错误，其余计正确定位。置信区间按每档独立种子的二项 Wilson 区间计算，跨方法为同一样本上的配对比较。该试验不代表工程验收概率。

第二条命令使用三个工作线程完整重放 93,000 份采集。采集与重建程序相同，计数另行实现。它读取仓库中的首次实验记录，核对 99% 分位下全部门限、检出计数和配对列联表，另外记录 90%、95%、97.5%、99.5%、99.9% 五档分位的结果。新增档位是事后敏感性分析，共用同一批场景。各方法即使采用相同训练分位，留出空帧的误报率仍会不同。

## C　独立 SciPy 复算与钢件回放

```sh
python validation/reference.py reference-local.json
```

需要 NumPy 与 SciPy。脚本调用 JavaScript 产生相同的复采集信号。Python 用 Brent 法求快层角度的正弦，用 NumPy 在真实时间轴重采样，按通道累加复数，再用 SciPy 的 SVD 复算奇异值。10 个工程均采用 49 × 43 网格。这一检查独立覆盖了成像与分解，输入波形仍来自同一前向模型。公开 18 阵元钢件实测的来源、哈希和转换命令见[数据格式](formats.md)。

## D　双层波动方程、逆时偏移与圆形夹杂拟合

单程压力峰检查见[二维声波说明](wave.md)。另一组全波形计算需要 C++17 编译器和 Python。示例为 POSIX 终端，在 Windows 可将可执行文件名加 .exe 后缀并使用对应的当前目录写法。

```sh
g++ -O3 -std=c++17 validation/migration.cpp -o migration
g++ -O3 -std=c++17 validation/invert.cpp -o invert
./migration 10 coarse.csv
./migration 20 fine.csv
node validation/migrate.mjs migration-local.mjs coarse.csv fine.csv
python validation/inversion.py ./invert fine.csv inversion-local
```

migration 输出 RF CSV 以及同名追加 .rtm 的相关场。参数 10 和 20 表示每毫米的网格数。屏幕上的 RTM 与 TFM 预览对各自峰值归一化，整分贝截断至 −60 dB。表中的幅值和坐标来自未经预览压缩的结果。每一档网格的原始文件哈希均保存在 [migration.mjs](../src/migration.mjs)。

夹杂搜索只输入细网格差波形。粗网格共模拟 3 次完好背景发射和 1,485 × 3 次带夹杂发射。各组误差写入 [grid.csv](../validation/inverse/grid.csv)。完整运行耗时较长，可用下列命令先做同网格闭合试验。索引 607 对应真实参数，608 改变声速比，结束索引不含在内。

```sh
./invert coarse.csv check.csv 607 609
```

## E　浏览器与离线发行

```sh
python validation/browser.py edge-check
python tools/package.py release-local
```

浏览器脚本使用 Windows 上的 Playwright Python 包与已安装的 Microsoft Edge，指定 msedge.exe，创建隔离的临时上下文并关闭网络。它遍历中英文桌面与窄屏的 39 个视图，检查全部 31 个内置工程、控制项、错误回退、文件往返及图表下载。钢件页另检查五种宽度、−12.8 与 −12.82 dB 下的选峰区别、长峰表选中位置、原网格与预览切换、放大图和导出的 1,600 像素宽 PNG。下载的临时数据只在本地验证目录内保留。发布清单仅包含截图和浏览器结果摘要。

归档脚本读取 [distribution.txt](../tools/distribution.txt)，统一文本换行符，拒绝未列出的源码与多余文件，并检查 Markdown 相对链接。它在临时目录解压后重建网页、对比字节并生成内部清单与外部 SHA-256。Windows 可用 Get-FileHash 校验压缩包。
