## Connection and Quick Start

1\. Connect the device, then double\-click Rui\_Hand\. exe to run it

2\. Select RY\-H6 on the login interface and click Login

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image027.webp)

### Host Computer Connection

Host computer \(Windows\) currently supported devices: PCAN, RS485, Waveshare USB\-CAN\-FD, Chuangxin Tech CANalyst\-Ⅱ

Host computer \(Linux\): Currently supported devices: PCAN, RS485

Taking PCAN connection as an example: click the "Device Connection" button, select "PCAN", then perform "Port Scanning", choose the corresponding device connected to the dexterous hand, and finally click "Open Device"\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image026.webp)

Note: To confirm whether the dexterous hand is successfully connected, you need to check whether there is data in the "Angle Readback" and "Status" columns on the main interface; the following figure shows the view of a successful connection\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image022.webp)

## Basic Function Operation

### Hand Control

After successfully connecting to the device, to control the dexterous hand, you need to first set its control mode\. If you intend to grasp an object, select the " Position, Speed and Current Control Mode "\("Position and Speed Control" has no current limit, aims to reach the target position, and does not involve force control\), then set the speed \(1\~2000\) and maximum current \(1\~2000\) of the dexterous hand\. Once the settings are completed, click "One\-click Configuration" to configure all IDs for the settings to take effect\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image004.webp)

You can also configure individual IDs\. After modifying the speed and current corresponding to the target ID, just click OK\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image024.webp)

Mapping relationship between fingers and IDs

||left hand|right hand|
|---|---|---|
|Finger Corresponding ID|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/host-software/image002.webp)<br>|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/images/host-software/image003.webp)<br>|

### Data Monitoring

Status Curve: First switch to the corresponding finger to be observed, check the data to be observed \(double\-click the curve display area to zoom in the curve chart\), then the parameters of the corresponding finger will be displayed in real time; click "Save Data" to save the parameter data of the corresponding finger as a CSV file

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image029.webp)

### CSV File Analysis Software

[JCurveV1\.3\.0\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/JCurveV1.3.0.zip)

### Factory Parameters

Click "Angle and Status Curve" to switch the interface, and click "SN Code Reading", "Version Reading", and "Stroke Reading" to obtain the factory parameters of the dexterous hand\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image028.webp)

### Dexterous Hand ID Modification \(Firmware Requirement: Version Date Later Than 2025\.10\.21\)

1\. Click "Others" and select "ID Configuration"

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image006.webp)

2\. Click "Read ID" to read the current ID range

3\. Click "Disable Active Query"

4\. Enter a new starting ID in the "New Starting ID" field: valid inputs include 1,19,37,55, etc\.

5\. Click "Batch Modify ID" and wait for the modification to complete successfully; once the modification succeeds, the "Starting ID" field will automatically update to the newly modified starting ID\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image007.webp)



### 485 Baud Rate Modification

1\. Click "Others" and select "485 Settings and Others"

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image018.webp)

2\. Click "Disable Active Query"

3\. Enter the target baud rate in the "Baud Rate \(Decimal\)" field \(Note: To modify the baud rate of 485, you need to use PCAN/USB\-CAN\-FD/CANalyst\-Ⅱ\)

4\. Click "Set Baud Rate" and wait for the success prompt\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image008.webp)

### RS485 Low Baud Rate Support \(Notes\)

The default baud rate of the dexterous hand RS485 is 5M\. When changing it to other lower baud rates, the host computer needs to "disable active polling" during use to avoid command conflicts\.

1\. Click "Others" and select "485 Settings and Others"

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image018.webp)

2\. Click "Disable Active Query", and you will see that the real\-time update of the curve and status response stops at this point\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image009.webp)

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image019.webp)

### Logs

All data logs are displayed on the device connection interface, taking the PCAN device as an example:

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image010.webp)

### Other Functions

Custom Command Transmission \(PCAN/USB\-CAN\-FD/CANalyst\-Ⅱ\)

1\. Click "Others" and select "485 Settings and Others"



![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image018.webp)

2\. Enter the target ID in the "Motor ID \(Decimal\)" field

3\. Enter hexadecimal data in the "Data \(Hexadecimal\)" field

4\. Click the "Send" button

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image011.webp)

Documentation for the Dexterous Hand:

Click "Help" to jump to the documentation for the dexterous hand and the host computer\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image012.webp)

## Tactile Function

[6\-DOF Host Computer \- Tactile Operation Instructions](/en/products/haptic-6/index.html)

## Action Groups and Demonstrations

### Motion Adjustment and Recording

Slide the slider to adjust the action\. Once the target action is properly adjusted, click "Teach Action Addition" to add the action to the list\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image020.webp)

### List Action Execution

Click "**Angle Mapping Data**" to switch the interface\.

Set the execution speed in the "**Playback Speed**" field \(the default value is 1, meaning no acceleration or deceleration will be applied\)\.

The "**Interval Time**" field is the interval between consecutive actions, equivalent to the time allocated for each action, in ms\.

"**Loop Count**" is the number of times the list action is executed\. Click "**Start**" to begin; click "**Pause**" to suspend it immediately; click "**Resume**" to continue; and click "**End**" to stop it immediately\. Both "**Run Time**" and "**Current Count**" reset when "**Start**" is clicked\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image021.webp)

### Motion Adjustment

Right\-click and double\-click \(or left\-click and double\-click\) an action in the list to deliver a single\-line array; the angle Progress Bar and the model will be aligned with the delivered array synchronously, facilitating action debugging based on the selected array\. \(Left\-click double\-click allows direct editing of the list data\.\)

The ID data indicates the current position, where the range 0\-4095 corresponds to 0 to full stroke, i\. e\., 1 full stroke\.

The conversion relationship between stroke and angle is as follows:

1\. Stroke = the maximum lateral swing or bending angle of a finger

For example: if the maximum lateral swing angle of the thumb is 134\.9°, then the equivalent angle for 1 stroke of ID1 is 134\.9°\.

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image023.webp)



![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image025.webp)

### Array Operations

Data Export: Save the actions in the current list as a TXT file

Data Import: Import the action TXT file into the list

Each action entry in the list supports operations such as "Move Up", "Move Down", "Delete", and "Clear", with the corresponding shortcut keys as follows:

Move the selected action row up: ↑\(Up Arrow\)

Move the selected action row down: ↓\(Down Arrow\)

Copy selected action rows: Ctrl \+ C

Paste Action Line: Ctrl \+ V

Delete the selected action row: Press the Delete key

Execute the selected action: Right\-click double\-click


### Show Action Group

The following array can be imported into the action execution list via the "Data Import" function of the host computer; the data below corresponds to the right hand\.

[RYH6\_RightHand\.txt](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h6/actions/ryh6-righthand.txt)
