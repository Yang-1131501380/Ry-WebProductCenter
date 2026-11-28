# EtherCAT Conversion Module — Single-channel

This manual covers the **single-channel hardware version**. PDO data groups and their byte lengths depend on the installed firmware and matching ESI XML; they do not denote additional physical bus channels. [Dual-channel manual](/en/products/ethercat-dual/index.html).

## Product Introduction

|EtherCAT Conversion Module (CANFD / CAN / RS485) - Single Channel||
|---|---|
|![Single-channel EtherCAT — Product Introduction, figure 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image031.webp)|![Single-channel EtherCAT — Product Introduction, figure 2](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image007.webp)|
|![Single-channel EtherCAT — Product Introduction, figure 3](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image033.webp)||
|3D model file|[RY_ETHERCAT_CANFD_A1_0913a0.stp](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/mechanical/RY_ETHERCAT_CANFD_A1_0913a0.stp)|

### Basic Operation

The module supports EtherCAT↔CANFD/CAN, EtherCAT↔RS485 and CANFD/CAN↔RS485 conversion for cyclic control and data acquisition through EtherCAT PDOs. The documented example provides eight CANFD PDO data groups. RS485, Modbus and RY6/RY15 hand firmware are selected to suit the application; the firmware must match the hardware and ESI XML.

**Applications:** Protocol conversion between EtherCAT and CANFD / CAN, RS485; control of dexterous hands and industrial equipment

**Intended users:** Equipment integration, commissioning and maintenance personnel

### Firmware and ESI XML

**The firmware and ESI XML must be used as a matched set.** The table below lists some typical usage combinations of firmware and XML files.

||Firmware (supports function-based customization)|XML|Linux IgH example|TwinCAT example project|
|---|---|---|---|---|
|Eight-group CANFD forwarding<br>(Standard Firmware)|[Ecat2Canfd_V1.0_2026.03.27.bin](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-v1-0-2026-03-27.bin)<br>|[ecat2canfd.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd.xml)<br>[ecat2canfd_all.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-all.xml)<br>|[ryecat2canfd.c](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryecat2canfd-1.c)<br>[ryhand.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand.zip)<br>`gcc -m64 ryecat2canfd.c -o ryecat2canfd -I /opt/etherlab/include /opt/etherlab/lib/libethercat.a -L./ -lRyhand64`|[ecat2xx.rar](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ecat2xx.rar)<br>[SmartHand.7z](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/SmartHand.7z)<br>|
|ECAT2RS485 Pass-through Firmware|Standard RS485 forwarding may return data in a later EtherCAT cycle:<br>[Ecat2Canfd_V1.0_2026.03.27_RS485.bin](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-v1-0-2026-03-27-rs485.bin)<br>(Contact Ruiyan sales for custom protocol forwarding.)<br>||`gcc -m64 modbus.c ryhand485.c -o ryhand485 -I /opt/etherlab/include /opt/etherlab/lib/libethercat.a -L./ -lRyhand64`<br>||
|ECAT2 MODBUS Passthrough Firmware|For modbus-rtu devices (maximum single-frame length: 64 bytes):<br>[Ecat2Canfd_V1.0_2026.03.27_modbus.bin](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-v1-0-2026-03-27-modbus.bin)||`gcc -m64 ryecat2canfd.c -o ryecat2canfd -I /opt/etherlab/include /opt/etherlab/lib/libethercat.a -L./ -lRyhand64`||
||Up to eight Modbus data groups, each with a maximum payload of 32 bytes<br>[Ecat2Canfd_V1.0_2026.03.26_mbtk2-32.bin](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-v1-0-2026-03-26-mbtk2-32.bin)|[ecat2canfd_tk.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-tk.xml)<br>(2-channel configuration)|||
|RY15 Dexterous Hand Transparent Transmission Firmware|[RYHanEcat_15_V1.0_2026.03.26.bin](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ryhanecat-15-v1-0-2026-03-26.bin)<br>|[ryhand.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ryhand.xml) <br>|[ryhand15.c](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand15.c)<br><br>|[ryhand15.rar](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand15.rar)|
|RY6 Dexterous Hand Transparent Transmission Firmware|[RYHandEcat_6_V1.0_2026.03.26.bin](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ryhandecat-6-v1-0-2026-03-26.bin)<br>|[ryhand6.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ryhand6.xml)<br>|[ryhand6.c](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand6.c)<br><br>||
|||[ecat2canfd-8-16.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/config/ecat2canfd-8-16.xml)<br>|||

Please download and use the XML file matching the current firmware version. For TwinCAT 3, copy the XML file to C:\TwinCAT\3.1\Config\Io\EtherCAT, then reload the device descriptor or restart the TwinCAT software and rescan the devices.

### TwinCAT 3 Setup

1. Install TwinCAT 3 and enable the EtherCAT master.

2. Copy the corresponding XML file to C:\TwinCAT\3.1\Config\Io\EtherCAT.

3. Reload the device descriptors and scan for devices in I/O → Devices.

4. Select the device description that matches the current firmware version, power cycle the device after flashing the configuration, and then rescan it.

5. After updating a transmit group, increment `TxI_x` to trigger forwarding. Check the receive counter to determine whether a new frame has arrived.

![Single-channel EtherCAT — TwinCAT 3 Usage Procedures, figure 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image027.webp)

6. Verify that the frame appears on the selected CAN/CANFD or RS485 bus.

### IgH Master Example

[ryecat2canfd.c](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryecat2canfd.c)

[ryhand-en.c](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand-en.c)

[ryhand.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand.zip)

[ryhand-en.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/sdk/examples/ryhand-en.zip)

### PDO Operation

Take the Ethercat2CANFD/RS485 communication module as an example (custom firmware functions are subject to custom requirements), the corresponding base xml file and its view in TwinCAT3 are as follows:

![Single-channel EtherCAT — Module Function Description, figure 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image034.webp)

The example receive PDO contains eight data groups, each with a maximum payload of 64 bytes:

| Field | Meaning |
| --- | --- |
| `Rxi_x` | Receive counter for group x. A changed value indicates a new frame. |
| `RxID_x` | ID of the received frame. |
| `RxLen_x` | Number of valid received bytes. |
| `RxData_x` | Received payload, up to 64 bytes in this example. |

The supplied description maps received CANFD/CAN/RS485 IDs 1–8 to the corresponding groups. For example, ID 2 updates `Rxi_2`, `RxID_2`, `RxLen_2` and `RxData_2`. It also states that IDs outside 1–15 use the first receive group.

The example transmit PDO also contains eight groups, each with a payload of up to 64 bytes:

| Field | Meaning |
| --- | --- |
| `TxI_x` | Transmit counter for group x. Update the data first, then increment this value by 1 to trigger forwarding. |
| `TxID_x` | Target frame ID. |
| `TxLen_x` | Number of valid bytes to transmit. |
| `TxData_x` | Payload to transmit, up to 64 bytes in this example. |

Any transmit group can carry a frame with a user-selected ID. A changed `TxI_x` causes the module to forward that group's data over CANFD/CAN or RS485 to the target device. Do not increment the counter unconditionally on every EtherCAT cycle.

|Receive PDO data content|Send PDO data content|
|---|---|
|![Single-channel EtherCAT — Module Function Description, figure 2](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image020.webp)|![Single-channel EtherCAT — Module Function Description, figure 3](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image004.webp)|

### Receive PDO Structure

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

### Transmit PDO Structure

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

## Getting Started

1. Install TwinCAT 3 and configure the EtherCAT master environment.

2. Copy the matching XML to `C:\TwinCAT\3.1\Config\Io\EtherCAT`.

![Single-channel EtherCAT — Getting Started, figure 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image023.webp)

3. Reload the device descriptors.

![Single-channel EtherCAT — Getting Started, figure 2](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image015.webp)

4. Write the configuration shown in TwinCAT using the matching XML.

![Single-channel EtherCAT — Getting Started, figure 3](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image038.webp)

![Single-channel EtherCAT — Getting Started, figure 4](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image018.webp)

5. After writing the configuration, power-cycle the module and rescan the device.

![Single-channel EtherCAT — Getting Started, figure 5](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image032.webp)

![Single-channel EtherCAT — Getting Started, figure 6](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image025.webp)

![Single-channel EtherCAT — Getting Started, figure 7](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image002.webp)

![Single-channel EtherCAT — Getting Started, figure 8](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image039.webp)

6. Update the transmit PDO data (dark red) and change `TxI_x`, then verify the corresponding CAN frame. Send a frame on the CAN bus and check the receive PDO (yellow).

EtherCAT transmit:

![Single-channel EtherCAT — Getting Started, figure 9](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image019.webp)

![Single-channel EtherCAT — Getting Started, figure 10](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image013.webp)

![Single-channel EtherCAT — Getting Started, figure 11](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image006.webp)

EtherCAT receive:

![Single-channel EtherCAT — Getting Started, figure 12](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image014.webp)

![Single-channel EtherCAT — Getting Started, figure 13](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image024.webp)

### 500 Hz Hand Control with TwinCAT, HMI and PLC

[Ecat6 Motor Dexterous Hand Control](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/videos/ethercat-six-motor-500hz.mp4)

### CAN/CANFD Forwarding through SDO

The EtherCAT-to-CANFD conversion module has a built-in 0x9000 object internally, defined as follows, to implement SDO-based CAN/CANFD communication pass-through. Note: When transmitting, you need to first write data to TxID (subindex 2), TxLen (subindex 3), and TxData (subindex 4), then write a value different from the historical value to TxIndex (subindex 1) to trigger the device to forward CANFD data once.

![Single-channel EtherCAT — Implement SDO CAN communication passthrough based on IgH upload/download, figure 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image021.webp)

The following is an example of CANFD communication transparent transmission based on SDO:

```bash
# List devices
ethercat slaves
# 0  0:0  PREOP  +  ecat2canfd

# Switch to root privileges
sudo su

# Write TxID
ethercat download -t uint16 -p 0 0x9000 0x02 0x0003

# Read TxID (optional)
ethercat upload -t uint16 -p 0 0x9000 0x02
# 0x0003 3

# Write TxLen
ethercat download -t uint16 -p 0 0x9000 0x03 0x0002
# Read TxLen (optional)
ethercat upload -t uint16 -p 0 0x9000 0x03
# 0x0002 2

# Write TxData
ethercat download -t uint16 -p 0 0x9000 0x04 0x26a8

# Read TxData (optional)
ethercat upload -t raw -p 0 0x9000 0x04
# 0xa8 0x26 0x30 0x61 0x5c 0x78 0x30 0x32 0x5c 0x78 0x30 0x33 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00 0x00

# Write TxIndex. If TxIndex is different from the previous value, it triggers a CANFD transmission operation.
ethercat download -t uint16 -p 0 0x9000 0x01 0x0001

# Read TxIndex (optional)
ethercat upload -t uint16 -p 0 0x9000 0x01
# 0x0001 1
```

### Communication Parameter Configuration

| Index | Subindex | Parameter | Description | Default |
| --- | --- | --- | --- | --- |
| 0x8000 | 6 | `BR_canfd_ctrl` | CANFD arbitration phase / CAN bit rate (bit/s): 5000, 10000, 20000, 25000, 40000, 50000, 62500, 80000, 100000, 125000, 200000, 250000, 400000, 500000, 800000, 1000000 | 1000000 |
| 0x8000 | 7 | `BR_canfd_data` | CANFD data phase bit rate (bit/s): 5000, 10000, 20000, 25000, 40000, 50000, 62500, 80000, 100000, 125000, 200000, 250000, 400000, 500000, 800000, 1000000, 2000000, 4000000, 5000000 | 5000000 |
| 0x8000 | 8 | `BR_485` | RS485 bit rate (bit/s): 9600–10000000 | 5000000 |
| 0x8000 | 9 | `StdCan` | 1: classical CAN; 0: CANFD | 0 |
| 0x9001 | 0 | `Param Action` | Write 0x01 to save to Flash; write 0xFF to restart. Other values do nothing. After success, the value becomes 0x8000 + command. | 0 |

Use SDO object `0x8000` to configure CANFD/CAN/RS485 parameters and `0x9001` to save them. The English source says `0x9000` in its introductory paragraph; the Chinese parameter table, both save procedures and the supplied XML identify `0x9001` as the save object.

![Single-channel EtherCAT — Modify communication parameters, figure 1](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image030.webp)

The communication parameter configuration operation consists of 2 steps:

1. Set the communication baud rate parameter according to the actual situation (modify the content of the 0x8000 object, which takes effect immediately). The detailed parameter description is as follows:

![Single-channel EtherCAT — Modify communication parameters, figure 2](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image037.webp)

2. Save the current configuration parameters (by writing 1 to the 0x9001 object), so that these parameters will be used automatically the next time the device is powered on.

![Single-channel EtherCAT — Modify communication parameters, figure 3](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/images/image022.webp)

3. Operation Demonstration

[Parameter Configuration and Operation Demonstration](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/videos/ethercat-configuration-demo.mp4)

## Firmware Upgrade

This module supports firmware upgrade via CANFD/CAN/RS485 bus, with the upgrade ID being 254.

|Extract and run the upgrade utility|
|---|
|[Upgrade tools.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/software/Upgrade-tools.zip)|
|Upgrade ID is 254|
|[Firmware Update](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/ecosystem/ethercat/videos/ethercat-control-demo.mp4)|

## FAQ

Before troubleshooting, record the hardware version, firmware version, master type, cycle time and physical topology. Work through the relevant checks below.

### Case 1: Communication parameter configuration not taking effect or insufficient CAN/CANFD bandwidth

**Symptom:** The rate remains unchanged after new communication parameters are written, or packet loss and increased latency occur during high-frequency transmission and reception.

**Checks:** First verify the parameter table and use the parameters supported by the module; if the input parameters are not supported by the module, the module will retain the last valid communication parameters, and this configuration will be ignored. After modifying 0x8000, write 1 to 0x9001 to save the configuration. When checking the PDO transmission logic, make good use of TxI_x, and only perform the + 1 operation when the data of the corresponding group changes, so as to avoid unconditional triggering of transmission in every cycle.

**Resolution:** Parameter configuration and saving shall be completed in two separate steps. Limited by the bandwidth of the CAN/CANFD bus, especially when the EtherCAT communication cycle is less than 2 ms, invalid TxI_x flipping must be avoided; otherwise, the bandwidth of the CANFD/CAN bus may be insufficient.

### Case 2: 12V Power Port Accidentally Connected to External Power Supply

**Symptom:** After connecting an external supply to the 12 V port, the module malfunctions, fails to power on, or the power supply section is damaged.

**Checks:** Confirm the port definition against the physical diagram. The 12V power port is the output power port (12 V / 5 A) of the module, not an external power input port; do not connect a power supply higher than 12V to this port, otherwise the power chip may be burned out. The input power range of the module is 14–60 V DC, which should be connected to the specified input port.

**Resolution:** Once miswiring is detected, immediately disconnect the power supply and check the wire sequence. If the power IC is already damaged, stop powering on the device and contact after-sales service for handling.

### Case 3: Master Station Cannot Scan Slave Stations

**Symptom:** After the master station is started, no device can be found in the topology, or the devices appear intermittently and then disappear.

**Checks:** Check the 24V power supply, Ethernet cables and link indicators; verify that the master station network adapter and the device are on the same network; check whether the ESI file matches the current firmware version; inspect whether the connection of the coupler or switch is stable.

**Resolution:** Such issues are mostly caused by physical link faults, abnormal power supply or inconsistent ESI versions. It is recommended to keep a set of verified network cables, power supplies and ESI files for cross troubleshooting.

### Case 4: Slave Cannot Enter the OP State

**Symptom:** The slave station remains in INIT, PRE-OP or SAFE-OP, and the master station reports a finite-state machine switching failure.

**Checks:** Check the PDO mapping, SyncManager, distributed clock and watchdog parameters; verify that the slave addresses are consistent with the topology configuration; and use the master station routine in the document to compare the cyclic tasks and startup sequence item by item.

**Resolution:** Prioritize checking whether the PDO mapping is consistent with the ESI, then verify the master station cycle and watchdog settings. After modifying the configuration, it is recommended to re-import the ESI and rescan the topology.

### Case 5: CAN/RS485 Receives Data but the Dexterous Hand Has No Response

**Symptom:** The host computer can send commands, and packets can be captured to show the messages, but the dexterous hand does not move or return any data.

**Checks:** Verify the baud rate of CAN or RS485, the data phase bit rate of CANFD, the termination resistor and wiring polarity; cross-check the target device ID, frame type and command format; inspect the device power supply and firmware version.

**Resolution:** First ensure that the bus and device ID configurations are consistent, then check the data segment length and instruction encoding. The fact that only messages can be received does not mean that the slave station has correctly parsed the command.

### Case 6: Firmware upgrade interrupted or failure to boot after upgrade

**Symptom:** The transmission process is interrupted, the progress does not change for a long time, or the device cannot be enumerated normally after the upgrade is completed.

**Checks:** Keep power supply and communication stable during the upgrade, avoid plugging/unplugging network cables or switching the master station status; confirm that the MCU Boot startup mode is set to firmware Flash; verify whether the upgrade file matches the device model and version.

**Resolution:** After an upgrade failure, do not repeatedly power off and restart the device. Instead, retain the failure symptoms and logs first, then re-enter the upgrade mode following the recovery process. If necessary, use the engineering download interface for recovery.

### Case 7: Occasional packet loss, cycle jitter or disconnection in communication

**Symptom:** After the device has been running for a period of time, occasional timeouts, cycle jitter, or temporary disconnection between the master station and the slave station may occur.

**Checks:** Check cable shielding and grounding, the spacing between power cables and communication cables, power supply margin and master station task load; shorten temporary test cables, rule out problems with wiring terminals and switches; compare the periodic statistics and diagnosis logs before and after the fault.

**Resolution:** On-site interference, poor grounding and excessive load on the master station are common causes. It is recommended to route communication cables separately from power cables, and retain the periodic data during stable operation as the baseline.

### Case 8: Mismatch between firmware and XML file, or TwinCAT fails to refresh the description file

**Symptom:** The device can be scanned, but the number of PDO channels is abnormal, it cannot enter OP, or the old device description is still displayed in TwinCAT.

**Checks:** Select the firmware and XML strictly according to the combination table in the document. The standard 8-channel CANFD firmware uses ecat2canfd.xml or ecat2canfd_all.xml; the firmware for RS485, Modbus, RY6 and RY15 shall use the corresponding XML respectively, and mixing is not allowed. In TwinCAT 3, you need to copy the XML file to C:\TwinCAT\3.1\Config\Io\EtherCAT, then reload the device descriptor, and rescan after restarting TwinCAT if necessary. After the firmware upgrade is completed, power cycle the device and rescan it again.

**Resolution:** The firmware, XML files, and master station project must be matched as a complete set; after replacing any of the files, the device description must be refreshed and rescanned.

### Case 9: SDO 0x9000 command executed successfully, but no transmission on CAN/CANFD bus

**Symptom:** The EtherCAT download returns a success response, but the target device does not receive the message.

**Checks:** Verify that the slave address in the command is correct; write TxID to 0x9000:02, write TxLen to 0x9000:03, write TxData to 0x9000:04, and finally write a TxIndex different from the historical value to 0x9000:01. Repeated writing of the same TxIndex will not trigger transmission again. TxLen must match the actual number of valid bytes, and confirm that the current firmware is in CAN or CANFD mode with matching baud rate.

**Resolution:** First verify the target slave station, data length and bus mode, then trigger transmission in the sequence of "TxID → TxLen → TxData → new TxIndex".

### Case 10: Configuration Errors in CANFD, Classical CAN or RS485 Modes and Baud Rates

**Symptom:** After selecting classical CAN, communication fails, or the communication parameters revert to the previous values after power cycling the device.

**Checks:** 0x8000:6 configures the baud rate of the CANFD control field, 0x8000:7 configures the baud rate of the CANFD data field, 0x8000:8 configures the baud rate of RS485, and the StdCan of 0x8000:9 is set to 1 to use classical CAN, or set to 0 to use CANFD. After modifying the parameters, you must write 1 to 0x9001:0 to save them to Flash; writing 0xFF triggers a software restart, and other values will not perform any operation. Unsupported parameters will be ignored, and the module will retain the last valid configuration.

**Resolution:** First confirm the bus mode and sub-index, then write the parameters and perform saving; if only modifying 0x8000 without saving, the old value may be restored after power-off and restart.

### Case 11: Insufficient IgH command permissions or operation on the wrong slave station

**Symptom:** When executing the ethercat command, a permission error is displayed, or the command executes successfully but the target device does not respond.

**Checks:** First use the `ethercat slaves` command to check the position, status and name of the slave; the `-p` parameter in the command must correspond to the target slave position, and it cannot be assumed that all projects use `-p 0` by default. Use `sudo` or configure appropriate permissions when accessing the raw EtherCAT device. Verify the object index, subindex and data type before writing data.

**Resolution:** First confirm the position and operating status of the slave station, then execute the read and write commands; especially check the -p parameter in a multi-slave topology.

### Case 12: Excessively Fast TwinCAT Cycle Settings Causing Overload on Bus or PLC Tasks

**Symptom:** After the control cycle is set to below 2 ms, occasional timeouts, cycle jitter, packet loss, or PLC task timeouts may occur.

**Checks:** Increment TxI_x only when the data of the corresponding group changes to avoid meaningless transmission triggers in each cycle; reduce the amount of data and number of groups transmitted in a single cycle, and check the CAN/CANFD bus load, EtherCAT cycle and PLC task load. HMI, logs or non-real-time tasks shall not block periodic communication tasks.

**Resolution:** High-speed control requires simultaneous satisfaction of the master station cycle, bus bandwidth and task scheduling capability; when jitter occurs, priority should be given to reducing invalid traffic and checking task load.

## Open Source Resources

Recommended open-source EtherCAT masters:

https://gitlab.com/etherlab.org/ethercat.git

https://github.com/OpenEtherCATsociety/SOEM.git
