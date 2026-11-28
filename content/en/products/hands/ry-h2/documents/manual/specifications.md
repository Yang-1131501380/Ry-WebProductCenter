# Dexterous Hand Parameters

## Performance Parameters

![RY-H2 Performance](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image049.webp)<!-- image-align: {"align":"center"} -->

Standard Version Specifications:

<!-- table-widths: [200,350,350,100] -->

| finger count                       | 5                                                                                                    | Fastest opening/closing time              | 0.26s                                                                                          |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------- |
| degrees of freedom                 | 6                                                                                                    | Current control accuracy                  | 10mA                                                                                           |
| kinematic joint                    | 11                                                                                                   | Repeatability                             | ±0.3mm                                                                                         |
| Driving Method                     | motor drive                                                                                          | Maximum grip strength of the entire hand  | 88N                                                                                            |
| Weight of the full set             | 0.615kg (Standard Version), 0.627kg (Haptic Version)                                                 | Maximum fingertip force in extended state | 10N                                                                                            |
| Operating Voltage                  | 24\~60V                                                                                              | Maximum Recommended Load                  | 10kg                                                                                           |
|                                    |                                                                                                      | Thumb lateral rotation range              | 0\~134.9°                                                                                      |
| quiescent current                  | 90±10mA\@24V                                                                                         | Thumb flexion angle                       | 0\~40°                                                                                         |
| Rated current (continuous current) | ≤1.7A\@24V                                                                                           | Four-Finger Flexion Angle                 | Index finger: 0~~87°<br>Middle finger: 0~~90°<br>Ring finger: 0~~90°<br>Pinky finger: 0~~88.5° |
| Peak Current                       | ＜10A\@24V                                                                                            | Maximum lateral swing speed of the thumb  | 302° /s                                                                                        |
| Communication Protocol             | CAN(1M)CANFD(1M+5M)<br>/RS485 (5M)/EtherCAT                                                          | Maximum flexion speed of the thumb        | 156° /s                                                                                        |
| control interface                  | CAN/CANFD/RS485/EtherCAT                                                                             | Maximum flexion speed of four fingers     | 342° /s                                                                                        |
| Control Mode                       | - Position + Velocity<br>- Position + Velocity + Maximum Current/Force Limit<br>- speed<br>- current | Manual transmission type                  | Worm and Worm Gear                                                                             |

Sensing System (Optional):

| tactile sensor             | Tactile fingertip sensor<br>(pressure, perceived micro-force) |
| -------------------------- | ------------------------------------------------------------- |
| number of tactile channels | 8                                                             |
| Minimum Perceptibility     | ≤0.15N                                                        |
| Measuring range            | 0.15\~30N                                                     |
| sampling frequency         | 100Hz                                                         |
| Force resolution           | 0.01N                                                         |

## Mechanical Related Parameters

<!-- table-widths: [300,600] -->

| Hand dimensions (height \* width \* depth) /mm             | 210*105*50.3                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.4 Dimensional Specification - Left Hand                 | ![Left hand dimensions](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image019.webp)<!-- image-size: 600x750 --><!-- image-align: {"align":"center"} -->                                                                                                                                                                                                          |
| v1.4 Appearance Dimensions - Right Hand                    | ![Right hand dimensions](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image020.webp)<!-- image-size: 600x767 --><!-- image-align: {"align":"center"} -->                                                                                                                                                                                                        |
| Quick-change wrist base interface (male docking connector) | ![Wrist interface](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image051.webp)<!-- image-size: 600x629 --><!-- image-align: {"align":"center"} --><br>For specific 3D files, please refer to the section Instructions for Use of Dexterous Hand → Related Mechanical Drawings of Dexterous Hand |

## Electrical related parameters

**CAUTION!!! When connecting the M8 aviation cable, be sure to align the small protrusion or groove on the M8 aviation plug first, push it forward gently, then tighten the outer nut. Do not force insertion or power on without proper alignment (this may very likely burn the motherboard)**

### Wire Sequence (Without RJ45 Connector)

| **New Pattern (Note the positions of the breakout points and gaps):**<br>![Wire sequence 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image021.webp)<!-- image-align: {"align":"center"} --><br>![Wire sequence 2](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image023.webp)<!-- image-align: {"align":"center"} --> |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|                                                                                                                                                                                                                                                                                                                 |

The operating voltage range of the dexterous hand is 24V\~60V, with a maximum power of less than 240W; the power supply shall be configured as 24V 10A during adaptation.

### Wire Sequence (with RJ45 Connector)

![RJ45 connector](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image023.webp)<!-- image-align: {"align":"center"} -->

![RJ45 pinout](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image052.webp)<!-- image-align: {"align":"center"} -->

Crimping tool (trim the wires to be crimped neatly, and make sure the wire ends reach the maximum position before crimping; otherwise, the connection may be loose or even fall off)

Crimping Effect Demonstration

![Crimping effect](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image053.webp)<!-- image-align: {"align":"center"} -->

## Software-related parameters

Mapping relationship between fingers and IDs

<!-- table-widths: [150,375,375] -->

| Description/Finger      | Left Hand                                                                                                                | Right Hand                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Finger Corresponding ID | ![Left hand IDs](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image035.webp)<!-- image-size: 350x388 --><!-- image-align: {"align":"center"} --> | ![Right hand IDs](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image036.webp)<!-- image-size: 350x396 --><!-- image-align: {"align":"center"} --> |

Correspondence of angles of each joint:

fz11 corresponds to the abduction of the thumb, fz12 refers to the first flexion joint (active joint) of the thumb, fz13 denotes the second flexion joint (passive joint) of the thumb, and the other fingers follow the same rule.

![Joint angles](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image023.webp)<!-- image-align: {"align":"center"} -->

For the range of angular motion of the fingers and the mechanical relationship between the passive joint 2 and joint 1, please refer to the following table:

<!-- table-widths: [100,70,150,100,480] -->

| **Description**        | **id** | **Instruction Location Range** | **Joint 1 Angle** | **Relationship between Joint 2 Angle and Joint 1**                                                                                             |
| ---------------------- | ------ | ------------------------------ | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Thumb abduction        | 1      | 0\~4095                        | 0\~ 134.9 degrees | -                                                                                                                                              |
| Bend the thumb         | 2      | 0\~4095                        | 0\~40°C           | p =  0.000329   -0.035054   2.558963  0.272863<br>![Thumb relationship](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image024.webp)<!-- image-align: {"align":"center"} --> |
| bend the index finger  | 3      | 0\~4095                        | 0\~87 degrees     | p = 0.000010  -0.004996  1.426094  -0.044273<br>![Index relationship](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/image034.webp)<!-- image-align: {"align":"center"} -->    |
| bend the middle finger | 4      | 0\~4095                        | 0\~90 degrees     | p = 0.000002  -0.002910  1.283182  -0.088568<br>![Middle relationship](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image025.webp)<!-- image-align: {"align":"center"} -->  |
| Ring finger flexion    | 5      | 0\~4095                        | 0\~90 degrees     | p = 0.000010  -0.004996  1.426094  -0.044273<br>![Ring relationship](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/image034.webp)<!-- image-align: {"align":"center"} -->     |
| Little finger flexion  | 6      | 0\~4095                        | 0\~88.5 degrees   | p = 0.000016  -0.006612  1.529302  -0.011082<br>![Pinky relationship](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image017.webp)<!-- image-align: {"align":"center"} -->      |

## Related to Dexterous Hand Mechanical Drawings

<!-- table-widths: [280,292] -->

| Item | File |
| --- | --- |
| Quick-change wrist mount interface (male docking connector) | [docking-male-connector.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/mechanical/%E5%AF%B9%E6%8E%A5%E5%85%AC%E5%A4%B4.STEP) |
| Right-hand 3D model (v1.4) | [RH2-0611-right-hand.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/mechanical/RH2-0611-%E5%8F%B3%E6%89%8B.STEP) |
| Left-hand 3D model (v1.4) | [RH2-0611-left-hand.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/mechanical/RH2-0611-%E5%B7%A6%E6%89%8B.STEP) |
| Right-hand URDF model (v1.4) | [ruihand6y.7z](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/mechanical/ruihand6y.7z) |
| Left-hand URDF model (v1.4) | [ruihand6z.7z](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/mechanical/ruihand6z.7z) |

