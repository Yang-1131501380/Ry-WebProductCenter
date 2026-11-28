# Related to the Protocol of Two-Finger Gripper

[Two-Finger Gripper 120 mm Communication Protocol](https://img.ruiyanrobot.com/ProductsCenter/en/products/grippers/ry-j1-0102-120/documents/%E5%B5%8C%E5%85%A5%E5%BC%8F%E5%8A%9F%E8%83%BD%E6%A8%A1%E5%9D%97%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE-%E4%BA%8C%E6%8C%87%E5%A4%B9%E7%88%AA-120mm_EN.xlsx)

## Two-finger Gripper Physical Interface Pack Rules and Communication Protocol:

Note: The ID of the response command differs from the ID of the sending command by 0x100. For example, if the sending ID is 1, then the ID of its corresponding response feedback will be 1 + 0x100.

## CAN/CANFD Protocol Specification

Note: In the downloaded XLSX protocol file, hover over the red corner mark of a cell to view the parameter description:

![Protocol image](https://img.ruiyanrobot.com/ProductsCenter/en/products/grippers/ry-j1-0102-120/images/manual/image001.webp)

## RS485 Protocol Specification

The core of the 485 control protocol for Ruiyan Intelligent's two-finger gripper is to pack CAN/CANFD into 485 frames, and the specific pack format is as follows:

## Description of Common Commands and Parameters

|Instruction Content|**Instruction**|**Description**|Note|
|---|---|---|---|
|Motion Control<br>|Example (unit: mm, absolute motion, target position 50.00 mm, target speed 20.00 mm/s, target force 10.00 N):<br>cf 80 88 13 d0 07 e8 03<br>|Fixed 8 bytes:<br>cf: Opcode 0xCF<br>mode: Refer to mode bit definition<br>P_L P_H: Target position, u16<br>S_L S_H: Target speed, u16<br>C _L C _H: Target force, u16, unit mA <br>**Mode bit definition **<br>bit7: 0 = Relative / 1 = Absolute<br>bit6: 0 = Execute immediately / 1 = Only write to point list (wait for 0xD0)<br>bit3~0: Point number 0~15 (duplicate numbers will be overwritten)<br>**Position P (protocol value = actual value × 100)**<br>Absolute: 0~120.00 mm → 0~12000<br>Relative: incremental, also multiplied by 100 (default is increment in the valve opening direction)<br>**Speed S **<br>mm: opening/closing mm/s × 100 (e. g., send 2000 for 20 mm/s)<br>**Current**** ****mA **<br>Unit: mA (10 00 mA = 1000), range **0~ ****3000**** ****mA****.**|1. Frame length less than 8, in emergency stop, absolute position out of range: no motion,<br>2. For classic CAN, the response is truncated to the first 8 bytes.<br>|
|Motion Status Feedback Analysis<br>(0xCF response; 0xA0 / 0xEE / 0xD1 share the same structure)<br>|cf 10 dc 09 00 00 a2 03<br>|Analysis of motor-related status and information (underlined items are not yet implemented):<br>typedef struct {<br>uint16_t cmd: 8;*// Previous CMD, response to 0xCF is 0xCF*<br>uint16_t status: 4;*// Fault status,*<br>uint16_t io: 4;*// Status output, range 0~15*<br>uint16_t P;*// Current position*<br>uint16_t S;*// Absolute value of current speed*<br>uint16_t torque;*// Measured \|Iq\|, unit: mA*<br>uint16_t LF1, LF2, LF3, LF4;*// Tactile data of left claw, temporarily filled with 0*<br>uint16_t RF1, RF2, RF3, RF4;*// Right paw tactile sensors, temporarily set to 0*<br>} GripperInfo_t;<br>**status (lower 4 bits)**<br>0: Normal, 1: Overtemperature Alarm, 2: over temperature protection, 3: Low Voltage, 4: Overvoltage, 5: Overcurrent, ~~6: Over Torque, 7: Fuse~~　~~8: Stall~~　~~9: Driver, 10: Hall~~　~~11: Homing Alarm ~~<br>**io (in fault-free state)**<br>0: Idle, 1: In Motion, 2: Torque Reached, 3: Position Reached, ~~4: Item Dropped ~~5~15: Protection mapping of status;~~Homing Failure corresponds to 15 ~~<br>**P / S**<br>mm: P = mm×100; S = mm/s×100|1. Torque reached: Under position control current limiting, \|I\| ≥ 80% of the current limit, speed ≈ 0, and the position barely moves. A new 0xCF command will immediately restart the motion.<br>2. IO priority: Protection > Torque Reached > In Motion > Position Reached > Idle.<br>|
|Gripper motion enable<br>|Enable:   c0 01 00 00 00  00  00 00<br>Disabling: c0 00 00 00 00 00 00 00<br>|c0: Opcode 0xC0<br>00: Disabled, motor driver turned off, enter leisure mode<br>01: Enabled, motor driver turned on, enter motion control mode<br>|Enable failure conditions:<br>1. In emergency stop latching state;<br>2. Uncalibrated;<br>3. Failed to return to zero successfully;<br>|
|Emergency Brake / Unlock<br>|Emergency Stop: cc 01 00 00 00 00 00 00<br>Release Emergency Brake: cc 00 00 00 00 00 00 00 <br>|cc: Opcode 0xCC<br>01: Activate emergency stop lock, disable motor<br>00: Only clear emergency stop lock, **do **not automatically enter enabled state<br>|No motion control will take effect during the emergency stop latch period, and the emergency brake must be released first via cc 00, then normal operation can only be achieved after enabling with c0 01 00 00 00 00 00 00<br>|
|Draw Motion Curve (Draw)|Linear: cd 00 00 00 00 00 00 00<br>Type s: cd 04 00 00 00 00 00 00|cd: Opcode 0xCD<br>00: Linear<br>04: Type S|Power-on defaults to linear; the current motion curve can be read via the 0xce command, and currently only linear and S-type motion curves are supported.<br>|

For the rest of the detailed instruction sending and response reply, etc. , please refer to [Two-Finger Gripper 120 mm Communication Protocol](https://img.ruiyanrobot.com/ProductsCenter/en/products/grippers/ry-j1-0102-120/documents/%E5%B5%8C%E5%85%A5%E5%BC%8F%E5%8A%9F%E8%83%BD%E6%A8%A1%E5%9D%97%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE-%E4%BA%8C%E6%8C%87%E5%A4%B9%E7%88%AA-120mm_EN.xlsx) for comparison and reference.
