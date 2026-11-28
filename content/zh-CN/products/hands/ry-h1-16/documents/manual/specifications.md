# 技术参数与机械资料

## 性能参数

![image-036.webp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image059.webp)<!-- image-align: {"align":"center"} -->

标准版参数：

| 手指数        | 5                                                       | 最快开/合时间      | 0.54s               |
| ---------- | ------------------------------------------------------- | ------------ | ------------------- |
| 自由度        | 16                                                      | 电流控制精度       | 10mA                |
| 运动关节       | 21                                                      | 重复定位精度       | ±0.3mm              |
| 驱动方式       | 电机驱动                                                    | 整手最大抓握力      | 94N                 |
| 整手重量       | 0.87kg                                                  | 伸直状态最大指尖力    | 20N                 |
| 工作电压       | 24\~60V                                                 | 最大推荐负载       | 5kg                 |
|            |                                                         | 大拇指大侧摆角度     | 0\~110°             |
| 静态电流       | 200±10mA\@24V                                           | 大拇指小侧摆角度     | ±20°                |
| 额定电流（持续电流） | ≤2.14A\@24V                                             | 四指侧摆角度       | ±20°                |
| 峰值电流       | 10A\@24V                                                | 大拇指弯曲角度      | 0\~71.6°            |
| 通信协议       | CAN(1M)CANFD(1M+5M)<br>/RS485 (5M)/EtherCAT             | 四指弯曲角度       | 0\~89.2°            |
| 控制接口       | CAN/CANFD/RS485/EtherCAT                                | 大拇指侧摆最快速度    | 315° /s             |
| 控制方式       | - 位置 + 速度  <br>- 位置  +  速度 + 最大电流/力限制  <br>- 速度<br>- 电流 | 大拇指近节/远节最快速度 | 114°/s   219°/s<br> |
| 传动类型       | 梯形丝杆                                                    | 四指近节/远节最快速度  | 144°/s   228°/s<br> |

感知系统(选配)：

| 触觉传感器 | 指尖触觉传感器<br>(协同双传感单元) | 法向力     | 测量分辨力 | 0.1N  |
| ----- | -------------------- | ------- | ----- | ----- |
| 触觉通道数 | 2点8通道                |         | 测量精度  | 5％FS  |
| 三维力触觉 | 支持                   | 切向力<br> | 测量分辨力 | 0.25N |
| 输出数据  | 三维力矢量、接近觉数据          |         | 方向分辨度 | 45°   |
| 测量范围  | 0\~20N               |         |       |       |
| 采样频率  | ≥50Hz                |         |       |       |
| 力分辨率  | 0.01N                |         |       |       |
| 接近觉   | ≥1cm                 |         |       |       |

## 机械相关参数

| 手尺寸（高\*宽\*厚）/mm | 210\*105\*50.3                                                                                                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 外观尺寸-左手         | ![image-037.webp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image004.webp)<!-- image-size: 402x226 --><!-- image-align: {"align":"center"} --><br><br>                                                     |
| 外观尺寸-右手         | ![image-038.webp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image005.webp)<!-- image-size: 439x247 --><!-- image-align: {"align":"center"} --><br><br>                                                     |
| 腕部快换座接口（对接公头）   | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image018.webp)<!-- image-size: 439x467 --><!-- image-align: {"align":"center"} --><br>具体3D文件请查看章节 灵巧手使用须知→灵巧手机械图纸相关 |

<!-- block-style: {"cells":[[{},{}],[{},{"paragraphs":[null,null],"paragraphBreaks":[0,1]}],[{},{"paragraphs":[null,null],"paragraphBreaks":[0,1]}],[{},{}]]} -->

## 电气相关参数

**注意，在接插09B航插线时请务必先确认电源和信号线接线无误后，对齐航插头上的红点，轻轻前推到位即可！切勿在未确认电源线接线无误的情况下插入或上电（极有可能造成主板烧坏）**

<!-- table-widths: [900] -->

| **注意突点与缺口位置：**                                                                                                                                                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![image-039.webp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image006.webp)<!-- image-size: 874x405 --><!-- image-align: {"align":"center"} --><br><br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image003.webp)<!-- image-size: 874x423 --><!-- image-align: {"align":"center"} --><br> |

<!-- block-style: {"cells":[[{}],[{"paragraphs":[null,null],"paragraphBreaks":[0,2]}]]} -->

灵巧手工作电压范围为：24V\~60V，功率最大可达100W，电源在适配时需至少达到24V 5A的配置。

## 软件相关参数

手指与ID映射关系

<!-- table-widths: [150,375,375] -->

| 说明/手指  | 左手                                                                                                             | 右手                                                                                                             |
| ------ | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 手指对应ID | ![image](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image010.webp)<!-- image-size: 350x326 --><!-- image-align: {"align":"center"} --><br> | ![image](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image011.webp)<!-- image-size: 350x326 --><!-- image-align: {"align":"center"} --><br> |

电机位置与手指关节角度的映射关系：

<!-- table-widths: [450,450] -->

| **手指电机示图（食指为例，其它四指类同，左右手有点差别）**                                                                                                                                                                                                                                                                                                                                                                                              | **手指关节示图（食指为例，其它四指类同，左右手有点差别）**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![image](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image012.webp)<!-- image-align: {"align":"center"} --><br>                                                                                                                                                                                                                                                                                                                                           | ![image](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image013.webp)<!-- image-align: {"align":"center"} -->                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ![image](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image014.webp)<!-- image-align: {"align":"center"} --><br>                                                                                                                                                                                                                                                                                                                                           | ![image](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image015.webp)<!-- image-align: {"align":"center"} --><br>                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 电机位置到关节角度的映射关系说明：<br>- 单根手指由3个电机控制，由上图所示1、2、3，电机的运动控制着手指4个关节的角度，如右上图的1、2、3、4。<br>- 其中4号关节为随动关节，它随着关节3的运动而运动，可以近似认为关节角度4随着关节角度3线性运动，且关节4 约等于关节 3. 关节3的运动只与电机3有关，所以有电机3 控制关节3，控制关节4。<br>- 电机1、2共同控制关节1、2；电机1、2平均值（共模部分）控制关节2，电机1、2的差值（差模部分）控制关节1。<br>- **关节1的角度范围是 -20° \~ +20°；关节2、3、4的角度范围是 0\~90°。**<br>- 电机1、2之间会存在相互牵制关系，不是在任情况下都能实现上述关运动范围<br>- **控制时可近似的认为电机指令位置值 0 \~  4095，对应关节角度 0\~75°，且弯曲状态为 4095 ，伸直状态为 0 .**<br> | 关节角度到电机指令的映射关系说明：<br>**_设 关节1\~4角度 是 θ1、 θ2、 θ3、 θ4；电机1的指令为M1，电机2的指令为M2，电机3的指令为M3。注意角度是伸直时0°，对应电机电机指令是 0。_**<br>**关节1的角度到电机1、2指令的映射关系**：<br>- 关节1的角度θ1范围是 -20° \~ +20°。<br>- 电机1、2的差值（差模部分）控制关节1。<br>- 根据映射关系有 M1 - M2 = θ1 \* (4095/ 90)。<br>**关节2的角度到电机1、2指令的映射关系**：<br>- 关节2的角度范围是 0° \~ 90°。<br>- 电机1、2的平均值（共模部分）控制关节2。<br>- 根据映射关系有 (M1 + M2) / 2 =  θ2 \* (4095 / 90)。<br>- 可以求解出<br>$M1 = \frac{4095}{90} \cdot \frac{θ1 - 2θ2}{2} + 0$<br>$M2 = \frac{4095}{90} \cdot \frac{2θ2 - θ1}{2} - 0$<br>**关节3的角度到电机3指令的映射关系**：<br>- 关节3的角度范围是 0° \~ 75°。<br>- 电机3控制关节3。<br>- M3 = θ3 \* (4095 / 75)。<br>**关节4的角度与关节3角度可近似认为一样，且由M3一起控制。**<br> |
| 电机位置到关节角度的映射关系参考代码：<br>[motor2angles.py](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/sdk/examples/motor2angles.py)                                                                                                                                                                                                                                                                                                                                             | 关节角度到电机指令的映射关系参考代码：<br>[angles2motor.py](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/sdk/examples/angles2motor.py)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

### 指尖随动关节与主动关节的运动关系

<!-- table-widths: [450,450] -->

| 手指     | 关节运动关系                                                                                                                                                                                                                                                                                                                 |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 拇指<br> | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image017.webp)<!-- image-align: {"align":"center"} --><br>y = -1.4264e-08x^5 + 1.5116e-06x^4 + -5.7459e-05x^3 + 0.0035797x^2 + 0.73708x + 0.019328<br>p1 = -1.426426e-08<br>p2 = 1.511570e-06<br>p3 = -5.745938e-05<br>p4 = 3.579750e-03<br>p5 = 7.370831e-01<br>p6 = 1.932756e-02       |
| 食指，无名指 | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16-a2/images/manual/image018.webp)<!-- image-align: {"align":"center"} --><br>y = -1.3309e-08x^5 + 1.2419e-06x^4 + -3.9363e-05x^3 + 0.0031031x^2 + 0.74921x + 0.0047049<br>p1 = -1.330914e-08<br>p2 = 1.241940e-06<br>p3 = -3.936331e-05<br>p4 = 3.103138e-03<br>p5 = 7.492099e-01<br>p6 = 4.704934e-03      |
| 中指     | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image019.webp)<!-- image-align: {"align":"center"} --><br>y = -1.3667e-08x^5 + 1.3745e-06x^4 + -4.8315e-05x^3 + 0.0033341x^2 + 0.74168x + 0.012076<br>p1 = -1.366696e-08<br>p2 = 1.374499e-06<br>p3 = -4.831522e-05<br>p4 = 3.334065e-03<br>p5 = 7.416797e-01<br>p6 = 1.207550e-02       |
| 小指     | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image020.webp)<!-- image-align: {"align":"center"} --><br>y = -1.2037e-08x^5 + 1.0274e-06x^4 + -2.5723e-05x^3 + 0.0027485x^2 + 0.75074x + 0.00087657<br>p1 = -1.203748e-08<br>p2 = 1.027438e-06<br>p3 = -2.572295e-05<br>p4 = 2.748458e-03<br>p5 = 7.507384e-01<br>p6 = 8.765663e-04<br> |

## 灵巧手机械图纸相关

| 资料项目 | 文件 |
| --- | --- |
| 腕部快换座接口（对接公头） | [腕部转接法兰模型.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/mechanical/%E8%85%95%E9%83%A8%E8%BD%AC%E6%8E%A5%E6%B3%95%E5%85%B0%E6%A8%A1%E5%9E%8B.STEP) |
| 右手 3D 模型 | [rh1621hand右手模型.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/mechanical/rh1621hand%E5%8F%B3%E6%89%8B%E6%A8%A1%E5%9E%8B.STEP) |
| 左手 3D 模型 | [rh1621hand左手模型.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/mechanical/rh1621hand%E5%B7%A6%E6%89%8B%E6%A8%A1%E5%9E%8B.STEP) |
| 右手 URDF 模型 | [rh1621hand_y.7z](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/mechanical/rh1621hand_y.7z) |
| 左手 URDF 模型 | [rh1621hand_z.7z](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/mechanical/rh1621hand_z.7z) |
| 右手 URDF XML（MuJoCo） | [mojo_rh1621hand_y.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/mechanical/simulation/mojo_rh1621hand_y.zip) |
| 左手 URDF XML（MuJoCo） | [mojo_rh1621hand_z.7z](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/mechanical/simulation/mojo_rh1621hand_z.7z) |

