## 连接与快速开始 {#connection}

### 快速开始 {#model-快速开始}

[RY-H2 灵巧手使用视频](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/videos/hand-software-usage.mp4)

### 上位机连接 {#model-上位机连接}

上位机（Windows）目前支持的设备：PCAN、RS485、微雪USB\-CAN\-FD、创芯科技CANalyst\-Ⅱ

上位机（linux）目前支持的设备：PCAN、RS485

以PCAN连接为例：点击“设备连接”按钮，选择“PCAN”，然后进行“端口扫描”，选择连接灵巧手的对应设备，最后点击“打开设备”。

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image014.webp)

注意：是否成功连接灵巧手，需要观测主界面是否“角度回读”及“状态”栏有数据，以下图中为成功连接的视图

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image002.webp)

## 基础功能操作 {#basic-operation}

1\.连接设备，双击打开Rui\_Hand\.exe运行

2\.在登录界面选择RY\-H2，点击登录

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image001.webp)

### 灵巧手控制 {#model-灵巧手控制}

成功连接设备后，进行灵巧手的控制，需要先设定灵巧手的控制模式，如果进行物体抓取，需要选择“位置速度电流控制模式”（“位置速度控制”没有电流限制，以达到目标位置为目的，没有对力的控制），然后进行灵巧手的速度（1\~2000）与最大电流设定（1\~2000），设定完毕后，点击“一键配置”对所有ID进行配置则生效。

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image003.webp)

也可以对单独的ID进行配置，修改对应ID的速度与电流后，点击确定即可

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image004.webp)

手指与ID映射关系

||左手|右手|
|---|---|---|
|手指对应ID|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image032.webp)<br>|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image033.webp)<br>|

### 数据监测 {#model-数据监测}

状态曲线：先切换需要观测的对应手指，勾选需要观测的数据（双击曲线显示区域可放大曲线图表），便可实时显示对应手指的参数，点击数据保存即可对应手指的参数数据保存为csv文件

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image046.webp)

### CSV文件分析软件 {#model-csv文件分析软件}

[JCurveV1\.3\.0\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/JCurveV1.3.0.zip)

### 灵巧手出厂参数相关 {#model-灵巧手出厂参数相关}

点击“角度及状态曲线”进行界面切换，点击“SN码读取”、“版本读取”、“行程读取”即可得到灵巧手出厂参数。

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image009.webp)

### 灵巧手ID修改（固件要求，版本日期高于2025.10.21） {#model-灵巧手id修改-固件要求-版本日期高于2025-10-21}

1\.点击"其他"选择“ID配置”

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image010.webp)

2\.点击“读取ID”读取当前的ID范围

3\.点击“关闭主动查询”

4\.在“新起始ID”栏输入新的起始ID：可输入：0x07、0x17、0x11、0x17、0x21、0x27等

5\.点击“批量修改ID”，等待修改成功，修改成功后“起始ID”栏会自动变更为新修改的起始ID

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image011.webp)

### 灵巧手485模式切换（注意：485模式切换需使用PCAN/USB-CAN-FD/CANalyst-Ⅱ） {#model-灵巧手485模式切换-注意-485模式切换需使用pcan-usb-can-fd-canalyst-ii}

1\.点击"其他"选择“485设置及其他”

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image022.webp)

2\.点击“关闭主动查询”

3\.在“电机ID（十进制）”输入：“0”，“数据（十六进制）”输入：“b7 01”，点击发送即可切换到Modbus。（切换到睿研RS485协议，则需将“数据（十六进制）”输入：“b7 00”）

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image012.webp)

### 灵巧手485波特率修改 {#model-灵巧手485波特率修改}

1\.点击"其他"选择“485设置及其他”

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image022.webp)

2\.点击“关闭主动查询”

3\.在“波特率（十进制）”栏输入目标波特率（注意：485的波特率修改需使用PCAN/USB\-CAN\-FD/CANalyst\-Ⅱ）

4\.点击“设置波特率”等待成功提示。

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image023.webp)

### 灵巧手485与CAN通信切换（水晶头版） {#model-灵巧手485与can通信切换-水晶头版}

can \-\-\> 485

1\.点击"其他"选择“485设置及其他”

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image022.webp)

2\.点击“关闭主动查询”

3\.连接好pcan后，点击“打开设备”正常通信后，再点击“切换485通信”后等待成功修改弹窗

4\.重新上电 即可生效

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image013.webp)

1\.点击"其他"选择“485设置及其他”

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image022.webp)

2\.点击“关闭主动查询”

3\.连接好485后，点击“打开设备”正常通信后，再点击“切换CAN通信”后等待成功修改弹窗

4\.重新上电 即可生效

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image014.webp)

### RS485低波特率支持（注意事项） {#model-rs485低波特率支持-注意事项}

灵巧手RS485的默认波特率为5M，更改为其他低波特率时，上位机在使用时需“关闭主动查询”进行避免指令冲撞。

1\.点击"其他"选择“485设置及其他”

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image022.webp)

2\.点击“关闭主动查询”，此时可以看到曲线和状态回复停止实时更新。

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image024.webp)

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image015.webp)

### 日志显示 {#model-日志显示}

所有数据的日志显示皆在设备连接界面，以PCAN设备为例：

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image026.webp)

### 其他 {#model-其他}

自定义指令发送（PCAN/USB\-CAN\-FD/CANalyst\-Ⅱ）

1\.点击"其他"选择“485设置及其他”



![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image027.webp)

2\.在“电机ID（十进制）”栏输入目标ID

3\.在“数据（十六进制）”栏输入十六进制数据

4\.点击“发送”按钮

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image028.webp)

灵巧手文档相关：

点击“帮助”可跳转灵巧手使用文档与上位机文档

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image016.webp)

## 触觉功能 {#tactile}

[6自由度上位机\-触觉操作说明](/products/haptic-6/index.html)

## 动作组与演示 {#actions}

### 灵巧手动作调节及记录 {#model-灵巧手动作调节及记录}

滑动滑动调节动作，调节好目标动作后，点击“示教动作添加”即可将动作添加到列表中

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image005.webp)

### 灵巧手列表动作执行 {#model-灵巧手列表动作执行}

点击“**角度映射数据**”进行界面切换

可在“**播放速度**”栏设定执行的速度（默认为1，即不进行加速或减速）

“**间隔时间**”栏为每行动作之间的间隔，即等效为留给每行动作执行的时间，单位为ms

“**循环次数**”为列表动作执行的循环次数，点击“**开始**”则开始进行列表动作的执行，点击“**暂停**”则立刻暂停执行列表动作，再点击“**继续**”则继续执行，点击“**结束**”则立刻停止执行列表动作，“**运行时间**”、“**当前次数**”会在点击“**开始**”时重置。

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image006.webp)

### 动作调节 {#model-动作调节}

列表中的动作鼠标右键双击（或者左键双击）即可执行单行数组的下发，角度进度条及模型都会同步对齐下发的数组，方便在选定的数组的基础上进行动作调试。（左键双击可直接编辑列表的数据）

ID数据表示当前位置，0\-4095 对应 0到满行程 即1行程 

行程与角度的换算关系为：

1行程=手指最大的侧摆或弯曲角度

例如：大拇指的最大侧摆角度为134\.9°，那么ID1的1行程等效角度为134\.9°。

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image007.webp)

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/host-software/image008.webp)

### 数组操作 {#model-数组操作}

数据导出：将目前列表中的动作保存为txt文件

数据导入：将动作txt文件导入到列表中

列表中的每行动作可进行“上移”、“下移”、“删除”、“清空”等操作，对应的快捷键为：

上移选中的动作行： ↑ \(上箭头\) 

下移选中的动作行： ↓ \(上箭头\) 

复制选中的动作行：Ctrl \+ C 

粘贴动作行：Ctrl \+ V 

删除选中的动作行：Delete按键

执行选中的动作行动作：右键双击

### 展示动作组 {#model-展示动作组}

以下数组可通过上位机的“数据导入”功能导入到动作执行列表中

[跳舞顺序动\.txt](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/actions/dance-sequence.txt)

[跳舞机械动\.txt](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/actions/robot-dance.txt)

[剪刀石头布\.txt](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/actions/rock-paper-scissors.txt)

[综合动作\.txt](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/actions/combined-motion.txt)
