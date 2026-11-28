# FAQ

## **1. After connecting the dexterous hand, the dexterous hand cannot be controlled successfully.**

**Solution:**

**Please check the connection of the circuit (whether the driver of the communication device is installed, whether the power supply is connected correctly, and whether the signal line is properly connected to the communication device)**

- **Is the power supply connected correctly (24V~60V)?**

![Checking RY-H6 power and PCAN connections](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image017.webp)

*Check power, connector seating, the PCAN driver and the communication cable.*

- **Check whether the pcan driver is installed**

- **Check whether the signal cables are properly connected to the communication device**

![Checking the positive and negative power connections](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image018.webp)

*Verify positive and negative polarity before applying power.*

## **2. After modifying the baud rate via RS485, when the slider on the host computer software is dragged, the dexterous hand becomes unresponsive and laggy.**

**Solution:**

**RS485 is a half-duplex communication mode. The host computer actively queries the status by default and continuously sends out status query commands at a frequency of 100 Hz. Command collision may occur after the baud rate decreases, so it is necessary to turn off the "active query" function.**

![image.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image013.webp)

## **3. Failed to modify the entire-hand ID**

**Solution:**

To modify the whole-hand ID, the dexterous hand firmware is required to be a version with a release date later than October 21,2025.

![image.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/common/images/hand-software/image014.webp)

## **4. The upper computer fails to modify the RS485 baud rate**

**Use PCAN/USB-CAN-FD/CANalyst-II to modify the RS485 baud rate.**

## **5. During operation, the dexterous hand suddenly returns to its initial position (reset)**

**Solution:**

- **Check whether the power supply can cover the maximum power of the dexterous hand: the maximum power of a single dexterous hand can reach 130W, it is powered by 24V, and the current is recommended to be limited to more than 5A. Please verify whether the connected power supply meets this requirement.**

- **If the power supply meets the requirements, check whether there is poor wiring on the circuit.**

- **When operating under load, select the "Position Speed Current Control" mode; the corresponding command is "0XAA".**

## 6. When the dexterous hand grasps an object, no matter how large the current is set, the grasping of the object is relatively loose.

**Check whether the dexterous hand is set to the "Position Speed Current Control" mode. The corresponding command is "0XAA".**

## 7. When the dexterous hand grasps an object, individual motors quickly report status information such as "over temperature protection", "overcurrent protection" and the like.

**Check whether the dexterous hand is set to the "Position Speed Current Control" mode, whose corresponding command is "0XAA". If the problem persists after switching to this mode, let the hand cool for 5 minutes before restarting it. Modes other than "Position Speed Current Control" have no current limit. For example, "Position Speed Control" only targets the commanded position and does not limit force, so the motor temperature can rise quickly under load. If you switch to "Position Speed Current Control" after the motor has overheated, let it cool before resuming loaded operation.**

## 8. Problem of upper computer installation failure

You can try downloading the following environment repair package to fix the computer environment:

[DirectX Repair V3.7.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/repair/DirectXRepair-v3.7.zip)

## 9. Questions about stroke, speed and current parameters

1 stroke corresponds to the maximum angular range of the dexterous hand's finger movement. Taking lateral swing as an example, its movable range is from 0 to 134.9 degrees, so 1 stroke is equivalent to 134.9 degrees. The unit of speed is 0.001 stroke per second, and the unit of current is 0.001 A. Both speed and current have positive and negative values, which indicate the movement direction of the finger.

## 10. Linux Issue: setup_can_linux.sh is reported as non-existent when executed on Linux system

The path of setup_can_linux.sh is under the installation directory of the host computer. If you don't know the location of the installation path, you can also download the standalone setup_can_linux.sh file to run it. By default, this script enables and configures can0; if you find that the CAN device loaded on the Linux device is not can0, you need to modify the sh file to correspond to the correct CAN port.

![image.png](https://img.ruiyanrobot.com/ProductsCenter/en/products/hands/ry-h6/images/manual/image040.webp)

[setup_can_linux.sh](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/linux/setup-can-linux.sh)

## Pre-sales and after-sales support

support@ruirobot.cn
