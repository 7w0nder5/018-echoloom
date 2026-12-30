# EchoLoom · 超声阵列成像实验台

在[水浸三孔仿真](https://7w0nder5.github.io/018-echoloom/#refraction)上比较两种声路。点开[钢件实测](https://7w0nder5.github.io/018-echoloom/#steel)，用布里斯托大学公开的焊缝截面核对峰位。网页支持中英文，所有图和读数都能离线查看。

[打开在线实验台](https://7w0nder5.github.io/018-echoloom/)　·　[下载当前源码与离线页](https://github.com/7w0nder5/018-echoloom/archive/refs/heads/main.zip)　·　[中文手册](docs/manual.md)　·　[English](README.en.md)

默认的水浸三孔算例里，用直线传播时间重建，最强峰出现在 (7, 25.5) mm。那里没有设置反射体。对同一份 20 × 20 通道回波逐阵元做折射校正，最强峰移到 (2, 18) mm，与预设位置重合。左侧反射点的聚焦幅值也从 0.0186 恢复到 0.6250。

[![水浸三孔的直线与折射全聚焦对照](docs/overview.png)](https://7w0nder5.github.io/018-echoloom/#refraction)

**[复算仿真](tests/sound-speed.test.mjs)** · `node --test tests/sound-speed.test.mjs`

固定同一帧 20×20 通道回波，只把重建所用的下层声速改动 ±5%。观察最强峰的深度从 18 mm 移到 17 或 19 mm。

点击任一幅图移动游标。两幅图共享色标，下面的剖面和声路随游标更新。在右侧打开「工程标记」就能看到仿真输入的三个位置。

在[网页版](https://7w0nder5.github.io/018-echoloom/)，按 `/` 或点放大镜，用中文、英文或编号查找。用方向键选择，按 `Enter` 打开。切换视图会保留当前数据，内置示例会另开标签页。

## 把游标读数和峰位分开复算

在项目根目录运行 `node cli.mjs pixel refraction -9 11`，检查固定位置的响应。再运行 `node cli.mjs report refraction` 核对整幅图的峰位。比较两个结果前，先确认网格间距和取样坐标。

[水浸工程](examples/refraction.json) · [折射声路](src/ray.mjs) · [图像重建](src/image.mjs) · [验证记录](docs/results.md)

## 从回波到图像

EchoLoom 面向电子科学与技术、阵列信号处理和无损检测教学。工作台有 **39 个中英文视图**，提供 30 个仿真工程和 1 个钢件实测导入模板。可直接使用浏览器，也可以在命令行批量重建。

| 实验 | 从这里开始 | 读数 |
|---|---|---|
| 反射峰偏移 | [钢件实测](https://7w0nder5.github.io/018-echoloom/#steel) · [双深度标定](https://7w0nder5.github.io/018-echoloom/#timing) | 峰位、材料声速、触发偏移 |
| 横向分辨率 | [双峰分辨](https://7w0nder5.github.io/018-echoloom/#pair) · [MUSIC](https://7w0nder5.github.io/018-echoloom/#twin) | 峰间谷深、信号秩、伪谱 |
| 异常通道定位 | [失效阵元](https://7w0nder5.github.io/018-echoloom/#dropout) · [时偏校正](https://7w0nder5.github.io/018-echoloom/#drift) | 收发能量、门内到时残差、校正后图像 |
| 稀疏发射 | [稀疏发射](https://7w0nder5.github.io/018-echoloom/#budget) · [阵元间距](https://7w0nder5.github.io/018-echoloom/#grating) | 旁瓣与栅瓣、选中的发射阵元 |
| 三维机械扫查 | [正交切片](https://7w0nder5.github.io/018-echoloom/#refraction/slice) · [回波点云](https://7w0nder5.github.io/018-echoloom/#refraction/cloud) | 三维机械扫查仿真、深度门、连通域和 PLY 导出 |
| 定点量化误差 | [定点流水线](https://7w0nder5.github.io/018-echoloom/#digital) · [RTL 验证](docs/hardware.md) | 分数延迟、输入削顶、累加饱和和逐批向量 |

[三维扫查](docs/methods.md)把默认三孔算例每层的 386,100 次通道贡献按几何偏移分组，只计算 8,500 组延时地址。保留各测站独立回波，支持坏列和非整数阵元间距。用 `node --test tests/volume.test.mjs` 复核插值和采集边界。

## 焊件 B 在 30 mm 处的反射

[打开实测页](https://7w0nder5.github.io/018-echoloom/#steel)，找到焊件 B 的 b 截面，保持容差 ±2 mm。把相对主峰下限从 −12 调到 −18 dB。深度 **30.00 mm** 的峰比 19.75 mm 处低 12.82 dB，放宽下限才会被保留，同时多出 3 个无法归属的峰。

三个截面来自同一块铁素体钢焊件。按论文给出的四处设计深度，折射成像从 **匹配 3 处、漏 1 处、多 5 峰** 变为 **匹配 4 处、漏 0 处、多 15 峰**。深度接近不足以判定缺陷。铝件 D 单独报告二维中心偏差。不锈钢 A 用作裂纹区和对照区的幅值比较。[五个钢件截面的波形来源、许可和复算](docs/interior.md) · [峰值筛选与计数测试](tests/interior.test.mjs)

点峰表里的序号，折射图的十字线跟着移动。三个未配对的峰都落在深度 5 mm 的上边缘。把图往上多算六行后，原图 24,805 个网格点的幅值逐字节相同，最上面那三个点却都失去了局部最大值的位置。对照图和五个截面的原网格显示数据随网页打包。详见[上边界复算](docs/interior.md#upper-edge)。

## 换件前后的前壁到时

[打开实测对照](https://7w0nder5.github.io/018-echoloom/#steel)并滚到下方。用布里斯托大学公开试样 A 的安装参数预测试样 B，2,080 对留出通道的前壁到时 RMS 为 **843.34 ns**。只调截距后为 437.01 ns。用 B 的偶数阵元重新估计高度和倾角后为 **19.86 ns**。反向换件从 843.05 降至 57.34 ns。两次都固定水速、取峰方法和镜像声路，评估只用奇数阵元。这项试验量化了重新估计姿态的影响，不能据此给出内部缺陷检出率。

在水浸铝件上，64 阵元采集了 2,080 道半矩阵回波。固定纵波声速，在 43,681 个网格点中找最强峰。使用折射声路后，侧钻孔和刻槽的峰位距名义中心分别为 **0.50 和 1.77 mm**，直线声路为 15.76 和 14.33 mm。改用横波时，刻槽最强峰偏出 21.51 mm。两条记录按同一组处理。[数据、许可和完整复算步骤](docs/immersion.md) · [算法回归](tests/immersion.test.mjs)

## 接触钢件与合成夹杂

[公开的钢件实验](https://github.com/ultrasunix/total-focusing-method-2d-python-example/tree/a025fa204eba3687c14a6ee8352a1959435882f3)由布里斯托大学 Xiaoyu Sun 提供。18 阵元、324 道实测波形在 0.1 mm 网格重建后的峰值深度为 **24.9 mm**。局部插值为 24.928 mm，距 25 mm 名义孔深约 0.072 mm。这是单份数据上的峰位差，不能据此确定仪器精度。[获取和复算原始数据](docs/formats.md)

**[钢件标定与留出阵元](https://7w0nder5.github.io/018-echoloom/#steel)** 固定名义孔深 25 mm，用外侧 8 阵元的 64 对实测到时拟合横坐标、声速和公共时零。宽门下，训练 RMS 从 284.18 降至 259.84 ns，中央 10 阵元的 100 对留出 RMS 却从 57.23 升至 207.71 ns。换用名义声路附近的窄门，只改变 3 个训练峰，拟合声速就从搜索下界移到上界。运行 `node cli.mjs steel-check` 对照[逐道残差和取峰条件](docs/formats.md)。这是同一记录内的到时外推，名义深度已知。

在另一组独立的 C++ 波动方程实验中，模型包含一个半径 0.8 mm 的低声速圆形夹杂。去除完好基线后，全聚焦和逆时偏移的最强峰均偏离圆心超过 1 mm。打开[夹杂反演](https://7w0nder5.github.io/018-echoloom/#refraction/inverse)，查看按完整波形拟合的 1,485 组模型，以及未参与参数选择的发射通道误差。

| [钢件复核](https://7w0nder5.github.io/018-echoloom/#steel) | [逆时偏移](https://7w0nder5.github.io/018-echoloom/#refraction/migration) |
|---|---|
| [![钢件实测](docs/steel.png)](docs/steel.png) | [![两种成像方法的峰位偏差](docs/migration.png)](docs/migration.png) |

## 门限对检出的影响

打开[留出实验](https://7w0nder5.github.io/018-echoloom/#refraction/blind)中的种子 1500000010，反射幅度选 0.12。线性与三次插值的最强峰离目标都约 0.35 mm，前者低于自己的空帧门限，后者刚刚超过。点击「载入插值对照」直接比较。18,000 组同幅度样本中，线性法正确定位 11,658 次，三次法 11,914 次。这是特定参数与门限下的配对实验。

在[六档门限](docs/results.md)下，三次插值对这种弱反射体的正确定位数均高于线性插值。其中三档的空帧误报数也更高。比较方法时请同时看这两个指标。

## 运行与复查

单独保存 [docs/index.html](docs/index.html) 即可离线运行最新版。历史版本可下载 [v1.0.0 离线包](https://github.com/7w0nder5/018-echoloom/releases/download/v1.0.0/EchoLoom-1.0.0-offline.zip)，解压后用 Microsoft Edge 打开 `EchoLoom.html`。源码目录直接打开 [docs/index.html](docs/index.html)。网页在本地运行，无需服务器或账号。刷新前请导出工程和采集数据。

Node.js 22 及以上版本可使用以下命令，无需安装 npm 包。

```sh
node cli.mjs report refraction
node cli.mjs capture refraction triplet.eloom
node cli.mjs scan triplet.eloom focused.csv fermat
node cli.mjs volume refraction 6 echoes.ply
node --test
node validation/audit.mjs
```

[命令行手册](docs/cli.md) · [算法与假设](docs/methods.md) · [验证步骤](docs/validation.md) · [完整结果](docs/results.md) · [三平台 CI](https://github.com/7w0nder5/018-echoloom/actions)

五小时主测比较两套独立折射算法，逐分钟保存见证样本。另用 3,000 份空帧标定门限，在 18,000 组独立场景上比较六种检出方法。SciPy 复算 21,070 个像素与 10 组奇异值。硬件验证覆盖 4,096 帧逐项对照、缩小参数下的形式证明和默认参数综合。

**使用边界**　主成像模型采用平面分层、单次散射和纵波传播。三维页面使用合成机械扫查。独立压力波求解器省略弹性模式转换。项目尚未经过目标 FPGA 上板、完整探头标定或工业验收验证，仅用于教学、研究与算法复查。


---

[全部项目](https://github.com/7w0nder5)　·　[持续集成](https://github.com/7w0nder5/018-echoloom/actions)
