# Dexterous Hand Parameters

## Performance Parameters

Standard Version Specifications:

<!-- table-widths: [250,250,300,100] -->

| Number of fingers                      | 5                                                                                                    | Fastest opening/closing time              | 0.21s                                                                                                 |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| degrees of freedom                     | 6                                                                                                    | Current control accuracy                  | 10mA                                                                                                  |
| movable joint                          | 11                                                                                                   | Repeatability                             | ±0.2mm                                                                                                |
| Drive type                             | Motor Drive                                                                                          | Maximum grip strength of the entire hand  | 30N                                                                                                   |
| Weight of the whole hand               | 278g                                                                                                 | Maximum fingertip force in extended state | 5N                                                                                                    |
| Operating Voltage                      | 24\~60V                                                                                              | Maximum Recommended Load                  | 2kg                                                                                                   |
|                                        |                                                                                                      | Thumb lateral rotation range              | 0\~130.1°                                                                                             |
| quiescent current                      | 65±10mA\@24V                                                                                         | Thumb flexion angle                       | 0\~68.2°                                                                                              |
| Rated current (continuous current)<br> | ≤1.62A\@24V<br>                                                                                      | Four-finger flexion angle<br>             | Index finger: 0~~94.5°<br>Middle finger: 0~~94.5°<br>Ring finger: 0~~94.5°<br>Little finger: 0~~94.0° |
| Peak Current                           | ＜10A\@24V                                                                                            | Maximum lateral swing speed of the thumb  | 664° /s                                                                                               |
| Communication Protocol                 | CAN(1M)CANFD(1M+5M)<br>/RS485 (5M)/EtherCAT                                                          | Maximum flexion speed of the thumb        | 328° /s<br>                                                                                           |
| Control Interface                      | CAN/CANFD/RS485/EtherCAT                                                                             | Maximum bending speed of four fingers     | 446° /s                                                                                               |
| Control Mode                           | - Position + Velocity<br>- Position + Velocity + Maximum Current/Force Limit<br>- speed<br>- current | Manual transmission type<br>              | Worm Gear                                                                                             |

## Mechanical related parameters

<!-- table-widths: [300,600] -->

| Hand dimensions (height \* width \* depth) /mm |                                                                                                                                                                                                                                                                            |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.4 Physical Dimensions - Left Hand<br>       | ![Left hand dimensions](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image022.webp)<!-- image-size: 600x424 --><!-- image-align: {"align":"center"} --><br>                                                                                                                              |
| v1.4 Appearance Dimensions - Right Hand<br>    | ![Right hand dimensions](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image019.webp)<!-- image-size: 600x424 --><!-- image-align: {"align":"center"} --><br>                                                                                                                                             |
| wrist interface<br>                            | ![Wrist interface](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/manual/image008.webp)<!-- image-size: 600x513 --><!-- image-align: {"align":"center"} --><br>For the specific 3D files, please refer to the section Notes for Use of the Dexterous Hand → Related Mechanical Drawings of the Dexterous Hand<br> |

## Electrical related parameters

The operating voltage range of the dexterous hand is 24V\~60V, with a maximum power of <240W, and the power supply shall be configured as 24V 10A during adaptation.

### Interface Cable Wiring Sequence

![Wiring diagram](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image030.webp)<!-- image-align: {"align":"center"} -->

<!-- table-widths: [414,70,150,100,70,100] -->

| Model of the connector at the base of the dexterous hand <br>Female connector: X2026WVS-2x06D-LPSW<br>Male connector: X2026H-2X06D-N0 |        |                                        |            |        |               |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------- | ---------- | ------ | ------------- |
| Pin Number                                                                                                                            | signal | Features                               | Pin Number | signal | Features      |
| 1                                                                                                                                     | VIN    | Power Input Positive Terminal (24-60V) | 2          | T+     | EtherCAT \_T+ |
| 3                                                                                                                                     | H_A    | CANFD_H/RS485_A                        | 4          | T-     | EtherCAT \_T- |
| 5                                                                                                                                     | L_B    | CANFD_L/RS485_B                        | 6          | R+     | EtherCAT \_R+ |
| 7                                                                                                                                     | GND    | Power Input Negative Terminal (0V)     | 8          | R-     | EtherCAT \_R- |

<!-- block-style: {"cells":[[{"paragraphs":[null,null,null],"paragraphBreaks":[0,0,0]},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}]]} -->

## Software-related Parameters

Mapping relationship between fingers and IDs

<!-- table-widths: [150,375,375] -->

| Description/Finger      | Left Hand                                                                                                            | Right Hand                                                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Finger Corresponding ID | ![Left hand IDs](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image020.webp)<!-- image-size: 350x247 --><!-- image-align: {"align":"center"} --><br> | ![Right hand IDs](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image021.webp)<!-- image-size: 350x247 --><!-- image-align: {"align":"center"} --><br> |

Correspondence of each joint angle:

fz11 corresponds to the lateral swing of the thumb, fz12 refers to the first thumb flexion joint (active joint), fz13 denotes the second thumb flexion joint (passive joint), and the other fingers follow the same rule.

For the angular range of motion of the fingers and the mechanical relationship between the passive joint 2 and joint 1, please refer to the following table:

<!-- table-widths: [100,70,150,100,480] -->

| **Description**                  | **id** | **Instruction Location Range** | **Joint 1 Angle**   | **Relationship between Joint 2 Angle and Joint 1**                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------------------- | ------ | ------------------------------ | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thumb abduction                  | 1      | 0\~4095                        | 0\~130.1 degrees    | -                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Bend the thumb                   | 2<br>  | 0\~4095                        | 0\~68.2 degrees<br> | ![Thumb curve](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/manual/image009.webp)<!-- image-align: {"align":"center"} --><br>p1 = 1.899775e-08<br>p2 = -1.913215e-06<br>p3 = 7.644579e-05<br>p4 = 3.224161e-03<br>p5 = 8.127859e-01<br>p6 = 3.986980e-02<br>5th Degree Polynomial Fit:<br>y = 1.899775304637399e-08x^5 + -1.9132149647152814e-06x^4 + 7.644578554884763e-05x^3 + 0.0032241613830838395x^2 + 0.8127858594860695x + 0.03986980257172779                    |
| Bend the index finger            | 3      | 0\~4095                        | 0\~94.5 degrees<br> | ![Index finger curve](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/image012.webp)<!-- image-align: {"align":"center"} --><br>p1 = 1.538868e-08<br>p2 = -2.396749e-06<br>p3 = 1.056298e-04<br>p4 = 5.748371e-03<br>p5 = 3.687957e-01<br>p6 = -8.874625e-02<br>5th Degree Polynomial Fit:<br>y = 1.538868081177917e-08x^5 + -2.3967485619226486e-06x^4 + 0.00010562976013717261x^3 + 0.005748371283266212x^2 + 0.36879569130256573x + -0.08874625002744171         |
| Bend the middle finger           | 4      | 0\~4095                        | 0\~94.5 degrees<br> | ![Middle finger curve](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/manual/image010.webp)<!-- image-align: {"align":"center"} --><br>p1 = 9.819522e-09<br>p2 = -1.398871e-06<br>p3 = 4.400782e-05<br>p4 = 7.111111e-03<br>p5 = 3.122564e-01<br>p6 = -5.025361e-02<br>5th Degree Polynomial Fit:<br>y = 9.819522194988613e-09x^5 + -1.3988710565003704e-06x^4 + 4.400781830123551e-05x^3 + 0.007111111412838414x^2 + 0.31225636702984805x + -0.05025360766850667<br><br> |
| no flexion of individual fingers | 5      | 0\~4095                        | 0\~94.5 degrees     | ![Ring finger curve](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/image012.webp)<!-- image-align: {"align":"center"} --><br>p1 = 1.538868e-08<br>p2 = -2.396749e-06<br>p3 = 1.056298e-04<br>p4 = 5.748371e-03<br>p5 = 3.687957e-01<br>p6 = -8.874625e-02<br>5th Degree Polynomial Fit:<br>y = 1.538868081177917e-08x^5 + -2.3967485619226486e-06x^4 + 0.00010562976013717261x^3 + 0.005748371283266212x^2 + 0.36879569130256573x + -0.08874625002744171<br>      |
| Little finger flexion            | 6      | 0\~4095                        | 0\~94 degrees<br>   | ![Little finger curve](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/manual/image011.webp)<!-- image-align: {"align":"center"} --><br>p1 = 1.806357e-08<br>p2 = -2.916391e-06<br>p3 = 1.427286e-04<br>p4 = 4.714249e-03<br>p5 = 3.691380e-01<br>p6 = -9.298454e-02<br>5th Degree Polynomial Fit:<br>y = 1.8063567121771772e-08x^5 + -2.916391356951792e-06x^4 + 0.0001427285614256809x^3 + 0.004714248693558056x^2 + 0.3691379598670226x + -0.09298454435895355           |

## Related to dexterous hand mechanical drawings

<!-- table-widths: [280,292] -->

| Item | File |
| --- | --- |
| Wrist interface | [S611-wrist-interface.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/mechanical/S611%E6%89%8B%E8%85%95%E6%8E%A5%E5%8F%A3.STEP)<br> |
| Right-hand 3D model (v1.0) | [RY-H6-S611-right-hand.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/mechanical/RY-H6-S611%E5%8F%B3%E6%89%8B.STEP) |
| Left-hand 3D model (v1.0) | [RY-H6-S611-left-hand.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/mechanical/RY-H6-S611%E5%B7%A6%E6%89%8B.STEP) |
| Right-hand URDF model (v1.0) | [S611 right hand URDF file.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/mechanical/urdf/S611-right-hand-URDF-file.zip) |
| Left-hand URDF model (v1.0) | [S611 left hand URDF file.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/mechanical/urdf/S611-left-hand-URDF-file.zip) |

