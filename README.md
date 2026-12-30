# EchoLoom · 超声阵列成像实验台

EchoLoom 用超声阵列记录的回波重建试件截面。[水浸三孔仿真](https://7w0nder5.github.io/018-echoloom/#refraction)可以直接比较两种声路的成像结果。[钢件实测](https://7w0nder5.github.io/018-echoloom/#steel)用布里斯托大学公开的焊缝回波核对峰位。网页支持中英文，图和读数均可离线查看。

[打开在线实验台](https://7w0nder5.github.io/018-echoloom/)　·　[下载当前源码与离线页](https://github.com/7w0nder5/018-echoloom/archive/refs/heads/main.zip)　·　[中文手册](docs/manual.md)　·　[English](README.en.md)

默认算例里，直线声路重建出的最强峰在 (7, 25.5) mm，那里没有放反射体。仍用这帧 20 × 20 通道的回波，逐个阵元校正折射后，最强峰移到 (2, 18) mm，正好落在预设反射体上。左侧反射体 (−9, 11) mm 处的聚焦幅值也从 0.0186 升到 0.6250。

[![水浸三孔的直线与折射全聚焦对照](docs/overview.png)](https://7w0nder5.github.io/018-echoloom/#refraction)

**[复算仿真](tests/sound-speed.test.mjs)** · `node --test tests/sound-speed.test.mjs`

测试复用同一帧 20 × 20 通道的回波，只改重建时采用的试件声速。按原声速重建，最强峰在 18 mm 处。声速比原值低 5% 时，峰深为 17 mm，高 5% 时则为 19 mm。

点任一幅图即可移动游标。两图共用色标，下方的横向剖面和声路随游标更新。在「工程标记」里选「显示」，三个白圈就会标出仿真中设置的反射体位置。

在[网页版](https://7w0nder5.github.io/018-echoloom/)按 `/` 或点放大镜，输入中文名、英文名或编号。用方向键选择，按 `Enter` 打开。切换视图会保留当前数据，从搜索结果打开内置示例会另开标签页。

## 把游标读数和峰位分开复算

在项目根目录运行 `node cli.mjs pixel refraction -9 11`，得到左侧反射体所在位置的响应。`node cli.mjs report refraction` 搜索整幅图的最强峰。比较两次读数时，先核对网格间距和取样坐标。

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

[三维扫查](docs/methods.md)中，不同测站与体素之间可以有相同的几何偏移。默认三孔算例每层有 386,100 次通道贡献，按偏移分组后只需计算 8,500 组延时地址。每个测站仍使用自己的回波。运行 `node --test tests/volume.test.mjs` 可复核坏列、非整数阵元间距下的插值结果和采集窗边界。

## 焊件 B 在 30 mm 处的反射

[打开实测页](https://7w0nder5.github.io/018-echoloom/#steel)，选焊件 B 的 b 截面，深度容差保持 ±2 mm。折射图中能看见两处深部反射，默认 −12 dB 的峰表却只列出 19.75 mm 那一处。**30.00 mm** 处的峰比主峰低 12.819199 dB（约 12.82 dB）。把下限从 −12.8 调到 −12.82 dB，这个峰就会出现在表里。放宽到 −18 dB 后，又多出三个未配对的峰。

论文在同一块铁素体钢焊件的三个截面上共标出四处设计深度。将三个截面的折射成像结果合在一起，−12 dB 下匹配 3 处，漏 1 处，另有 5 个峰。下限放宽到 −18 dB 后，4 处都匹配，额外峰也增至 15 个。深度吻合还不足以判定缺陷。铝件 D 单独报告峰位离名义中心的二维距离，不锈钢 A 则比较裂纹区和对照区的峰值幅度。[五个钢件截面的波形来源、许可和复算](docs/interior.md) · [峰值筛选与计数测试](tests/interior.test.mjs)

点峰表里的序号，折射图的十字线会移到对应位置。b 截面三个未配对的峰都落在原图第一行，深度恰好是 5 mm。向上多算六行后，重叠区域 24,805 个点的幅值逐字节相同。这三个点的上方却都有了更强的邻点，重新找峰时便全部落选。网页里有五个截面的原网格图和这组[上边界对照](docs/interior.md#upper-edge)。

## 换件前后的前壁到时

[打开实测对照](https://7w0nder5.github.io/018-echoloom/#steel)，向下找到「换件前后的前壁到时」。沿用试样 A 的安装参数来预测 B，2,080 对留出通道的前壁到时误差均方根为 **843.34 ns**。只调截距，误差降到 437.01 ns。用 B 的偶数编号阵元重新估计高度和倾角，误差降到 **19.86 ns**。反过来从 B 换到 A，误差从 843.05 降至 57.34 ns。两次都固定水速、取峰方法和镜像声路，只用奇数编号阵元评分。这组布里斯托大学的公开记录可以用来比较探头姿态对前壁预测的影响，无法据此估算内部缺陷的检出率。

在水浸铝件上，64 阵元采集了 2,080 道半矩阵回波。固定纵波声速，在 43,681 个网格点中找最强峰。使用折射声路后，侧钻孔和刻槽的峰位距名义中心分别为 **0.50 和 1.77 mm**，直线声路为 15.76 和 14.33 mm。改用横波时，刻槽最强峰偏出 21.51 mm。两条记录按同一组处理。[数据、许可和完整复算步骤](docs/immersion.md) · [算法回归](tests/immersion.test.mjs)

## 接触钢件与合成夹杂

[公开的钢件实验](https://github.com/ultrasunix/total-focusing-method-2d-python-example/tree/a025fa204eba3687c14a6ee8352a1959435882f3)由布里斯托大学 Xiaoyu Sun 提供。18 阵元、324 道实测波形在 0.1 mm 网格重建后的峰值深度为 **24.9 mm**。局部插值为 24.928 mm，距 25 mm 名义孔深约 0.072 mm。这是单份数据上的峰位差，不能据此确定仪器精度。[获取和复算原始数据](docs/formats.md)

[钢件标定实验](https://7w0nder5.github.io/018-echoloom/#steel)固定名义孔深 25 mm，用外侧 8 个阵元之间的 64 对收发通道拟合横坐标、声速和公共时零。选宽时间门时，拟合组的到时误差均方根从 284.18 降至 259.84 ns。留出的中央 10 个阵元共有 100 对通道，它们的误差反而从 57.23 升至 207.71 ns。换用以名义到时为中心的窄门，拟合组只有 3 对通道换了峰，拟合声速却从搜索下界移到了上界。运行 `node cli.mjs steel-check` 对照[逐道残差和取峰条件](docs/formats.md)。这是同一记录内的到时外推，名义深度已知。

在另一组独立的 C++ 波动方程实验中，模型包含一个半径 0.8 mm 的低声速圆形夹杂。去除完好基线后，全聚焦和逆时偏移的最强峰均偏离圆心超过 1 mm。打开[夹杂反演](https://7w0nder5.github.io/018-echoloom/#refraction/inverse)，查看按完整波形拟合的 1,485 组模型，以及未参与参数选择的发射通道误差。

| [钢件复核](https://7w0nder5.github.io/018-echoloom/#steel) | [逆时偏移](https://7w0nder5.github.io/018-echoloom/#refraction/migration) |
|---|---|
| [![钢件实测](docs/steel.png)](docs/steel.png) | [![两种成像方法的峰位偏差](docs/migration.png)](docs/migration.png) |

## 门限对检出的影响

在[留出实验](https://7w0nder5.github.io/018-echoloom/#refraction/blind)里输入种子 1500000010，反射幅度选 0.12。线性和三次插值的最强峰离目标都约 0.35 mm。线性插值的峰值低于自己的空帧门限，三次插值的峰值刚刚超过门限。点「载入插值对照」可以比较两幅图。按各自的空帧门限，对 18,000 组同幅度样本做配对比较，线性插值正确定位 11,658 次，三次插值正确定位 11,914 次。

在[六档门限](docs/results.md)下，三次插值对这种弱反射体的正确定位数都高于线性插值。不过，其中三档的空帧误报数也更高。比较两种插值方法时需要同时看正确定位数和空帧误报数。

## 运行与复查

打开源码目录里的 [docs/index.html](docs/index.html) 即可离线运行最新版。把[这个 HTML 文件](docs/index.html)单独复制到另一台电脑上，也能直接打开。若需复现历史版本，下载 [v1.0.0 离线包](https://github.com/7w0nder5/018-echoloom/releases/download/v1.0.0/EchoLoom-1.0.0-offline.zip)，解压后用 Microsoft Edge 打开 `EchoLoom.html`。网页不需要服务器或账号。刷新前请分别导出工程和采集数据。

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

五小时连续测试用两套独立算法核对折射声路，每分钟保存一份可复算的样本。另用 3,000 份空帧标定门限，在 18,000 组独立场景上比较六种检出方法。SciPy 复算了 21,070 个像素和 10 组奇异值。硬件验证包括逐帧核对 4,096 帧数据、缩小参数后做形式证明，以及按默认参数综合。

**使用边界**　主成像模型采用平面分层、单次散射和纵波传播。三维页面使用合成机械扫查。独立压力波求解器省略弹性模式转换。项目尚未经过目标 FPGA 上板、完整探头标定或工业验收验证，仅用于教学、研究与算法复查。


---

[全部项目](https://github.com/7w0nder5)　·　[持续集成](https://github.com/7w0nder5/018-echoloom/actions)
