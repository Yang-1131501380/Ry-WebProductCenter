# SDK and Secondary Development

## Recommended Development Tools

| Tools | Picture | Function Description | Link |
|-------|---------|----------------------|------|
| USBTOCAN<br>(Windows / Linux) | ![image008.webp](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h5/images/manual/image008.webp) | USB to CAN Communication | [Link](https://item.taobao.com/item.htm?_u=mk38kfn09ad&id=745265714979) |
| USB to CAN/CANFD<br>(Windows) | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h5/images/manual/image009.webp) | USB to CAN Communication | [Link](https://item.taobao.com/item.htm?_u=ak38kfn0f43&id=542301692415) |
| USB to RS485 | ![image010.webp](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h5/images/manual/image010.webp) | High-speed RS485 communication interface | [Link](https://item.taobao.com/item.htm?_u=pk38kfncee4&id=616039806222) |
| JLINK | ![image011.webp](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h5/images/manual/image011.webp) | For communication firmware update of open-source box | [Link](https://item.taobao.com/item.htm?_u=8k38kfn81b2&id=587153949705) |
| DC portable power supply | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h5/images/manual/image012.webp) | DC24 Power Adapter | [Link](https://item.taobao.com/item.htm?id=590919294659) |
| DC power supply | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h5/images/manual/image013.webp) | DC24 Power Adapter | [Link](https://detail.tmall.com/item.htm?id=658696422223) |
| M8 Aviation Connector Cable | ![image038.webp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/manual/image038.webp) | M8 Aviation Connector Cable | [Link](https://item.taobao.com/item.htm?_u=mk38kfnd7d8&id=607377791036) |

**Dexterous Hand Library and Demo**

Please read the following document first:

[Ruiyan's Concise and Efficient SDK Introduction Guide.docx](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/documents/Ruiyans-Concise-and-Efficient-SDK-Introduction-Guide.docx)

**Common Library Files**

[RyHandLib.h](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/sdk/common/ryhandlib.h)

## Windows

**Windows x64 Architecture Static and Dynamic Link Libraries**

| | Window DLL C++ | Window lib C++ |
|---|----------------|----------------|
| x64 | [RyhandLibx64.dll](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/windows/ryhandlibx64.dll) | [RyhandLibx64.lib](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/windows/ryhandlibx64.lib) |
| x86 | [RyhandLibx86.dll](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/windows/ryhandlibx86.dll) | [RyhandLibx86.lib](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/windows/ryhandlibx86.lib) |

### C++ Demo Case

Support connection with RS485, Canalyst-II and PCAN devices

Environment setup and demo run can refer to the README.md in the folder

[RYH5hand_windows_C++_pcan_485_can2.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/sdk/windows/RYH5hand_windows_C%2B%2B_pcan_485_can2.zip)

## Linux

**Link Library**

| | 32-bit | 64-bit |
|---|--------|--------|
| x86_64 | [libRyhand.so](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/linux/libryhand.so) | [libRyhand64_1.so](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/linux/libryhand.so) |
| arm | [libRyhandArm.so](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/arm/libryhandarm.so) | [libRyhandArm64.so](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/arm/libryhandarm64.so) |

### C++ Demo Case

Environment setup and demo run can refer to the README.md in the folder

**x86_64 Architecture:**

[RYH5hand_linux_x64_C++_485_SocketCAN.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/sdk/linux/RYH5hand_linux_x64_C%2B%2B_485_SocketCAN.zip)

**arm64 Architecture:**

[RYH5hand_linux_ARM64_C++_485_SocketCAN.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/sdk/arm/RYH5hand_linux_ARM64_C%2B%2B_485_SocketCAN.zip)

## ROS-Related

[0611 ROS Related Operation Document](/en/products/ros-0611/index.html)

**ROS Package:**

[https://github.com/RuiYanDexHand/RY-H5.git](https://github.com/RuiYanDexHand/RY-H5.git)

Dexterous hand ecosystem applications

## Simulation Models

RY-H5 provides left- and right-hand URDF and MuJoCo models for simulation.

| Model | Download |
| --- | --- |
| URDF, left hand | [0615L-1.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/mechanical/0615L-variant.zip) |
| URDF, right hand | [0615R.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/mechanical/0615R-variant.zip) |
| MuJoCo, left hand | [0615L.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/mechanical/0615L.zip) |
| MuJoCo, right hand | [0615R-1.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/mechanical/0615R.zip) |

## RS485 + Realman Robotic Arm Control

| | Resources | Requirements |
|---|-----------|--------------|
| **Effect Demo** | [RealMan Control Example](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/videos/dexterous-hand-demo.mp4) | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/manual/image039.webp)<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/manual/image040.webp)<br>![image024.webp](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h5/images/manual/image024.webp) |
| **Robotic Arm Control Program (Confirm OK Firmware Version)** | [RM_V1.0.3.1.realman](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/config/rm-v1-0-3-1.realman) | ![image041.webp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/manual/image041.webp)<br>![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h5/images/manual/image042.webp)<br>Upgrade the firmware corresponding to the robotic arm according to the above figure, and please ensure that it is a fourth-generation controller |
| **Reference Program (Python)** | [rh6_rm.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/examples/rh6_rm.zip)<br>Please go to the src directory and run RyHand6_rm_old.py (for the 3rd-generation robotic arm review controller) or RyHand6_rm.py (for the 4th-generation robotic arm review controller) | Tested and working properly in Python environments on Win10/11 (relevant environments must be pre-installed) |
| **Corresponds to the dexterous hand firmware (Modbus transparent transmission, baud rate 460800)** | | |

**Example of Data Content Reading Instruction:**

```
01 04 00 00 00 04 F1 C9
```

**Data Reading Format Parsing:**

- `01`: Device Address (Slave Address is 1)
- `04`: Read Input Registers
- `00 00`: Start Address
- `00 04`: Number of registers (4 registers to be read, 8 bytes of data)
- `F1 C9`: CRC16 Check

**Example of a Write Data Content Command:**

```
01 10 00 40 00 04 08 AA AF 07 20 09 B3 03 00 10 B3
```

**Write Data Content Analysis:**

- `01`: Device Address (Slave Address is 1)
- `10`: Function Code (Write Multiple Registers)
- `00 40`: Start Address
- `00 04`: Write quantity (4 registers, i.e. 8 bytes of data)
- `AA AF 07 20 09 B3 03 00`: Write data (values of 4 registers, 2 bytes per register)
- `10 B3`: CRC16 check (check the first 15 bytes)
