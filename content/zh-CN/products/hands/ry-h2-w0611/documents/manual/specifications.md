# 技术参数与机械资料

## 灵巧手参数

### 性能参数

标准版参数：

|手指数|5|最快开/合时间|0\.25s|
|---|---|---|---|
|自由度|6|电流控制精度|10mA|
|运动关节|11|重复定位精度|±0\.3mm|
|驱动方式|电机驱动|整手最大抓握力|55N|
|整手重量|0\.56kg（标准版）|伸直状态最大指尖力|10N|
|工作电压|24\~60V|最大推荐负载|10kg|
|||拇指横向旋转范围|0\~121\.9°|
|静态电流|112±10mA@24V|大拇指弯曲角度|0\~100°|
|额定电流（持续电流）<br>|≤1\.7A@24V<br>|四指弯曲角度<br>|食指：0\~90°<br>中指：0\~90°<br>无名指：0\~90°<br>小拇指：0\~87\.1°|
|峰值电流|＜10A@24V|大拇指侧摆最快速度|320° /s|
|通信协议|CAN\(1M\)CANFD\(1M\+5M\)<br>/RS485 \(5M\)/EtherCAT|大拇指弯曲最快速度|223° /s<br>|
|控制接口|CAN/CANFD/RS485/EtherCAT|四指弯曲最快速度|308° /s<br>|
|控制方式|- 位置 \+ 速度  <br>- 位置  \+  速度 \+ 最大电流/力限制  <br>- 速度<br>- 电流|手传动类型<br>|蜗轮蜗杆|

### 机械相关参数

|手尺寸（高\*宽\*厚）/mm||
|---|---|
|v3 外观尺寸\-左手<br>|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image005.webp)<br>|
|v3外观尺寸\-右手<br>|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image006.webp)<br>|
|腕部快换座接口<br>（对接公头）<br><br>|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image007.webp)<br>具体3D文件请查看章节 灵巧手使用须知→灵巧手机械图纸相关|

### 电气相关参数

灵巧手工作电压范围为：24V\~60V，最大功率\<240W，电源在适配时需达到24V 10A的配置。

#### 接口线材线序

![H2\-09\.jpg](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image008.webp)



|灵巧手底部接口连接器型号：母头：X2026WVS\-2x06D\-LPSW；公头：X2026H\-2X06D\-N0||||||
|---|---|---|---|---|---|
|引脚序号|信号|功能|引脚序号|信号|功能|
|1|VIN|电源输入正极\(24\-60V\)|2|H\_B|CAN\_H/RS485\_B|
|3|GND|电源输入负极0V|4|L\_A|CAN\_L/RS485\_A|
|5|USB\_5V|视觉版相机USB接口5V|6|T\+|EtherCAT\_T\+|
|7|USB\_DM|视觉版相机USB接口DM|8|T\-|EtherCAT\_T\-|
|9|USB\_DP|视觉版相机USB接口DP|10|R\+|EtherCAT\_R\+|
|11|USB\_GND|视觉版相机USB接口GND|12|R\-|EtherCAT\_R\-|







### 软件相关参数

手指与ID映射关系

||左手|右手|
|---|---|---|
|手指对应ID|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image009.webp)<br>|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image010.webp)<br>|

手指的角度运动范围，以及被动关节2和关节1的机械关系，请参考下表：

|**说明**|**id**|**指令位置范围**|**关节1角度**|**关节2角度 与关节1的关系**|
|---|---|---|---|---|
|拇指侧摆|1|0\~4095|0\~121\.9度||
|拇指弯曲|2<br>|0\~4095|0\~100度<br>|p1 =0\.000000002<br>p2 =\-0\.000001058<br>p3 = 0\.000114023<br>p4 = 0\.003809467<br>p5 = 0\.026455364<br>p6 =\-0\.155850645<br>5th Degree Polynomial Fit:<br>y = 0\.000000002x^5  \- 0\.000001058 x^4 \+ 0\.000114023 x^3 \+ 0\.003809467x^2\+0\.026455364 x \- 0\.155850645<br>![img\_v3\_0216d\_904f8fa3\-841e\-4cc5\-93d2\-62720049bc6g\.jpg](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image011.webp)<br>|
|食指弯曲|3|0\~4095|0\~90度<br>|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image012.webp)<br>Polynomial coefficients \(6 decimal places\):<br>p1 = 5\.479370e\-09<br>p2 = \-1\.195808e\-06<br>p3 = 1\.322020e\-04<br>p4 = \-1\.220498e\-02<br>p5 = 1\.787710e\+00<br>p6 = 1\.771640e\-02<br>5th Degree Polynomial Fit:<br>y = 5\.479369868615671e\-09x^5 \+ \-1\.1958076874238342e\-06x^4 \+ 0\.00013220201243385561x^3 \+ \-0\.01220497988167919x^2 \+ 1\.787709939844394x \+ 0\.017716399913049487|
|中指弯曲|4|0\~4095|0\~90度<br>|p1 = 9\.705609e\-09<br>p2 = \-2\.071138e\-06<br>p3 = 1\.861858e\-04<br>p4 = \-1\.136119e\-02<br>p5 = 1\.622136e\+00<br>p6 = \-5\.135984e\-01<br>5th Degree Polynomial Fit:<br>y = 9\.705609085840111e\-09x^5 \+ \-2\.071137946904778e\-06x^4 \+ 0\.00018618584567884098x^3 \+ \-0\.011361194969473666x^2 \+ 1\.6221355976644407x \+ \-0\.513598392523308<br>![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image013.webp)<br>|
|无各指弯曲|5|0\~4095|0\~90度|p1 = 5\.479370e\-09<br>p2 = \-1\.195808e\-06<br>p3 = 1\.322020e\-04<br>p4 = \-1\.220498e\-02<br>p5 = 1\.787710e\+00<br>p6 = 1\.771640e\-02<br>5th Degree Polynomial Fit:<br>y = 5\.479369868615671e\-09x^5 \+ \-1\.1958076874238342e\-06x^4 \+ 0\.00013220201243385561x^3 \+ \-0\.01220497988167919x^2 \+ 1\.787709939844394x \+ 0\.017716399913049487<br>![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image012.webp)<br>|
|小拇指弯曲|6|0\~4095|0\~87\.1度<br>|p1 = 8\.199181e\-09<br>p2 = \-2\.002467e\-06<br>p3 = 2\.266588e\-04<br>p4 = \-1\.838209e\-02<br>p5 = 2\.003300e\+00<br>p6 = 4\.729477e\-02<br>y = 8\.199180632891187e\-09x^5 \+ \-2\.0024672032914967e\-06x^4 \+ 0\.00022665878136395972x^3 \+ \-0\.01838208570951543x^2 \+ 2\.003300379878457x \+ 0\.0472947707126879<br>![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image014.webp)<br>|

## 灵巧手使用须知



### 灵巧手机械图纸相关

|腕部快换座接口（对接公头）<br>|[RY\-H2\-0611B手腕接口\.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/mechanical/RY-H2-0611B%E6%89%8B%E8%85%95%E6%8E%A5%E5%8F%A3.STEP)|
|---|---|
|3D文件 v1\.0（右手）|[0611B\-V3右手总装\.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/mechanical/0611B-V3%E5%8F%B3%E6%89%8B%E6%80%BB%E8%A3%85.STEP)|
|3D文件 v1\.0（左手）|[0611B\-V3左手总装\.STEP](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/mechanical/0611B-V3%E5%B7%A6%E6%89%8B%E6%80%BB%E8%A3%85.STEP)|
|Urdf v1\.0（右手）|[RY\-H2\-W0611\_RHAND\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/mechanical/RY-H2-W0611_RHAND.zip)|
|Urdf v1\.0（左手）|[RY\-H2\-W0611\_LHAND\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/mechanical/RY-H2-W0611_LHAND.zip)|
