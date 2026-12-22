# 定点延迟插值与相干累加

EchoLoom 的硬件参考路径每拍接收八个通道的一对相邻采样值和一个延迟小数，完成线性插值后按通道顺序相加。JavaScript 位真模型与 RTL 使用相同的定点格式、舍入和饱和规则，适合在网页算法输出与后续 FPGA 接口之间做逐帧核对。

## 数值格式

| 量 | 默认格式 | 含义 |
| --- | --- | --- |
| `sample0`、`sample1` | 有符号 16 位二补码 | 相邻的两个 ADC 或延迟线样点 |
| `fractionQ8` | 无符号 Q0.8 | `0` 表示第一个样点，`255` 表示距离第二个样点还差 `1/256` |
| 单通道插值结果 | 有符号 16 位二补码 | 最近整数，恰好半整数时远离零 |
| 八通道相干和 | 有符号 19 位二补码 | 通道 0 到 7 依次相加 |

插值使用

```text
round_away((sample0 × (256 - fractionQ8) + sample1 × fractionQ8) / 256)
```

端点样点均为 16 位整数，因此插值结果仍在 16 位范围内。默认八通道的理论总范围是 `[-262144, 262136]`，恰好由有符号 19 位覆盖。参数化 RTL 在更窄的 `ACC_W` 下会饱和到该位宽的最小值或最大值，并置位溢出标志。

## JavaScript 接口

[`src/fixed.mjs`](../src/fixed.mjs) 导出以下名称。

- `FIXED_FORMAT` 固定记录 `channels`、`sampleBits`、`fractionBits`、`fractionScale` 和 `accumulatorBits`。
- `interpolateQ8(sample0, sample1, fractionQ8)` 返回单通道有符号整数结果。参数必须是安全整数，并处于对应位宽范围。
- `delaySumFrame(frame, options={})` 接收只含 `sample0`、`sample1`、`fractionQ8` 的对象。三个字段都是恰有八项的可迭代值。返回 `{interpolated, sum, overflow}`。`interpolated` 是 `Int16Array(8)`。可用 `options.accumulatorBits` 在 2 到 31 位之间复查饱和行为。

未知字段、错误长度、非整数或超范围输入都会抛出 `RangeError`。该模块没有运行库依赖，可直接作为浏览器 ESM 导入。

## RTL 接口

[`rtl/echoloom_delay_sum.sv`](../rtl/echoloom_delay_sum.sv) 的模块名为 `echoloom_delay_sum`。

| 参数 | 默认值 |
| --- | ---: |
| `CHANNELS` | 8 |
| `SAMPLE_W` | 16 |
| `FRAC_W` | 8 |
| `ACC_W` | 19 |

输入端口是 `clk`、`rst_n`、`in_valid`、`in_sample0`、`in_sample1` 和 `in_fraction`。输出端口是 `out_valid`、`out_interpolated`、`out_sum` 和 `out_overflow`。通道 `i` 位于每个打包总线的 `[i*WIDTH +: WIDTH]` 位段。

`rst_n` 是上升沿采样的同步低有效复位。接口没有反压，可以每拍接收一帧。输入在一个上升沿被采样后，注册输出立即更新并由 `out_valid` 标记，这构成一个寄存器级延迟。`in_valid` 为零时，下一拍的输出和标志均清零。

## 可复查验证

运行以下命令。

```sh
node --test tests/fixed.test.mjs
python validation/hardware/verify.py
```

[`validation/hardware/verify.py`](../validation/hardware/verify.py) 使用固定种子 `18018` 生成 4,096 帧。Python 独立参考、JavaScript 位真模型和 Icarus Verilog 输出逐帧比较。形式模型缩小样点和通道位宽，穷举覆盖正负插值、半整数舍入和累加器正负饱和。YoWASP Yosys 同时执行五步有界证明、时序归纳和默认参数综合。

最后一次完整运行记录位于 [`validation/hardware/summary.json`](../validation/hardware/summary.json)。向量内存、仿真产物、形式工具缓存和原始工具日志只存在于运行期间创建的系统临时目录，命令结束时删除，不进入发行内容。这里验证的是算术和接口时序。器件时钟频率、乘法器映射、布线延迟和实际 ADC 数据仍需在目标 FPGA 工程中完成时序收敛与板级核查。
