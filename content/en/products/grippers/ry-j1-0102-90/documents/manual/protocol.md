# Communication Protocol

## Related to the Protocol of Two\-Finger Gripper

### Rules for pack of the physical interface of the two\-finger gripper and Communication Protocol:

[Two-Finger Gripper 90 mm Communication Protocol](https://img.ruiyanrobot.com/ProductsCenter/en/products/grippers/ry-j1-0102-90/documents/%E5%B5%8C%E5%85%A5%E5%BC%8F%E5%8A%9F%E8%83%BD%E6%A8%A1%E5%9D%97%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE-%E4%BA%8C%E6%8C%87%E5%A4%B9%E7%88%AA-90mm_EN.xlsx)

Note: The ID of the response command differs from the ID of the sending command by 0x100\. For example, if the sending ID is 1, then the ID of its corresponding response feedback will be 1 \+ 0x100\.

### CAN/CANFD Protocol Specification

Note: In the downloaded XLSX protocol file, hover over the red corner mark of a cell to view the parameter description:

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/grippers/ry-j1-0102-90/images/manual/image001.webp)

### RS485 Protocol Specification

The core of the 485 control protocol for Ruiyan Intelligent's two\-finger gripper is to pack CAN/CANFD into 485 packets, and the specific pack format is as follows:

### ## Description of Common Commands and Parameters

|Instruction Content|**Instruction**|**Description**|Note|
|---|---|---|---|
|Motion Control<br>|Example \(unit: mm, absolute motion, target position: 50\.00 mm, target speed: 20\.00 mm/s, target force: 10\.00 N\):<br>cf 80 88 13 d0 07 e8 03<br>|Fixed 8 bytes:<br>cf: Opcode 0xCF<br>mode: Refer to mode bit definition<br>P\_L P\_H: Target position, u16<br>S\_L S\_H: Target speed, u16<br>F\_L F\_H: Target force, u16, unit: 0\.01 N<br>**Mode Bit Definition**<br>bit7: 0 = Relative / 1 = Absolute<br>bit6: 0 = Execute immediately / 1 = Write only to point list \(wait for 0xD0 and write to Flash\)<br>bit3\~0: Point number 0\~15 \(duplicate numbers will be overwritten\)<br>**Position P \(Protocol Value = Actual Value × 100\)**<br>Absolute: 0\~90\.00 mm → 0\~9000<br>Relative: incremental, also multiplied by 100 \(default increment direction is towards opening\)<br>**Speed S **<br>Unit: mm, opening/closing mm/s × 100 \(e\. g\. send 2000 for 20 mm/s\)<br>**Force F **<br>Unit: 0\.01 N \(10 N = 1000\), range: **0\~40 N\.**|1\. Insufficient frame length \(less than 8\), in emergency stop, or absolute position out of range: no movement\.<br>2\. This command is executed without response in silent mode \(0xEF\)\.<br>3\. Classic CAN response is truncated to the first 8 bytes\.<br>|
|Motion Status Feedback Analysis<br>\(0xCF response; 0xA0 / 0xEE / 0xD1 share the same structure\)<br>|cf 10 dc 09 00 00 a2 03<br>|Analysis of motor\-related status and information \(underlined items are not yet implemented\):<br>typedef struct \{<br>uint16\_t cmd: 8;*// Previous CMD, the response to 0xCF is 0xCF*<br>uint16\_t status: 4;*// Fault status,*<br>uint16\_t io: 4;*// Status output, range 0 to 15*<br>uint16\_t P;*// Current position*<br>uint16\_t S;*// Absolute value of current speed*<br>uint16\_t torque;*// Measured \|Iq\|, unit: mA*<br>uint16\_t LF1, LF2, LF3, LF4;*// Left paw tactile, temporarily filled with 0*<br>uint16\_t RF1, RF2, RF3, RF4;*// Right paw tactile sensors, temporarily filled with 0*<br>\} GripperInfo\_t;<br>**status \(lower 4 bits\)**<br>0 Normal  1 Over\-temperature Alarm  2 over temperature protection  3 Low Voltage  4 Overvoltage  5 Overcurrent  ~~6 Over\-torque  7 Fuse ~~8 Stall ~~9 Driver  10 Hall ~~  11 Homing Alarm<br>**io \(when no fault exists\)**<br>0 Idle  1 In Motion  2 Torque Reached  3 Position Reached  ~~4 Item Dropped ~~5\~15: Protection mapping of status; homing failure is 15<br>**P / S**<br>mm: P = mm×100;S = mm/s×100|1\. Torque arrival: Under position control current limiting, when \|I\| ≥ current limit × 80%, speed ≈ 0, and position remains almost unchanged, the status will be latched after 80 consecutive milliseconds\. A new 0xCF command will clear the latch\.<br>2\. After the position is reached, maintain for 1 minute to enter the motor idle mode \(no timing when the torque is reached\)\.<br>3\. IO priority: Protection \> Torque Reached \> In Motion \> Position Reached \> Idle\.<br>|
|Gripper motion enable<br>|Enable:   c0 01 00 00 00  00  00 00<br>Disabling: c0 00 00 00 00 00 00 00<br>|c0: Opcode 0xC0<br>00: Disabled, motor drive turned off, enter leisure mode<br>01: Enabled, motor drive turned on, enter motion control mode<br>|Enable failure conditions:<br>1\. In emergency stop latching state;<br>2\. Uncalibrated;<br>3\. Failed to return to zero successfully;<br>|
|Emergency Brake / Unlock|Emergency stop: cc 01 00 00 00 00 00 00 <br>Release emergency brake: cc 00 00 00 00 00 00 00 <br>|cc: Opcode 0xCC<br>01: Activate emergency stop lock, disable the motor<br>00: Only clear the emergency stop lock, **do not **automatically enter the enabled state|No motion control will take effect during emergency stop latching, and the emergency brake must be released via cc 00 first\.<br>|

For other detailed instruction sending and response reply, etc\. , please refer to [Two-Finger Gripper 90 mm Communication Protocol](https://img.ruiyanrobot.com/ProductsCenter/en/products/grippers/ry-j1-0102-90/documents/%E5%B5%8C%E5%85%A5%E5%BC%8F%E5%8A%9F%E8%83%BD%E6%A8%A1%E5%9D%97%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE-%E4%BA%8C%E6%8C%87%E5%A4%B9%E7%88%AA-90mm_EN.xlsx)for comparison\.
