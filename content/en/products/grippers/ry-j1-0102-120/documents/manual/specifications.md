# Parameters of Two-Finger Gripper

## Performance Parameters

| Operating Voltage            | 24V                                      | Maximum stroke                   | 120mm                                 |
| ---------------------------- | ---------------------------------------- | -------------------------------- | ------------------------------------- |
| Maximum clamping force       | 150N                                     | Maximum Recommended Load         | 6kg                                   |
| Fastest opening/closing time | 0.56s/0.58s                              | Repeatability                    | ±0.04mm                               |
| Input Parameters             | Position, velocity, current              | Output Parameters                | Position, velocity, current           |
| Self-locking characteristic  | Mechanical self-locking is not supported | Gripper weight                   | 0.92kg                                |
| Recommended Environment      | 0\~45℃, < 85%RH<br>                      | Communication Physical Interface | CAN(1M)CANFD(1M+5M)<br>/RS485 (5M)/IO |
| Communication Protocol<br>   | RY-CAN/CANFD、RY-RS485、IO                 |                                  |                                       |

## Mechanical Related Parameters

<!-- table-widths: [300,600] -->

| Gripper dimensions (height × width × thickness) /mm |                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Appearance Dimensions<br>                           | ![Dimension 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image003.webp)<!-- image-size: 575x499 --><!-- image-align: {"align":"center"} --><br>![Dimension 2](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image004.webp)<!-- image-size: 575x588 --><!-- image-align: {"align":"center"} --><br>![Dimension 3](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image005.webp)<!-- image-align: {"align":"center"} --><br> |
| Quick Change for Wrist Drawing<br><br>              | For the specific 3D files, please refer to the content related to Chapter "Mechanical Drawings of Two-Finger Gripper"<br>![Quick change interface](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image006.webp)<!-- image-size: 575x634 --><!-- image-align: {"align":"center"} --><br>                                                                           |

## Electrical Related Parameters

The operating voltage range of the two-finger gripper is 24V, with a maximum power of <200W; the power supply shall be configured as 24V\@10A for adaptation.

### Interface Cable Wiring Sequence

<!-- table-widths: [350,70,200,89] -->

| Bottom of the two-finger gripper Power + CAN interface connector \*2<br>Female: XT30PW (2+ 2)-M.G.B<br>Male: XT30 (2+ 2)-F.G.B                      |         |                                     |                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Pin Number                                                                                                                                          | signal  | Features                            | ![Power CAN connector](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image009.webp)<!-- image-size: 160x104 --><!-- image-align: {"align":"center"} --> |
| 1                                                                                                                                                   | VIN     | Power Input Positive Terminal (24V) |                                                                                                                          |
| 2                                                                                                                                                   | GND     | Power Input Negative Terminal (0V)  |                                                                                                                          |
| 3                                                                                                                                                   | CAN_L   | CAN_L                               |                                                                                                                          |
| 4                                                                                                                                                   | CAN_H   | CAN_H                               |                                                                                                                          |
| 1pcs connector for serial port + IO interface at the bottom of the two-finger gripper: female connector: ZX-SH1.0-4PWT; male connector: ZX-SH1.0-DZ |         |                                     |                                                                                                                          |
| 1                                                                                                                                                   | IO1     | IO port 1                           | ![IO connector](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image007.webp)<!-- image-size: 173x135 --><!-- image-align: {"align":"center"} --><br>    |
| 2                                                                                                                                                   | IO2     | IO Port 2                           |                                                                                                                          |
| 3                                                                                                                                                   | IO3     | IO Port 3                           |                                                                                                                          |
| 4                                                                                                                                                   | IO4     | I/O Port 4                          |                                                                                                                          |
| 1 x RS485 interface connector at the bottom of the two-finger gripper: female connector: ZX-MX1.25-2PWZ; male connector: ZX-MX1.25-2PJK             |         |                                     |                                                                                                                          |
| 1                                                                                                                                                   | RS485_B | RS485_B                             | ![RS485 connector](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/images/manual/image008.webp)<!-- image-size: 71x79 --><!-- image-align: {"align":"center"} --><br>   |
| 2                                                                                                                                                   | RS485_A | RS485_A                             |                                                                                                                          |

<!-- block-style: {"cells":[[{"paragraphs":[null,null,null],"paragraphBreaks":[0,0,0]},{},{},{}],[{},{},{},{}],[{},{},{},{}],[{},{},{},{}],[{},{},{},{}],[{},{},{},{}],[{},{},{},{}],[{},{},{},{}],[{},{},{},{}],[{},{},{},{}],[{},{},{},{}],[{},{},{},{}],[{},{},{},{}],[{},{},{},{}]]} -->

## Mechanical Drawings of Two-Finger Gripper

| Item | File or location |
| --- | --- |
| Quick-change wrist mount interface | See the wrist quick-change drawing under “Mechanical Related Parameters”. |
| Gripper 3D model (v1.0) | [RY-0102-120.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/mechanical/RY-0102-120.STEP) |
| URDF model (v1.0) | [120.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-120/mechanical/120.zip) |

