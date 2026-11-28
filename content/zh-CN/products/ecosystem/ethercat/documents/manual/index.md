# EtherCAT 转换模块（单通道）

本手册适用于**单通道硬件版本**。PDO 数据组数和长度由固件及配套 ESI XML 决定，不等同于硬件通道数量。[双通道手册](/products/ethercat-dual/index.html)。

## 产品介绍

|EtherCAT 转换模块（CANFD / CAN / RS-485）- 单通道 ||
|---|---|
|![EtherCAT 单通道：产品介绍，图 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image031.webp)|![EtherCAT 单通道：产品介绍，图 2](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image007.webp)|
|![EtherCAT 单通道：产品介绍，图 3](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image033.webp)||
|3D 模型文件|[RY_ETHERCAT_CANFD_A1_0913a0.stp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/mechanical/RY_ETHERCAT_CANFD_A1_0913a0.stp)|

### 基本参数

EtherCAT 转换模块支持 EtherCAT↔CANFD/CAN、EtherCAT↔RS-485、CANFD/CAN↔RS-485 三种接口通信互转，可通过 EtherCAT PDO 完成高速循环控制与多路数据采集。标准固件提供 8 组 CANFD 透传通道，并可按应用选配 RS-485、Modbus 或 RY6/RY15 灵巧手专用固件。

适用场景：EtherCAT 与 CANFD / CAN、RS-485 协议互转；灵巧手与工业设备控制

适用对象：设备集成、调试与维护人员

### 固件与 ESI XML

**模块固件支持定制，须与配套 XML 组合使用。** 下表列出典型组合。

||固件(支持按功能定制)|XML|Linux IgH 使用例程|TwinCAT 示例工程|
|---|---|---|---|---|
|8通道CANFD透传<br>(标准固件)|[Ecat2Canfd_V1.0_2026.03.27.bin](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-v1-0-2026-03-27.bin)<br>|[ecat2canfd.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd.xml)<br>[ecat2canfd_all.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-all.xml)<br>|[ryecat2canfd.c](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryecat2canfd-1.c)<br>[ryhand.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand.zip)<br>`gcc -m64 ryecat2canfd.c -o ryecat2canfd -I /opt/etherlab/include /opt/etherlab/lib/libethercat.a -L./ -lRyhand64`|[ecat2xx.rar](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ecat2xx.rar)<br>[SmartHand.7z](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/SmartHand.7z)<br>|
|ECAT2RS485透传固件|普通485透传，有可能不在同一ECAT 周期返回数据：<br>[Ecat2Canfd_V1.0_2026.03.27_RS485.bin](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-v1-0-2026-03-27-rs485.bin)<br>(需要 私有协议透传定制 请联系睿研销售)<br>||`gcc -m64 modbus.c ryhand485.c -o ryhand485 -I /opt/etherlab/include /opt/etherlab/lib/libethercat.a -L./ -lRyhand64`<br>||
|ECAT2 MODBUS透传固件|针对 modbus-rtu 设备（单帧最大长度64） ：<br>[Ecat2Canfd_V1.0_2026.03.27_modbus.bin](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-v1-0-2026-03-27-modbus.bin)||`gcc -m64 ryecat2canfd.c -o ryecat2canfd -I /opt/etherlab/include /opt/etherlab/lib/libethercat.a -L./ -lRyhand64`||
||最多8通道 modbus 透传，单通道最长32字节<br>[Ecat2Canfd_V1.0_2026.03.26_mbtk2-32.bin](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-v1-0-2026-03-26-mbtk2-32.bin)|[ecat2canfd_tk.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-tk.xml)<br>（2通道配置）|||
|RY15灵巧手透传固件|[RYHanEcat_15_V1.0_2026.03.26.bin](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ryhanecat-15-v1-0-2026-03-26.bin)<br>|[ryhand.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ryhand.xml) <br>|[ryhand15.c](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand15.c)<br><br>|[ryhand15.rar](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand15.rar)|
|RY6灵巧手透传固件|[RYHandEcat_6_V1.0_2026.03.26.bin](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ryhandecat-6-v1-0-2026-03-26.bin)<br>|[ryhand6.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ryhand6.xml)<br>|[ryhand6.c](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand6.c)<br><br>||
|||[ecat2canfd-8-16.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-8-16.xml)<br>|||

请下载使用与当前固件版本匹配的 XML文件，TwinCAT 3 需将 XML 复制到 C:\TwinCAT\3.1\Config\Io\EtherCAT，然后重新加载设备描述符或重启TwinCAT软件后重新扫描设备。

### TwinCAT 3 使用步骤

1. 安装 TwinCAT 3 并启用 EtherCAT 主站。

2. 将对应 XML 文件复制到 C:\TwinCAT\3.1\Config\Io\EtherCAT。

3. 在 I/O → Devices 中重新加载设备描述符并扫描设备。

4. 选择与当前固件版本匹配的设备描述，烧入配置后重新上电并重新扫描。

5. 修改 TxI_x 触发对应组数据发送；通过 RxI_x 是否变化判断接收数据是否更新。

![EtherCAT 单通道：TwinCAT 3 使用步骤，图 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image027.webp)

6. 在can/485总线上查看数据是否转发出来

### IgH主站例程

[ryecat2canfd.c](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryecat2canfd.c)

[ryhand-en.c](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand-en.c)

[ryhand.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand.zip)

[ryhand-en.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand-en.zip)

### 模块功能说明

以Ethercat2CANFD/RS485通信模块为例（定制固件功能以定制需求为准），基 xml 文件及在TwinCAT3中的视图：

![EtherCAT 单通道：模块功能说明，图 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image034.webp)

接收PDO数据对象，实现了8组CANFD数据包，每组支持最多接收64字节，每组数据有Rxi_x、 RxID_x、 RxLen_x 和 RxData_x 四个数据对象，其中后缀 _x 为组号， Rxi_x 为对应组接收数据报文循环计数值，用户可根据该值与上一次的值是否相同来判断该组数据内容是否有更新；RxID_x 为对应组数据报文id,用户可以根据该值判断该组数据属于哪一下设备上报或应答数据；RxLen_x 为对应组数据实际接收数据长度；RxData_x 为对应组实际接收的数据内容，单组最长64字节。

通信模块会自动根据CANFD/CAN/RS485总线上接收到的数据ID（1~8）将数据放在对应组，如CANFD总线收到CAN数据报文，其ID为2,其数据内容将在 EtherCAT 接收PDO 的 Rxi_2、 RxID_2、 RxLen_2 及 RxData_2 中体现，ID超出1~15范围的数据默认在第一个接收数据组中体现即 Rxi_1、 RxID_1、 RxLen_1 及 RxData_1。

发送PDO数据对象，同样实现了8组CANFD数据包，每组支持最多发送64字节（每组数据TxI_x、 TxID_x、 TxLen_x 和 TxData_x 四个数据对象，其中后缀 _x 为组号， TxI_x 为对应组发送数据报文循环计数值，用户需在该组更新完数据内容同时将该值加1，通信模块会根据该值的变化将对应组数据内容通过CANFD/RS485总线转发给执行设备（灵巧手伺服电机）；TxID_x 为对应组数据报文id, 用于指定该组数据所属的设备ID；TxLen_x 为对应组数据实际发送数据长度TxData_x 为对应组实际要发送的数据内容，单组最长64字节。

发送PDO数据对象各组使用比较灵活，可完全由用户决定，用户可以用任意组发送任意ID的报文件数据。

|接收PDO数据内容|发送PDO数据内容|
|---|---|
|![EtherCAT 单通道：模块功能说明，图 2](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image020.webp)|![EtherCAT 单通道：模块功能说明，图 3](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image004.webp)|

### 接收 PDO 结构

```c
typedef struct  {
  uint16_t Rxi_1;
  uint16_t RxID_1;
  uint16_t RxLen_1;
  uint8_t RxData_1[64];
  uint16_t Rxi_2;
  uint16_t RxID_2;
  uint16_t RxLen_2;
  uint8_t RxData_2[64];
  uint16_t Rxi_3;
  uint16_t RxID_3;
  uint16_t RxLen_3;
  uint8_t RxData_3[64];
  uint16_t Rxi_4;
  uint16_t RxID_4;
  uint16_t RxLen_4;
  uint8_t RxData_4[64];
  uint16_t Rxi_5;
  uint16_t RxID_5;
  uint16_t RxLen_5;
  uint8_t RxData_5[64];
  uint16_t Rxi_6;
  uint16_t RxID_6;
  uint16_t RxLen_6;
  uint8_t RxData_6[64];
  uint16_t Rxi_7;
  uint16_t RxID_7;
  uint16_t RxLen_7;
  uint8_t RxData_7[64];
  uint16_t Rxi_8;
  uint16_t RxID_8;
  uint16_t RxLen_8;
  uint8_t RxData_8[64];
} RxPdo_t;
```

### 发送 PDO 结构

```c
typedef struct {
  uint16_t TxI_1;
  uint16_t TxID_1;
  uint16_t TxLen_1;
  uint8_t TxData_1[64];
  uint16_t TxI_2;
  uint16_t TxID_2;
  uint16_t TxLen_2;
  uint8_t TxData_2[64];
  uint16_t TxI_3;
  uint16_t TxID_3;
  uint16_t TxLen_3;
  uint8_t TxData_3[64];
  uint16_t TxI_4;
  uint16_t TxID_4;
  uint16_t TxLen_4;
  uint8_t TxData_4[64];
  uint16_t TxI_5;
  uint16_t TxID_5;
  uint16_t TxLen_5;
  uint8_t TxData_5[64];
  uint16_t TxI_6;
  uint16_t TxID_6;
  uint16_t TxLen_6;
  uint8_t TxData_6[64];
  uint16_t TxI_7;
  uint16_t TxID_7;
  uint16_t TxLen_7;
  uint8_t TxData_7[64];
  uint16_t TxI_8;
  uint16_t TxID_8;
  uint16_t TxLen_8;
  uint8_t TxData_8[64];
} TxPdo_t;
```

## 上手使用

1）安装TwinCAT 3及环境配置（略）

2) 复制xml 文件到 C:\TwinCAT\3.1\Config\Io\EtherCAT 文件夹

![EtherCAT 单通道：上手使用，图 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image023.webp)

3) 重新加载设备描述符

![EtherCAT 单通道：上手使用，图 2](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image015.webp)

4）烧入xml

![EtherCAT 单通道：上手使用，图 3](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image038.webp)

![EtherCAT 单通道：上手使用，图 4](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image018.webp)

5）烧入完成后，模块重新上电并重新扫描设备

![EtherCAT 单通道：上手使用，图 5](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image032.webp)

![EtherCAT 单通道：上手使用，图 6](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image025.webp)

![EtherCAT 单通道：上手使用，图 7](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image002.webp)

![EtherCAT 单通道：上手使用，图 8](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image039.webp)

6）手动更改发送PDO（深红色）数据内容，并更改Txi_x , 在CAN总线上可以收到对应的数据，同样在CAN总线上发送数据，在接收PDO(黄色)中也可以看到对应的数据

Ecat 发送：

![EtherCAT 单通道：上手使用，图 9](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image019.webp)

![EtherCAT 单通道：上手使用，图 10](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image013.webp)

![EtherCAT 单通道：上手使用，图 11](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image006.webp)

Ecat 接收：

![EtherCAT 单通道：上手使用，图 12](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image014.webp)

![EtherCAT 单通道：上手使用，图 13](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image024.webp)

### TwinCAT + HMI + PLC 500 Hz 控制5指灵巧手示例：

[Ecat6 电机灵巧手控制](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/videos/ethercat-six-motor-500hz.mp4)

### 基于 igh upload / download 实现 SDO CAN 通信透传

Ethercat2canfd转换模块设备内部集成0x9000对象，定义如下，用于实现基于 sdo 的 CAN/CANFD通信透传，注，发送时，需先将 TxID( subindex 2 ), TxLen( subindex 3 ), TxData( subindex 4 )写入数据 ， 然后再写入 TxIndex ( subindex 1 ) 一个与历史值不同的值即可触发设备进行一次CANFD 数据转发。

![EtherCAT 单通道：基于 igh upload / download 实现 SDO CAN 通信透传，图 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image021.webp)

如果下是一个基于SDO 进行CANFD 通信透传的示例：

```bash
# 查看设备
ethercat slaves
# 0  0:0  PREOP  +  ecat2canfd

# 切换权限
sudo su

# 写TxID
ethercat download -t uint16 -p 0 0x9000 0x02 0x0003

# 读TxID（非必需）
ethercat upload -t uint16 -p 0 0x9000 0x02
# 0x0003 3

# 写TxLen
ethercat download -t uint16 -p 0 0x9000 0x03 0x0002
# 读TxLen（非必需）
ethercat upload -t uint16 -p 0 0x9000 0x03
# 0x0002 2

# 写TxData
ethercat download -t uint16 -p 0 0x9000 0x04 0x26a8

# 读TxData（非必需）
ethercat upload -t raw -p 0 0x9000 0x04
# 0xa8 0x26 0x30 0x61 0x5c 0x78 0x30 0x32 0x5c 0x78 0x30 0x33 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00

# 写TxIndex，TxIndex与上次值不一样，会触发一个 CANFD 发送操作
ethercat download -t uint16 -p 0 0x9000 0x01 0x0001

# 读TxIndex（非必需）
ethercat upload -t uint16 -p 0 0x9000 0x01
# 0x0001 1
```

### 修改通信参数

睿研智控开发的通信转接模块支持EtherCAT转CANFD/CAN， 或 EtherCAT转RS485 或  CANFD/CAN转RS485之间协议互转，用户可选配该模块以实现通信接口转换。该模块支持CANFD/CAN/RS485通信参数配置，用户可通SDO操作0x8000 和 0x9001 对象实现通信参数配置和保存操作。

|参数主索引|参数子索引|参数名|参数说明|默认值|
|---|---|---|---|---|
|0x8000|6|BR_canfd_ctrl|CANFD通信波特率-控制域：<br>5000,  <br>10000,<br>20000, <br>25000, <br>40000, <br>50000,<br>62500, <br>80000, <br>100000, <br>125000, <br>200000, <br>250000, <br>400000, <br>500000, <br>800000, <br>1000000,|1000000|
|0x8000|7|BR_canfd_data|CANFD通信波特率-数据域 ：<br>5000,  <br>10000,<br>20000, <br>25000, <br>40000, <br>50000,<br>62500, <br>80000, <br>100000, <br>125000, <br>200000, <br>250000, <br>400000, <br>500000, <br>800000, <br>1000000,<br>2000000,<br>4000000,<br>5000000, |5000000|
|0x8000|8|BR_485|RS485 通信波特率  <br>9600 ~ 10000000|5000000|
|0x8000|9|StdCan|是否使用标准CAN<br>1 - 使能标准CAN<br>0 - 使用canfd|0|
|0x9001|0|Param Action|参数操作，操作成功后，值自动变成0x8000 +指令，<br>写0x01 - 保存参数到FLASH<br>写0XFF - 软件重启<br>其它-不操作!|0|

![EtherCAT 单通道：修改通信参数，图 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image035.webp)

通信参数配置操作分2步：

1、按实际情况设置通信波特率参数（修改0x8000对像内容，立即起效）详细参数说明如下：

![EtherCAT 单通道：修改通信参数，图 2](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image037.webp)

2、保存当前配置参数（往0x9001对象写入1即可），这样下次重新上电即使用该参数：

![EtherCAT 单通道：修改通信参数，图 3](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/manual/image022.webp)

3、操作演示

[参数配置与操作演示](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/videos/ethercat-configuration-demo.mp4)

## 固件升级

模块支持CANFD/CAN/RS485总线进行固件升级，升级ID为254。

|升级上位机工具，解压后直接运行>>|
|---|
|[Upgrade tools.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/software/Upgrade-tools.zip)|
|升级ID 为 254|
|[固件更新](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/videos/ethercat-control-demo.mp4)|

## 常见问题

以下案例用于快速定位问题。排查时请先记录设备型号、固件版本、主站类型、通信周期和现场拓扑，再按顺序逐项确认。

### 案例 1：通信参数配置未生效或 CAN/CANFD 带宽不足

现象：写入新的通信参数后速率没有变化，或在高频收发时出现丢包、延迟增大。

排查：先核对参数表并使用模块支持的参数；如果输入的参数模块不支持，模块会保持上一次支持的通信参数，本次配置将被忽略。修改 0x8000 后，需向 0x9001 写入 1 保存配置。检查 PDO 发送逻辑时，请善用 TxI_x，仅在对应组数据发生变化时才执行 +1 操作，避免每周期无条件触发发送。

案例结论：参数配置与保存应分两步完成。限于 CAN/CANFD 总线带宽，尤其在 EtherCAT 通信周期小于 2 ms 时，必须避免无效的 TxI_x 翻转，否则 CANFD/CAN 总线带宽可能不足。

### 案例 2：12V 电源端口误接外部电源

现象：向 12V 端口接入外部电源后模块异常、无法上电或电源部分损坏。

排查：对照实物图确认端口定义。12V 电源口是模块的输出电源端口（12V / 5A），不是外部电源输入口；请勿将高于 12V 的电源接到该端口，否则可能烧坏电源芯片。模块输入电源范围为 14~60V DC，应连接到规定的输入端口。

案例结论：发现接错后应立即断开电源并检查线序。若电源芯片已经损坏，请停止继续上电并联系售后处理。

### 案例 3：主站扫描不到从站

现象：主站启动后拓扑中找不到设备，或设备间歇性出现后消失。

排查：检查 24V 供电、Ethernet 网线及链路指示灯；确认主站网卡与设备处于同一网络；核对 ESI 文件与当前固件版本是否匹配；检查耦合器或交换机连接是否稳定。

案例结论：此类问题多由物理链路、供电异常或 ESI 版本不一致导致。建议保留一套已验证的网线、电源和 ESI 文件用于交叉排查。

### 案例 4：从站无法进入 OP

现象：从站停留在 INIT、PRE-OP 或 SAFE-OP，主站报状态机切换失败。

排查：核对 PDO 映射、SyncManager、分布式时钟和看门狗参数；确认从站地址与拓扑配置一致；使用文档中的主站例程逐项比对周期任务和启动顺序。

案例结论：优先检查 PDO 映射与 ESI 是否一致，再确认主站周期和看门狗设置。修改配置后建议重新导入 ESI 并重新扫描拓扑。

### 案例 5：CAN/RS-485 有数据但灵巧手无响应

现象：上位机能发送指令，抓包也能看到报文，但灵巧手没有动作或没有返回数据。

排查：确认 CAN 或 RS-485 波特率、CAN-FD 数据段速率、终端电阻和接线极性；核对目标设备 ID、帧类型与指令格式；检查设备供电和固件版本。

案例结论：先保证总线和设备 ID 配置一致，再检查数据段长度及指令编码。仅能收到报文不代表从站已正确解析命令。

### 案例 6：固件升级中断或升级后无法启动

现象：传输过程中断、进度长时间不变化，或升级完成后设备无法正常枚举。

排查：升级期间保持供电和通信稳定，避免插拔网线或切换主站状态；确认 MCU Boot 启动模式为固件 Flash；核对升级文件与设备型号、版本是否匹配。

案例结论：升级失败后不要反复断电重启，应先保留故障现象和日志，再按恢复流程重新进入升级模式。必要时使用工程下载接口恢复。

### 案例 7：通信偶发丢包、周期抖动或掉线

现象：设备运行一段时间后出现偶发超时、周期抖动，或主站与从站短暂断链。

排查：检查线缆屏蔽和接地、动力线与通信线间距、供电余量及主站任务负载；缩短临时测试线缆，排除接线端子和交换机问题；对比故障前后的周期统计与诊断日志。

案例结论：现场干扰、接地不良和主站负载过高是常见原因。建议通信线与动力线分开走线，并保留稳定运行时的周期数据作为基线。

### 案例 8：固件与 XML 文件不匹配，或 TwinCAT 未刷新描述文件

现象：设备能扫描但 PDO 通道数量异常、无法进入 OP，或 TwinCAT 中仍显示旧设备描述。

排查：严格按文档中的组合表选择固件与 XML。标准 8 通道 CANFD 固件使用 ecat2canfd.xml 或 ecat2canfd_all.xml；RS-485、Modbus、RY6、RY15 固件应分别使用对应 XML，不能混用。TwinCAT 3 中需将 XML 复制到 C:\TwinCAT\3.1\Config\Io\EtherCAT，然后重新加载设备描述符，必要时重启 TwinCAT 后重新扫描。固件升级完成后还应重新上电并重新扫描。

案例结论：固件、XML 和主站工程必须成套匹配；更换任一文件后，都要刷新设备描述并重新扫描。

### 案例 9：SDO 0x9000 命令执行成功，但 CAN/CANFD 总线没有发送

现象：ethercat download 返回成功，但目标设备没有收到报文。

排查：确认命令中的从站位置是否正确；0x9000:02 写 TxID，0x9000:03 写 TxLen，0x9000:04 写 TxData，最后向 0x9000:01 写入一个与历史值不同的 TxIndex。重复写入相同 TxIndex 不会再次触发发送。TxLen 必须与实际有效字节数一致，并确认当前固件处于 CAN 或 CANFD 模式且波特率匹配。

案例结论：先核对目标从站、数据长度和总线模式，再按“TxID → TxLen → TxData → 新的 TxIndex”的顺序触发发送。

### 案例 10：CANFD、经典 CAN 或 RS-485 模式与波特率配置错误

现象：选择经典 CAN 后无法通信，或重新上电后通信参数恢复为旧值。

排查：0x8000:6 配置 CANFD 控制域波特率，0x8000:7 配置 CANFD 数据域波特率，0x8000:8 配置 RS-485 波特率，0x8000:9 的 StdCan 设为 1 使用经典 CAN，设为 0 使用 CANFD。参数修改后必须向 0x9001:0 写入 1 保存到 Flash；写入 0xFF 为软件重启，其它值不执行操作。不支持的参数会被忽略，模块继续保持上一次有效配置。

案例结论：先确认总线模式和子索引，再写入参数并执行保存；只改 0x8000 不保存时，断电重启后可能恢复旧值。

### 案例 11：IgH 命令权限不足或操作了错误的从站

现象：执行 ethercat 命令提示权限不足，或命令成功但目标设备没有响应。

排查：先用 ethercat slaves 查看从站位置、状态和名称；命令中的 -p 参数必须对应目标从站位置，不能默认所有工程都是 -p 0。需要访问原始 EtherCAT 设备时使用 sudo 或配置相应权限。核对对象索引、子索引和数据类型后再写入。

案例结论：先确认从站位置和运行状态，再执行读写命令；多从站拓扑下尤其要核对 -p 参数。

### 案例 12：TwinCAT 周期设置过快，导致总线或 PLC 任务负载过高

现象：控制周期设置到 2 ms 以下后出现偶发超时、周期抖动、丢包，或 PLC 任务超时。

排查：仅在对应组数据发生变化时增加 TxI_x，避免每个周期无意义触发发送；减少单周期发送的数据量和组数，检查 CAN/CANFD 总线负载、EtherCAT 周期和 PLC 任务负载。HMI、日志或非实时任务不应阻塞周期性通信任务。

案例结论：高速控制需要同时满足主站周期、总线带宽和任务调度能力；出现抖动时应优先降低无效通信量并检查任务负载。

## 开源资料

开源 EtherCAT 主站推荐：

https://gitlab.com/etherlab.org/ethercat.git

https://github.com/OpenEtherCATsociety/SOEM.git
