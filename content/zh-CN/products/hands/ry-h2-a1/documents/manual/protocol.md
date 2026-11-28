# 通信协议

## 灵巧手物理接口封包规则及通信协议：

注意：发送指令的ID与应答指令的ID相差0x100，例如：发送的ID为1，那么其应答回馈的ID就为：1+0x100；

[嵌入式功能模块通信协议.xlsx](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/documents/%E5%B5%8C%E5%85%A5%E5%BC%8F%E5%8A%9F%E8%83%BD%E6%A8%A1%E5%9D%97%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE.xlsx)

注、鼠标停放在单元格红色角标中查看参数说明 ：

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/manual/image036.webp)

## RS485 协议说明

睿研智能灵巧手485控制协议其核心是将CAN/CANFD 进行485封包，具体封包格式如下：

注、睿研智能灵巧手最新固件还支持 Modbus rtu 格式指令（发送 0xb7 0x01），内部将寄存器地址0\~64作为指令应答数据缓存区，寄存器地址64\~128作为指令输入缓存，基于Modbus rtu 格式时只需读（cmd 0x04）地址 0及  写(cmd 0x10)地址64即可。

### Modbus rtu说明：

[Modbus rtu说明](/protocols/modbus-rtu.html)

## EtherCAT 版本协议说明

睿研智能灵巧手EtherCAT控制协议基核心是将CAN/CANFD 进行在 EtherCAT 总线上进行实例多个（这里是6个），CAN/CANFD 报文对象，因已同时实例多个CAN/CANFD 数据收发对象，数据对象名已可以指定具体控制的电机对象，从而省去ID字段：

| 协议描述文件                                                                                                                                                | 协议数据对象                                         | 协议数据对象说明                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ----------------------- |
| [DexHand6.xml](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/config/dexhand6.xml)<br>Tinwcat 示例控制工程：<br>[SmartHand.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/examples/SmartHand.zip)<br> | ![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/images/manual/image037.webp)<br> | 参看上面 CAN及CANFD 协议说明<br> |
|                                                                                                                                                       |                                                |                         |

## 常用指令及参数说明

<!-- table-widths: [0,0,190,0] -->

| 指令内容       | **指令**                   | **说明**                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 备注                                                                             |
| ---------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 位置速度电流控制   | aa ff 0f e8 09 64 03<br> | aa     - 位置速度电流控制模式<br>ff 0f - 目标位置为 4095<br>e8 09 - 过程速度 2.53 个行程/秒<br>64 03 - 建议不超过2000,单位为mA                                                                                                                                                                                                                                                                                                                                                                          | 行程与角度的换算关系为：<br>1行程=手指最大的侧摆或弯曲角度<br>例如：大拇指的最大侧摆角度为134.9°，那么ID1的1行程等效角度为134.9°。 |
| 位置速度控制<br> | a1 ff 0f e8 09           | a1     - 位置速度控制模式<br>ff 0f - 目标位置为 4095<br>e8 09 - 过程速度 2.53 个行程/秒                                                                                                                                                                                                                                                                                                                                                                                                       |                                                                                |
| 读取电机状态信息   | a0                       |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |                                                                                |
| 电机状态回馈解析   | 帧头为a0、a1、aa的回馈指令信息<br>   | 电机相关状态及信息解析：<br>typedef struct<br>{<br>uint64_t :8;            // 前面的CMD<br>uint64_t status:8;   // 故障状态 ，0 表示无故障，异常详情：<br>0 电机正常1 电机过温告警2 电机过温保护3 电机低压保护<br>4 电机过压保护5 电机过流保护6 电机力矩保护7 电机熔丝位错保护8 电机堵转保护9 驱动器异常保护10 电机hall 错保护11 电机找零告警<br>...<br>uint64_t P:12;        // 当前位置，0-4095 对应 0到满行程<br>uint64_t V:12;        // 当前速度，-2048\~2047 单位 0.001行程/s<br>uint64_t I:12;         // 当前电流，-2048\~2047 单位 0.001A<br>uint64_t F:12;        // 指尖触觉值，0-4095  0.01N<br>}MFingerInfo_t; |                                                                                |

其余详细的指令发送及回馈应答等请查看嵌入式功能模块通信协议.xlsx。

## 指尖触觉数据读取

RY-H2-A1触觉版灵巧手在标准版的基础上，可选配8点通道指尖触觉传感器，能检测指尖压力值（请先确认灵巧手是否选配了触觉传感器）。

指令触觉数据读取方式：

1、CANFD 模式主动上报，通过0xee指令让灵巧手主动上报（五根手指的触觉ID分别为1，3，4，5，6）

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image006.webp)

```c

typedef struct{ 
    struct
    {
        uint64_t :8;         // 前面的CMD
        uint64_t status:8;   // 故障状态 ，0 表示无故障，异常详情：
                             //   0 电机正常
                             //   1 电机过温告警
                             //   2 电机过温保护
                             //   3 电机低压保护
                             //   4 电机过压保护
                             //   5 电机过流保护
                             //   6 电机力矩保护
                             //   7 电机熔丝位错保护
                             //   8 电机堵转保护
                             //   9 驱动器异常保护
                             //   10 电机hall 错保护
                             //   11 电机找零告警
                             //   ...

        uint64_t P:12;        // 当前位置，0-4095 对应 0到满行程
        uint64_t V:12;        // 当前速度，-2048~2047 单位 0.001行程/s
        uint64_t I:12;        // 当前电流，-2048~2047 单位 0.001A
        uint64_t F:12;        // 指尖触觉值，0-4095  0.01N
   }；   
  uint16_t data[8];          // 8 点触觉数据   0.01N
}TsRy1Data_t;

// 使用示例
uint8_t dataBuf[24];   
// 将0xee指令返回的 dataBuf 中
// ...

TsRy1Data_t *pRy1Data = (TsRy1Data_t *)dataBuf;
printf("data0: %d\n", pRy1Data->data[0]);
printf("data1: %d\n", pRy1Data->data[1]);
printf("data2: %d\n", pRy1Data->data[2]);
printf("data3: %d\n", pRy1Data->data[3]);
printf("data4: %d\n", pRy1Data->data[4]);
printf("data5: %d\n", pRy1Data->data[5]);
printf("data6: %d\n", pRy1Data->data[6]);
printf("data7: %d\n", pRy1Data->data[7]);

```

2、CAN/CANFD 主动读取 (0xb6)（五根手指的触觉ID分别为1，3，4，5，6）

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image017.webp)

```c

typedef union{     
  uint16_t data[8];               // 8 点触觉数据   0.01N
}TsRy1Data_t;

// 使用示例
uint8_t dataBuf[16];   
// 将接收到的数据存储在 dataBuf 中
// ...

TsRy1Data_t *pRy1Data = (TsRy1Data_t *)dataBuf;
printf("data0: %d\n", pRy1Data->data[0]);
printf("data1: %d\n", pRy1Data->data[1]);
printf("data2: %d\n", pRy1Data->data[2]);
printf("data3: %d\n", pRy1Data->data[3]);
printf("data4: %d\n", pRy1Data->data[4]);
printf("data5: %d\n", pRy1Data->data[5]);
printf("data6: %d\n", pRy1Data->data[6]);
printf("data7: %d\n", pRy1Data->data[7]);

```
