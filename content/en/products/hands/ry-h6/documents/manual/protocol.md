# Related to Dexterous Hand Protocol

## Rules for dexterous hand physical interface pack and Communication Protocol:

Note: The ID of the response instruction differs from the ID of the sending instruction by 0x100. For example, if the sending ID is 1, then the ID of its corresponding response feedback will be 1 + 0x100;

[Embedded Functional Module Communication Protocol (EN).xlsx](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/documents/Embedded-Functional-Module-Communication-Protocol-%28EN%29.xlsx)

Note: Hover the mouse over the red corner mark of a cell to view the parameter description:

![Protocol reference](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image015.webp)

## RS485 Protocol Specification

Control Protocol for Ruiyan Intelligent Dexterous Hand (RS485) whose core is to pack CAN/CANFD into RS485 packets, the specific pack format is as follows:

Note: The latest firmware of the Ruiyan Intelligent Dexterous Hand also supports Modbus RTU format commands (send 0xb7 0x01). Internally, it uses register addresses 0~64 as the command response data buffer, and register addresses 64~128 as the command input buffer. When using the Modbus RTU format, you only need to read (cmd 0x04) address 0 and write (cmd 0x10) address 64.

### Modbus RTU Description:

[Modbus RTU (RY-H1 (16)) Description](/en/protocols/modbus-rtu.html)

## EtherCAT Protocol Version Specification

Rayin Intelligence Dexterous Hand EtherCAT The core of the control protocol is to instantiate multiple (6 in this case) CAN/CANFD message objects on the EtherCAT bus. Since multiple CAN/CANFD data transceiving objects have been instantiated simultaneously, the name of the data object can already specify the specific motor object to be controlled, thus eliminating the need for the ID field:

|Protocol Description File|Protocol Data Object|Description of Protocol Data Object|
|---|---|---|
|[DexHand6.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/config/dexhand6.xml)<br>Tinwcat Example Control Engineering:<br>[SmartHand.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/examples/SmartHand.zip)<br>|![EtherCAT protocol](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/manual/image037.webp)<br>|Refer to the descriptions of CAN and CAN FD protocols above<br>|

## Description of Common Commands and Parameters

|Instruction Content|**Instruction**|**Description**|Note|
|---|---|---|---|
|Position, Speed and Current Control|aa ff 0f e8 09 64 03<br>|aa - Position, Speed and Current Control Mode<br>ff 0f - Target position: 4095<br>e8 09 - Process speed: 2.53 strokes/second (recommended not to exceed 2000)<br>64 03 - Recommended not to exceed 2000, unit: m A|The conversion relationship between stroke and angle is as follows:<br>1 stroke = the maximum lateral swing or bending angle of a finger<br>For example: if the maximum lateral swing angle of the thumb is 134.9°, then the equivalent angle of the 1-stroke of ID1 is 134.9°.|
|Position and Speed Control<br>|a1 ff 0f e8 09 |a1 - Position and Speed Control Mode<br>ff 0f - Target position: 4095<br>e8 09 - Process speed: 2.53 strokes/second (recommended not to exceed 2000)||
|Read motor status information|a0|||
|Analysis of Motor State Feedback|The feedback command information with frame headers a0, a1, and aa<br>|Analysis of motor-related status and information:<br>typedef struct<br>{<br>uint64_t : 8;            // Previous CMD<br>uint64_t status: 8;   // Fault status, 0 indicates no fault, exception details:<br>0 Motor normal 1 Motor over-temperature alarm 2 Motor over temperature protection 3 Motor low-voltage protection<br>4. Motor overvoltage protection; 5. Motor overcurrent protection; 6. Motor torque protection; 7. Motor fuse dislocation protection; 8. Motor stall protection; 9. Driver fault protection; 10. Motor Hall error protection; 11. Motor zero-seeking alarm<br>...<br>uint64_t P: 12;        // Current position, 0-4095 corresponds to 0 to full stroke<br>uint64_t V: 12;        // Current speed, ranging from -2048 to 2047, unit: 0.001 stroke/s<br>uint64_t I: 12;         // Current, ranging from -2048 to 2047, unit: 0.001A<br>uint64_t F: 12;        // Finger tactile value, 0-4095  0.01N<br>}MFingerInfo_t;||

For other detailed instruction sending, response and reply, etc. , please refer to Embedded Function Module Communication Protocol. xlsx.

## Fingertip Tactile Data Acquisition

RY-H6 Tactile Version Dexterous Hand: Based on the standard version, this model can be optionally equipped with an 8-channel fingertip tactile sensor capable of detecting fingertip pressure values (please first confirm whether the dexterous hand is fitted with the tactile sensor as an optional extra).

Instruction: Tactile data reading method:

1. CANFD mode active reporting: trigger the dexterous hand to actively report via the 0xee command (the tactile IDs of the five fingers are 1,3, 4,5, and 6 respectively)

![Tactile CANFD](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image001.webp)

```C++
typedef struct{ 
    struct
    {
        uint64_t :8;         // Preceding CMD
        uint64_t status:8;   // Fault status, 0 means no fault
        uint64_t P:12;        // Current position, 0-4095 corresponds to 0 to full stroke
        uint64_t V:12;        // Current velocity, -2048~2047, unit: 0.001 stroke/s
        uint64_t I:12;        // Instantaneous current, -2048~2047, unit: 0.001A
        uint64_t F:12;        // Fingertip force value, 0-4095, unit: 0.01N
   };   
  uint16_t data[8];          // 8-point tactile data, unit: 0.01N
}TsRy1Data_t;
```

2. CAN/CANFD Active Reading (0xb6)(The tactile IDs of the five fingers are 1,3, 4,5, and 6 respectively)

![Tactile reading](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image002.webp)

```C++
typedef union{     
  uint16_t data[8];               // 8 Point Tactile Data   0.01N
}TsRy1Data_t;
```
