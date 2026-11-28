# 0611 ROS Related Operation Document

## Environment and source information

1\. Installation of Relevant Environments: The relevant environment used in the R\&D process is Ubuntu 22\.02, the relevant ROS version is Humble, and you need to build the relevant ROS environment by yourself\.

ROS package repositories listed in the product manuals:

- RY-H2: [GitHub](https://github.com/RuiYanDexHand/RY-H2.git)
- RY-H2-A1: [GitHub](https://github.com/RuiYanDexHand/RY-H2-A1.git)
- RY-H5: [GitHub](https://github.com/RuiYanDexHand/RY-H5.git)
- RY-H6: [GitHub](https://github.com/RuiYanDexHand/RY-H6.git)


## CAN device preparation

2\. Now you can run the simple demo

1\) After connecting the relevant hardware devices, enter the following command in a terminal in Ubuntu to load the relevant device drivers

sudo modprobe peak\_usb

sudo modprobe can

sudo modprobe can\-gw

sudo modprobe can\-raw

sudo modprobe slcan

sudo modprobe vcan

sudo ip link set can0 up type can bitrate 1000000

sudo ip link set can0 txqueuelen 1000

At this point, check whether the relevant hardware devices have changed from red light to red\-blue\-green light; before that, the relevant peak driver needs to be obtained via scanning\.

2\) Next, you can also check in the relevant terminal whether the relevant device has been brought up: ip \-d \-s link show can0

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ros-0611/image001.webp)

## Building and running the ROS programs

3\. Once all the above preparations are completed, you can start running the ROS\-related programs

1）First, build the program successfully, and execute the relevant operations according to the following commands **As for the folder storage location, just enter the following command under the actual path according to where you actually saved it**

source /opt/ros/humble/setup\.bash

colcon build 

source install/setup\.bash

2\) The following are the main control program commands

ros2 run rh6\_ctrl rh\_ctrl

On another new terminal, first source the relevant environment\.

source /opt/ros/humble/setup\.bash

source install/setup\.bash

ros2 run rh6\_ctrl rh\_test

## Controlling both hands

4\. If you want to control the movement of both hands at the same time

At this point, two CAN\-related ports need to be enabled, and then one more CAN1 port should be enabled following Step 2\.

ros2 launch rh6\_ctrl BothHandsSine\.launch\.py
## Tactile data

5\. View the relevant haptic commands

ros2 run rh6\_ctrl rh\_ctrl \-\-ros\-args \-p tactile\_fingers:=\["thumb"\]

The mapping relationship between the hand and the motor is as follows:

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ros-0611/image002.webp)

ros2 topic echo /rh6\_tactile           \# Tactile data

## Simulation visualization

6\. View visualization\-related simulations

ros2 launch rh6\_ctrl view\_single\_hand\.launch\.py hand\_variant:=ruihand6y   \# right hand

ros2 launch rh6\_ctrl view\_single\_hand\.launch\.py hand\_variant:=ruihand6z   \# left hand

## Notes

7\. Notes

If an error occurs when loading the above peak\_usb driver in the Ubuntu version, it may be necessary to compile the kernel, as shown in the following figure

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ros-0611/image003.webp)
