# SDK 与二次开发

## 灵巧手库及demo

请先阅读以下文档

[睿研灵巧的SDK入门指南\.docx](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/documents/%E7%9D%BF%E7%A0%94%E7%81%B5%E5%B7%A7%E7%9A%84SDK%E5%85%A5%E9%97%A8%E6%8C%87%E5%8D%97.docx)

通用库文件：

[RyHandLib\.h](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/common/ryhandlib.h)

### Windows

Windows x64架构的静态与动态链接库：

||Windows DLL C\+\+|Windows lib C\+\+|
|---|---|---|
|x64|[RyhandLibx64\.dll](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/windows/ryhandlibx64.dll)|[RyhandLibx64\.lib](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/windows/ryhandlibx64.lib)|
|x86|[RyhandLibx86\.dll](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/windows/ryhandlibx86.dll)<br>|[RyhandLibx86\.lib](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/windows/ryhandlibx86.lib)<br>|

#### C\+\+ demo案例

支持RS485、Canalyst\-II、PCAN设备连接

环境搭建及demo运行可参考文件夹中的README\.md

[RYh2hand\_windows\_C\+\+\_pcan\_485\_can2\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-a1/sdk/windows/RYh2hand_windows_C%2B%2B_pcan_485_can2.zip)

### Linux

链接库：

||32位|64位|
|---|---|---|
|x86\_64|[libRyhand\.so](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/linux/libryhand.so)|[libRyhand64\_1\.so](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/linux/libryhand.so)|
|arm|[libRyhandArm\.so](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/arm/libryhandarm.so)|[libRyhandArm64\.so](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/arm/libryhandarm64.so)|

#### C\+\+ demo案例

环境搭建及demo运行可参考文件夹中的README\.md

x86\_64架构：

[RYh2hand\_linux\_x64\_C\+\+\_485\_SocketCAN\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/linux/ryhand_h2-h5-h6_linux_x64_cpp_rs485_socketcan.zip)

arm64架构：

[RYh2hand\_linux\_ARM64\_C\+\+\_485\_SocketCAN\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/arm/ryhand_h2-h5-h6_linux_arm64_cpp_rs485_socketcan.zip)

### ROS相关

[0611ROS相关操作文档](/products/ros-0611/index.html)

ROS驱动包：

https://github\.com/RuiYanDexHand/RY\-H2\-W0611\.git

灵巧手生态应用

### RS485\+睿尔曼机械臂控制：

||**资源**|**要求**|
|---|---|---|
|**效果演示**<br>|[966952443\.mp4](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/videos/dexterous-hand-demo.mp4)<br>|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image018.webp)<br>![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image019.webp)<br>![末端\_IO接口图\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image020.webp)|
|**机械臂控制程序（确认OK固件版本）**<br>|[RM\_V1\.0\.3\.1\.realman](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/config/rm-v1-0-3-1.realman)|![e0a4a15f3aefb5987dc86bcc3046c30\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image021.webp)<br>![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image022.webp)<br>按上图升级机械臂对应的固件，请确保是四代的控制器|
|**参考程序（python）**|[rh6\_rm\.zip](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/common/sdk/examples/rh6_rm.zip)<br>请到src 目录下运行  RyHand6\_rm\_old\.py（3代机械臂审控制器） 或  RyHand6\_rm\.py（4代机械臂审控制器）|在 win10/11 python 环境下测试OK,\(需先安装好相关环境\)|
|**对应灵巧手固件（Modbus透传 460800 波特率）**<br>||<br>|
||读取数据内容指令示列:<br>01 04 00 00 00 04 F1 C9<br>读取数据格式解析：<br>01：设备地址（从机地址为1）<br>04：读取输入寄存器<br>00 00：起始地址<br>00 04：寄存器数量（读取4个寄存器，8字节数据）<br>F1 C9：CRC16检验<br><br>写数据内容指令示列:<br>01 10 00 40 00 04 08 AA AF 07 20 09 B3 03 00 10 B3<br>写数据内容解析：<br>01：设备地址（从机地址为1）<br>10：功能码（写多个寄存器）<br>00 40：起始地址<br>00 04：写入数量（4个寄存器，即8字节数据）<br>AA AF 07 20 09 B3 03 00：写入数据（4个寄存器的值，每寄存器2字节）<br>10 B3：CRC16校验（校验前15字节）<br>||

## 灵巧手二次开发工具相关

### 推荐的开发工具

|**工具**|**图片**|**功能说明**|**链接**|
|---|---|---|---|
|USBTOCAN<br>\(Windows / Linux\)|![6d5e41ffbe8d24e3801f9150d83951f\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image023.webp)<br>|USB to CAN 通信<br>|[https://item.taobao.com/item.htm?_u=mk38kfn09ad&id=745265714979&pisk=geegsNDxz5l_V5bK9JM1wM7SvqCLCAMb3rpxkx3VT2uCcCdOfjo4mr2Y6ouxnr40oVhV5Ae0-uZAf-IsQtm4yyDYXV3Y-i4TcKQ1GAp2oPZP5l3Af-0q-PzmGGgxuq4Y05IdeTE_fxM4oaBReVd8jUaMgjkV0eojDMnNA5W4axMVyZAp3f6ohz1SWiRwTDuImmJ2_rlFLm0E0co4u2lE40LZ3rzq8XoS2m8qbcreL2iW3Clq0p8ED0-w7Cz4YMmj8qkq_rrENLvqr-PLLw7kUOViyIysjf0zbVrT-JJr1CZE-9XUKWcnzY3H3Kynjk5w9l9lM4PSWb3Y89pinko0W2UPUpDEZ7ZxmPXMQXyUb-kTH9jUxA0gSSlhbOrnIVcuCytD_AV45-c_sns7YAzQN4GNOwi3B8hmPXYF7kEn7bV0Ww9qW7qU-bepJLHbRSzqmy8G4VReaCB2hDSYLIOj_DinyJOkQGOKhHylxMA51foID4IhxIOXPKJvOMjHNnhZAcQN.&spm=a1z09.2.0.0.451f2e8dzllgdc]()|
|USB to CAN/CANFD<br>\(Windows\)|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image024.webp)<br>|USB to CAN 通信|[https://item.taobao.com/item.htm?_u=ak38kfn0f43&id=542301692415&pisk=gX106DA9YtJfuFP3G0Obd0x3s-eJHIO1_Gh9XCKaU3-75xHYld8NSGfOHN-9sGjGjnpacICGqw_Tl1UXg5YNvgAOknKOqPjA5fEbCIhZji_UcZKTl1xwqiSMCrt9bhjO7tU89WQflCONjkFL9abaUBsmQj847b8M8zL4PtPNLCOavlD-_KNH1M_z1WGZUU-WSFkq_GlyUety7xRNb3Jy8en2_GRarL8M8FowQn8zaFKr3fJw0aRy-EYZ_K84ra-W7C-NbKl82f-h_TCzq2zFYuW8P6TDnH720ZC5aJ9ShaKuSP5lEJKhuOGZ__YDn1cUGJe6HO7BdsQQsbOA-TRyJZNmZB72-iKRYWlkaiSPtLW7VcQyinve-B0agaADmp5De5U1YabNpLf88WODgnW9GN33DafcDZ1lWVkyiIBkKsAUOm-OewfMS1Z_ZMbCNgYPY5qV4oHrLxFZ1UzOaAM63UTkvBpx6kMJ1453rzDQhK8WWHUurAM63UTAFz4odVp2PEEV.&spm=a1z09.2.0.0.29a92e8dWrUMbb&skuId=3799148672412]()|
|USB to RS485|![dfa2cd7ee81fe4cc43d361a32d30a13\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image025.webp)|高速  RS485 通信接口<br>|[https://item.taobao.com/item.htm?_u=pk38kfncee4&id=616039806222&skuId=4513590523589&spm=a1z09.2.0.0.6a4c2e8da5IRkb]()|
|JLINK|![92139370cd941bd70245f83c9780f8d\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image026.webp)<br>|用于开源盒子通信固件更新<br>|[https://item.taobao.com/item.htm?_u=8k38kfn81b2&id=587153949705&pisk=gNe064Dt8SlfgYWhhUMfOe76jLCJcxM_QPptWA3Na4u5fIdAcfoajP2TMlutIP4gSqhNlxegrkZOcRIj3OmaJzDTDq3TrG4YfdQf1xpwSrZFlo3OcR0Zrrzi1igt7V4TbSIRp9EbcAMaSwBdpj56HKaDQcuVbQoZAgnVVSWaTAMNJNxjlWcnCyaPvivwa0uSjcJ2QPky4D3r0nla74lrYDLqQPkNqboEmC82QVlyzcgygFJqgLurDD-2uAoVquuSbAua7jl-Zdu3Q7ePr32UWInfb8omi2rquoE_UIc2Go0uyzwrmu0L0f9wQ8mmiRvFh6CsM5rIO-ECILMYx7krvo6DEvrqxr3889JoUrzzKbP5PFErnqcExvxN3uDmoXymwOI_8uqa9b2RY9Mm3qPthlKhku20kowuXhRrnxFot-DFdEuTwk2ijR_1EyqQFzmz8ObV4ndyTIBwC0STUCOsg0ioJvhvBwO-C3yhqgACGjoSX2IlqCOsg0iYNgjkOhhqVmQV.&sku_properties=1627207%3A6684597866%3B-1%3A-29&spm=a1z09.2.0.0.50a12e8dA178CT]()|
|直流可移动电源|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image027.webp)|DC24电源适配器|[https://item.taobao.com/item.htm?id=590919294659&mi_id=0000myUNGUbuaeZCRhHiUJdG-JN8KnBlpO61U-XALXatMm4&skuId=4221082362443&spm=a1z10.5-c-s.w4002-15059396909.17.7025136e0l3d8N]()<br>|
|直流电源|![image\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image028.webp)<br>|DC24电源适配器<br>|[https://detail.tmall.com/item.htm?abbucket=7&id=658696422223&ns=1&pisk=gutgiojAaF7s3WGdJHssyvPL923L9Gsf5IEAMiCq865QXZ5x5IbDMB_2XGp9tsRJitK9DnYQmL9XXAsxCG91cil-w0KDCdsbqUCH8njFTTWZDoWabGsF7JMKv0nJCp2OQYpE2hL80ORuuoRV7wWFB6Waut5ZKwWR3irNulzUT61EQrd10WU2bnEbgEt9OWRMWNsYklEC8CTR5x1f5myD0Ha9Co5NRBtkMrEN6lM3LtWAgrSVuWSFOTUagtza89WcHtWV_IJEKt1Fgi72gplSYo5k0eKETb4jA657lhBGS_JN_dpeYR7b5p53YkxH-MfP26q40HXwLR-l6u0AaU1OysdEvljDLtAO9QozxM7kPKBDscqN8HJw0GKxxvJhj1AMuwDZbpjGsax6O-4NjER6mNTghY9FbBT5NNuIO9x92Zf5-WlwppfNrEAtOo59rpRhyHFL2iOBuIWDT5jyOyzzWmrfLxKUlr_Nd9fJAzqZCsm2ZVMnKzg1796AwvD3lrN70oUIKv47HNWCBf5..&priceTId=2147823817426322443753492e1167&skuId=4926257163303&spm=a21n57.1.hoverItem.5&utparam=%7B%22aplus_abtest%22%3A%2233c3f1cf458730d0f5ae8ca59cac280c%22%7D&xxc=taobaoSearch]()|
|M8 航插线|![18a8ca6670dc31809502be8847ca1d6\.png](https://img.ruiyanrobot.com/ProductsCenter/zh-CN/products/hands/ry-h2-w0611/images/manual/image029.webp)<br>|M8 航插线<br>|[https://item.taobao.com/item.htm?_u=mk38kfnd7d8&id=607377791036&pisk=glnasyYXHhKarlNTSDZV83x8R-qTXoRWimNbnxD0C5VMkRtc0xkuhddvB2ymGXpvBlM0gjlQ9iwXWIIqTfMo5PGj5S20tXD1fStTujkSwjsXXVwc0XMYojiqHiymnjpTGdLIBAEYmQOS03MtBrb5hXiNjvqnp8wgIeaG7Hk6dQOWVn8GKoRwNf6-hbt3U8q0IrVDxpy0hZq0SNbHL-2fsZjiipJUn-scorjcxM2YUob0mGVht82RIRq0swvUHW20moc0xpyxicHinMP8SKSlY-oPQfUaZAVF4vnaIj_tCW8BJDuUW7m7TijmYRkHSwMO4ENoy5a7GXxCbok33fNIZ3jUxzu-h-lwbG4nxAm0fmteKvra_fu08dxiLlPazchd3NqZofn4WVWvevqi94F8SedLLci7u7UFtCDIL54rufOdm5grKXzSA6s7DX3mi-lh_g7hMJXp7m3NiZzgpJPWLpSrL9hRBPM3JZQY-ueUNK9fkZUgpi_ZcdQAky4QL79_E&skuId=4719733796655&spm=a1z09.2.0.0.451f2e8dzllgdc]()|
