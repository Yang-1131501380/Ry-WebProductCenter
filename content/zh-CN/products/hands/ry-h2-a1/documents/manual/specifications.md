# 技术参数与机械资料

## 性能参数

标准版参数：

| 手指数            | 5                                                       | 最快开/合时间    | 0.25s                                                |
| -------------- | ------------------------------------------------------- | ---------- | ---------------------------------------------------- |
| 自由度            | 6                                                       | 电流控制精度     | 10mA                                                 |
| 运动关节           | 11                                                      | 重复定位精度     | ±0.3mm                                               |
| 驱动方式           | 电机驱动                                                    | 整手最大抓握力    | 50N                                                  |
| 整手重量           | 0.56kg（标准版）                                             | 伸直状态最大指尖力  | 10N                                                  |
| 工作电压           | 24\~60V                                                 | 最大推荐负载     | 5kg                                                  |
|                |                                                         | 拇指横向旋转范围   | 0\~122°                                              |
| 静态电流           | 112±10mA\@24V                                           | 大拇指弯曲角度    | 0\~57.9°                                             |
| 额定电流（持续电流）<br> | ≤1.7A\@24V<br>                                          | 四指弯曲角度<br> | 食指：0\~90°<br>中指：0\~90°<br>无名指：0\~90°<br>小拇指：0\~87.1° |
| 峰值电流           | ＜10A\@24V                                               | 大拇指侧摆最快速度  | 320° /s                                              |
| 通信协议           | CAN(1M)CANFD(1M+5M)<br>/RS485 (5M)/EtherCAT             | 大拇指弯曲最快速度  | 223° /s<br>                                          |
| 控制接口           | CAN/CANFD/RS485/EtherCAT                                | 四指弯曲最快速度   | 308° /s<br>                                          |
| 控制方式           | - 位置 + 速度  <br>- 位置  +  速度 + 最大电流/力限制  <br>- 速度<br>- 电流 | 手传动类型<br>  | 蜗轮蜗杆                                                 |

## 机械相关参数

| 手尺寸（高\*宽\*厚）/mm           |                                                                                                                       |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| v1.4 外观尺寸-左手<br>          | ![H2-04.jpg](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image017.webp)<!-- image-align: {"align":"center"} --><br>                              |
| v1.4外观尺寸-右手<br>           | ![H2-05.jpg](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image018.webp)<!-- image-align: {"align":"center"} --><br>                              |
| 腕部快换座接口<br>（对接公头）<br><br> | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/manual/image007.webp)<!-- image-align: {"align":"center"} --><br>具体3D文件请查看章节 灵巧手使用须知→灵巧手机械图纸相关 |

## 电气相关参数

灵巧手工作电压范围为：24V\~60V，最大功率<240W，电源在适配时需达到24V 10A的配置。

### 接口线材线序

![H2-09.jpg](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image021.webp)<!-- image-align: {"align":"center"} -->

| 灵巧手底部接口连接器型号<br>母头：X2026WVS-2x06D-LPSW<br>公头：X2026H-2X06D-N0 |         |                |      |     |               |
| :----------------------------------------------------------- | :------ | :------------- | :--- | :-- | :------------ |
| 引脚序号                                                         | 信号      | 功能             | 引脚序号 | 信号  | 功能            |
| 1                                                            | VIN     | 电源输入正极(24-60V) | 2    | H_B | CAN_H/RS485_B |
| 3                                                            | GND     | 电源输入负极0V       | 4    | L_A | CAN_L/RS485_A |
| 5                                                            | USB_5V  | 视觉版相机USB接口5V   | 6    | T+  | EtherCAT_T+   |
| 7                                                            | USB_DM  | 视觉版相机USB接口DM   | 8    | T-  | EtherCAT_T-   |
| 9                                                            | USB_DP  | 视觉版相机USB接口DP   | 10   | R+  | EtherCAT_R+   |
| 11                                                           | USB_GND | 视觉版相机USB接口GND  | 12   | R-  | EtherCAT_R-   |

<!-- block-style: {"cells":[[{"paragraphs":[null,null,null],"paragraphBreaks":[0,0,0]},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}]]} -->

## 软件相关参数

手指与ID映射关系

<!-- table-widths: [150,375,375] -->

| 说明/手指  | 左手                                                                                       | 右手                                                                                       |
| ------ | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 手指对应ID | ![H2-07.jpg](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image020.webp)<!-- image-align: {"align":"center"} --><br> | ![H2-06.jpg](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/manual/image014.webp)<!-- image-align: {"align":"center"} --><br> |

手指的角度运动范围，以及被动关节2和关节1的机械关系，请参考下表：

<!-- table-widths: [100,70,150,100,480] -->

| **说明** | **id** | **指令位置范围** | **关节1角度**    | **关节2角度 与关节1的关系**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------ | ------ | ---------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 拇指侧摆   | 1      | 0\~4095    | 0\~121.9度    |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 拇指弯曲   | 2<br>  | 0\~4095    | 0\~57.9度<br> | p1 = 5.185104e-09<br>p2 = -4.052725e-07<br>p3 = 2.219275e-05<br>p4 = 2.597429e-03<br>p5 = 8.771491e-01<br>p6 = -1.358107e-03<br>5th Degree Polynomial Fit:<br>y = 5.185103914302406e-09x^5 + -4.05272459316282e-07x^4 + 2.2192749992367778e-05x^3 + 0.002597429367340101x^2 + 0.8771490947092171x + -0.0013581070788121125<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/manual/image008.webp)<!-- image-align: {"align":"center"} --><br>                                                                            |
| 食指弯曲   | 3      | 0\~4095    | 0\~90度<br>   | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/manual/image011.webp)<!-- image-align: {"align":"center"} --><br>Polynomial coefficients (6 decimal places):<br>p1 = 5.479370e-09<br>p2 = -1.195808e-06<br>p3 = 1.322020e-04<br>p4 = -1.220498e-02<br>p5 = 1.787710e+00<br>p6 = 1.771640e-02<br>5th Degree Polynomial Fit:<br>y = 5.479369868615671e-09x^5 + -1.1958076874238342e-06x^4 + 0.00013220201243385561x^3 + -0.01220497988167919x^2 + 1.787709939844394x + 0.017716399913049487 |
| 中指弯曲   | 4      | 0\~4095    | 0\~90度<br>   | p1 = 9.705609e-09<br>p2 = -2.071138e-06<br>p3 = 1.861858e-04<br>p4 = -1.136119e-02<br>p5 = 1.622136e+00<br>p6 = -5.135984e-01<br>5th Degree Polynomial Fit:<br>y = 9.705609085840111e-09x^5 + -2.071137946904778e-06x^4 + 0.00018618584567884098x^3 + -0.011361194969473666x^2 + 1.6221355976644407x + -0.513598392523308<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/manual/image009.webp)<!-- image-align: {"align":"center"} --><br>                                                                             |
| 无各指弯曲  | 5      | 0\~4095    | 0\~90度       | p1 = 5.479370e-09<br>p2 = -1.195808e-06<br>p3 = 1.322020e-04<br>p4 = -1.220498e-02<br>p5 = 1.787710e+00<br>p6 = 1.771640e-02<br>5th Degree Polynomial Fit:<br>y = 5.479369868615671e-09x^5 + -1.1958076874238342e-06x^4 + 0.00013220201243385561x^3 + -0.01220497988167919x^2 + 1.787709939844394x + 0.017716399913049487<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/manual/image011.webp)<!-- image-align: {"align":"center"} --><br>                                            |
| 小拇指弯曲  | 6      | 0\~4095    | 0\~87.1度<br> | p1 = 8.199181e-09<br>p2 = -2.002467e-06<br>p3 = 2.266588e-04<br>p4 = -1.838209e-02<br>p5 = 2.003300e+00<br>p6 = 4.729477e-02<br>y = 8.199180632891187e-09x^5 + -2.0024672032914967e-06x^4 + 0.00022665878136395972x^3 + -0.01838208570951543x^2 + 2.003300379878457x + 0.0472947707126879<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/manual/image010.webp)<!-- image-align: {"align":"center"} --><br>                                                                                                             |

## 灵巧手机械图纸相关

| 资料项目 | 文件 |
| --- | --- |
| 腕部快换座接口（对接公头） | [RY-H2-0611B手腕接口.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/mechanical/RY-H2-0611B%E6%89%8B%E8%85%95%E6%8E%A5%E5%8F%A3.STEP)<br> |
| 右手 3D 模型（v1.0） | [RY-H2-0611B右手.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/mechanical/RY-H2-0611B%E5%8F%B3%E6%89%8B.STEP)<br> |
| 左手 3D 模型（v1.0） | [RY-H2-0611B左手.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/mechanical/RY-H2-0611B%E5%B7%A6%E6%89%8B.STEP)<br> |
| 右手 URDF 模型（v1.0） | [0611B_RHAND.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/mechanical/0611B_RHAND.zip) |
| 左手 URDF 模型（v1.0） | [0611B_LHAND.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/mechanical/0611B_LHAND.zip) |

