# 技术参数与机械资料

## 性能参数

标准版参数：

| 手指数            | 5                                                       | 最快开/合时间    | 0.21s                                                      |
| -------------- | ------------------------------------------------------- | ---------- | ---------------------------------------------------------- |
| 自由度            | 6                                                       | 电流控制精度     | 10mA                                                       |
| 运动关节           | 11                                                      | 重复定位精度     | ±0.2mm                                                     |
| 驱动方式           | 电机驱动                                                    | 整手最大抓握力    | 30N                                                        |
| 整手重量           | 278g                                                    | 伸直状态最大指尖力  | 5N                                                         |
| 工作电压           | 24\~60V                                                 | 最大推荐负载     | 2kg                                                        |
|                |                                                         | 拇指横向旋转范围   | 0\~130.1°                                                  |
| 静态电流           | 65±10mA\@24V                                            | 大拇指弯曲角度    | 0\~68.2°                                                   |
| 额定电流（持续电流）<br> | ≤1.62A\@24V<br>                                         | 四指弯曲角度<br> | 食指：0\~94.5°<br>中指：0\~94.5°<br>无名指：0\~94.5°<br>小拇指：0\~94.0° |
| 峰值电流           | ＜10A\@24V                                               | 大拇指侧摆最快速度  | 664° /s                                                    |
| 通信协议           | CAN(1M)CANFD(1M+5M)<br>/RS485 (5M)/EtherCAT             | 大拇指弯曲最快速度  | 328° /s<br>                                                |
| 控制接口           | CAN/CANFD/RS485/EtherCAT                                | 四指弯曲最快速度   | 446° /s                                                    |
| 控制方式           | - 位置 + 速度  <br>- 位置  +  速度 + 最大电流/力限制  <br>- 速度<br>- 电流 | 手传动类型<br>  | 蜗轮蜗杆                                                       |

## 机械相关参数

<!-- table-widths: [207,465] -->

| 手尺寸（高\*宽\*厚）/mm  |                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------- |
| v1.4 外观尺寸-左手<br> | ![H6_画板 1.jpg](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image022.webp)<!-- image-size: 465x329 --><!-- image-align: {"align":"center"} --><br>                                |
| v1.4外观尺寸-右手<br>  | ![H6-02.jpg](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image019.webp)<!-- image-size: 465x329 --><!-- image-align: {"align":"center"} --><br>                                  |
| 手腕接口<br>         | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/manual/image008.webp)<!-- image-size: 465x397 --><!-- image-align: {"align":"center"} --><br>具体3D文件请查看章节 灵巧手使用须知→灵巧手机械图纸相关<br> |

## 电气相关参数

灵巧手工作电压范围为：24V\~60V，最大功率<240W，电源在适配时需达到24V 10A的配置。

### 接口线材线序

![image012.jpg](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image030.webp)<!-- image-align: {"align":"center"} -->

<!-- table-widths: [275,0,0,0,0,0] -->

| 灵巧手底部接口连接器型号<br>母头：X2026WVS-2x06D-LPSW<br>公头：X2026H-2X06D-N0 |     |                 |      |    |               |
| ------------------------------------------------------------ | --- | --------------- | ---- | -- | ------------- |
| 引脚序号                                                         | 信号  | 功能              | 引脚序号 | 信号 | 功能            |
| 1                                                            | VIN | 电源输入正极(24-60V)  | 2    | T+ | EtherCAT \_T+ |
| 3                                                            | H_A | CANFD_H/RS485_A | 4    | T- | EtherCAT \_T- |
| 5                                                            | L_B | CANFD_L/RS485_B | 6    | R+ | EtherCAT \_R+ |
| 7                                                            | GND | 电源输入负极(0V)      | 8    | R- | EtherCAT \_R- |

<!-- block-style: {"cells":[[{"paragraphs":[null,null,null],"paragraphBreaks":[0,0,0]},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}]]} -->

## 软件相关参数

手指与ID映射关系

<!-- table-widths: [150,375,375] -->

| 说明/手指  | 左手                                                                                                                   | 右手                                                                                                                   |
| ------ | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 手指对应ID | ![H6-02.jpg](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image020.webp)<!-- image-size: 350x247 --><!-- image-align: {"align":"center"} --><br> | ![H6-03.jpg](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/manual/image014.webp)<!-- image-size: 350x247 --><!-- image-align: {"align":"center"} --><br> |

各关节角度对应关系：

fz11为大拇指侧摆，fz12为大拇指弯曲关节1（主动关节），fz13为大拇指弯曲关节2（被动关节），其他手指依此类推。

手指的角度运动范围，以及被动关节2和关节1的机械关系，请参考下表：

<!-- table-widths: [100,70,150,100,480] -->

| **说明** | **id** | **指令位置范围** | **关节1角度**    | **关节2角度 与关节1的关系**                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------ | ------ | ---------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 拇指侧摆   | 1      | 0\~4095    | 0\~130.1度    | -                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 拇指弯曲   | 2<br>  | 0\~4095    | 0\~68.2度<br> | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/manual/image009.webp)<!-- image-align: {"align":"center"} --><br>p1 = 1.899775e-08<br>p2 = -1.913215e-06<br>p3 = 7.644579e-05<br>p4 = 3.224161e-03<br>p5 = 8.127859e-01<br>p6 = 3.986980e-02<br>5th Degree Polynomial Fit:<br>y = 1.899775304637399e-08x^5 + -1.9132149647152814e-06x^4 + 7.644578554884763e-05x^3 + 0.0032241613830838395x^2 + 0.8127858594860695x + 0.03986980257172779                                      |
| 食指弯曲   | 3      | 0\~4095    | 0\~94.5度<br> | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/manual/image012.webp)<!-- image-align: {"align":"center"} --><br>p1 = 1.538868e-08<br>p2 = -2.396749e-06<br>p3 = 1.056298e-04<br>p4 = 5.748371e-03<br>p5 = 3.687957e-01<br>p6 = -8.874625e-02<br>5th Degree Polynomial Fit:<br>y = 1.538868081177917e-08x^5 + -2.3967485619226486e-06x^4 + 0.00010562976013717261x^3 + 0.005748371283266212x^2 + 0.36879569130256573x + -0.08874625002744171     |
| 中指弯曲   | 4      | 0\~4095    | 0\~94.5度<br> | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/manual/image010.webp)<!-- image-align: {"align":"center"} --><br>p1 = 9.819522e-09<br>p2 = -1.398871e-06<br>p3 = 4.400782e-05<br>p4 = 7.111111e-03<br>p5 = 3.122564e-01<br>p6 = -5.025361e-02<br>5th Degree Polynomial Fit:<br>y = 9.819522194988613e-09x^5 + -1.3988710565003704e-06x^4 + 4.400781830123551e-05x^3 + 0.007111111412838414x^2 + 0.31225636702984805x + -0.05025360766850667<br><br>                            |
| 无各指弯曲  | 5      | 0\~4095    | 0\~94.5度     | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/manual/image012.webp)<!-- image-align: {"align":"center"} --><br>p1 = 1.538868e-08<br>p2 = -2.396749e-06<br>p3 = 1.056298e-04<br>p4 = 5.748371e-03<br>p5 = 3.687957e-01<br>p6 = -8.874625e-02<br>5th Degree Polynomial Fit:<br>y = 1.538868081177917e-08x^5 + -2.3967485619226486e-06x^4 + 0.00010562976013717261x^3 + 0.005748371283266212x^2 + 0.36879569130256573x + -0.08874625002744171<br> |
| 小拇指弯曲  | 6      | 0\~4095    | 0\~94度<br>   | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/manual/image011.webp)<!-- image-align: {"align":"center"} --><br>p1 = 1.806357e-08<br>p2 = -2.916391e-06<br>p3 = 1.427286e-04<br>p4 = 4.714249e-03<br>p5 = 3.691380e-01<br>p6 = -9.298454e-02<br>5th Degree Polynomial Fit:<br>y = 1.8063567121771772e-08x^5 + -2.916391356951792e-06x^4 + 0.0001427285614256809x^3 + 0.004714248693558056x^2 + 0.3691379598670226x + -0.09298454435895355                                     |

## 灵巧手机械图纸相关

| 资料项目 | 文件 |
| --- | --- |
| 手腕接口 | [S611手腕接口.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/mechanical/S611%E6%89%8B%E8%85%95%E6%8E%A5%E5%8F%A3.STEP)<br> |
| 右手 3D 模型（v1.0） | [RY-H6-S611右手.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/mechanical/RY-H6-S611%E5%8F%B3%E6%89%8B.STEP) |
| 左手 3D 模型（v1.0） | [RY-H6-S611左手.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/mechanical/RY-H6-S611%E5%B7%A6%E6%89%8B.STEP) |
| 右手 URDF 模型（v1.0） | [S611 right hand URDF file.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/mechanical/urdf/S611-right-hand-URDF-file.zip)<br> |
| 左手 URDF 模型（v1.0） | [S611 left hand URDF file.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/mechanical/urdf/S611-left-hand-URDF-file.zip)<br> |

