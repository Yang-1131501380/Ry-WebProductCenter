# Related to Dexterous Hand Protocol

## Rules for the dexterous hand physical interface pack and Communication Protocol:

Note: The ID of the response command differs from the ID of the sending command by 0x100. For example, if the sending ID is 1, then the ID of its corresponding response feedback will be 1 + 0x100;

[Embedded Functional Module Communication Protocol (EN).xlsx](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/documents/Embedded-Functional-Module-Communication-Protocol-%28EN%29.xlsx)

Note: Hover the mouse over the red corner mark of the cell to view the parameter description:

![Protocol notes](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image015.webp)

## RS485 Protocol Specification

Ruiyan Intelligent Dexterous Hand 485 Control Protocol whose core is to pack CAN/CANFD into 485 packets, the specific pack format is as follows:

Note: The latest firmware of the Ruiyan Intelligent Dexterous Hand also supports Modbus RTU format commands (send 0xb7 0x01). Internally, it uses register addresses 0~64 as the command response data buffer, and register addresses 64~128 as the command input buffer. When using the Modbus RTU format, you only need to read (cmd 0x04) address 0 and write (cmd 0x10) address 64.

### Modbus RTU Description:

[Modbus rtu Description](/en/protocols/modbus-rtu.html)

## Description of EtherCAT Version Protocol

The core of the EtherCAT control protocol for the Ruiyan Intelligent Dexterous Hand is to instantiate multiple (6 in this case) CAN/CANFD message objects on the EtherCAT bus. Since multiple CAN/CANFD data transmission and reception objects have been instantiated simultaneously, the name of the data object can already specify the specific motor object to be controlled, thus eliminating the need for the ID field:

| Protocol Description File | Protocol Data Object | Description of Protocol Data Object |
| --- | --- | --- |
| [DexHand6.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/config/dexhand6.xml)<br>Tinwcat Example Control Engineering:<br>[SmartHand.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/examples/SmartHand.zip) | ![EtherCAT object](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image037.webp) | Refer to the above descriptions of the CAN and CAN FD protocols |
| | | |

## Description of Common Commands and Parameters

| Instruction Content | **Instruction** | **Description** | Note |
| --- | --- | --- | --- |
| Position, Speed and Current Control | aa ff 0f e8 09 64 03 | aa - Position, Speed and Current Control Mode<br>ff 0f - Target position is 4095<br>e8 09 - Process Speed: 2.53 strokes/second (recommended not to exceed 2000)<br>64 03 - Recommended not to exceed 2000, unit: m A | The conversion relationship between stroke and angle is as follows:<br>1 stroke = the maximum lateral swing or bending angle of a finger<br>For example: if the maximum lateral swing angle of the thumb is 134.9°, then the equivalent angle of the 1-stroke of ID1 is 134.9°. |
| Position and Speed Control | a1 ff 0f e8 09  | a1 - Position Speed Control Mode<br>ff 0f - Target position is 4095<br>e8 09 - Process Speed: 2.53 strokes/second (recommended not to exceed 2000) | |
| Read motor status information | a0 | | |
| Analysis of Motor State Feedback | The feedback command information with frame headers a0, a1, and aa | Analysis of motor-related status and information:<br>typedef struct<br>{<br>uint64_t : 8;            // the preceding CMD<br>uint64_t status: 8;   // Fault status, 0 indicates no fault, exception details:<br>0 Motor normal; 1 Motor over-temperature alarm; 2 Motor over temperature protection; 3 Motor low-voltage protection<br>4. Motor overvoltage protection; 5. Motor overcurrent protection; 6. Motor torque protection; 7. Motor fuse misalignment protection; 8. Motor stall protection; 9. Driver fault protection; 10. Motor hall sensor error protection; 11. Motor zero-search alarm<br>...<br>uint64_t P: 12;        // Current position, 0-4095 corresponds to 0 to full stroke<br>uint64_t V: 12;        // Current speed, ranging from -2048 to 2047, unit: 0.001 stroke/s<br>uint64_t I: 12;         // Current, -2048~2047, unit: 0.001A<br>uint64_t F: 12;        // Finger tactile value, 0-4095, 0.01N<br>}MFingerInfo_t; | |

For other detailed instruction sending, response reply and other related content, please refer to Embedded Function Module Communication Protocol. xlsx.

## Fingertip Tactile Data Acquisition

Based on the standard version, the RY-H2 tactile version dexterous hand can be optionally equipped with an 8-channel fingertip tactile sensor, which is capable of detecting fingertip pressure values (please first confirm whether the dexterous hand is fitted with the optional tactile sensor).

Instruction: Tactile data reading method:

1. CANFD mode active reporting: trigger the dexterous hand to actively report via the 0xee command (the tactile IDs of the five fingers are 1,3, 4,5, 6 respectively)

![Tactile data](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image001.webp)

```C++

typedef struct{ 
    struct
    {
        uint64_t :8;         // Preceding CMD
        uint64_t status:8;   // Fault status, 0 means no fault. Details:
                             //   0 Motor normal
                             //   1 Motor over-temperature warning
                             //   2 Motor over-temperature protection
                             //   3 Motor undervoltage protection
                             //   4 Motor overvoltage protection
                             //   5 Motor overcurrent protection
                             //   6 Motor torque protection
                             //   7 Motor fuse bit error protection
                             //   8 Motor stall protection
                             //   9 Driver abnormal protection
                             //   10 Motor Hall sensor error protection
                             //   11 Motor homing warning
                             //   ...

        uint64_t P:12;        // Current position, 0-4095 corresponds to 0 to full stroke
        uint64_t V:12;        // Current velocity, -2048~2047, unit: 0.001 stroke/s
        uint64_t I:12;        // Instantaneous current, -2048~2047, unit: 0.001A
        uint64_t F:12;        // Fingertip force value, 0-4095, unit: 0.01N
   };   
  uint16_t data[8];          // 8-point tactile data, unit: 0.01N
}TsRy1Data_t;


// Usage examples
uint8_t dataBuf[24];   
// ...

TsRy1Data_t *pRy1Data = (TsRy1Data_t *)dataBuf;
printf("data0: %d\n", pRy1Data->data[0]);
printf("data1: %d\n", pRy1Data->data[1]);
printf("data2: %d\n", pRy1Data->data[2]);
printf("data3: %d\n", pRy1Data->data[3]);
printf("data4: %d\n", pRy1Data->data[4]);
printf("data5: %d\n", pRy1Data->data[5]);
printf("data6: %d\n", pRy1Data->data[6]);
printf("data7: %d\n", pRy1Data->data[7]);

```

2. CAN/CANFD Active Reading (0xb6)(The tactile IDs of the five fingers are 1,3, 4,5, and 6 respectively)

![Tactile reading](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image002.webp)

```C++

typedef union{     
  uint16_t data[8];               // 8 Point Tactile Data   0.01N
}TsRy1Data_t;


// Usage examples
uint8_t dataBuf[16];   
// Store the received data in dataBuf
// ...

TsRy1Data_t *pRy1Data = (TsRy1Data_t *)dataBuf;
printf("data0: %d\n", pRy1Data->data[0]);
printf("data1: %d\n", pRy1Data->data[1]);
printf("data2: %d\n", pRy1Data->data[2]);
printf("data3: %d\n", pRy1Data->data[3]);
printf("data4: %d\n", pRy1Data->data[4]);
printf("data5: %d\n", pRy1Data->data[5]);
printf("data6: %d\n", pRy1Data->data[6]);
printf("data7: %d\n", pRy1Data->data[7]);

```
