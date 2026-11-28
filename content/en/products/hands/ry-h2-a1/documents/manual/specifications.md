# Dexterous Hand Parameters

## Performance Parameters

Standard Version Parameters:

| Number of fingers                      | 5                                                                                                    | Fastest opening/closing time              | 0.25s                                                                                           |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| degrees of freedom                     | 6                                                                                                    | Current control accuracy                  | 10mA                                                                                            |
| movable joint                          | 11                                                                                                   | Repeatability                             | ±0.3mm                                                                                          |
| Drive Type                             | motor drive                                                                                          | Maximum grip strength of the entire hand  | 50N                                                                                             |
| Weight of the whole hand               | 0.56kg (Standard Version)                                                                            | Maximum fingertip force in extended state | 10N                                                                                             |
| Operating Voltage                      | 24\~60V                                                                                              | Maximum Recommended Load                  | 5kg                                                                                             |
|                                        |                                                                                                      | Thumb lateral rotation range              | 0\~122°                                                                                         |
| quiescent current                      | 112±10mA\@24V                                                                                        | Thumb flexion angle                       | 0\~57.9°                                                                                        |
| Rated current (continuous current)<br> | ≤1.7A\@24V<br>                                                                                       | Four-finger flexion angle<br>             | Index finger: 0~~90°<br>Middle finger: 0~~90°<br>Ring finger: 0~~90°<br>Little finger: 0~~87.1° |
| Peak Current                           | ＜10A\@24V                                                                                            | Maximum abduction speed of the thumb      | 320° /s                                                                                         |
| Communication Protocol                 | CAN(1M)CANFD(1M+5M)<br>/RS485 (5M)/EtherCAT                                                          | Maximum bending speed of the thumb        | 223° /s<br>                                                                                     |
| control interface                      | CAN/CANFD/RS485/EtherCAT                                                                             | Maximum flexion speed of four fingers     | 308° /s<br>                                                                                     |
| Control Mode                           | - Position + Velocity<br>- Position + Velocity + Maximum Current/Force Limit<br>- speed<br>- current | Manual transmission type<br>              | Worm Gear                                                                                       |

## Mechanical Related Parameters

<!-- table-widths: [300,600] -->

| Hand dimensions (height \* width \* depth) /mm                          |                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.4 Physical Dimensions - Left Hand<br>                                | ![Left hand dimensions](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image017.webp)<!-- image-size: 575x406 --><!-- image-align: {"align":"center"} --><br>                                                                                                                                   |
| v1.4 Appearance Dimensions - Right Hand<br>                             | ![Right hand dimensions](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image018.webp)<!-- image-size: 575x406 --><!-- image-align: {"align":"center"} --><br>                                                                                                                                  |
| Wrist Quick Change Adapter Interface<br>(Mating Male Connector)<br><br> | ![Wrist interface](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/manual/image007.webp)<!-- image-size: 400x537 --><!-- image-align: {"align":"center"} --><br>For specific 3D files, please refer to the section Notes for Use of Dexterous Hand → Related to Mechanical Drawings of Dexterous Hand |

## Electrical related parameters

The operating voltage range of the dexterous hand is 24V\~60V, with a maximum power of <240W; the power supply shall be configured as 24V 10A during adaptation.

### Interface Cable Wiring Sequence

![Wiring diagram](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image021.webp)<!-- image-align: {"align":"center"} -->

<!-- table-widths: [300,100,350,0,70,150] -->

| Model of the connector at the base of the dexterous hand <br>Female: X2026WVS-2x06D-LPSW<br>Male: X2026H-2X06D-N0 |         |                                         |            |        |               |
| ----------------------------------------------------------------------------------------------------------------- | ------- | --------------------------------------- | ---------- | ------ | ------------- |
| Pin Number                                                                                                        | signal  | Functions                               | Pin Number | signal | Functions     |
| 1                                                                                                                 | VIN     | Power Input Positive Terminal (24-60V)  | 2          | H_B    | CAN_H/RS485_B |
| 3                                                                                                                 | GND     | Power Input Negative Pole 0V            | 4          | L_A    | CAN_L/RS485_A |
| 5                                                                                                                 | USB_5V  | Visual version camera USB interface 5V  | 6          | T+     | EtherCAT_T+   |
| 7                                                                                                                 | USB_DM  | Visual Version Camera USB Interface DM  | 8          | T-     | EtherCAT_T-   |
| 9                                                                                                                 | USB_DP  | Visual Version Camera USB Interface DP  | 10         | R+     | EtherCAT_R+   |
| 11                                                                                                                | USB_GND | Visual version camera USB interface GND | 12         | R-     | EtherCAT_R-   |

<!-- block-style: {"cells":[[{"paragraphs":[null,null,null],"paragraphBreaks":[0,0,0]},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}],[{},{},{},{},{},{}]]} -->

## Software-related Parameters

Mapping Relationship Between Fingers and IDs

<!-- table-widths: [150,375,375] -->

| Description/Finger      | Left Hand                                                                                                                   | Right Hand                                                                                                                   |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Finger Corresponding ID | ![Left hand finger IDs](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image020.webp)<!-- image-size: 350x247 --><!-- image-align: {"align":"center"} --><br> | ![Right hand finger IDs](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image019.webp)<!-- image-size: 350x247 --><!-- image-align: {"align":"center"} --><br> |

For the angular motion range of the fingers and the mechanical relationship between the passive joint 2 and joint 1, please refer to the table below:

<!-- table-widths: [150,70,100,100,480] -->

| **Description**                  | **id** | **Instruction Location Range** | **Joint 1 Angle** | **Relationship between Joint 2 Angle and Joint 1**                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------- | ------ | ------------------------------ | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thumb abduction                  | 1      | 0\~4095                        | 0\~121.9 degrees  |                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Bend the thumb                   | 2      | 0\~4095                        | 0\~57.9 degrees   | p1 = 5.185104e-09p2 = -4.052725e-07p3 = 2.219275e-05p4 = 2.597429e-03p5 = 8.771491e-01p6 = -1.358107e-035th Degree Polynomial Fit:y = 5.185103914302406e-09x^5 + -4.05272459316282e-07x^4 + 2.2192749992367778e-05x^3 + 0.002597429367340101x^2 + 0.8771490947092171x + -0.0013581070788121125![img](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/manual/image008.webp)<!-- image-align: {"align":"center"} -->                                           |
| bend the index finger            | 3      | 0\~4095                        | 0\~ 90 degrees    | ![img](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/image011.webp)<!-- image-align: {"align":"center"} -->Polynomial coefficients (6 decimal places):p1 = 5.479370e-09p2 = -1.195808e-06p3 = 1.322020e-04p4 = -1.220498e-02p5 = 1.787710e+00p6 = 1.771640e-025th Degree Polynomial Fit:y = 5.479369868615671e-09x^5 + -1.1958076874238342e-06x^4 + 0.00013220201243385561x^3 + -0.01220497988167919x^2 + 1.787709939844394x + 0.017716399913049487 |
| Bend the middle finger           | 4      | 0\~4095                        | 0\~90 degrees     | p1 = 9.705609e-09p2 = -2.071138e-06p3 = 1.861858e-04p4 = -1.136119e-02p5 = 1.622136e+00p6 = -5.135984e-015th Degree Polynomial Fit:y = 9.705609085840111e-09x^5 + -2.071137946904778e-06x^4 + 0.00018618584567884098x^3 + -0.011361194969473666x^2 + 1.6221355976644407x + -0.513598392523308![img](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/manual/image009.webp)<!-- image-align: {"align":"center"} -->                                             |
| No flexion of individual fingers | 5      | 0\~4095                        | 0\~90 degrees     | p1 = 5.479370e-09p2 = -1.195808e-06p3 = 1.322020e-04p4 = -1.220498e-02p5 = 1.787710e+00p6 = 1.771640e-025th Degree Polynomial Fit:y = 5.479369868615671e-09x^5 + -1.1958076874238342e-06x^4 + 0.00013220201243385561x^3 + -0.01220497988167919x^2 + 1.787709939844394x + 0.017716399913049487![img](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/image011.webp)<!-- image-align: {"align":"center"} -->                                            |
| Little finger flexion            | 6      | 0\~4095                        | 0\~8 7.1 degrees  | p1 = 8.199181e-09p2 = -2.002467e-06p3 = 2.266588e-04p4 = -1.838209e-02p5 = 2.003300e+00p6 = 4.729477e-02y = 8.199180632891187e-09x^5 + -2.0024672032914967e-06x^4 + 0.00022665878136395972x^3 + -0.01838208570951543x^2 + 2.003300379878457x + 0.0472947707126879![img](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/manual/image010.webp)<!-- image-align: {"align":"center"} -->                                                                        |

## Related to dexterous hand mechanical drawings

<!-- table-widths: [280,292] -->

| Item | File |
| --- | --- |
| Quick-change wrist mount interface (male docking connector) | [RY-H2-0611B-wrist-interface.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/mechanical/RY-H2-0611B%E6%89%8B%E8%85%95%E6%8E%A5%E5%8F%A3.STEP)<br> |
| Right-hand 3D model (v1.0) | [RY-H2-0611B-right-hand.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/mechanical/RY-H2-0611B%E5%8F%B3%E6%89%8B.STEP)<br> |
| Left-hand 3D model (v1.0) | [RY-H2-0611B-left-hand.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/mechanical/RY-H2-0611B%E5%B7%A6%E6%89%8B.STEP)<br> |
| Right-hand URDF model (v1.0) | [0611B_RHAND.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/mechanical/0611B_RHAND.zip) |
| Left-hand URDF model (v1.0) | [0611B_LHAND.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/mechanical/urdf/0611B_LHAND.zip) |

