# 通信协议

## 灵巧手物理接口封包规则及通信协议：

注意：发送指令的ID与应答指令的ID相差0x100，例如：发送的ID为1，那么其应答回馈的ID就为：1+0x100；

[嵌入式功能模块通信协议.xlsx](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/documents/%E5%B5%8C%E5%85%A5%E5%BC%8F%E5%8A%9F%E8%83%BD%E6%A8%A1%E5%9D%97%E9%80%9A%E4%BF%A1%E5%8D%8F%E8%AE%AE.xlsx)

注、鼠标停放在 单元格红色角标中查看参数说明 ：

![image057.jpg](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h1-16/images/manual/image057.webp)

## RS485 协议说明

睿研智能灵巧手485控制协议其核心是将CAN/CANFD 进行485封包，具体封包格式如下：

注、睿研智能灵巧手最新固件还支持 Modbus rtu 格式指令（发送 0xb7 0x01），内部将寄存器地址0\~64作为指令应答数据缓存区，寄存器地址64\~128作为指令输入缓存，基于Modbus rtu 格式时只需读（cmd 0x04）地址 0及  写(cmd 0x10)地址64即可。

### Modbus rtu说明：

[Modbus rtu（RY-H1(16)）说明](/protocols/modbus-rtu.html)

## EtherCAT 版本协议说明 {#ethercat-版本协议说明-待补充}

睿研智能灵巧手EtherCAT控制协议基核心是将CAN/CANFD 进行在 EtherCAT 总线上进行实例多个（这里是6个），CAN/CANFD 报文对象，因已同时实例多个CAN/CANFD 数据收发对象，数据对象名已可以指定具体控制的电机对象，从而省去ID字段：

## 常用指令及参数说明

| 指令内容       | **指令**                   | **说明**                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 备注                                                                       |
| ---------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 位置速度电流控制   | aa ff 0f e8 09 64 03<br> | aa     - 位置速度电流控制模式<br>ff 0f - 目标位置为 4095<br>e8 09 - 过程速度 2.53 个行程/秒（建议不超过2000）<br>64 03 - 建议不超过200,单位为mA                                                                                                                                                                                                                                                                                                                                                                           | 行程与角度的换算关系为：<br>1行程=手指最大的侧摆或弯曲角度<br>例如：大拇指的最大弯曲角度为70°，那么ID1的1行程等效角度为70°。 |
| 位置速度控制<br> | a1 ff 0f e8 09           | a1     - 位置速度控制模式<br>ff 0f - 目标位置为 4095<br>e8 09 - 过程速度 2.53 个行程/秒（建议不超过200）                                                                                                                                                                                                                                                                                                                                                                                                        |                                                                          |
| 读取电机状态信息   | a0                       |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |                                                                          |
| 电机状态回馈解析   | 帧头为a0、a1、aa的回馈指令信息<br>   | 电机相关状态及信息解析：<br>typedef struct<br>{<br>uint64_t :8;            // 前面的CMD<br>uint64_t status:8;   // 故障状态 ，0 表示无故障，异常详情：<br>0 电机正常1 电机过温告警2 电机过温保护3 电机低压保护<br>4 电机过压保护5 电机过流保护6 电机力矩保护7 电机熔丝位错保护8 电机堵转保护9 驱动器异常保护10 电机hall 错保护11 电机找零告警<br>...<br>uint64_t P:12;        // 当前位置，0-4095 对应 0到满行程<br>uint64_t V:12;        // 当前速度，-2048\~2047 单位 0.001行程/s<br>uint64_t I:12;         // 当前电流，-2048\~2047 单位 0.001A<br>uint64_t F:12;        // 指尖触觉值，0-4095  0.01N<br>}MFingerInfo_t; |                                                                          |

其余详细的指令发送及回馈应答等请查看嵌入式功能模块通信协议.xlsx。

## 指尖触觉数据读取

RY-H1触觉版灵巧手在标准版的基础上，可选配2点8通道指尖触觉传感器，能检测压力、摩擦力、受力方向、接近距离和表面材质，实时反馈触觉信息，助力安全抓取，拓展应用场景，让操作更精细、智能、安全。（请先确认灵巧手是否选配了触觉传感器）。

指令触觉数据读取方式：

1、CANFD 模式主动上报，通过0xee指令让灵巧手主动上报（五根手指的触觉ID分别为1，4，7，10，13）

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2/images/manual/image006.webp)

2、CAN/CANFD 被动读取 (0xb6)（五根手指的触觉ID分别为1，4，7，10，13）

![image.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image017.webp)

```c
typedef struct{
  uint16_t normal_force1;         // 法向力 1  0.01N
  uint16_t tangential_force1;     // 切向力 1  0.01N
  uint16_t tangential_angle1;     // 切向力方向1 角度范围：0°~359°。指尖位置为 0°，顺时针旋转最大 359°

  uint16_t normal_force2;         // 法向力 2  0.01N
  uint16_t tangential_force2;     // 切向力 2  0.01N
  uint16_t tangential_angle2;     // 切向力方向2 角度范围：0°~359°。指尖位置为 0°，顺时针旋转最大 359°
  
  uint16_t join_normal_force;     // 合法向力 2  0.01N
  uint16_t join_tangential_force; // 合切向力 2  0.01N
  uint16_t join_angle;            // 合切向力方向2 角度范围：0°~359°。指尖位置为 0°，顺时针旋转最大 359°                

  uint8_t approachl;             // 接近觉变化值低8位
  uint8_t approachm;             // 接近觉变化值中8位
  uint8_t approachh;             // 接近觉变化值高8位
    
}TsRy1Data1_t;

typedef union {
        struct {
                uint8_t approachl;             // 接近觉变化值低8位
                uint8_t approachm;             // 接近觉变化值中8位
                uint8_t approachh;             // 接近觉变化值高8位
                uint8_t chdl0;                 // 通道 0 原始值 
                uint8_t chdm0;
                uint8_t chdh0;
                uint8_t chdl1;
                uint8_t chdm1;
                uint8_t chdh1;
                uint8_t chdl2;
                uint8_t chdm2;
                uint8_t chdh2;
                uint8_t chdl3;
                uint8_t chdm3;
                uint8_t chdh3;
                uint8_t chdl4;
                uint8_t chdm4;
                uint8_t chdh4;
                uint8_t chdl5;
                uint8_t chdm5;
                uint8_t chdh5;
                uint8_t chdl6;
                uint8_t chdm6;
                uint8_t chdh6;
        };
        struct {
                uint64_t approach : 24;             // 接近觉变化值低8位
                uint64_t ch0      : 24;             // 通道 0 原始值 
                uint64_t ch1      : 24;
                uint64_t ch2      : 24;
                uint64_t ch3      : 24;
                uint64_t ch4      : 24;
                uint64_t ch5      : 24;
                uint64_t ch6      : 24;
        };

}TsRy1Data2_t;

typedef union{     
  TsRy1Data1_t force;      // 力数据
  TsRy1Data2_t ch_raw;     // 通道原始数据
}TsRy1Data_t;

// 使用示例
uint8_t dataBuf[24];   
// 将接收到的数据存储在 dataBuf 中
// ...

TsRy1Data_t *pRy1Data = (TsRy1Data_t *)dataBuf;
printf("Normal Force 1: %d\n", pRy1Data->force.normal_force1);
printf("Tangential Force 1: %d\n", pRy1Data->force.tangential_force1);
printf("Tangential Angle 1: %d\n", pRy1Data->force.tangential_angle1);
printf("Normal Force 2: %d\n", pRy1Data->force.normal_force2);
printf("Tangential Force 2: %d\n", pRy1Data->force.tangential_force2);
printf("Tangential Angle 2: %d\n", pRy1Data->force.tangential_angle2);
printf("Join Normal Force: %d\n", pRy1Data->force.join_normal_force);
printf("Join Tangential Force: %d\n", pRy1Data->force.join_tangential_force);
printf("Join Angle: %d\n", pRy1Data->force.join_angle);   
```
