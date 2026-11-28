# 技术参数与机械资料

## 性能参数

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image018.webp)<!-- image-align: {"align":"center"} -->

标准版参数：

| 手指数            | 5                                                       | 最快开/合时间    | 0.26s                                                |
| -------------- | ------------------------------------------------------- | ---------- | ---------------------------------------------------- |
| 自由度            | 6                                                       | 电流控制精度     | 10mA                                                 |
| 运动关节           | 11                                                      | 重复定位精度     | ±0.3mm                                               |
| 驱动方式           | 电机驱动                                                    | 整手最大抓握力    | 88N                                                  |
| 整手重量           | 0.615kg（标准版）、0.627kg（触觉版）                               | 伸直状态最大指尖力  | 10N                                                  |
| 工作电压           | 24\~60V                                                 | 最大推荐负载     | 10kg                                                 |
|                |                                                         | 拇指横向旋转范围   | 0\~134.9°                                            |
| 静态电流           | 90±10mA\@24V                                            | 大拇指弯曲角度    | 0\~40°                                               |
| 额定电流（持续电流）<br> | ≤1.7A\@24V<br>                                          | 四指弯曲角度<br> | 食指：0\~87°<br>中指：0\~90°<br>无名指：0\~90°<br>小拇指：0\~88.5° |
| 峰值电流           | ＜10A\@24V                                               | 大拇指侧摆最快速度  | 302° /s                                              |
| 通信协议           | CAN(1M)CANFD(1M+5M)<br>/RS485 (5M)/EtherCAT             | 大拇指弯曲最快速度  | 156° /s<br>                                          |
| 控制接口           | CAN/CANFD/RS485/EtherCAT                                | 四指弯曲最快速度   | 342° /s                                              |
| 控制方式           | - 位置 + 速度  <br>- 位置  +  速度 + 最大电流/力限制  <br>- 速度<br>- 电流 | 手传动类型<br>  | 蜗轮蜗杆                                                 |

感知系统(选配)：

| 触觉传感器 | 指尖触觉传感器<br>(压力、感知微力) |
| ----- | -------------------- |
| 触觉通道数 | 8                    |
| 最小感知力 | ≤0.15N               |
| 测量范围  | 0.15\~30N            |
| 采样频率  | 100Hz                |
| 力分辨率  | 0.01N                |

## 机械相关参数

<!-- table-widths: [207,465] -->

| 手尺寸（高\*宽\*厚）/mm  | 210\*105\*50.3                                                                                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.4 外观尺寸-左手<br> | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image019.webp)<!-- image-size: 465x581 --><!-- image-align: {"align":"center"} --><br>                                                                                            |
| v1.4外观尺寸-右手<br>  | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image020.webp)<!-- image-size: 465x594 --><!-- image-align: {"align":"center"} --><br>                                                                                            |
| 腕部快换座接口（对接公头）    | ![image051.webp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image051.webp)<!-- image-size: 465x487 --><!-- image-align: {"align":"center"} --><br>具体3D文件请查看章节 灵巧手使用须知→灵巧手机械图纸相关 |

## 电气相关参数

**注意！！！在接插M8航插线时请务必先对齐M8航插头上的小凸点或凹槽，轻轻前推一下然后旋紧外周螺母即可！切勿在未对齐的情况下强行插入或上电（极有可能造成主板烧坏）**

### 线材线序（不带水晶头）

| **新模式(注意突点与缺口位置)：**                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image021.webp)<!-- image-align: {"align":"center"} --><br>![接线说明2.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image022.webp)<!-- image-align: {"align":"center"} --> |

<!-- block-style: {"align":"center"} -->

灵巧手工作电压范围为：24V\~60V，最大功率<240W，电源在适配时需达到24V 10A的配置。

### 线材线序（带水晶头）

![image061.jpg](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image061.webp)<!-- image-align: {"align":"center"} -->

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image052.webp)<!-- image-align: {"align":"center"} -->

压接器（将需要压接的线头整齐的剪去，压接前注意线头是否到达最大处，否则可能不牢固甚至脱落）

压接效果展示

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image053.webp)<!-- image-align: {"align":"center"} -->

## 软件相关参数

手指与ID映射关系

<!-- table-widths: [150,375,375] -->

| 说明/手指  | 左手                                                                                                 | 右手                                                                                                 |
| ------ | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 手指对应ID | ![image-045.webp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image026.webp)<!-- image-align: {"align":"center"} --><br><br> | ![image-046.webp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image027.webp)<!-- image-align: {"align":"center"} --><br><br> |

<!-- block-style: {"align":"left","cells":[[{},{},{}],[{},{"paragraphs":[null,null],"paragraphBreaks":[0,1]},{"paragraphs":[null,null],"paragraphBreaks":[0,1]}]]} -->

各关节角度对应关系：

fz11为大拇指侧摆，fz12为大拇指弯曲关节1（主动关节），fz13为大拇指弯曲关节2（被动关节），其他手指依此类推。

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image023.webp)<!-- image-align: {"align":"center"} -->

手指的角度运动范围，以及被动关节2和关节1的机械关系，请参考下表：

<!-- table-widths: [100,70,150,100,480] -->

| **说明**   | **id** | **指令位置范围** | **关节1角度**    | **关节2角度 与关节1的关系**                                                                                                                                                  |
| -------- | ------ | ---------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 拇指侧摆     | 1      | 0\~4095    | 0\~134.9度    | -                                                                                                                                                                  |
| 拇指弯曲<br> | 2      | 0\~4095    | 0\~40度<br>   | p =  0.000329   -0.035054   2.558963  0.272863<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image024.webp)<!-- image-align: {"align":"center"} -->                             |
| 食指弯曲     | 3      | 0\~4095    | 0\~87度<br>   | p = 0.000010  -0.004996  1.426094  -0.044273<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image034.webp)<!-- image-align: {"align":"center"} --> |
| 中指弯曲     | 4      | 0\~4095    | 0\~90度       | p = 0.000002  -0.002910  1.283182  -0.088568<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image025.webp)<!-- image-align: {"align":"center"} -->                               |
| 无各指弯曲    | 5      | 0\~4095    | 0\~90度       | p = 0.000010  -0.004996  1.426094  -0.044273<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image034.webp)<!-- image-align: {"align":"center"} --> |
| 小拇指弯曲    | 6      | 0\~4095    | 0\~88.5度<br> | p = 0.000016  -0.006612  1.529302  -0.011082<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image017.webp)<!-- image-align: {"align":"center"} -->                               |

## 灵巧手机械图纸相关

| 资料项目 | 文件 |
| --- | --- |
| 腕部快换座接口（对接公头） | [对接公头.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/mechanical/%E5%AF%B9%E6%8E%A5%E5%85%AC%E5%A4%B4.STEP)<br> |
| 右手 3D 模型（v1.4） | [RH2-0611-右手.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/mechanical/RH2-0611-%E5%8F%B3%E6%89%8B.STEP)<br> |
| 左手 3D 模型（v1.4） | [RH2-0611-左手.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/mechanical/RH2-0611-%E5%B7%A6%E6%89%8B.STEP)<br> |
| 右手 URDF 模型（v1.4） | [ruihand6y.7z](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/mechanical/ruihand6y.7z) |
| 左手 URDF 模型（v1.4） | [ruihand6z.7z](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/mechanical/ruihand6z.7z) |

