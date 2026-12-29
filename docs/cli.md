# 命令行手册

Node.js 22 或更高版本。无需安装 npm 依赖。从仓库根目录或解压后的离线包根目录运行。输出到终端的结果为 JSON，帮助文本除外。会创建文件的 CLI 命令使用独占写入，不覆盖已有输出。父目录需要已存在。失败时检查标准错误和非零退出码。

## 输入

- PROJECT 接受内置工程编号或完整的 .json 文件路径。
- SOURCE 还接受 .eloom 文件路径。直接传入 PROJECT 会重新生成仿真帧。
- 所有位置单位为 mm，时间为 μs，频率为 MHz，阵元编号从 0 开始。
- CSV 和二进制布局见[格式说明](formats.md)。

## 钢件阵元留出

```sh
node cli.mjs steel-check
node cli.mjs steel-check outer tracked
node cli.mjs steel-check center broad
```

命令直接读取[派生到时](../src/steel-peaks.mjs)，不需要下载原始文件。第一个选项指定训练阵元，接受 `outer`、`center`、`even`、`odd`。第二个接受 `broad` 或 `tracked`。默认使用 `outer broad`。输出给出阵元编号、训练和验证对数、弃用对数及各模型参数。每行的 `train.residualNs` 和 `held.residualNs` 按本组发射阵元优先、接收阵元次之排序，单位 ns。切换窗口的影响见[钢件复算说明](formats.md)。

## 从工程到波形

```sh
node cli.mjs --help
node cli.mjs list
node cli.mjs report refraction
node cli.mjs capture examples/refraction.json triplet.eloom
node cli.mjs trace triplet.eloom 0 19
node cli.mjs rf triplet.eloom triplet.csv
node cli.mjs import refraction triplet.csv replay.eloom
node cli.mjs scan replay.eloom tfm.csv fermat
node cli.mjs scan replay.eloom cf.csv weighted
```

report 在 129 × 113 网格上返回峰位、静默阵元编号、峰位有效覆盖与标记处读数。scan 使用 257 × 225 网格，方法依次可选 fermat、straight、paraxial、weighted、diagonal、cubic。省略方法时默认用 fermat。不同网格的离散峰值可能不完全相同。

## 诊断与反演

| 命令（均在 node cli.mjs 之后） | 输出 |
|---|---|
| pixel refraction -9 11 | 指定位置的复振幅、相干因子与采样覆盖 |
| rays refraction -9 11 | 各阵元坐标、单程时间、相对该阵元的界面偏移 |
| align drift 0 17 0.75 | 以已知点为基准，使用 0.75 μs 半窗拟合时偏 |
| speed focus-speed 7 15 | 基准坐标处声速扫描 |
| calibrate timing 9 10 25 | 第 9 号阵元用两个已知深度解速度与偏移 |
| detect refraction 22 1.8 | 中位数以上 22 dB、抑制半径 1.8 mm 的局部峰 |
| sparse budget 5 | 在五次发射限制下比较阵元子集 |
| rank scatter | 中心频率复响应矩阵的奇异值与收敛指标 |
| music twin 2 music.csv | 秩 2 子空间伪谱 |
| jitter stress 0 17 | 窄带时偏试验 |
| fixed digital 0 17 | 八通道定点输入、分组输出和误差 |
| volume refraction 6 echo.ply | 体峰以下 6 dB 的点云和连通域 |
| wave | 默认时域波动方程的实算到时与射线结果 |
| trial 30000000 | 重放长测指定种子的一组输入与五种延迟策略 |
| replay 1500000010 0.12 witness.json | 用留出样本的原始 65 × 57 网格重放六种判定，并另存对应工程 |

某些测量在没有有效峰、无可用通道或缺少旁瓣扇区时返回 null。报告中的定位结果需要结合信号峰值解读。空帧的最大值可能为零，此时坐标只表示数组索引。

## 离线维护

```sh
node tools/examples.mjs
node tools/evidence.mjs
node tools/build.mjs
node --test
node validation/audit.mjs
python tools/package.py dist
```

生成脚本在根目录执行，分别刷新内置工程、嵌入式验证摘要和单文件工作台。审查会核对网页和源代码摘要。改动验证输入后，应重新完成相应计算及浏览器测试。离线发行包具有明确的文件清单及 SHA-256 校验文件。网页无需命令行即可使用。
