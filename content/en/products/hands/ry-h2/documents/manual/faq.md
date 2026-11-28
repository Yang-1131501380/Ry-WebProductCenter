# Frequently Asked Questions

## 1. After connecting the dexterous hand, the dexterous hand cannot be controlled successfully.

**Solution:**

**Please check the circuit connections (whether the driver for the communication device is installed, and whether the power cord and signal cable are properly connected to the communication device)**

**Take the M8 aviation plug cable we provide as an example:**

- **Is the power supply connected correctly (24V~60V)?**

- **Check whether the M8 aviation plug is tightened securely**

- **Check whether the PCAN driver is installed**

- **Whether the signal cable is properly connected to the communication device**

-08.jpg)

![Checking the RY-H2 power and PCAN communication connections](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image040.webp)

*Check the specified power input, the PCAN driver and the USB communication link.*

## 2. After modifying the baud rate via RS485, when the slider on the host computer software is dragged, the dexterous hand responds sluggishly and becomes laggy.

**Solution:**

**RS485 is a half-duplex communication mode. The host computer actively queries the status by default and continuously sends out status query commands at a frequency of 100 Hz. Command collision may occur after the baud rate decreases, so it is necessary to turn off the "active query" function.**

![Active query setting](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image013.webp)

## 3. Failed to modify the full-lot ID

**Solution:**

To modify the whole-hand ID, the dexterous hand firmware is required to be a version with a release date later than 2025.10.21.

![Firmware version](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h2/images/manual/image014.webp)

## 4. The upper computer fails to modify the RS485 baud rate

**Use PCAN/USB-CAN-FD/CANalyst-II to modify the RS485 baud rate.**

## 5. When the dexterous hand is under control, it suddenly returns to the initial position (resets)

**Solution:**

- **Check whether the power supply power covers the maximum power of the dexterous hand: the maximum power of a single dexterous hand is less than 240W, it is powered by 24V, and the current is recommended to be limited to more than 10A; verify whether the connected power supply meets this requirement**

- **If the power supply meets the requirements, check whether there is poor wiring on the line.**

- **When operating under load, select the "Position Speed Current Control" mode; the corresponding command is "0XAA".**

## 6. When the dexterous hand grasps an object, no matter how large the current is set, the grasping of the object is relatively loose.

**Check whether the dexterous hand is set to the "Position Speed Current Control" mode. The corresponding command is "0XAA".**

## 7. When the dexterous hand grasps an object, status information such as "over temperature protection" and "overcurrent protection" reported by individual motors appears very quickly.

**Check whether the dexterous hand is set to the "Position Speed Current Control" mode, whose corresponding command is "0XAA". If the problem persists after switching to this mode, let the hand cool for 5 minutes before restarting it. Modes other than "Position Speed Current Control" have no current limit. For example, "Position Speed Control" only targets the commanded position and does not limit force, so the motor temperature can rise quickly under load. If you switch to "Position Speed Current Control" after the motor has overheated, let it cool before resuming loaded operation.**

## 8. Problem of Failed Installation of Host Computer

You can try downloading the following environment repair package to fix your computer environment:

[DirectX Repair V3.7.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/repair/DirectXRepair-v3.7.zip)

## 9. Questions Regarding Stroke, Velocity and Current Parameters

One stroke corresponds to the maximum angular range of the dexterous hand finger movement. Taking lateral swing as an example, its movable range is from 0 to 134.9 degrees, so one stroke is equivalent to 134.9 degrees, the unit of speed is 0.001 stroke/second, the unit of current is 0.001 A, both speed and current have positive and negative values, which represent the movement direction of the finger

## 10. Linux System: Issue regarding the non-existence prompt when executing setup_can_linux.sh

setup_can_linux.sh is located in the installation directory of the host computer. If you do not know the location of the installation path, you can also download the standalone setup_can_linux.sh file and run it directly. By default, this script enables and configures can0; if you find that the CAN device loaded on the Linux device is not can0, you need to modify the .sh file to specify the corresponding CAN port.

![CAN setup](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h1-16/images/manual/image040.webp)

[setup_can_linux.sh](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/linux/setup-can-linux.sh)

## Pre-sales and after-sales support

support@ruirobot.cn
