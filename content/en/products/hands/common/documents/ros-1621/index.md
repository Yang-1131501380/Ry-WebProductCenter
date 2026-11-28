# 1621ROS Related Operation Manual

## Environment and source information

1\. Installation of Relevant Environments: The relevant environment used in the R\&D process is Ubuntu 22\.02, the relevant ROS version is Humble, and you need to build the relevant ROS environment by yourself\.

ROS package repositories listed in the product manuals:

- RY-H1 (16): [GitHub](https://github.com/RuiYanDexHand/RY-H1.git)
- RY-H1 (16)-A2: [GitHub](https://github.com/RuiYanDexHand/RY-H1-A2.git)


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

At this point, check whether the relevant hardware devices have changed from a red light to a red\-blue\-green light\.

2\) Next, you can also check whether the relevant device is properly activated in the corresponding terminal by running the command: ip \-d \-s link show can0

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ros-0611/image001.webp)

## Building and running the ROS programs

3\. After all the above preparations are completed, you can start running the ROS\-related programs\.

1\) First, build the program successfully, and execute the relevant operations according to the following commands\. **Check the actual storage location of the folder, and enter the following commands under that path\.**

source /opt/ros/humble/setup\.bash

colcon build 

source install/setup\.bash

2\) The following are the commands and corresponding phenomena of the main control program

ros2 run rh16\_ctrl rh\_ctrl    (ros2 run rh6\_ctrl rh\_ctrl)

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ros-1621/image004.webp)

Then run the relevant test node in a new terminal\. Note that even if you open a brand new terminal, you still need to source the environment first\.

source /opt/ros/humble/setup\.bash

source install/setup\.bash

ros2 run rh16\_ctrl rh\_test   （ros2 run rh6\_ctrl rh\_test）

## Tactile data

4\. If you want to view information related to haptics

Please enter the relevant command: ros2 run rh16\_ctrl rh\_ctrl \-\-ros\-args \-p tactile\_fingers:=\["thumb"\]

The mapping relationship between the fingers and the motors is

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ros-0611/image002.webp)

ros2 topic echo /tactile\_data \# View tactile data

## Controlling both hands

5\. Start and control the nodes of both hands simultaneously

At this point, two CAN\-related ports need to be enabled, and one additional CAN1 port should be enabled following step 2\.

ros2 launch rh16\_ctrl BothHands\.launch\.py
## Simulation visualization

6\. View visualization\-related simulations

ros2 launch rh16\_ctrl view\_rh16\_rviz\.launch\.py hand\_variant:=rh1621y   \#right hand

ros2 launch rh16\_ctrl view\_rh16\_rviz\.launch\.py hand\_variant:=rh1621z   \#left hand

ros2 launch rh16\_ctrl view\_rh16\_rviz\.launch\.py hand\_variant:=left         \#1621\-B left hand

ros2 launch rh6\_ctrl view\_both\_hands\_rviz\.launch\.py                            \# 6-motor configuration

## Notes

7\. Notes

If an error occurs when loading the above peak\_usb driver in the Ubuntu version, it may be necessary to compile the kernel, as shown in the following figure

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ros-0611/image003.webp)
