// [id, Chinese title, English title, Chinese description, English description]
export const sections=[
['image','聚焦成像','Imaging',[
 ['focus','折射校正','Refraction correction','两幅图取自同一帧回波，共用色标。点选一处，两条声路的幅值和横向剖面会一起更新。','Two reconstructions of one frame share a scale. Pick a position to compare amplitudes and lateral cuts.'],
 ['rays','界面声路','Ray paths','追踪声束穿过平面界面的位置与到达时间。','Trace the crossing point and travel time of each ray.'],
 ['delays','延迟法则','Delay laws','比较费马路径、直线与近轴展开的单程传播时间。','Compare Fermat, straight and paraxial one-way times.'],
 ['mode','采集模式','Acquisition modes','同一帧分别取对角、非对角或上三角通道。','Restrict the same capture to diagonal, cross or triangular pairs.'],
 ['coherence','相干权重','Coherence factor','对齐后相位仍然分散的回波会被抑制，弱信号也可能变暗。','Phase spread suppresses the weighted output, including some weak reflectors.'],
 ['sampling','分数延迟','Interpolation','比较最近样点、线性插值与三次插值。','Compare nearest, linear and cubic delay sampling.'],
 ['gain','深度补偿','Depth gain','按深度补偿双程衰减，同时观察深部噪声增长。','Depth-dependent compensation also boosts late noise.']
]],
['signal','波形与采集','Acquisition',[
 ['ascan','单通道波形','A-scan','选择发射和接收阵元，查看正交数据与预测双程时间。','Choose a pair and inspect quadratures and predicted arrival.'],
 ['bscan','接收道集','B-scan','固定一个发射阵元，观察所有接收阵元的包络随时间变化。','Inspect all receiver envelopes for one transmitter.'],
 ['matrix','全矩阵采集','FMC matrix','每格为一条复数 A 扫的均方根，点击矩阵选择通道。','Each cell is the RMS of one complex trace. Click a cell to select a pair.'],
 ['spectrum','频谱与带宽','Spectrum','对同相分量做零填充 FFT，估算主峰附近的 −6 dB 带宽。','Zero-pad and transform the real signal to estimate its −6 dB bandwidth.'],
 ['pulse','激励脉冲','Pulse source','观察高斯调制正弦的持续时间与频谱宽度。此视图仅使用激励参数。','Inspect the Gaussian pulse duration and spectrum using source parameters only.'],
 ['gate','时间门','Time gate','围绕游标到时截取窗口，比较门内峰值与门外均方根。','Gate around the predicted arrival and compare peak to off-gate RMS.'],
 ['health','通道健康','Channel health','查找同时失去收发能量的阵元，比较去除前后的幅值。','Identify silent transmit and receive channels and compare masked amplitude.'],
 ['reciprocity','互易性','Reciprocity','逐对交换发射与接收通道，统计完整波形之差。','Swap transmit and receive pairs and measure waveform mismatch.']
]],
['measure','测量与反演','Metrology',[
 ['detect','峰值检出','Peak detection','用图像中位数设门限，合并相邻峰。结果仅供复查。','Threshold against the image median and suppress nearby peaks. Review every indication.'],
 ['localize','亚像素定位','Peak refinement','用峰值附近 3 × 3 个对数幅值做局部二次插值。','Fit a local quadratic to a 3 × 3 log-amplitude neighborhood.'],
 ['profile','剖面测宽','Line profiles','在游标处取横向和轴向剖面。−6 dB 宽度以该剖面最强峰为准。','Measure the −6 dB widths of the strongest peaks on both cursor cuts.'],
 ['resolution','双峰分辨','Two-point resolution','在游标深度找最强的两个局部峰并测量峰间谷深。','Measure the valley between the two strongest lateral maxima.'],
 ['speed','声速扫描','Speed sweep','保持采集不变，在已知标靶坐标寻找幅值最大的试件声速。','Sweep reconstruction speed at a known target without changing the capture.'],
 ['align','通道时偏','Channel alignment','从已知单孔的门内峰值反演阵元时偏，并重新聚焦。','Estimate element delays from a known isolated target and refocus.'],
 ['calibrate','双深度标定','Two-depth fit','用两个已知轴上反射体求解声速和公共触发偏移。','Fit speed and trigger offset from two known on-axis reflectors.'],
 ['thickness','回波间距','Echo separation','用同一阵元的两个峰估计法向间距，斜入射时会有偏差。','Infer normal spacing from two echoes. Oblique incidence introduces bias.']
]],
['array','阵列设计','Array design',[
 ['pitch','阵元间距','Array pitch','检查入射介质内的单程远场方向图与空间混叠。','Inspect one-way far-field response in the incident medium.'],
 ['aperture','孔径加窗','Apodization','比较矩形窗与边缘衰减窗对聚焦和旁瓣的影响。','Compare uniform and tapered apertures for imaging and sidelobes.'],
 ['sparse','稀疏发射','Sparse firing','在 ±45° 范围搜索发射子集。接收端保留全部阵元。','Search transmit subsets in ±45° while retaining every receiver.'],
 ['rank','响应矩阵秩','Singular spectrum','用中心频率处的复响应矩阵分解各阶能量。','Decompose the complex response at the carrier frequency.'],
 ['music','子空间成像','MUSIC imaging','改变信号子空间维数，检查窄带伪谱。两图各自归一化。','Change signal rank and inspect the narrowband pseudospectrum. Each panel has its own scale.'],
 ['robust','时钟敏感性','Timing robustness','在游标处独立抽取阵元时偏，并叠加单程样点量化。','Simulate per-element skew and one-way delay rounding at the cursor.'],
 ['fixed','定点流水线','Fixed-point path','把游标处每八对通道的实部和虚部分批送入位真模型。','Run real and imaginary samples through the eight-lane bit-accurate model.']
]],
['volume','体积成像','Volume',[
 ['cscan','深度门 C 扫','Gated C-scan','沿 y 轴合成机械扫查，显示深度窗内的最强回波及其深度。','Scan along y and map the largest amplitude and its depth within a gate.'],
 ['slice','正交切片','Linked slices','点击任一切片，联动查看另外两个方向。读数吸附到最近体素。','Select a slice to update orthogonal views at the nearest voxel.'],
 ['cloud','三维点云','3D cloud','旋转体数据，调整阈值并导出带连通域编号的 PLY 点云。','Rotate the volume, threshold the echoes and export labeled PLY data.']
]],
['proof','验证与实测','Evidence',[
 ['steel','钢件实测','Steel benchmark','布里斯托大学公开水浸记录。两种声路使用同一组 128 × 128 条波形，深度从钢板前壁起算。','Bristol immersion data. Both paths use the same 128 × 128 measured traces. Depth starts at the front wall.'],
 ['wave','波动方程','Wave solver','检查独立二维声学有限差分试验的波场与到时。','Inspect an independent 2D acoustic finite-difference benchmark.'],
 ['migration','逆时偏移','Reverse-time migration','用同一组差分波形对比两种成像方法。白圈标记圆形夹杂中心，两图各自归一化。','Compare images from the same baseline-subtracted data. A circle marks the inclusion center. Each image is normalized independently.'],
 ['inverse','夹杂反演','Waveform fitting','按拟合通道的全波形误差排序，另用独立发射位置检查结果。','Rank models by waveform misfit. Evaluate the selected model on a separate transmitter.'],
 ['blind','留出实验','Held-out detection','在固定独立样本上比较六种算法的检出与误报。','Compare detection and false alarms across six methods on held-out scenes.'],
 ['soak','五小时长测','Endurance','双层折射的两种独立算法，逐条检查传播时间与折射残差。','Two independent two-layer solutions checked for timing and Snell residual.']
]]
]
export const views=sections.flatMap(s=>s[3])
