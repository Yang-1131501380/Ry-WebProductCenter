# Dexterous Hand Host Computer (EtherCAT Communication)

Note: First, you need to confirm whether the computer is equipped with a network adapter, or whether the network adapter of the computer supports EtherCAT communication\.

A 6\-DOF dexterous hand with an RJ45 cable supports EtherCAT communication

## Check whether the network adapter supports EtherCAT

### Method 1: Check using Device Manager

1\. Press \`Win \+ X\` and select "Device Manager"

2\. Expand "Network Adapters"

3\. View the list of network adapters

Supported network adapter examples:

\- ✅ Intel\(R\) 82576 Gigabit Dual Port Network Connection

\- ✅ Intel\(R\) I210 Gigabit Network Connection

\- ✅ Intel\(R\) I350 Gigabit Network Connection

\- ✅ Realtek PCIe GbE Family Controller

\- ✅ Realtek RTL8111/8168/8411 PCI Express Gigabit Ethernet Controller

Examples of unsupported network adapters:

\- ❌ Microsoft Wi\-Fi Direct Virtual Adapter \(Virtual Network Adapter\)

\- ❌ Bluetooth Device \(Personal Area Network\)\(Bluetooth Network Adapter\)

\- ❌ MediaTek Wi\-Fi 6 MT7920 Wireless LAN Card (Wireless Network Adapter)

\- ❌ VMware Virtual Ethernet Adapter \(Virtual Machine Network Adapter\)

\- ❌ VirtualBox Host\-Only Ethernet Adapter \(Virtual Network Adapter\)

\- ❌ TAP\-Windows Adapter \(VPN virtual network adapter\)



## Host Computer Installation

### Installation Instructions

1\. Download [npcap\-1\.85\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/drivers/npcap-1.85.zip), [PEAK\-System\_Driver\-Setup\-v4\.4\.2\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/drivers/PEAK-System_Driver-Setup-v4.4.2.zip), and [Rui\_Hand\_setup\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/Rui_Hand_setup-alternate.zip), then extract and install them

2\. If you need to use the Waveshare USB\-CAN\-FD \(200U\) or the Chuangxin Technology CANalyst\-Ⅱ, download [USB\-CAN\-X\_Windows\_Driver\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/drivers/USB-CAN-X_Windows_Driver.zip), extract it, and complete the installation;

3\. Connect the device, then double\-click to open and run Rui\_Hand\.exe

### Instructions for Use

1\. After the relevant drivers and installation packages are successfully installed, double\-click Rui\_Hand, click Login, and select EtherCAT as the device connection option\.

![image001.webp](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/ethercat-host/image001.webp)

2\. Select the network adapter

![image002.webp](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/ethercat-host/image002.webp)

3\. Click the "Scan Slaves" button, then click "Connect"

![image003.webp](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/ethercat-host/image003.webp)
