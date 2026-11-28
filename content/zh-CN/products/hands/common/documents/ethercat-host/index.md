# 灵巧手上位机（EtherCAT通信）

注意：首先需要确定电脑是否带有网卡，或者电脑的网卡是否支持ethercat通信

连接线带水晶头的6自由度灵巧手支持ethercat通信

## 检查网卡是否支持 EtherCAT

### 方法 1：使用设备管理器检查

1\. 按 \`Win \+ X\`，选择"设备管理器"

2\. 展开"网络适配器"

3\. 查看网卡列表

支持的网卡示例：

\- ✅ Intel\(R\) 82576 Gigabit Dual Port Network Connection

\- ✅ Intel\(R\) I210 Gigabit Network Connection

\- ✅ Intel\(R\) I350 Gigabit Network Connection

\- ✅ Realtek PCIe GbE Family Controller

\- ✅ Realtek RTL8111/8168/8411 PCI Express Gigabit Ethernet Controller

不支持的网卡示例：

\- ❌ Microsoft Wi\-Fi Direct Virtual Adapter（虚拟网卡）

\- ❌ Bluetooth Device \(Personal Area Network\)（蓝牙网卡）

\- ❌ MediaTek Wi\-Fi 6 MT7920 Wireless LAN Card（无线网卡）

\- ❌ VMware Virtual Ethernet Adapter（虚拟机网卡）

\- ❌ VirtualBox Host\-Only Ethernet Adapter（虚拟网卡）

\- ❌ TAP\-Windows Adapter（VPN 虚拟网卡）



## 上位机安装

### 安装说明

1\.下载[npcap\-1\.85\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/drivers/npcap-1.85.zip)、[PEAK\-System\_Driver\-Setup\-v4\.4\.2\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/drivers/PEAK-System_Driver-Setup-v4.4.2.zip)、[Rui\_Hand\_setup\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/Rui_Hand_setup.zip)，解压并安装

2\.如需使用微雪USB\-CAN\-FD\(200U\)或者创芯科技CANalyst\-Ⅱ，下载[USB\-CAN\-X\_Windows\_Driver\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/drivers/USB-CAN-X_Windows_Driver.zip)，解压并安装即可；

3\.连接设备，双击打开Rui\_Hand\.exe运行

### 使用说明

1\.相关驱动与安装包安装成功后，双击Rui\_Hand，点击登录，设备连接选择ethercat

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ethercat-host/image001.webp)

2\.选择网卡

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ethercat-host/image002.webp)

3\.点击“扫描从站”按钮后，再点击“连接”

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ethercat-host/image003.webp)
