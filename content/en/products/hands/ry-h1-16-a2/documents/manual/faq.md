# Frequently Asked Questions and Support

## **1\. After connecting the dexterous hand, the dexterous hand cannot be controlled successfully\.**

**Solution:**

**Please check the connection of the circuit \(whether the driver of the communication device is installed, whether the power supply is connected correctly, and whether the signal line is correctly connected to the communication device\)**

**Take the M9 cable with aviation connector we provide as an example:**

- **Is the power supply connected correctly \(24V\~60V\)?**

- **Check whether the PCAN driver is installed**

- **Check whether the signal cable is properly connected to the communication device**

![Checking the RY-H1-16-A2 power and PCAN communication connections](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image021.webp)

*Check the specified power input, the PCAN driver and the USB communication link.*

## **2\. After modifying the baud rate via RS485, when the slider on the host computer software is dragged, the dexterous hand becomes unresponsive and laggy\.**

**Solution:**

**RS485 is a half\-duplex communication mode\. The host computer actively queries the status by default and continuously sends out status query commands at a frequency of 100 Hz\. Command collision may occur after the baud rate decreases, so it is necessary to turn off the "active query" function\.**

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image030.webp)

## **3\. Failed to modify the ID of the entire hand**

**Solution:**

To modify the whole\-hand ID, the dexterous hand firmware is required to be a version with a release date later than 2025\.10\.21\.

![Angle and state curve tab and Version acquisition button](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image014.webp)

## **4\. The upper computer fails to modify the RS485 baud rate**

**Use PCAN/USB\-CAN\-FD/CANalyst\-II to modify the RS485 baud rate\.**

## **5\. When the dexterous hand is under control, it suddenly returns to the initial position \(reset\)**

**Solution:**

- **Check whether the power supply can cover the maximum power of the dexterous hand: the maximum power of a single dexterous hand can reach 100W, it is powered by 24V, and the recommended current limit is 8A or above; please verify whether the connected power supply meets this requirement\.**

- **If the power supply meets the requirements, check whether there is poor wiring on the line\.**

- **When operating under load, select the "Position Speed Current Control" mode; the corresponding command is "0XAA"\.**

## 6\. When the dexterous hand grasps an object, the grasping is relatively loose regardless of how large the current is set\.

**Check whether the dexterous hand is set to the "Position Speed Current Control" mode\. The corresponding command is "0XAA"\.**

## 7\. When the dexterous hand grasps an object, individual motors quickly report status information such as "over temperature protection" and "overcurrent protection"

**Check whether the dexterous hand is set to the "Position Speed Current Control" mode, whose corresponding command is "0XAA"\. If the problem persists after switching to this mode, let the hand cool for 5 minutes before restarting it\. Modes other than "Position Speed Current Control" have no current limit\. For example, "Position Speed Control" only targets the commanded position and does not limit force, so the motor temperature can rise quickly under load\. If you switch to "Position Speed Current Control" after the motor has overheated, let it cool before resuming loaded operation\.**

## 8\. Issue with Failed Installation of Host Computer

You can try downloading the following environment repair package to fix your computer environment:

[DirectXRepair\-v3\.7\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/repair/DirectXRepair-v3.7.zip)

## 9\. Questions Regarding Stroke, Speed and Current Parameters

1 stroke is equivalent to the maximum angular range of the dexterous hand's finger movement\. Taking the bending of the thumb as an example, its movable range is 0 to 70 degrees, so 1 stroke is equivalent to 70 degrees\. The unit of speed is 0\.001 stroke/second, and the unit of current is 0\.001A\. Both speed and current have positive and negative values, which represent the movement direction of the finger\.

## 10\. Linux Issue: the setup_can_linux.sh file is reported as non\-existent when executed on Linux system

`setup_can_linux.sh` is located in the installation directory of the host computer\. If you cannot find the installation path, you can also download the standalone `setup_can_linux.sh` file and run it directly\. By default, this script enables and configures can0; if the CAN device loaded on your Linux device is not can0, you need to modify the\. sh file to specify the corresponding CAN port\.

![Linux CAN setup script with the can0 interface highlighted](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16-a2/images/manual/image040.webp)

[setup\_can\_linux\.sh](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/tools/setup-can-linux.sh)

## Pre\-sales and after\-sales support

support@ruirobot\.cn
