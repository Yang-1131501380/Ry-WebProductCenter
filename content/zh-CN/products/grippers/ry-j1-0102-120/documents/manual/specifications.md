# 技术参数与机械资料

## 性能参数

| 工作电压     | 24V                      | 最大行程   | 120mm                                 |
| -------- | ------------------------ | ------ | ------------------------------------- |
| 最大夹持力    | 150N                     | 最大推荐负载 | 6kg                                   |
| 最快开/合时间  | 0.56s/0.58s              | 重复定位精度 | ±0.04mm                               |
| 输入参数     | 位置、速度、电流                 | 输出参数   | 位置、速度、电流                              |
| 自锁特性     | 不支持机械自锁                  | 夹爪重量   | 0.92kg                                |
| 推荐环境     | 0\~45℃、< 85%RH<br>       | 通信物理接口 | CAN(1M)CANFD(1M+5M)<br>/RS485 (5M)/IO |
| 通信协议<br> | RY-CAN/CANFD、RY-RS485、IO |        |                                       |

## 机械相关参数

| 夹爪尺寸（高\*宽\*厚）/mm |                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 外观尺寸<br>         | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image003.webp)<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image004.webp)<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image005.webp)<br> |
| 腕部快换图纸<br><br>   | 具体3D文件请查看章节 二指夹爪机械图纸相关<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image006.webp)<br>                                                                   |

## 电气相关参数

二指夹爪工作电压范围为：24V，最大功率<200W，电源在适配时需达到24V\@10A的配置。

### 接口线材线序

<!-- table-widths: [323,91,130,0] -->

| 二指夹爪底部电源+CAN接口连接器\*2<br>母头：XT30PW(2+2)-M.G.B<br>公头：XT30(2+2)-F.G.B |         |             |                                                                  |
| ------------------------------------------------------------------ | ------- | ----------- | ---------------------------------------------------------------- |
| 引脚序号                                                               | 信号      | 功能          | ![image](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image009.webp)<!-- image-size: 200x130 -->   |
| 1                                                                  | VIN     | 电源输入正极(24V) |                                                                  |
| 2                                                                  | GND     | 电源输入负极(0V)  |                                                                  |
| 3                                                                  | CAN_L   | CAN_L       |                                                                  |
| 4                                                                  | CAN_H   | CAN_H       |                                                                  |
| 二指夹爪底部串口+IO接口连接器\*1<br>母头：ZX-SH1.0-4PWT；<br>公头：ZX-SH1.0-DZ         |         |             |                                                                  |
| 1                                                                  | IO1     | IO口1        | ![image](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image007.webp)<!-- image-size: 200x156 --> |
| 2                                                                  | IO2     | IO口2        |                                                                  |
| 3                                                                  | IO3     | IO口3        |                                                                  |
| 4                                                                  | IO4     | IO口4        |                                                                  |
| 二指夹爪底部RS485接口连接器\*1<br>母头：ZX-MX1.25-2PWZ；<br>公头：ZX-MX1.25-2PJK     |         |             |                                                                  |
| 1                                                                  | RS485_B | RS485_B     | ![image](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image008.webp)<!-- image-size: 200x222 --> |
| 2                                                                  | RS485_A | RS485_A     |                                                                  |

## 二指夹爪机械图纸相关

| 资料项目 | 文件或位置 |
| --- | --- |
| 腕部快换座接口 | 见本章「机械相关参数」中的腕部快换图纸。 |
| 夹爪 3D 模型（v1.0） | [RY-0102-120.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/mechanical/RY-0102-120.STEP) |
| URDF 模型（v1.0） | [120.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/mechanical/120.zip) |
