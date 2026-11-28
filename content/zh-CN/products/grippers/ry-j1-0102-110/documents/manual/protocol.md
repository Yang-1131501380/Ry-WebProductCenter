# 通信协议

## 二指夹爪物理接口封包规则及通信协议：

注意：发送指令的ID与应答指令的ID相差0x100，例如：发送的ID为1，那么其应答回馈的ID就为：1\+0x100；

## CAN/CANFD 协议说明

[110mm 二指夹爪通信协议](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/documents/%E5%B5%8C%E5%85%A5%E5%BC%8F%E5%8A%9F%E8%83%BD%E6%A8%A1%E5%9D%97%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE-%E4%BA%8C%E6%8C%87%E5%A4%B9%E7%88%AA110.xlsx)

注、鼠标停放在单元格红色角标中查看参数说明 ：

![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/images/manual/image056.webp)

## RS485 协议说明

睿研智能二指夹爪485控制协议其核心是将CAN/CANFD 进行485封包，具体封包格式如下：

## EtherCAT 协议说明

睿研智能二指夹爪 EtherCAT 控制协议基核心是将 CAN/CANFD 命令对象映射为过程数据。本设备为单对象从站，PDO 中不包含 CAN ID，对象名即对应本夹爪。主站在 RxPDO 写入 TxLen/TxData，从站按 CAN 帧解析；应答写入 TxPDO 的 RxLen/RxData。

|协议描述文件|协议数据对象|协议数据对象说明|
|---|---|---|
|[RyClaw110\.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/config/ryclaw110.xml)<br>Tinwcat 示例控制工程：<br>[RyClaw 110\.rar](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/sdk/examples/RyClaw-110.rar)<br>|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/images/manual/image005.webp)<br>|参看上面 CAN及CANFD 协议说明<br>命名约定：<br>• **Tx\***：主站下发、从站按命令解析<br>• **Rx\***：从站应答，经 TxPDO 回给主站<br>|
||||

## 常用指令及参数说明

|指令内容|**指令**|**说明**|备注|
|---|---|---|---|
|运动控制<br>|例（mm、绝对运动、目标位置 50\.00 mm，目标速度 20\.00 mm/s，目标力 10\.00 N）：<br>cf 80 88 13 d0 07 e8 03<br>|固定 8 字节：<br>cf：指令码 0xCF<br>mode：见 mode 位定义<br>P\_L P\_H：目标位置，u16<br>S\_L S\_H：目标速度，u16<br>F\_L F\_H：目标力，u16，单位 0\.01 N<br>**mode 位定义**<br>bit7：0 相对 / 1 绝对<br>bit6：0 立刻执行 / 1 仅写入点位列表（等 0xD0，并写 Flash）<br>bit3\~0：点号 0\~15（同号覆盖）<br>**位置 P（协议值 = 实际值 × 100）**<br>绝对：0\~110\.00 mm → 0\~11000<br>相对：增量，同样 ×100（默认是往开指的方向增量）<br>**速度 S**<br>mm：开合 mm/s × 100（例 20 mm/s 发 2000）<br>**力 F**<br>单位 0\.01 N（10 N = 1000），范围 **0\~40 N。**|1、帧长不足 8、急停中、绝对位置超范围：不运动，<br>2、静默模式（0xEF）下本指令执行但不回复。<br>3、经典 CAN 应答截断为前 8 字节。<br>|
|运动状态回馈解析<br>（0xCF 应答；0xA0 / 0xEE / 0xD1 结构相同）<br>|cf 10 dc 09 00 00 a2 03<br>|电机相关状态及信息解析\(划横线的暂未实现\)：<br>typedef struct \{<br>uint16\_t cmd:8;*      // 前面的 CMD，0xCF 应答为 0xCF*<br>uint16\_t status:4;*   // 故障状态，*<br>uint16\_t io:4;*       // 状态输出 0\~15*<br>uint16\_t P;*          // 当前位置*<br>uint16\_t S;*          // 当前速度绝对值*<br>uint16\_t torque;*     // 实测 \|Iq\|，单位 mA*<br>uint16\_t LF1, LF2, LF3, LF4;*  // 左爪触觉，暂填 0*<br>uint16\_t RF1, RF2, RF3, RF4;*  // 右爪触觉，暂填 0*<br>\} GripperInfo\_t;<br>**status（低 4 位）**<br>0 正常　1 过温告警　2 过温保护　3 低压　4 过压　5 过流　~~6 过力矩　7 熔丝~~　8 堵转　~~9 驱动器　10 Hall~~　11 找零告警<br>**io（无故障时）**<br>0 空闲　1 运动中　2 力矩到达　3 位置到达　~~4 物品掉落　~~5\~15 为 status 的保护映射；找零失败为 15<br>**P / S**<br>mm：P = mm×100；S = mm/s×100|1、力矩到达：位控限流下 \|I\|≥限流×80%、速度≈0、位置几乎不动，连续 80 ms 后锁存。新的 0xCF 会清锁存。<br>2、位置到达后保持 1 min 进入电机休闲模式（力矩到达时不计时）。<br>3、io 优先级：保护 \> 力矩到达 \> 运动中 \> 位置到达 \> 空闲。<br>|
|夹爪运动使能<br>|使能：   c0 01 00 00 00  00  00 00 <br>去使能：c0 00 00 00 00 00 00 00 <br>|c0：指令码 0xC0<br>00：去使能，电机驱动关闭，进入休闲模式<br>01：使能，电机驱动打开，进入运动控制模式<br>|使能失败条件：<br>1、急停锁存中；<br>2、未标定；<br>3、未回零成功；<br>|
|紧急制动 / 解锁|急停:             cc 01 00 00 00 00 00 00 <br>解除紧急制动: cc 00 00 00 00 00 00 00 <br>|cc：指令码 0xCC<br>01：置急停锁，电机去使能<br>00：只清急停锁，**不**自动进入使能状态|急停锁存期间任何运动控制均不生效，必须先 cc 00 解除紧急制动<br>|

其余详细的指令发送及回馈应答等请查看[110mm 二指夹爪通信协议](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/documents/%E5%B5%8C%E5%85%A5%E5%BC%8F%E5%8A%9F%E8%83%BD%E6%A8%A1%E5%9D%97%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE-%E4%BA%8C%E6%8C%87%E5%A4%B9%E7%88%AA110.xlsx)对照参考。
