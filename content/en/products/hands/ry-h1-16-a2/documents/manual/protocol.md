# Communication Protocol

## Rules for the Dexterous Hand Physical Interface Pack and Communication Protocol

**Note:** The ID of the response command differs from the ID of the sending command by 0x100. For example, if the sending ID is 1, then the ID of its corresponding response feedback will be 1 + 0x100.

For detailed protocol specifications, please refer to:

[Embedded Functional Module Communication Protocol (EN).xlsx](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/documents/Embedded-Functional-Module-Communication-Protocol-%28EN%29.xlsx)

**Note:** In the workbook, hover the mouse over the red corner marker of a cell to view the parameter description. The screenshot below shows the cell markers without the tooltip:

![English protocol worksheet with red parameter comment markers](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image015.webp)

## RS485 Protocol Specification

Ruiyan Intelligent Dexterous Hand 485 Control Protocol. Its core is to pack CAN/CANFD into RS485 packets, and the specific pack format is as follows:

**Note:** The latest firmware of the Ruiyan Intelligent Dexterous Hand also supports Modbus RTU format commands (send 0xb7 0x01). Internally, it uses register addresses 0~64 as the command response data buffer, and register addresses 64~128 as the command input buffer. When using the Modbus RTU format, you only need to read (cmd 0x04) address 0 and write (cmd 0x10) address 64.

### Modbus RTU Description

For detailed Modbus RTU specifications for RY-H1(16), please refer to:

[Modbus RTU (RY-H1(16)) Description](/en/protocols/modbus-rtu.html)

## EtherCAT Protocol Version Description {#ethercat-protocol-version-description-to-be-supplemented}

Rayin Smart Dexterous Hand EtherCAT control protocol is fundamentally based on instantiating multiple (in this case, 6) CAN/CANFD message objects on the EtherCAT bus. Since multiple CAN/CANFD data transmission and reception objects are instantiated simultaneously, the name of each data object can specify the specific motor object to be controlled, thus eliminating the need for an ID field.

## Description of Common Commands and Parameters

| Instruction Content | **Instruction** | **Description** | Note |
|---------------------|-----------------|-----------------|------|
| Position, Speed and Current Control | aa ff 0f e8 09 64 03 | aa - Position, Speed and Current Control Mode<br>ff 0f - Target position is 4095<br>e8 09 - Process speed: 2.53 strokes/second (recommended not to exceed 2000)<br>64 03 - Current, unit: mA | The conversion relationship between stroke and angle is as follows:<br>1 Stroke = Maximum lateral swing or bending angle of a finger<br>For example: if the maximum bending angle of the thumb is 70°, then the equivalent angle of the 1st stroke of ID1 is 70°. |
| Position and Speed Control | a1 ff 0f e8 09 | a1 - Position and Speed Control Mode<br>ff 0f - Target position is 4095<br>e8 09 - Process speed: 2.53 strokes/second (recommended not to exceed 2000) | |
| Read the motor status information | a0 | | |
| Analysis of Motor State Feedback | **The feedback command information with frame headers a0, a1, and aa** | Analysis of motor-related status and information:<br>`typedef struct`<br>`{`<br>`    uint64_t : 8;            // Previous CMD`<br>`    uint64_t status: 8;      // Fault status, 0 indicates no fault, exception details:`<br>`    // 0  Motor normal`<br>`    // 1  Motor over temperature alarm`<br>`    // 2  Motor over temperature protection`<br>`    // 3  Motor low voltage protection`<br>`    // 4  Motor overvoltage protection`<br>`    // 5  Motor overcurrent protection`<br>`    // 6  Motor torque protection`<br>`    // 7  Motor fuse misalignment protection`<br>`    // 8  Motor stall protection`<br>`    // 9  Driver fault protection`<br>`    // 10 Motor Hall sensor error protection`<br>`    // 11 Motor zero-search alarm`<br>`    // ...`<br>`    uint64_t P: 12;          // Current position, 0-4095 corresponds to 0 to full stroke`<br>`    uint64_t V: 12;          // Current speed, ranging from -2048 to 2047, unit: 0.001 stroke/s`<br>`    uint64_t I: 12;          // Current current, -2048~2047, unit: 0.001A`<br>`    uint64_t F: 12;          // Finger tactile value, range 0-4095, unit 0.01N`<br>`} MFingerInfo_t;` | |

For other detailed instruction sending, response reply and other related content, please refer to Embedded Function Module Communication Protocol.xlsx.

## Fingertip Tactile Data Reading

RY-H1(16)-A2 Tactile version dexterous hand, based on the standard version, can be optionally equipped with multi-dimensional tactile sensors, featuring 3D tactile function that can detect pressure and force direction, and feed back tactile information in real time, facilitating safe grasping, expanding application scenarios, and enabling more precise, intelligent and safe operation. (Please first confirm whether the dexterous hand is equipped with optional tactile sensors).

### Tactile Data Reading Methods

#### 1. CANFD Mode Active Reporting

The dexterous hand is triggered to actively report via the 0xee command (the tactile IDs of the five fingers are 1, 4, 7, 10, and 13 respectively)

![CANFD active reporting](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image001.webp)

#### 2. CAN/CANFD Passive Reading (0xb6)

The tactile IDs of the five fingers are 1, 4, 7, 10, and 13 respectively

![CAN passive reading](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image002.webp)

**The 24-byte return value of the protocol is as follows:**

```C++
typedef struct {
    int8_t fx;
    int8_t fy;
    uint8_t fz;
} PxnData_t;

PxnData_t pxn_result[8];
```

### Stroke, Speed and Current Parameters Explanation

1 stroke is equivalent to the maximum angular range of the dexterous hand's finger movement. Taking the bending of the thumb as an example, its movable range is 0 to 70 degrees, so 1 stroke is equivalent to 70 degrees. The unit of speed is 0.001 stroke/second, and the unit of current is 0.001A. Both speed and current have positive and negative values, which represent the movement direction of the finger.
