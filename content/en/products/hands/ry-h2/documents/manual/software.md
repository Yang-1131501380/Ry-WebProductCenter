## Connection and Quick Start

### Quick Start

1\. Connect the device, double\-click to open Rui\_Hand\.exe and run it

2\. Select RY\-H2 on the login screen and click Login

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image048.webp)



### Host Computer Connection

Currently supported devices by the host computer \(Windows\): PCAN, RS485, Waveshare USB\-CAN\-FD, and Chuangxin Technology CANalyst\-II

Devices currently supported by the host computer \(Linux\): PCAN, RS485

Taking PCAN connection as an example: click the "Device Connection" button, select "PCAN", then perform "Port Scan", select the corresponding device connected to the dexterous hand, and finally click "Open Device"\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image001.webp)

Note: To determine whether the dexterous hand is successfully connected, you need to observe whether there is data in the "Angle Readback" and "Status" columns on the main interface\. The following figure shows the view of a successful connection\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image022.webp)

## Basic Function Operation

### Hand Control

After successfully connecting the device, for the control of the dexterous hand, it is necessary to set the control mode of the dexterous hand first\. If grasping an object, it is necessary to select " Position Speed Current Control Mode " \( "Position Speed Control" has no current limit, in order to achieve the target position, there is no control of force \), and then the speed of the dexterous hand \(1\~ 2000\) and the maximum current setting \(1\~ 2000\) are performed\. After the setting is completed, click "One\-key Configuration" to configure all IDs to take effect\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image004.webp)

You can also configure individual IDs\. After modifying the speed and current of the corresponding ID, click OK\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image005.webp)

### Data Monitoring

Status Curve: First, switch to the corresponding finger to be observed, check the data to be observed \(double\-click the curve display area to zoom in on the curve chart\), and then the desired parameters of the corresponding finger can be displayed in real time\. Click "Save Data" to save the parameter data of the corresponding finger as a CSV file

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image017.webp)

### CSV File Analysis Software

[JCurveV1\.3\.0\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/JCurveV1.3.0.zip)

### Factory Parameters

Click "Angle and Status Curve" to switch the interface, and click "SN Code Reading", "Version Reading", and "Stroke Reading" to obtain the factory parameters of the dexterous hand\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image044.webp)

### Dexterous Hand ID Modification \(Firmware requirement, version date later than 2025\.10\.21\)

1\. Click "Other" and select "ID Configuration"\.

2\. Click "Read ID" to read the current ID range

3\. Click "Close Active Query"

4\. Enter a new starting ID in the "New Starting ID" column: acceptable inputs include 0x07, 0x17, 0x11, 0x17, 0x21, 0x27, etc\.

5\. Click "Batch Modify ID", wait for the modification to succeed\. After the modification is successful, the "Starting ID" field will automatically change to the newly modified starting ID\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image045.webp)

### 485 Mode Switching

Use a PCAN, USB-CAN-FD, or CANalyst-II adapter for this operation.

1\. Click "Other" and select "485 Settings and Others".

![485 Settings and Others menu](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image022.webp)

2\. Click "Close Active Query".

3\. Enter `0` in "Motor ID (Decimal)" and enter `b7 01` in "Data (Hexadecimal)", then click "Send" to switch to Modbus. To switch to the Ruiyan RS485 protocol, send `b7 00` instead.

![RS485 mode command](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image012.webp)

### 485 Baud Rate Modification

1\. Click "Other" and select "485 Settings and Others"

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image018.webp)

2\. Click "Close Active Query"

3\. Enter the target baud rate in the "Baud Rate \(Decimal\)" column \(Note: Modifying the baud rate of 485 requires the use of PCAN/USB\-CAN\-FD/CANalyst\-II\)

4\. Click "Set Baud Rate" and wait for the success prompt\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image043.webp)

### Switching between RS485 and CAN (RJ45 version)

**CAN to RS485**

1\. Click "Other" and select "485 Settings and Others".

![485 Settings and Others menu](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image022.webp)

2\. Click "Close Active Query".

3\. Connect the PCAN adapter, click "Open Device", and wait until communication is established. Click "Switch 485 Communication" and wait for the success message.

4\. Power-cycle the hand for the change to take effect.

![Switch to RS485](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image013.webp)

**RS485 to CAN**

1\. Click "Other" and select "485 Settings and Others".

![485 Settings and Others menu](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image022.webp)

2\. Click "Close Active Query".

3\. Connect the RS485 adapter, click "Open Device", and wait until communication is established. Click "Switch CAN Communication" and wait for the success message.

4\. Power-cycle the hand for the change to take effect.

![Switch to CAN](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image014.webp)

### RS485 Low Baud Rate Support \(Notes\)

The default baud rate of the dexterous hand RS485 is 5M\. When changing to other lower baud rates, the host computer needs to "turn off active query" during use to avoid command collisions\.

1\. Click "Other" and select "485 Settings and Others"

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image018.webp)

2\. Click "Turn Off Active Query", and at this time, you can see that the curve and status stop real\-time updating\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image002.webp)

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image041.webp)

### Logs

The log display of all data is located on the device connection interface\. Taking the PCAN device as an example:

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image047.webp)

### Other Functions

Custom command sending \( PCAN/USB\-CAN\-FD/CANalyst\-II \)

1\. Click "Other" and select "485 Settings and Others"



![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image018.webp)

2\. Enter the target ID in the "Motor ID \(Decimal\)" column

3\. Enter hexadecimal data in the "Data \(Hexadecimal\)" column

4\. Click the "Send" button

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image046.webp)

Related to dexterous hand documentation:

Click "Help" to jump to the dexterous hand user manual and the host computer manual

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image042.webp)

## Tactile Function

[6\-DOF Host Computer \- Tactile Operation Instructions](/en/products/haptic-6/index.html)

## Action Groups and Demonstrations

### Motion Adjustment and Recording

Perform a sliding adjustment action\. After adjusting the target action, click "Add Taught Action" to add the action to the list\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image020.webp)

### List Action Execution

Click "Angle Mapping Data" to switch the interface\. Set the execution speed in the "Playback Speed" field \(the default value is 1, meaning no acceleration or deceleration will be applied\)\. The "Interval Time" field is the interval between consecutive actions, equivalent to the time allocated for each action, in ms\. "Loop Count" is the number of times the list action is executed\. Click "Start" to begin; click "Pause" to suspend the list action immediately; click "Resume" to continue; and click "End" to stop it immediately\. "Run Time" and "Current Count" reset when "Start" is clicked\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image021.webp)

### Motion Adjustment

Double-click an action in the list with the right or left mouse button to send its array to the hand. The angle slider and model update to match the sent array, which lets you adjust the motion from that position. Double-click with the left mouse button to edit the values in the list.

The ID data represents the current position. Values from 0 to 4095 map from zero to the full stroke (one stroke). One stroke corresponds to a finger's maximum lateral-swing or bending angle. For example, if the thumb's maximum lateral-swing angle is 134.9 degrees, one stroke for ID1 corresponds to 134.9 degrees.

![Edit a motion array](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image007.webp)

![Adjust finger angles](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image008.webp)

### Array Operations

Data Export: Save the actions in the current list as a txt file

Data Import: Import the action txt file into the list

Each row action in the list can perform operations such as "Move Up", "Move Down", "Delete", "Clear", etc\., and the corresponding shortcut keys are:

Move the selected action row up: ↑ \(up arrow\)

Move the selected action row down: ↓ \(down arrow\)

Copy the selected action line: Ctrl \+ C

Paste action line: Ctrl \+ V

Delete the selected action row: Delete key

Execute the selected action: Right double\-click

### Show Action Group

The following array can be imported into the action execution list through the "Data Import" function of the host computer

[Dance sequence movement\.txt](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/actions/dance-sequence.txt)

[Mechanical dance movement\.txt](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/actions/robot-dance.txt)

[rock paper scissors\.txt](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/actions/rock-paper-scissors.txt)

[Composite action\.txt](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/actions/combined-motion.txt)
