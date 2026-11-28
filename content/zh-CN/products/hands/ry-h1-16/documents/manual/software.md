## 连接与快速开始 {#connection}

### 快速开始 {#model-快速开始}

[RY-H1(16) 灵巧手使用视频](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/videos/h1-16-quick-start.mov)

### 上位机连接 {#model-上位机连接}

上位机（Windows）目前支持的设备：PCAN、RS485、微雪USB\-CAN\-FD、创芯科技CANalyst\-Ⅱ

上位机（linux）目前支持的设备：PCAN、RS485

以PCAN连接为例：点击“设备连接”按钮，选择“PCAN”，然后进行“端口扫描”，选择连接灵巧手的对应设备，最后点击“打开设备”。

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/host-software/image014.webp)

注意：是否成功连接灵巧手，需要观测主界面是否“角度回读”及“状态”栏有数据，以下图中为成功连接的视图

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/host-software/image015.webp)

## 基础功能操作 {#basic-operation}

1\.连接设备，双击打开Rui\_Hand\.exe运行

2\.在登录界面选择RY\-H1\(16\)，点击登录

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/host-software/image001.webp)

### 灵巧手控制 {#model-灵巧手控制}

成功连接设备后，进行灵巧手的控制，需要先设定灵巧手的控制模式，如果进行物体抓取，需要选择“位置速度电流控制模式”（“位置速度控制”没有电流限制，以达到目标位置为目的，没有对力的控制），然后进行灵巧手的速度（1\~2000）与最大电流设定（1\~200），设定完毕后，点击“一键配置”对所有ID进行配置则生效。

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/host-software/image016.webp)

也可以对单独的ID进行配置，修改对应ID的速度与电流后，点击确定即可

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/host-software/image017.webp)

### 数据监测 {#model-数据监测}

状态曲线：点击“角度”进行界面切换，选择需要观测的对应ID的电机，勾选需要观测的数据（双击曲线显示区域可放大曲线图表），便可实时显示对应手指的想换参数，点击数据保存即可对应手指的参数数据保存为csv文件

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/host-software/image018.webp)

### CSV文件分析软件 {#model-csv文件分析软件}

[JCurveV1\.3\.0\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/software/JCurveV1.3.0.zip)

### 灵巧手出厂参数相关 {#model-灵巧手出厂参数相关}

点击“角度及状态曲线”进行界面切换，点击“SN码读取”、“版本读取”、“行程读取”即可得到灵巧手出厂参数。

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/host-software/image019.webp)

### 灵巧手ID修改（固件要求，版本日期高于2025.10.21） {#model-灵巧手id修改-固件要求-版本日期高于2025-10-21}

1\.点击"其他"选择“ID配置”

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/host-software/image020.webp)

2\.点击“读取ID”读取当前的ID范围

3\.点击“关闭主动查询”

4\.在“新起始ID”栏输入新的起始ID：可输入：1，19，37，55等

5\.点击“批量修改ID”，等待修改成功，修改成功后“起始ID”栏会自动变更为新修改的起始ID

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image021.webp)

### 灵巧手485波特率修改 {#model-灵巧手485波特率修改}

1\.点击"其他"选择“485设置及其他”

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image022.webp)

2\.点击“关闭主动查询”

3\.在“波特率（十进制）”栏输入目标波特率（注意：485的波特率修改需使用PCAN/USB\-CAN\-FD/CANalyst\-Ⅱ）

4\.点击“设置波特率”等待成功提示。

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image023.webp)

### RS485低波特率支持（注意事项） {#model-rs485低波特率支持-注意事项}

灵巧手RS485的默认波特率为5M，更改为其他低波特率时，上位机在使用时需“关闭主动查询”进行避免指令冲撞。

1\.点击"其他"选择“485设置及其他”

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image022.webp)

2\.点击“关闭主动查询”，此时可以看到曲线和状态回复停止实时更新。

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image024.webp)

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image025.webp)

### 日志显示 {#model-日志显示}

所有数据的日志显示皆在设备连接界面，以PCAN设备为例：

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image026.webp)

### 其他 {#model-其他}

自定义指令发送（PCAN/USB\-CAN\-FD/CANalyst\-Ⅱ）

1\.点击"其他"选择“485设置及其他”



![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image027.webp)

2\.在“电机ID（十进制）”栏输入目标ID

3\.在“数据（十六进制）”栏输入十六进制数据

4\.点击“发送”按钮

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image028.webp)

灵巧手文档相关：

点击“帮助”可跳转灵巧手使用文档与上位机文档

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/host-software/image002.webp)

## 触觉功能 {#tactile}

[16自由度上位机\-触觉操作说明](/products/haptic-16/index.html)

## 动作组与演示 {#actions}

### 灵巧手动作调节及记录 {#model-灵巧手动作调节及记录}

滑动滑动调节动作，调节好目标动作后，点击“示教动作添加”即可将动作添加到列表中

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image030.webp)

### 灵巧手列表动作执行 {#model-灵巧手列表动作执行}

点击“角度映射数据”进行界面切换，可在“播放速度”栏设定执行的速度（默认为1，即不进行加速或减速），“间隔时间”栏为每行动作之间的间隔，即等效为留给每行动作执行的时间，单位为ms，“循环次数”为列表动作执行的循环次数，点击“开始”则开始进行列表动作的执行，点击“结束”则立刻停止执行列表动作。

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image031.webp)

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

以下数组可通过上位机的“数据导入”功能导入到动作执行列表中，以下为右手数据

[1621\_right\_zhengti\.txt](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/actions/1621-right-zhengti.txt)
