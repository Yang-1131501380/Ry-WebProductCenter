# 1621ROS相关操作手册

## 环境与源码信息

1、相关环境的安装 研发过程使用的相关的环境是ubuntu22\.02 ros相关的版本是humbel ros相关的环境需要自己进行相关的搭建

ROS 软件包仓库（产品手册列出的）：

- RY-H1 (16)：[GitHub](https://github.com/RuiYanDexHand/RY-H1.git)
- RY-H1 (16)-A2：[GitHub](https://github.com/RuiYanDexHand/RY-H1-A2.git)


## CAN 设备准备

2、现在可以把简单的demo运行起来

1）连接好相关的硬件设备以后在ubuntu中的一个终端输入下面的命令去加载好相关的设备驱动

sudo modprobe peak\_usb

sudo modprobe can

sudo modprobe can\-gw

sudo modprobe can\-raw

sudo modprobe slcan

sudo modprobe vcan

sudo ip link set can0 up type can bitrate 1000000

sudo ip link set can0 txqueuelen 1000

此时观察一下相关的硬件设备是否从红灯变成红蓝绿灯 

2\)接下来也可以在相关的终端检查相关的设备是否被拉起来了    ip \-d \-s link show can0

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ros-1621/image001.webp)

## 构建与运行 ROS 程序

3、上面都准备好以后就可以开始运行ros相关的程序

1）先把程序构建成功 按照下面的命令来进行相关的执行 **文件夹保存的位置看自己实际保存在哪里在该路径下面输入下面的命令**

source /opt/ros/humble/setup\.bash

colcon build 

source install/setup\.bash

2\)下面是主控制程序命令及现象

ros2 run rh16\_ctrl rh\_ctrl    （ros2 run rh6\_ctrl rh\_ctrl）

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ros-1621/image004.webp)

然后在一个新的终端运行相关的test节点 重新打开一个终端也要先source一下环境

source /opt/ros/humble/setup\.bash

source install/setup\.bash

ros2 run rh16\_ctrl rh\_test   （ros2 run rh6\_ctrl rh\_test）

## 触觉数据

4、如果要查看触觉相关的信息

请输入相关的命令 ros2 run rh16\_ctrl rh\_ctrl \-\-ros\-args \-p tactile\_fingers:=\["thumb"\]

手指和电机之间的映射关系为

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ros-1621/image002.webp)

ros2 topic echo /tactile\_data \# 查看触觉数据

## 双手同时控制

5、启动同时控制双手节点

此时需要开启两个can相关的端口 按照步骤2在开一个can1端口

ros2 launch rh16\_ctrl BothHands\.launch\.py
## 可视化仿真

6、查看可视化相关的仿真

ros2 launch rh16\_ctrl view\_rh16\_rviz\.launch\.py hand\_variant:=rh1621y   \#右手

ros2 launch rh16\_ctrl view\_rh16\_rviz\.launch\.py hand\_variant:=rh1621z   \#左手

ros2 launch rh16\_ctrl view\_rh16\_rviz\.launch\.py hand\_variant:=left         \#1621\-B左手

ros2 launch rh6\_ctrl view\_both\_hands\_rviz\.launch\.py                            \#6电机

## 注意事项

7、注意事项

如果在ubuntu版本中加载上面的peak\_usb驱动出现了报错就可能需要进行内核的编译 如下图

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/images/ros-1621/image003.webp)
