## Connection and Quick Start

1\. Connect the device, then double\-click Rui\_Hand\. exe to run it\.

2\. On the login interface, select RY\-H1 \(16\)\-A2 and click Login

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image027.webp)



### Host Computer Connection

Host computer \(Windows\) currently supported devices: PCAN, RS485, Waveshare USB\-CAN\-FD, Chuangxin Technology CANalyst\-Ⅱ

Host computer \(Linux\): Currently supported devices: PCAN, RS485

Take the PCAN connection as an example: click the "Device Connection" button, select "PCAN", then perform "Port Scanning", choose the corresponding device connected to the dexterous hand, and finally click "Open Device"\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image003.webp)

Note: To confirm whether the dexterous hand is successfully connected, you need to check whether there is data in the "Angle Readback" and "Status" columns on the main interface; the figure below shows a successfully connected view\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image026.webp)

## Basic Function Operation

### Hand Control

After connecting the device, first select the dexterous hand's control mode\. For object grasping, select "Position Speed Current Control Mode"\. "Position Speed Control" has no current limit and only targets the commanded position; it does not control force\. Then set the dexterous hand's speed \(1\~2000\) and maximum current \(1\~200\), and click "One\-Click Configuration" to apply the settings to all IDs\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image004.webp)

You can also configure individual IDs\. After modifying the speed and current corresponding to the target ID, just click OK\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image005.webp)

### Data Monitoring

Status Curve: Click "Angle" to switch the interface, select the motor with the corresponding ID to be observed, and check the data to be observed \(double\-click the curve display area to zoom in the curve chart\), then the relevant parameters of the corresponding finger will be displayed in real time\. Click "Save Data" to save the parameter data of the corresponding finger as a CSV file

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image028.webp)

### CSV File Analysis Software

[JCurveV1\.3\.0\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/JCurveV1.3.0.zip)

### Factory Parameters

Click "Angle and Status Curve" to switch the interface, and click "SN Code Reading", "Version Reading" and "Stroke Reading" to obtain the factory parameters of the dexterous hand\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image022.webp)

### Adaptive Gripper ID Modification \(Firmware Requirement: Version Date Later Than 2025\.10\.21\)

1\. Click "Others" and select "ID Configuration"

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image006.webp)

2\. Click "Read ID" to read the current ID range

3\. Click "Disable Active Query"

4\. Enter a new start ID in the "New Start ID" field: valid inputs include 1,19,37,55, etc\.

5\. Click "Batch Modify ID" and wait for the modification to succeed; once the modification is successful, the "Start ID" field will automatically update to the newly modified start ID\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image007.webp)



### 485 Baud Rate Modification

1\. Click "Others" and select "485 Settings and Others"

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image018.webp)

2\. Click "Disable Active Query"

3\. Enter the target baud rate in the "Baud Rate \(Decimal\)" field \(Note: use PCAN/USB\-CAN\-FD/CANalyst\-II to modify the RS485 baud rate\)\.

4\. Click "Set Baud Rate" and wait for the success prompt\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image008.webp)

### RS485 Low Baud Rate Support \(Notes\)

The default baud rate of the dexterous hand RS485 is 5M\. When changing it to other lower baud rates, the host computer needs to "disable active query" during use to avoid command collision\.

1\. Click "Others" and select "485 Settings and Others"

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image018.webp)

2\. Click "Disable Active Query", and you will now see that the real\-time update of the curve and status response has stopped\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image009.webp)

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image024.webp)

### Logs

The logs for all data are displayed on the device connection interface, taking the PCAN device as an example:

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image010.webp)

### Other Functions

Custom Command Transmission \(PCAN/USB\-CAN\-FD/CANalyst\-Ⅱ\)

1\. Click "Others" and select "485 Settings and Others"



![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image018.webp)

2\. Enter the target ID in the "Motor ID \(Decimal\)" field

3\. Enter hexadecimal data in the "Data \(Hexadecimal\)" field

4\. Click the "Send" button

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image011.webp)

About dexterous hand documents:

Click "Help" to jump to the documentation for the dexterous hand and the host computer documentation\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image012.webp)

## Tactile Function

[16\-DOF Host Computer \- Haptic Operation Instructions](/en/products/haptic-16/index.html)

## Action Groups and Demonstrations

### Motion Adjustment and Recording

Slide to adjust the action\. Once the target action is properly adjusted, click "Teach Action Addition" to add the action to the list\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image023.webp)

### List Action Execution

Click "Angle Mapping Data" to switch the interface\. Set the execution speed in the "Playback Speed" field \(the default value is 1, meaning no acceleration or deceleration will be applied\)\. The "Interval Time" field is the interval between consecutive actions, equivalent to the time allocated for each action, in ms\. "Loop Count" is the number of times the list action is executed\. Click "Start" to begin; click "Pause" to suspend the list action immediately; click "Resume" to continue; and click "End" to stop it immediately\. Both "Run Time" and "Current Count" reset when "Start" is clicked\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image025.webp)

### Array Operations

Data Export: Save the actions in the current list as a txt file

Data Import: Import the action TXT file into the list

Each action entry in the list supports operations such as "Move Up", "Move Down", "Delete" and "Clear", with the corresponding shortcut keys as follows:

Move the selected action row up: ↑\(Up Arrow\)

Move the selected action row down: ↓\(Down Arrow\)

Copy selected action lines: Ctrl \+ C

Paste Action Line: Ctrl \+ V

Delete the selected action row: Press the Delete key

Execute the selected gesture action: Right\-click double\-click


### Show Action Group

The following array can be imported into the action execution list via the "Data Import" function of the host computer, and the data listed below corresponds to the right hand\.

[1621\_right\_zhengti\.txt](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/actions/1621-right-zhengti.txt)
