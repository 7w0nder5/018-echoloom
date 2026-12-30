// [id, Chinese title, English title, Chinese description, English description]
export const sections=[
['image','聚焦成像','Imaging',[
 ['focus','折射校正','Refraction correction','两图用同一帧回波，共用色标。点选任一位置，比较该点的幅值和同一深度的横向剖面。','Both images use the same echoes and color scale. Click either image to compare amplitudes at that point and profiles at that depth.'],
 ['rays','界面声路','Ray paths','选一对收发阵元，查看声路与界面的交点和预计的回波到时。','Choose a transmitter and receiver to see where each ray crosses the interface and when the echo arrives.'],
 ['delays','延迟法则','Delay laws','以费马声路为准，逐个阵元读出直线近似和近轴近似的单程时差。','For each element, compare the one-way travel times from the straight and paraxial models with the Fermat time.'],
 ['mode','采集模式','Acquisition modes','从同一帧里选出对角线、非对角线或上三角通道，与全矩阵成像对照。','Compare the full matrix with just the diagonal, the off-diagonal pairs or the upper triangle.'],
 ['coherence','相干权重','Coherence factor','延时对齐后，相位越分散，相干权重越小。对照两图，留意哪些弱回波也变暗了。','The coherence factor gives less weight to echoes whose phases still differ after alignment. Some weak echoes also fade.'],
 ['sampling','分数延迟','Interpolation','延迟落在两个采样点之间时，可以取最近的样点，也可以做线性或三次插值。','When a delay falls between samples, compare the nearest sample with linear and cubic interpolation.'],
 ['gain','深度补偿','Depth gain','调高补偿系数，深处的回波和噪声都会增强。增益按双程衰减计算。','Gain compensates for loss on the round trip. Increasing it also amplifies noise at greater depths.']
]],
['signal','波形与采集','Acquisition',[
 ['ascan','单通道波形','A-scan','选一对收发阵元。竖线标出预计的回波到时，下图展开时间门内的 I、Q 分量和包络。','Choose a transmit–receive pair. The vertical line marks the predicted arrival. The detail plot shows I, Q and the envelope inside the gate.'],
 ['bscan','接收道集','B-scan','固定发射阵元，每行显示一个接收阵元的包络。点一行查看这条通道的波形。','Each row shows one receiver’s envelope over time for the same transmitter. Click a row to see its waveform.'],
 ['matrix','全矩阵采集','FMC matrix','左图每格对应一个收发对，颜色表示复数 A 扫波形的均方根值。点选格子查看波形。','Each cell on the left gives the RMS of a complex A-scan. Select a cell to see the waveform for that pair.'],
 ['spectrum','频谱与带宽','Spectrum','同相分量补零后做 FFT。主峰两侧的 −6 dB 交点用来估算带宽。','The FFT uses the zero-padded in-phase signal. The two −6 dB crossings around the main peak give the estimated bandwidth.'],
 ['pulse','激励脉冲','Pulse source','这里只用激励参数。改变高斯调制正弦脉冲的包络标准差，观察脉冲宽度和频谱的变化。','This view uses only the source settings. Change the Gaussian envelope width of the sinusoidal pulse to see how its duration and spectrum change.'],
 ['gate','时间门','Time gate','时间门以游标处的预计到时为中心。调整半窗宽度，比较门内峰值和门外均方根值。','The gate is centered on the predicted arrival at the cursor. Adjust its half-width to compare the peak inside with the RMS outside.'],
 ['health','通道健康','Channel health','找出发射和接收信号都很弱的阵元，比较屏蔽前后游标处的聚焦幅值。','Look for elements with weak signals on both transmit and receive. Compare the amplitude at the cursor before and after masking them.'],
 ['reciprocity','互易性','Reciprocity','交换发射和接收阵元，逐对计算整段波形之差。点选矩阵中的格子，对照两条波形。','Each pair is compared with its reciprocal over the full trace. Click a cell to see the two waveforms.']
]],
['measure','测量与反演','Metrology',[
 ['detect','峰值检出','Peak detection','以图像幅值的中位数为基准设门限。相距过近的峰只留强峰，保留位置还需逐个核对。','Set the threshold relative to the median amplitude. For peaks closer than the minimum spacing, the stronger one takes priority. Check each location.'],
 ['localize','亚像素定位','Peak refinement','在最强峰周围取 3 × 3 个网格点，用对数幅值做二次插值，估计网格之间的峰位。','A quadratic fit to the log amplitudes in a 3 × 3 patch around the strongest peak estimates its position between grid points.'],
 ['profile','剖面测宽','Line profiles','两条剖面都经过游标。横向和轴向的 −6 dB 宽度分别以各自的最强峰为准。','Both profiles pass through the cursor. Each −6 dB width uses the strongest peak on that profile as its reference.'],
 ['resolution','双峰分辨','Two-point resolution','在游标所在深度找出横向剖面上的两个最强局部峰，测量谷底比弱峰低多少。','At the cursor depth, find the two strongest local peaks and measure how far the valley falls below the weaker one.'],
 ['speed','声速扫描','Speed sweep','把游标放在已知标靶上。用同一帧回波试算不同声速，找出该点聚焦幅值最大的试件声速。','Place the cursor on a known target. The sweep reuses one frame to find the sound speed that gives the largest focused amplitude there.'],
 ['align','通道时偏','Channel alignment','将游标移到已知单孔的位置。用时间门内的峰值到时估算各阵元的时偏，再重新聚焦。','Place the cursor on a known isolated hole. The arrival times of peaks inside the gate give the element delays used to refocus the image.'],
 ['calibrate','双深度标定','Two-depth fit','输入轴线上两个反射体的已知深度，用两次回波的到时求出试件声速和公共触发偏移。','Enter the depths of two known on-axis reflectors. Their echo times determine the sound speed and common trigger offset.'],
 ['thickness','回波间距','Echo separation','同一个阵元发射并接收。用两个回波的时间差估算法向间距，斜入射会使估计值产生偏差。','One element transmits and receives both echoes. Their time difference gives an estimate of normal spacing, which oblique incidence can bias.']
]],
['array','阵列设计','Array design',[
 ['pitch','阵元间距','Array pitch','改变偏转角，查看入射介质中的单程远场方向图。将实际阵元间距与栅瓣边界对照。','Change the steering angle and inspect the one-way far-field pattern in the incident medium. Compare the array pitch with the grating-lobe limit.'],
 ['aperture','孔径加窗','Apodization','把矩形窗换成边缘权重较低的 Hann 窗或 Hamming 窗，比较焦点和旁瓣的变化。','Compare the focus and sidelobes of a uniform aperture with those of a Hann or Hamming taper.'],
 ['sparse','稀疏发射','Sparse firing','固定发射次数，在 ±45° 内比较不同发射阵元组合的旁瓣。所有阵元都参与接收。','For a fixed number of firings, compare sidelobes within ±45° as the search swaps transmit elements. All receivers stay active.'],
 ['rank','响应矩阵秩','Singular spectrum','对中心频率处的复响应矩阵做奇异值分解，查看各阶模态占总能量的比例。','The singular values of the complex response matrix at the center frequency give each mode’s share of the energy.'],
 ['music','子空间成像','MUSIC imaging','改变信号秩，比较窄带 MUSIC 伪谱和全聚焦图的峰位。两图分别归一化。','Vary the signal rank and compare peak positions in the narrowband MUSIC pseudospectrum and the TFM image. Each has its own scale.'],
 ['robust','时钟敏感性','Timing robustness','各阵元的时偏独立抽样，单程延迟取到最近的采样点。曲线显示游标处的相干幅值如何变化。','Each element has an independent timing error. The curves show its effect on coherent amplitude at the cursor when one-way delays round to the nearest sample.'],
 ['fixed','定点流水线','Fixed-point path','游标处的收发通道每八对分为一组，实部和虚部分别送入位真模型，与浮点结果对照。','The bit-accurate model processes eight transmit–receive pairs at a time, with separate passes for I and Q. Compare its output at the cursor with the floating-point value.']
]],
['volume','体积成像','Volume',[
 ['cscan','深度门 C 扫','Gated C-scan','沿 y 轴模拟机械扫查。两幅俯视图分别显示深度窗内的最大幅值和对应深度。','A simulated mechanical scan follows the y axis. The two plan views show the largest amplitude in the depth gate and the depth of that echo.'],
 ['slice','正交切片','Linked slices','点击任一切片，另外两个方向的切片随之更新。读数取自最近的体素。','Click any slice to move the other two to the nearest voxel.'],
 ['cloud','三维点云','3D cloud','拖动点云旋转视角。调整幅值门限后，可将保留的体素和连通域编号导出为 PLY 文件。','Drag to rotate the cloud. Set an amplitude threshold and export the retained voxels and their region labels as a PLY file.']
]],
['proof','验证与实测','Evidence',[
 ['steel','钢件实测','Steel benchmark','布里斯托大学公开的水浸实测数据。直线和折射成像使用同一组 128 × 128 条波形，深度从钢板前壁算起。','Both images use the same 128 × 128 traces from the University of Bristol immersion experiment. Depth is measured from the front wall.'],
 ['wave','波动方程','Wave solver','切换波场时刻，对照接收波形的峰值到时与射线预测。波场由独立的二维声学有限差分模型计算。','Step through the wavefield from an independent 2D acoustic finite-difference model. Compare the time of the receiver peak with the ray prediction.'],
 ['migration','逆时偏移','Reverse-time migration','先扣除完好试件的回波，再用同一组波形做全聚焦和逆时偏移。白圈标出夹杂圆心，两图分别归一化。','Both methods use the same traces after subtraction of the intact specimen’s response. The white circle marks the inclusion center. Each image has its own scale.'],
 ['inverse','夹杂反演','Waveform fitting','按拟合通道的全波形误差对模型排序，再换一个未参与拟合的发射阵元复核。','Rank the models by their waveform errors on the fitting channels. Check the best fit with a transmitter left out of that step.'],
 ['blind','留出实验','Held-out detection','用同一批留出样本比较六种方法，分别看有反射体时的定位结果和空帧中的误报。','Compare six methods on the same held-out scenes. Check how often each locates a reflector and how often it reports one in an empty frame.'],
 ['soak','五小时长测','Endurance','两种独立算法求解双层介质中的折射声路。逐条核对传播时间和斯涅尔定律的残差。','Two independent solvers trace rays across the same interface. Each path is checked for agreement in travel time and for the residual in Snell’s law.']
]]
]
export const views=sections.flatMap(s=>s[3])
