# SDK and Secondary Development

## Recommended Development Tools

| **Tools** | **Picture** | **Function Description** | **Link** |
|-----------|------------|-------------------------|----------|
| USBTOCAN<br>(Windows / Linux) | ![USBTOCAN](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image008.webp) | USB to CAN Communication | [Purchase Link](https://item.taobao.com/item.htm?_u=mk38kfn09ad&id=745265714979) |
| USB to CAN/CANFD<br>(Windows) | ![USB to CANFD](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image009.webp) | USB to CAN Communication | [Purchase Link](https://item.taobao.com/item.htm?_u=ak38kfn0f43&id=542301692415) |
| USB to RS485 | ![USB to RS485](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image010.webp) | High-speed RS485 communication interface | [Purchase Link](https://item.taobao.com/item.htm?_u=pk38kfncee4&id=616039806222) |
| JLINK | ![JLINK](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image011.webp) | For communication firmware update of open-source box | [Purchase Link](https://item.taobao.com/item.htm?_u=8k38kfn81b2&id=587153949705) |
| DC mobile power supply | ![DC mobile power](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image012.webp) | DC24 Power Adapter | [Purchase Link](https://item.taobao.com/item.htm?id=590919294659) |
| DC power supply | ![DC power supply](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image013.webp) | DC24 Power Adapter | [Purchase Link](https://detail.tmall.com/item.htm?id=658696422223) |
| M9 Aviation Plug Cable | | M9 Aviation Plug Cable | |

Please read the following document first for a comprehensive overview of Ruiyan's SDK:

[Ruiyan's Concise and Efficient SDK Introduction Guide.docx](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/documents/Ruiyans-Concise-and-Efficient-SDK-Introduction-Guide.docx)

**Common Library Files**

The core library header file for all platforms:

[RyHandLib.h](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/sdk/common/ryhandlib.h)

## Windows

**Static and Dynamic Link Libraries**

Windows x64 and x86 architecture libraries:

| Architecture | DLL (Dynamic Link Library) | LIB (Static Link Library) |
|--------------|----------------------------|---------------------------|
| x64 | [RyhandLibx64.dll](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/windows/ryhandlibx64.dll) | [RyhandLibx64.lib](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/windows/ryhandlibx64.lib) |
| x86 | [RyhandLibx86.dll](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/windows/ryhandlibx86.dll) | [RyhandLibx86.lib](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/windows/ryhandlibx86.lib) |

### C++ Demo Case

Supports connection of RS485, Canalyst-II and PCAN devices.

For environment setup and demo running, please refer to the README.md file in the folder.

[RYH1-A2hand_windows_C++_pcan_485_can2.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16-a2/sdk/windows/RYH1-A2hand_windows_C%2B%2B_pcan_485_can2.zip)

## Linux

**Link Libraries**

| Architecture | 32-bit | 64-bit |
|--------------|--------|--------|
| x86_64 | [libRyhand.so](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/linux/libryhand.so) | [libRyhand64_1.so](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/linux/libryhand.so) |
| arm | [libRyhandArm.so](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/arm/libryhandarm.so) | [libRyhandArm64.so](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/arm/libryhandarm64.so) |

### C++ Demo Case

For environment setup and demo running, please refer to the README.md file in the folder.

**x86_64 Architecture:**

[RYH1-A2hand_linux_x64_C++_485_SocketCAN.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16-a2/sdk/linux/RYH1-A2hand_linux_x64_C%2B%2B_485_SocketCAN.zip)

**arm64 Architecture:**

[RYH1-A2hand_linux_ARM64_C++_485_SocketCAN.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16-a2/sdk/arm/RYH1-A2hand_linux_ARM64_C%2B%2B_485_SocketCAN.zip)

## ROS-related

For comprehensive ROS operations and integration guide, please refer to:

[1621 ROS Operation Manual](/en/products/ros-1621/index.html)

**ROS Package**

The official ROS package for RY-H1-A2 is available on GitHub:

https://github.com/RuiYanDexHand/RY-H1-A2.git

## Simulation Models

Simulation models for RY-H1(16)-A2 include left- and right-hand URDF models and URDF XML models for MuJoCo, for motion planning and simulation integration.

| Model | Download |
| --- | --- |
| URDF, right hand | [1621Bhand_right.rar](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16-a2/mechanical/1621Bhand_right.rar) |
| URDF, left hand | [1621Bhand_left.rar](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16-a2/mechanical/1621Bhand_left.rar) |
| URDF XML for MuJoCo, right hand | [1621Bhand_right.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16-a2/mechanical/1621Bhand_right.zip) |
| URDF XML for MuJoCo, left hand | [1621Bhand_left.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16-a2/mechanical/1621Bhand_left.zip) |
