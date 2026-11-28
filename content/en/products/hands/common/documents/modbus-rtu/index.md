# Modbus RTU Description

This document covers Modbus RTU mode switching, read/write commands and feedback data for the dexterous hand. Refer to the communication protocol in the corresponding model's manual for the full payload definitions. The write-parameter ranges below are documented for RY-H2 and RY-H1(15/16); consult the respective manual for other models.

## Modbus Mode Switching

1. Open the host software. After successfully connecting the PCAN device, click **Other** and select **485 Settings and Others**.

   ![Select 485 Settings and Others](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/modbus-rtu/image001.webp)

2. Enter motor ID 0 and hexadecimal data b7 01, then click **Send**.

   ![Send ID 0 and data b7 01](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/modbus-rtu/image002.webp)

3. Check the device connection interface for feedback from the dexterous hand. The RY-H2 example has six IDs; check that six feedback messages have been received.

   ![Check the six feedback messages in the RY-H2 example](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/modbus-rtu/image003.webp)

## Modbus Protocol

The supplied description assigns register addresses 0–64 to the command-response buffer and addresses 64–128 to the command-input buffer. In Modbus RTU mode, read address 0 using function code 0x04 and write address 64 using function code 0x10. Refer to the corresponding model's communication protocol for payload parsing and definitions.

### Read Command

Frame bytes in the following tables are hexadecimal.

| Mode | Device address | Function code | Start address | Register count | CRC16-MODBUS | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Read | 01 | 04 | 00 00 | 00 04 | F1 C9 | Four registers, eight data bytes. Calculate the CRC over the first six bytes. The supplied description lists device addresses 01–06. |

### Read Feedback

| Device address | Function code | Byte count | Motor information | CRC16-MODBUS |
| --- | --- | --- | --- | --- |
| 01 | 04 | 08 | EE 00 AC 07 00 04 00 00 | 47 A4 |

See **Motor Information Fields** below for the eight-byte payload definition.

### Write Command

| Mode | Device address | Function code | Start address | Register count | Data length | Write data | CRC16-MODBUS |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Write | 01 | 10 | 00 40 | 00 04 | 08 | AA AF 07 20 09 B3 03 00 | 10 B3 |

The example writes four registers, totaling eight data bytes. Parameter ranges for hybrid position/current control command 0xAA depend on the model:

| Model | Motor target position | Speed when reaching the target position | Maximum current during operation |
| --- | --- | --- | --- |
| RY-H2 | 0–4095 | 0–4000 | 0–2000 |
| RY-H1(15/16) | 0–4095 | 0–2000 | 0–200 |

### Write Feedback

| Device address | Function code | Start address | Register count | CRC16-MODBUS | Motor information and checksum |
| --- | --- | --- | --- | --- | --- |
| 01 | 10 | 00 40 | 00 04 | C0 1E (over the first six bytes) | A5 01 01 08 AA 00 AC 07 00 00 00 00 0C |

The motor information and checksum in write feedback follow Ruiyan's custom RS485 packet format:

| Frame header | ID | Data length | Motor status and information | Checksum |
| --- | --- | --- | --- | --- |
| A5 | 01 01 (device address + 0x100) | 8 | AA 00 AC 07 00 00 00 00 | 0C |

The checksum covers the data following header A5. The motor status and information use the same eight-byte fields below.

### Motor Information Fields

| Field | Bits | Meaning and range |
| --- | --- | --- |
| CMD | 8 | Previous command byte. |
| status | 8 | Fault status; 0 means no fault. |
| P | 12 | Current position; 0–4095 corresponds to zero to full stroke. |
| V | 12 | Current speed; −2048 to 2047, in 0.001 stroke/s. |
| I | 12 | Current current; −2048 to 2047, in 0.001 A. |
| F | 12 | Fingertip tactile value; 0–4095, in 0.01 N. |

| status | Meaning |
| --- | --- |
| 0 | Motor normal |
| 1 | Motor overtemperature warning |
| 2 | Motor overtemperature protection |
| 3 | Motor undervoltage protection |
| 4 | Motor overvoltage protection |
| 5 | Motor overcurrent protection |
| 6 | Motor torque protection |
| 7 | Motor fuse dislocation protection |
| 8 | Motor stall protection |
| 9 | Driver fault protection |
| 10 | Motor Hall error protection |
| 11 | Motor zero-search alarm |
