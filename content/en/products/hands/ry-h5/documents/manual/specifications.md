# Technical Parameters and Mechanical Data

## Performance Parameters

![image.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h5/images/manual/image023.webp)<!-- image-align: {"align":"center"} -->

### Trapezoidal Lead Screw Version Parameters

| Parameter                          | Value                                                                                                | Parameter                                 | Value                  |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------- | ---------------------- |
| Number of fingers                  | 5                                                                                                    | Fastest opening/closing time              | 0.58s                  |
| Degrees of freedom                 | 6                                                                                                    | Current control accuracy                  | 10mA                   |
| Movable joint                      | 15                                                                                                   | Repeatability                             | ±0.2mm                 |
| Drive Type                         | Motor drive                                                                                          | Maximum grip strength of the entire hand  | 120N                   |
| Weight of the whole hand           | 0.66kg                                                                                               | Maximum fingertip force in extended state | 27N                    |
| Operating Voltage                  | 24\~60V                                                                                              | Maximum Recommended Load                  | 7kg                    |
|                                    |                                                                                                      | Thumb lateral rotation range              | 0\~135°                |
| Quiescent current                  | 115±10mA\@24V                                                                                        | Thumb flexion angle                       | 0\~45°                 |
| Rated current (continuous current) | ≤1.7A\@24V                                                                                           | Four-finger flexion angle                 | 0\~90°                 |
| Peak Current                       | 10A\@24V                                                                                             | Maximum abduction speed of the thumb      | 251°/s                 |
| Communication Protocol             | CAN(1M)CANFD(1M+5M)/RS485 (5M)/EtherCAT                                                              | Maximum bending speed of the thumb        | 101°/s                 |
| Control interface                  | CAN/CANFD/RS485/EtherCAT                                                                             | Maximum flexion speed of four fingers     | 157°/s                 |
| Control Mode                       | - Position + Velocity<br>- Position + Velocity + Maximum Current/Force Limit<br>- Speed<br>- Current | Manual transmission type                  | Trapezoidal lead screw |

### Ball Screw Version Parameters

| Parameter                          | Value                                                                                                | Parameter                                 | Value      |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------- | ---------- |
| Number of fingers                  | 5                                                                                                    | Fastest opening/closing time              | 0.42s      |
| Degrees of freedom                 | 6                                                                                                    | Current control accuracy                  | 10mA       |
| Movable joint                      | 15                                                                                                   | Repeatability                             | ±0.2mm     |
| Drive Type                         | Motor drive                                                                                          | Maximum grip strength of the entire hand  | 132N       |
| Weight of the whole hand           | 0.67kg                                                                                               | Maximum fingertip force in extended state | 29N        |
| Operating Voltage                  | 24\~60V                                                                                              | Maximum Recommended Load                  | 10kg       |
|                                    |                                                                                                      | Thumb lateral rotation range              | 0\~135°    |
| Quiescent current                  | 115±10mA\@24V                                                                                        | Thumb flexion angle                       | 0\~45°     |
| Rated current (continuous current) | ≤1.7A\@24V                                                                                           | Four-finger flexion angle                 | 0\~90°     |
| Peak Current                       | 10A\@24V                                                                                             | Maximum abduction speed of the thumb      | 313°/s     |
| Communication Protocol             | CAN(1M)CANFD(1M+5M)/RS485 (5M)/EtherCAT                                                              | Maximum bending speed of the thumb        | 131°/s     |
| Control interface                  | CAN/CANFD/RS485/EtherCAT                                                                             | Maximum flexion speed of four fingers     | 192°/s     |
| Control Mode                       | - Position + Velocity<br>- Position + Velocity + Maximum Current/Force Limit<br>- Speed<br>- Current | Manual transmission type                  | Ball screw |

## Mechanical Related Parameters

<!-- table-widths: [300,600] -->

| Item                                                        | Details                                                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hand dimensions (height × width × depth) /mm                | 200.8×77.9×52.7                                                                                                                                                                                                                                                                                                   |
| Physical Dimensions - Left Hand                             | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/manual/image005.webp)<!-- image-size: 600x772 --><!-- image-align: {"align":"center"} -->                                                                                                                                                                                                      |
| Physical Dimensions - Right Hand                            | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/manual/image006.webp)<!-- image-size: 600x807 --><!-- image-align: {"align":"center"} -->                                                                                                                                                                                                    |
| Quick-change wrist mount interface (male docking connector) | ![image051.webp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/manual/image051.webp)<!-- image-size: 600x629 --><!-- image-align: {"align":"center"} --><br>For specific 3D files, please refer to the section Related to Mechanical Drawings of Dexterous Hand |

## Electrical Related Parameters

**Caution!!! When connecting the M8 aviation cable, be sure to align the small protrusion or groove on the M8 aviation plug first, push it forward gently, then tighten the outer nut. Do not force insertion or power on without proper alignment (this may very likely burn out the motherboard)**

The operating voltage range of the dexterous hand is 24V\~60V, with a maximum power of <240W; the power supply shall be configured as 24V 10A during adaptation.

### Wire Sequence (with RJ45 connector)

![image.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image023.webp)<!-- image-align: {"align":"center"} -->

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/manual/image052.webp)<!-- image-align: {"align":"center"} -->

Crimping tool (trim the wires to be crimped neatly, and make sure the wires reach the maximum position before crimping; otherwise, the connection may be loose or even fall off)

Crimping Effect Display

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/manual/image053.webp)<!-- image-align: {"align":"center"} -->

## Software-related Parameters

### Mapping Relationship Between Fingers and IDs

<!-- table-widths: [150,375,375] -->

| Description/Finger      | Left Hand                                                                                                                              | Right Hand                                                                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Finger Corresponding ID | ![image013.webp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/host-software/image013.webp)<!-- image-align: {"align":"center"} --> | ![image014.webp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/host-software/image014.webp)<!-- image-align: {"align":"center"} --> |

### Correspondence of Each Joint Angle

fz11 corresponds to the thumb's lateral swing, fz12 to the thumb's first flexion joint (active joint), fz13 to the thumb's second flexion joint (passive joint), and the other fingers follow the same rule.

![image007.webp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/manual/image007.webp)<!-- image-align: {"align":"center"} -->

### Angular Motion Range and Mechanical Relationships

For the angular motion range of the fingers and the mechanical relationship between the passive joint 2 and joint 1, please refer to the table below:

<!-- table-widths: [150,70,150,100,480] -->

| Description            | id | Instruction Location Range | Joint 1 Angle   | Relationship between Joint 2 Angle and Joint 1                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------- | -- | -------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thumb abduction        | 1  | 0\~4095                    | 0\~135 degrees  |                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Bend the thumb         | 2  | 0\~4095                    | 0 to 45 degrees | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/manual/image008.webp)<!-- image-align: {"align":"center"} --><br>p1 = 2.608695e-07<br>p2 = -3.767379e-05<br>p3 = 2.193847e-03<br>p4 = -7.504602e-02<br>p5 = 2.614913e+00<br>p6 = 7.229527e-02<br>5th Degree Polynomial Fit:<br>y = 2.608695451123226e-07x^5 + -3.767378659478008e-05x^4 + 0.0021938467825287455x^3 + -0.0750460170208145x^2 + 2.6149131794980787x + 0.07229526876532712      |
| Bend the index finger  | 3  | 0\~4095                    | 0\~ 90 degrees  | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/image015.webp)<!-- image-align: {"align":"center"} --><br>p1 = -3.165836e-10<br>p2 = 3.375078e-08<br>p3 = 1.422620e-05<br>p4 = 8.700587e-04<br>p5 = 7.415827e-01<br>p6 = 9.504681e-04<br>5th Degree Polynomial Fit:<br>y = -3.165836419625452e-10x^5 + 3.375077694073263e-08x^4 + 1.4226203416690038e-05x^3 + 0.0008700587110865065x^2 + 0.7415826805031832x + 0.0009504681330759783 |
| Bend the middle finger | 4  | 0\~4095                    | 0\~90 degrees   | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/image015.webp)<!-- image-align: {"align":"center"} --><br>p1 = -3.165836e-10<br>p2 = 3.375078e-08<br>p3 = 1.422620e-05<br>p4 = 8.700587e-04<br>p5 = 7.415827e-01<br>p6 = 9.504681e-04<br>5th Degree Polynomial Fit:<br>y = -3.165836419625452e-10x^5 + 3.375077694073263e-08x^4 + 1.4226203416690038e-05x^3 + 0.0008700587110865065x^2 + 0.7415826805031832x + 0.0009504681330759783 |
| Ring finger flexion    | 5  | 0\~4095                    | 0\~90 degrees   | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/image015.webp)<!-- image-align: {"align":"center"} --><br>p1 = -8.718366e-10<br>p2 = 2.702081e-07<br>p3 = -1.891307e-05<br>p4 = -3.748368e-03<br>p5 = 1.406937e+00<br>p6 = 4.368416e-03<br>y = -8.718365564212979e-10x^5 + 2.7020810946574795e-07x^4 + -1.8913072951744384e-05x^3 + -0.0037483684585433263x^2 + 1.4069374583000513x + 0.004368415527925759                           |
| Little finger flexion  | 6  | 0\~4095                    | 0\~ 90 degrees  | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/image015.webp)<!-- image-align: {"align":"center"} --><br>p1 = -3.165836e-10<br>p2 = 3.375078e-08<br>p3 = 1.422620e-05<br>p4 = 8.700587e-04<br>p5 = 7.415827e-01<br>p6 = 9.504681e-04<br>5th Degree Polynomial Fit:<br>y = -3.165836419625452e-10x^5 + 3.375077694073263e-08x^4 + 1.4226203416690038e-05x^3 + 0.0008700587110865065x^2 + 0.7415826805031832x + 0.0009504681330759783 |

## Related Mechanical Drawings

<!-- table-widths: [280,292] -->

| Item | File |
| --- | --- |
| Quick-change wrist mount interface (male docking connector) | [docking-male-connector.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/mechanical/%E5%AF%B9%E6%8E%A5%E5%85%AC%E5%A4%B4.STEP) |
| Right-hand 3D model | [RY-H5-0615-right-hand.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/mechanical/RY-H5-0615-%E5%8F%B3%E6%89%8B.STEP) |
| Left-hand 3D model | [RY-H5-0615-left-hand.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/mechanical/RY-H5-0615-%E5%B7%A6%E6%89%8B.STEP) |
| Left-hand URDF model | [0615L.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/mechanical/0615L-variant.zip) |
| Right-hand URDF model | [0615R.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/mechanical/0615R-variant.zip) |
| Left-hand MuJoCo model | [0615L.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/mechanical/0615L.zip) |
| Right-hand MuJoCo model | [0615R.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/mechanical/0615R.zip) |

