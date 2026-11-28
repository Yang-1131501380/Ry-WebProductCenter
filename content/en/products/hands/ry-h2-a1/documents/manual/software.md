## Connection and Quick Start

1\. Connect the device, then double\-click to open and run Rui\_Hand\. exe

2\. Select RY\-H2\-A1 on the login interface and click Login

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image022.webp)

### Host Computer Connection

Host computer \(Windows\) currently supported devices: PCAN, RS485, Waveshare USB\-CAN\-FD, Chuangxin Technology CANalyst\-Ⅱ

Host computer \(Linux\) currently supported devices: PCAN, RS485

Taking PCAN connection as an example: click the "Device Connection" button, select "PCAN", then perform "Port Scanning", select the corresponding device connected to the dexterous hand, and finally click "Open Device"\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image003.webp)

Note: To confirm whether the dexterous hand is successfully connected, you need to check whether there is data in the "Angle Readback" and "Status" columns on the main interface; the figure below shows a successfully connected view

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image016.webp)

## Basic Function Operation

### Hand Control

After successfully connecting the device, to control the dexterous hand, you need to first set its control mode\. If you intend to grasp an object, you should select the " Position, Speed and Current Control Mode "\("Position and Speed Control" has no current limit, it only aims to reach the target position without force control\), then set the speed \(1\~2000\) and maximum current \(1\~2000\) of the dexterous hand\. Once the settings are completed, click "One\-click Configuration" to apply the configuration to all IDs\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image004.webp)

You can also configure individual IDs\. After modifying the speed and current corresponding to the target ID, just click OK\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image005.webp)

Mapping relationship between fingers and IDs

||left hand|right hand|
|---|---|---|
|Finger Corresponding ID|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/host-software/image002.webp)<br>|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/host-software/image003.webp)<br>|

### Data Monitoring

Status Curve: First switch to the corresponding finger to be observed, and check the data to be observed \(double\-click the curve display area to zoom in the curve chart\), then the parameters of the corresponding finger will be displayed in real time; click "Save Data" to save the parameter data of the corresponding finger as a CSV file

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image017.webp)

### CSV File Analysis Software

[JCurveV1\.3\.0\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/JCurveV1.3.0.zip)

### Factory Parameters

Click "Angle and Status Curve" to switch the interface, and click "SN Code Reading", "Version Reading" and "Stroke Reading" to obtain the factory parameters of the dexterous hand\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image018.webp)

### Adaptive Gripper ID Modification \(Firmware Requirement: Version Date Later Than 2025\.10\.21\)

1\. Click "Others" and select "ID Configuration"

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image006.webp)

2\. Click "Read ID" to read the current ID range

3\. Click "Disable Active Query"

4\. Enter a new starting ID in the "New Starting ID" field: valid inputs include 1,19,37,55, etc\.

5\. Click "Batch Modify ID" and wait for the modification to succeed; once the modification is completed, the "Starting ID" field will automatically update to the newly modified starting ID\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image007.webp)



### 485 Baud Rate Modification

1\. Click "Others" and select "485 Settings and Others"

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image018.webp)

2\. Click "Disable Active Query"

3\. Enter the target baud rate in the "Baud Rate \(Decimal\)" field \(Note: To modify the baud rate of 485, you need to use PCAN/USB\-CAN\-FD/CANalyst\-Ⅱ\)

4\. Click "Set Baud Rate" and wait for the success prompt\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image008.webp)

### RS485 Low Baud Rate Support \(Precautions\)

The default baud rate of the dexterous hand RS485 is 5M\. When changing it to other lower baud rates, the host computer needs to "disable active query" during use to avoid command conflicts\.

1\. Click "Others" and select "485 Settings and Others"

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image018.webp)

2\. Click "Disable Active Query", and you will now see that the real\-time update of the curve and status response stops\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image009.webp)

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image019.webp)

### Logs

The logs for all data are displayed on the device connection interface, taking the PCAN device as an example:

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image010.webp)

### Other Functions

Custom Command Transmission \(PCAN/USB\-CAN\-FD/CANalyst\-Ⅱ\)

1\. Click "Others" and select "485 Settings and Others"



![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image018.webp)

2\. Enter the target ID in the "Motor ID \(Decimal\)" field

3\. Enter hexadecimal data in the "Data \(Hexadecimal\)" field

4\. Click the "Send" button

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image011.webp)

About Dexterous Hand Documentation:

Click "Help" to jump to the documentation for the dexterous hand and the host computer\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image012.webp)

## Tactile Function

[6\-DOF Host Computer \- Tactile Operation Instructions](/en/products/haptic-6/index.html)

## Action Groups and Demonstrations

### Motion Adjustment and Recording

Slide the slider to adjust the action\. Once the target action is properly adjusted, click "Teach Action Addition" to add the action to the list\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image020.webp)

### List Action Execution

Click "**Angle Mapping Data**" to switch the interface\.

Set the execution speed in the "**Playback Speed**" field \(the default value is 1, meaning no acceleration or deceleration will be applied\)\.

The "**Interval Time**" field refers to the interval between consecutive actions, equivalent to the time allocated for each action, in ms\.

"**Loop Count**" is the number of times the list action is executed\. Click "**Start**" to begin; click "**Pause**" to suspend it immediately; click "**Resume**" to continue; and click "**End**" to stop it immediately\. Both "**Run Time**" and "**Current Count**" reset when "**Start**" is clicked\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image021.webp)

### Motion Adjustment

Right\-click double\-click \(or left\-click double\-click\) an action in the list to issue a single\-line array; the angle Progress Bar and the model will be aligned synchronously with the issued array, which facilitates action debugging based on the selected array\. \(Left\-click double\-click to directly edit the data in the list\)

The ID data indicates the current position, where 0\-4095 corresponds to 0 to full stroke, i\. e\. 1 stroke

The conversion relationship between stroke and angle is as follows:

1\. Stroke = Maximum lateral swing or bending angle of a finger

For example: if the maximum lateral swing angle of the thumb is 134\.9°, then the equivalent angle of 1 stroke for ID1 is 134\.9°\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image024.webp)



![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2-a1/images/manual/image023.webp)

### Array Operations

Data Export: Save the actions in the current list as a TXT file

Data Import: Import the action TXT file into the list

Each action in the list can be operated with functions including "Move Up", "Move Down", "Delete", "Clear", etc\. , and the corresponding shortcut keys are as follows:

Move the selected action row up: ↑\(Up Arrow\)

Move the selected action row down: ↓\(Down Arrow\)

Copy selected action rows: Ctrl \+ C

Paste Action Line: Ctrl \+ V

Delete the selected action row: Press the Delete key

Execute the selected macro action: Right\-click double\-click


### Show Action Group

The following array can be imported into the action execution list via the "Data Import" function of the host computer; the data listed below is for the right hand\.

[RY\-H2\-A1\-Right\.txt](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/actions/ry-h2-a1-right.txt)
