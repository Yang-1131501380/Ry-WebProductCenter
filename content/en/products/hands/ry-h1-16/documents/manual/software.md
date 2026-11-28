## Connection and Quick Start

### Quick Start

[RY-H1(16) Dexterous Hand Usage Video](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/videos/h1-16-quick-start.mov)

### Host Computer Connection

The Windows host computer currently supports PCAN, RS485, Waveshare USB-CAN-FD, and Chuangxin Technology CANalyst-II.

The Linux host computer currently supports PCAN and RS485.

For a PCAN connection, click "Device Connection", select "PCAN", click "Port Scan", select the device connected to the dexterous hand, and click "Open Device".

To confirm a successful connection, check that the "Angle Readback" and "Status" columns on the main screen contain data.

![PCAN connection settings](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image001.webp)

![Angle readback and connection status](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image030.webp)

## Basic Function Operation

### Dexterous Hand Control

1. Connect the device, then double-click Rui_Hand.exe to run the application.

2. On the login screen, select RY-H1(16) and click "Login".

![RY-H1(16) login screen](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image029.webp)

After connecting, select the control mode. For grasping objects, select "Position Speed Current Control". "Position Speed Control" has no current limit and only moves to the target position; it does not control force.

Set the hand speed (1-2000) and maximum current (1-200), then click "One-Click Configuration" to apply the settings to all IDs. To configure one ID, change its speed and current values and click "OK".

![Control mode and all-ID configuration](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image028.webp)

![Individual motor configuration](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image027.webp)

### Data Monitoring

Click "Angle" to open the status-curve view. Select the motor ID to observe and check the data to display. Double-click the curve area to enlarge the chart. Click "Save Data" to save the selected finger's parameter data as a CSV file.

![Status curves and CSV export](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image036.webp)

### CSV File Analysis Software

[JCurve V1.3.0](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/JCurveV1.3.0.zip)

### Factory Parameters

Open "Angle and Status Curve", then click "Read SN Code", "Read Version", or "Read Stroke" to view the dexterous hand's factory parameters.

![Factory parameter reading](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image033.webp)

### Dexterous Hand ID Modification

Firmware requirement: release date later than 2025-10-21.

![ID configuration entry](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image035.webp)

1. Click "Other" and select "ID Configuration".

2. Click "Read ID" to read the current ID range.

3. Click "Disable Active Query".

4. Enter a new starting ID. Examples include 1, 19, 37, and 55.

5. Click "Batch Modify ID" and wait for completion. After a successful change, the "Starting ID" field updates automatically.

![Batch ID modification](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image026.webp)

### 485 Baud Rate Modification

1. Click "Other" and select "485 Settings and Others".

2. Click "Disable Active Query".

3. Enter the target baud rate in the "Baud Rate (Decimal)" field. Changing the 485 baud rate requires PCAN, USB-CAN-FD, or CANalyst-II.

4. Click "Set Baud Rate" and wait for the success message.

![485 settings entry](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image017.webp)

![485 baud rate configuration](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image030-manual.webp)

### RS485 Low Baud Rate Support

The default RS485 baud rate is 5M. When using a lower baud rate, disable "Active Query" to avoid command collisions.

1. Click "Other" and select "485 Settings and Others".

2. Click "Disable Active Query". Real-time curve and status updates stop while active query is disabled.

![Active query settings](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image018.webp)

![Active query disabled](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/image002.webp)

![Status curve after disabling active query](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image037.webp)

### Logs

Logs for all data are shown on the device-connection screen. The source manual uses a PCAN device as its example.

![PCAN data logs](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image031.webp)

### Other Functions

To send a custom command using PCAN, USB-CAN-FD, or CANalyst-II:

1. Click "Other" and select "485 Settings and Others".

2. Enter the target ID in "Motor ID (Decimal)".

3. Enter hexadecimal data in "Data (Hexadecimal)".

4. Click "Send".

![Custom command settings](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image017.webp)

![Custom hexadecimal command](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image025.webp)

To open the dexterous-hand and host-computer documents, click "Help".

## Tactile Function

[16-DOF Host Computer - Haptic Operation Instructions](/en/products/haptic-16/index.html)

Select LEFT or RIGHT, enter the tactile reporting-speed value, and click "Start Reporting" to view the data. The configuration screenshot in that guide labels this field in milliseconds (ms) and uses 10 as the example value.

## Action Groups and Demonstrations

### Motion Adjustment and Recording

Slide to adjust the motion. After adjusting the target motion, click "Teach Action Addition" to add it to the list.

![Motion adjustment and recording](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image032.webp)

### Dexterous Hand List Action Execution

Click "Angle Mapping Data" to open the list-action view. "Playback Speed" defaults to 1, which applies no acceleration or deceleration. "Interval Time" is the time allowed for each action, in milliseconds. "Loop Count" sets the number of repetitions.

Click "Start" to run the list actions. Click "End" to stop them immediately.

![List actions, timing and repetitions](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image034.webp)

### Array Operations

Export saves the current actions as a TXT file; import loads a TXT action file into the list.

List rows support "Move Up", "Move Down", "Delete", and "Clear". Shortcuts:

- Move the selected row up: Up Arrow
- Move the selected row down: Down Arrow
- Copy selected action rows: Ctrl+C
- Paste action rows: Ctrl+V
- Delete the selected row: Delete
- Execute the selected action: double-click with the right mouse button

### Show Action Group

The following action data is for the right hand and can be imported through the host computer's "Data Import" function:

[1621 right-hand action data](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/actions/1621-right-zhengti.txt)
