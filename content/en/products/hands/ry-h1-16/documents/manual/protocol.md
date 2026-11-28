# Communication Protocol

## Rules for the Dexterous Hand Physical Interface Pack and Communication Protocol

Note: The ID of the response command differs from the ID of the sending command by 0x100. For example, if the sending ID is 1, then the ID of its corresponding response feedback will be 1 + 0x100;

[Embedded Functional Module Communication Protocol (EN).xlsx](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/documents/Embedded-Functional-Module-Communication-Protocol-%28EN%29.xlsx)

Note: Hover the mouse over the red corner marker of a cell to view the parameter description:

![image.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image015.webp)

## RS485 Protocol Specification

Ruiyan Intelligent Dexterous Hand 485 Control Protocol Its core is to pack CAN/CANFD into RS485 packets, and the specific pack format is as follows:

Note: The latest firmware of the Ruiyan Intelligent Dexterous Hand also supports Modbus RTU format commands (send 0xb7 0x01). Internally, it uses register addresses 0~64 as the command response data buffer, and register addresses 64~128 as the command input buffer. When using the Modbus RTU format, you only need to read (cmd 0x04) address 0 and write (cmd 0x10) address 64.

### Modbus RTU Description

[Modbus RTU (RY-H1 (16)) Description](/en/protocols/modbus-rtu.html)

## EtherCAT Protocol Specification {#ethercat-protocol-specification-to-be-supplemented}

Smart Agile Hand by Ruiyan EtherCAT The core of the control protocol is to instantiate multiple (6 in this case) CAN/CANFD message objects on the EtherCAT bus. Since multiple CAN/CANFD data transceiving objects have been instantiated simultaneously, the name of the data object can already specify the specific motor object to be controlled, thus eliminating the need for the ID field:

## Description of Common Commands and Parameters

|Instruction Content|**Instruction**|**Description**|Note|
|---|---|---|---|
|Position, Speed and Current Control|aa ff 0f e8 09 64 03<br>|aa - Position, Speed and Current Control Mode<br>ff 0f - Target position is 4095<br>e8 09 - Process speed: 2.53 strokes/second (recommended not to exceed 2000)<br>64 03 - It is recommended that the value does not exceed 200, in m A|The conversion relationship between stroke and angle is as follows:<br>1 Stroke = Maximum lateral swing or bending angle of a finger<br>For example: if the maximum bending angle of the thumb is 70°, then the equivalent angle of the 1st stroke of ID1 is 70°.|
|Position and Speed Control<br>|a1 ff 0f e8 09 |a1 - Position and Speed Control Mode<br>ff 0f - Target position is 4095<br>e8 09 - Process speed: 2.53 strokes/second (recommended not to exceed 200)||
|Read the motor status information|a0|||
|Analysis of Motor State Feedback|The feedback command information with frame headers a0, a1, and aa<br>|Analysis of motor-related status and information:<br>typedef struct<br>{<br>uint64_t : 8;            // Previous CMD<br>uint64_t status: 8;   // Fault status, 0 indicates no fault, exception details:<br>0 Motor normal 1 Motor over temperature alarm 2 Motor over temperature protection 3 Motor low voltage protection<br>4. Motor overvoltage protection; 5. Motor overcurrent protection; 6. Motor torque protection; 7. Motor fuse misalignment protection; 8. Motor stall protection; 9. Driver fault protection; 10. Motor Hall sensor error protection; 11. Motor zero-search alarm<br>...<br>uint64_t P: 12;        // Current position, 0-4095 corresponds to 0 to full stroke<br>uint64_t V: 12;        // Current speed, ranging from -2048 to 2047, unit: 0.001 stroke/s<br>uint64_t I: 12;         // Current current, -2048~2047, unit: 0.001A<br>uint64_t F: 12;        // Finger tactile value, range 0-4095, unit 0.01N<br>}MFingerInfo_t;||

For other detailed instruction sending, response reply and other related content, please refer to Embedded Function Module Communication Protocol. xlsx.

## Fingertip Tactile Data Reading

Based on the standard version, the RY-H1 Tactile Version Dexterous Hand can be optionally equipped with a 2-point 8-channel fingertip tactile sensor, which is capable of detecting pressure, friction, force direction, proximity distance and surface material, and feeding back tactile information in real time, thus facilitating safe grasping, expanding application scenarios, and enabling more precise, intelligent and safe operation. (Please first confirm whether the dexterous hand is equipped with the optional tactile sensor).

Instruction: Tactile data reading method:

1. CANFD mode active reporting: the dexterous hand is triggered to actively report via the 0xee command (the tactile IDs of the five fingers are 1,4, 7,10, and 13 respectively)

![image.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image001.webp)

2. CAN/CANFD Passive Reading (0xb6)(The tactile IDs of the five fingers are 1,4, 7,10, and 13 respectively)

![image.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image002.webp)

```C++
typedef struct{
                uint16_t normal_force1;         // Normal force 1  0.01N
                uint16_t tangential_force1;     // Tangential force 1  0.01N
                uint16_t tangential_angle1;     // Tangential force direction 1  Angle range: 0°~359°. Fingertip position is 0°, rotating clockwise up to 359°

                uint16_t normal_force2;         // Normal force 2  0.01N
                uint16_t tangential_force2;     // Tangential force 2  0.01N
                uint16_t tangential_angle2;     // Tangential force direction 2  Angle range: 0°~359°. The fingertip position is 0°, rotating clockwise up to a maximum of 359°
  
                uint16_t join_normal_force;     // Combined normal force 2  0.01N
                uint16_t join_tangential_force; // Resultant tangential force 2  0.01N
                uint16_t join_angle;            // Resultant tangential force direction 2 Angle range: 0°~359°. Fingertip position is 0°, rotating clockwise up to 359°

                uint8_t approachl;             // Proximity sensing change value low 8 bits
                uint8_t approachm;             // Proximity sensing change value middle 8 bits
                uint8_t approachh;             // Proximity change value high 8 bits
    
} TsRy1Data1_t;

typedef union {
struct {
                uint8_t approachl;             // Low 8 bits of proximity change value
                uint8_t approachm;             // Middle 8 bits of proximity change value
                uint8_t approachh;             // High 8 bits of proximity change value
                uint8_t chdl0;                 // Channel 0 raw value
                uint8_t chdm0;
                uint8_t chdh0;
                uint8_t chdl1;
                uint8_t chdm1;
                uint8_t chdh1;
                uint8_t chdl2;
                uint8_t chdm2;
                uint8_t chdh2;
                uint8_t chdl3;
                uint8_t chdm3;
                uint8_t chdh3;
                uint8_t chdl4;
                uint8_t chdm4;
                uint8_t chdh4;
                uint8_t chdl5;
                uint8_t chdm5;
                uint8_t chdh5;
                uint8_t chdl6;
                uint8_t chdm6;
                uint8_t chdh6;
        };
        struct {
                uint64_t approach : 24;             // Proximity sensing change value low 8 bits
                uint64_t ch0      : 24;             // Original value of channel 0 
                uint64_t ch1      : 24;
                uint64_t ch2      : 24;
                uint64_t ch3      : 24;
                uint64_t ch4      : 24;
                uint64_t ch5      : 24;
                uint64_t ch6      : 24;
        };

}TsRy1Data2_t;

typedef union{     
  TsRy1Data1_t force;      // Force data
  TsRy1Data2_t ch_raw;     // Channel raw data
}TsRy1Data_t;


// Usage examples
uint8_t dataBuf[24];   
// Store the received data in dataBuf
// ...

TsRy1Data_t *pRy1Data = (TsRy1Data_t *)dataBuf;
printf("Normal Force 1: %d\n", pRy1Data->force.normal_force1);
printf("Tangential Force 1: %d\n", pRy1Data->force.tangential_force1);
printf("Tangential Angle 1: %d\n", pRy1Data->force.tangential_angle1);
printf("Normal Force 2: %d\n", pRy1Data->force.normal_force2);
printf("Tangential Force 2: %d\n", pRy1Data->force.tangential_force2);
printf("Tangential Angle 2: %d\n", pRy1Data->force.tangential_angle2);
printf("Join Normal Force: %d\n", pRy1Data->force.join_normal_force);
printf("Join Tangential Force: %d\n", pRy1Data->force.join_tangential_force);
printf("Join Angle: %d\n", pRy1Data->force.join_angle);   
```
