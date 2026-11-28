# Communication Protocol

## Two-finger Gripper Physical Interface Pack Rules and Communication Protocol

Note: The ID of the response command differs from the ID of the sending command by 0x100. For example, if the sending ID is 1, then the ID of its corresponding response feedback will be 1 + 0x100.

## CAN/CANFD Protocol Specification

[Two-Finger Gripper 110 mm Communication Protocol](https://img.ruiyanrobot.com/ProductsCenter/en/products/grippers/ry-j1-0102-110/documents/%E5%B5%8C%E5%85%A5%E5%BC%8F%E5%8A%9F%E8%83%BD%E6%A8%A1%E5%9D%97%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE-%E4%BA%8C%E6%8C%87%E5%A4%B9%E7%88%AA110_EN.xlsx)


Note: In the downloaded XLSX protocol file, hover over the red corner mark of a cell to view the parameter description:

![image.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/grippers/ry-j1-0102-110/images/manual/image001.webp)

## RS485 Protocol Specification

The core of the 485 control protocol for Ruiyan Intelligent's two-finger gripper is to pack CAN/CANFD into 485 frames, and the specific pack format is as follows:

## EtherCAT Protocol Specification

The core of the EtherCAT control protocol for the Ruiyan Intelligent two-finger gripper is to map CAN/CANFD command objects into process data. This device is a single-object slave, the PDO does not contain a CAN ID, and the object name directly corresponds to this gripper. The master writes TxLen/TxData to the RxPDO, and the slave parses them according to CAN frames; the response writes RxLen/RxData to the TxPDO.

|Protocol Description File|Protocol Data Object|Description of Protocol Data Object|
|---|---|---|
|[RyClaw110.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/config/ryclaw110.xml)<br>Tinwcat Example Control Engineering:<br>[RyClaw 110.rar](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/sdk/examples/RyClaw-110.rar)<br>|![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/images/manual/image005.webp)<br>|Refer to the CAN and CAN FD protocol descriptions above<br>Naming Convention:<br>• **Tx* **: Sent by the master, parsed by the slave as instructed<br>• **Rx***: Slave response, sent back to the master via TxPDO<br>|
||||

## Description of Common Commands and Parameters

|Instruction Content|**Instruction**|**Description**|Note|
|---|---|---|---|
|Motion Control<br>|Example (unit: mm, absolute motion, target position 50.00 mm, target speed 20.00 mm/s, target force 10.00 N):<br>cf 80 88 13 d0 07 e8 03<br>|Fixed 8 bytes:<br>cf: Opcode 0xCF<br>mode: Refer to mode bit definition<br>P_L P_H: Target position, u16<br>S_L S_H: Target speed, u16<br>F_L F_H: Target force, u16, unit: 0.01 N<br>**Mode Bit Definition**<br>Bit7: 0 = Relative / 1 = Absolute<br>Bit6: 0 = Execute immediately / 1 = Write to point list only (wait for 0xD0 and write to Flash)<br>Bit3~0: Point number 0~15 (duplicate numbers will be overwritten)<br>**Position P (Protocol value = Actual value × 100)**<br>Absolute: 0~110.00 mm → 0~11000<br>Relative: incremental, also multiplied by 100 (default increment direction is towards opening)<br>**Speed S **<br>Unit: mm: opening/closing mm/s × 100 (e. g. send 2000 for 20 mm/s)<br>**Force F **<br>Unit: 0.01 N (10 N = 1000), range **0~40 N.**|1. Insufficient frame length (less than 8), in emergency stop state, or absolute position out of range: no motion will be performed.<br>2. This command will be executed without response in silent mode (0xEF).<br>3. Classic CAN response is truncated to the first 8 bytes.<br>|
|Motion Status Feedback Analysis<br>(0xCF response; 0xA0 / 0xEE / 0xD1 share the same structure)<br>|cf 10 dc 09 00 00 a2 03<br>|Analysis of motor-related status and information (underlined items are not yet implemented):<br>typedef struct {<br>uint16_t cmd: 8;*// Previous CMD, response to 0xCF is 0xCF*<br>uint16_t status: 4;*// Fault status,*<br>uint16_t io: 4;*// Status output, range 0~15*<br>uint16_t P;*// Current position*<br>uint16_t S;*// Absolute value of current speed*<br>uint16_t torque;*// Measured \|Iq\|, unit: mA*<br>uint16_t LF1, LF2, LF3, LF4;*// Tactile data of left claw, temporarily filled with 0*<br>uint16_t RF1, RF2, RF3, RF4;*// Right paw tactile sensors, temporarily set to 0*<br>} GripperInfo_t;<br>**status (lower 4 bits)**<br>0 Normal  1 Over temperature warning  2 over temperature protection  3 Low voltage  4 Overvoltage  5 Overcurrent  ~~6 Over-torque  7 Fuse ~~8 Stall ~~9 Driver  10 Hall ~~  11 Homing warning<br>**io (when no fault exists)**<br>0 Idle  1 In motion  2 Torque reached  3 Position reached  ~~4 Item dropped ~~5~15 are protection mappings of status; homing failure is 15<br>**P / S**<br>mm: P = mm×100;S = mm/s×100|1. Torque arrival: Under position control current limiting, when \|I\| ≥ current limit × 80%, speed ≈ 0, and position barely changes, the status will be latched after 80 consecutive milliseconds. A new 0xCF command will clear the latch.<br>2. After the position is reached, hold for 1 min to enter the motor idle mode (no timing will be performed when the torque is reached).<br>3. IO priority: Protect > Torque reached > In motion > Position reached > Idle.<br>|
|Gripper motion enable<br>|Enable:   c0 01 00 00 00  00  00 00<br>Disabling: c0 00 00 00 00 00 00 00<br>|c0: Opcode 0xC0<br>00: Disabled, motor driver turned off, enter leisure mode<br>01: Enabled, motor driver turned on, enter motion control mode<br>|Enable failure conditions:<br>1. In emergency stop latching state;<br>2. Uncalibrated;<br>3. Failed to return to zero successfully;<br>|
|Emergency Brake / Unlock|Emergency Stop:             cc 01 00 00 00 00 00 00 <br>Release Emergency Brake: cc 00 00 00 00 00 00 00<br>|cc: Opcode 0xCC<br>01: Activate emergency stop lock, disable motor<br>00: Only clear emergency stop lock, **do **not automatically enter enabled state|During the emergency stop latching period, all motion controls will be ineffective, and the emergency brake must be released by sending cc 00 first.<br>|

For other detailed instructions on sending and response, please refer to [Two-Finger Gripper 110 mm Communication Protocol](https://img.ruiyanrobot.com/ProductsCenter/en/products/grippers/ry-j1-0102-110/documents/%E5%B5%8C%E5%85%A5%E5%BC%8F%E5%8A%9F%E8%83%BD%E6%A8%A1%E5%9D%97%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE-%E4%BA%8C%E6%8C%87%E5%A4%B9%E7%88%AA110_EN.xlsx) for reference.
