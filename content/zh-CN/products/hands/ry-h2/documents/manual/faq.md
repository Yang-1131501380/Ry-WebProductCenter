# 常见问题与支持

## **1.连接灵巧手后，不能成功控制灵巧手。**

**解决方法：**

**请检查线路的连接（通信设备的驱动是否安装、电源是否正确连接，信号线是否正确连接通信设备）**

**以我们提供的M8航插线为例：**

- **电源是否正确连接(24V\~60V)**

![image](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image035.webp)

- **查看M8航插头是否拧紧**

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image054.webp)

- **查看pcan驱动是否安装**
- **信号线是否正确连接通信设备**

![image](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image055.webp)

## **2.RS485修改波特率后上位机软件拖动滑块后，灵巧手控制迟钝、卡顿。**

**解决方法：**

**RS485属于半双工通信，上位机默认主动查询状态，会不断的下发查询状态的指令，频率为100HZ，波特率下降后可能产生指令冲撞，需要将“主动查询”关闭。**

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16-a2/images/manual/image032.webp)

## **3.整手ID修改失败**

**解决方法：**

整手ID修改需要灵巧手固件要求为版本日期高于2025.10.21 以后的固件版本

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16-a2/images/manual/image033.webp)

## **4.上位机进行RS485波特率修改失败**

**进行RS485波特率的修改需要使用PCAN/USB-CAN-FD/CANalyst-Ⅱ进行修改**

## **5.控制灵巧手控制时，灵巧手突然恢复初始位置（复位）**

**解决方法：**

- **查看电源功率是否覆盖灵巧手的最大功率，灵巧手单手最大功率<240W，24V供电，电流建议限流10A以上，看连接的电源是否满足此要求**
- **如果电源满足要求，则查看线路上是否存在接线不良的情况**
- **进行带载使用时，需要选择“位置速度电流控制”模式，对应指令为“0XAA”**

## 6.灵巧手抓取物体时，不管设置多大的电流，抓取物体时比较松垮

**检查灵巧手的控制是否正确选择了“位置速度电流控制”模式，对应指令为“0XAA”**

## 7.灵巧手抓取物体时很快出现个别电机上报“过温保护”、“过流保护”等状态信息

**检查灵巧手的控制是否正确选择了“位置速度电流控制”模式，对应指令为“0XAA”，如果进行“位置速度电流控制”模式的切换还是出现，请冷却5分钟后再启动灵巧手进行控制（非“位置速度电流控制”模式没有电流的限制，例如“位置速度控制”模式下，达到目标位置为目的，带载情况下很容易使电机温度上升，立刻切换“位置速度电流控制”，电机温度已经过高，需先冷却再使用正确的模式去带载使用）**

## 8.上位机安装失败问题

可尝试下载以下环境修复包进行电脑环境修复：

[DirectXRepair-v3.7.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/repair/DirectXRepair-v3.7.zip)

## 9.行程、速度、电流参数疑问

1行程等效于灵巧手手指运动的最大角度范围，以侧摆为例，其可动范围为0到134.9度，那么1行程就等

效于134.9度，速度的单位为0.001行程/秒，电流的单位为0.001A，速度和电流有正负之分，正负代表手指的运动方向

## 10.Linux系统下关于执行setup_can_Linux.sh显示不存在问题

setup_can_Linux.sh的路径在上位机的安装路径下，如果不清楚安装路径的位置，也可以单独下载setup_can_Linux.sh，进行执行，脚本默认打开并设置的是can0，如果在Linux设备上加载发现can设备非can0，需要修改sh文件为对应can端口。

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16-a2/images/manual/image034.webp)

[setup_can_linux.sh](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/tools/setup-can-linux.sh)

## 售前售后支持

<support@ruirobot.cn>
