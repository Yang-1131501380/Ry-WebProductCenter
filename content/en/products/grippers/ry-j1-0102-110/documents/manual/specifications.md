# Technical Parameters and Mechanical Data

**Parameters of Two-Finger Gripper**

## Performance Parameters

| Operating Voltage            | 24\~48V                             | Maximum stroke                   | 110mm                                       |
| ---------------------------- | ----------------------------------- | -------------------------------- | ------------------------------------------- |
| Maximum clamping force       | 40N                                 | Maximum Recommended Load         | 2.5kg                                       |
| Fastest opening/closing time | <1s                                 | Repeatability                    | ±0.05mm                                     |
| Input Parameters             | Position, velocity, current         | Output Parameters                | Position, velocity, current                 |
| Self-locking characteristic  | Self-locking supported              | Gripper weight                   | 0.57kg                                      |
| Recommended Environment      | 0\~45℃, < 85%RH<br>                 | Communication Physical Interface | CAN(1M)CANFD(1M+5M)<br>/RS485 (5M)/EtherCAT |
| Communication Protocol<br>   | RY-CAN/CANFD, RY-RS485, RY-Ethercat |                                  |                                             |

## Mechanical Related Parameters

<!-- table-widths: [300,500] -->

| Gripper Dimensions (H*W*D)/mm                                           |                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Appearance Dimensions<br>                                               | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/images/manual/image001.webp)<!-- image-size: 575x475 --><!-- image-align: {"align":"center"} --><br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/images/manual/image002.webp)<!-- image-size: 575x552 --><!-- image-align: {"align":"center"} --><br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/images/manual/image003.webp)<!-- image-size: 575x734 --><!-- image-align: {"align":"center"} --><br> |
| Wrist Quick Change Adapter Interface<br>(Mating Male Connector)<br><br> | For the specific 3D files, please refer to the content related to Chapter "Mechanical Drawings of Two-Finger Gripper"<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/images/manual/image004.webp)<!-- image-size: 475x257 --><!-- image-align: {"align":"center"} --><br>                                                                                                          |

## Electrical Related Parameters

The operating voltage range of the two-finger gripper is: 24V\~ 48 V, with a maximum power of <200W; the power supply must meet the specification of 24V @8.3 A when being matched.

### Interface Cable Wiring Sequence

![RY-J1-0102-110 14-pin connector signal assignment](https://img.ruiyanrobot.com/ProductsCenter/en/products/grippers/ry-j1-0102-110/images/manual/image004.webp)<!-- image-align: {"align":"center"} -->

*14-pin connector signals; match each pin to the table below.*

| Model of the interface connector at the bottom<br> Female connector: ZX-SH1.0-14PWT<br>Male connector: ZX-SH1.0-14PJK |         |                                         |
| --------------------------------------------------------------------------------------------------------------------- | ------- | --------------------------------------- |
| Pin Number                                                                                                            | signal  | Features                                |
| 1                                                                                                                     | VIN     | Power Input Positive Pole (24V -48V)    |
| 2                                                                                                                     | VIN     | Power Input Positive Terminal (24V-48V) |
| 3                                                                                                                     | VIN     | Power Input Positive Terminal (24V-48V) |
| 4                                                                                                                     | GND     | Power Input Negative Terminal (0V)      |
| 5                                                                                                                     | GND     | Power Input Negative Terminal (0V)      |
| 6                                                                                                                     | GND     | Power Input Negative Terminal (0V)      |
| 7                                                                                                                     | CAN_H   | CAN_H                                   |
| 8                                                                                                                     | CAN_L   | CAN_L                                   |
| 9                                                                                                                     | 485_A   | 485_A                                   |
| 10                                                                                                                    | 485_B   | 485_B                                   |
| 11                                                                                                                    | ECAT_R- | ECAT_R-                                 |
| 12                                                                                                                    | ECAT_R+ | ECAT_R+                                 |
| 13                                                                                                                    | ECAT_T- | ECAT_T-                                 |
| 14                                                                                                                    | ECAT_T+ | ECAT_T+                                 |

<!-- block-style: {"cells":[[{"paragraphs":[null,null,null],"paragraphBreaks":[0,0,0]},{},{}],[{},{},{}],[{},{},{}],[{},{},{}],[{},{},{}],[{},{},{}],[{},{},{}],[{},{},{}],[{},{},{}],[{},{},{}],[{},{},{}],[{},{},{}],[{},{},{}],[{},{},{}],[{},{},{}],[{},{},{}]]} -->

## Related to the Mechanical Drawings of the Two-finger Gripper

<!-- table-widths: [300,600] -->

| Item | File |
| --- | --- |
| Quick-change wrist mount interface (male docking connector) | [bottom-cover.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/mechanical/%E5%BA%95%E7%9B%96.STEP) |
| Gripper 3D model (v1.0) | [RY-0102-110-40-assembly.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/mechanical/RY-0102-110-40%E8%A3%85%E9%85%8D%E4%BD%93.STEP) |
| URDF model (v1.0) | [110.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/mechanical/110.zip) |

