import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
// 分类顺序同时用于资料目录、首页、产品导航和下载目录。
export const categories = [
  {
    "id": "hands",
    "name": "灵巧手",
    "folder": "hands",
    "image": "categories/icon-hands.png",
    "description": "灵巧手与智能交互平台的产品手册、技术参数及开发说明。"
  },
  {
    "id": "grippers",
    "name": "夹爪",
    "folder": "grippers",
    "image": "categories/icon-grippers.png",
    "description": "夹爪使用说明、通信协议与开发资料。"
  },
  {
    "id": "servos",
    "name": "伺服器",
    "folder": "servos",
    "icon": "servo",
    "description": "伺服器产品手册、技术参数及开发资料。",
    "image": "categories/home-servos.png"
  },
  {
    "id": "ecosystem",
    "name": "生态产品",
    "folder": "ecosystem",
    "icon": "ecosystem",
    "description": "智能交互平台等生态产品的使用说明与技术资料。",
    "image": "categories/home-ecosystem.png"
  }
]

export const products = [
  {
    "slug": "ry-h1-16-a2",
    "title": "RY-H1(16)-A2 灵巧手",
    "group": "灵巧手",
    "image": "cards/ry-h1-16-a2.png",
    "sourceDirectory": "zh-CN/products/hands/ry-h1-16-a2/documents/manual",
    "software": [
      "hand-software",
      "ry-h1-16-a2-software"
    ],
    "tags": [
      "RY-H1灵巧手",
      "16主动自由度",
      "5被动自由度"
    ],
    "description": "RY-H1 灵巧手具备16个主动自由度，21个关节，采用无刷空心杯电机与创新直线驱动，实现极致拟人动作。",
    "cardTitle": "RY-H1L/R-1621-C0-A2-00",
    "cardAction": "RY-H1获取产品文档",
    "order": 0
  },
  {
    "slug": "ry-h2-a1",
    "title": "RY-H2-A1 灵巧手",
    "group": "灵巧手",
    "image": "cards/ry-h2-a1.png",
    "sourceDirectory": "zh-CN/products/hands/ry-h2-a1/documents/manual",
    "software": [
      "hand-software",
      "ry-h2-a1-software"
    ],
    "tags": [
      "RY-H2灵巧手",
      "6主动自由度",
      "5被动自由度"
    ],
    "description": "RY-H2 灵巧手拥有6个自由度和11个运动关节，内置6个高速高功率密度的空心杯无刷电机。缩小体积，增加抓握力的同时，反应速度更快，实现快速且流畅的动作响应。",
    "cardTitle": "RY-H2L/R-0611-C1-A1-01",
    "cardAction": "RY-H2获取产品文档",
    "order": 1
  },
  {
    "slug": "ry-h5",
    "title": "RY-H5 灵巧手",
    "group": "灵巧手",
    "image": "cards/ry-h5.png",
    "sourceDirectory": "zh-CN/products/hands/ry-h5/documents/manual",
    "software": [
      "hand-software",
      "ry-h5-software"
    ],
    "tags": [
      "RY-H5灵巧手",
      "6主动自由度",
      "5被动自由度"
    ],
    "description": "RY-H5 灵巧手具备6个主动自由度，15个运动关节，内置6个空心杯无刷减速电机，五个滚珠丝杆模组，滚珠丝杆+连杆传动，创新型脱离结构，可实现手指和拇指回弹，高度模块化指节设计。",
    "cardTitle": "RY-H5L/R-0615-C1-A0-00",
    "cardAction": "RY-H5获取产品文档",
    "order": 2
  },
  {
    "slug": "ry-h6",
    "title": "RY-H6 灵巧手",
    "group": "灵巧手",
    "image": "cards/ry-h6.png",
    "sourceDirectory": "zh-CN/products/hands/ry-h6/documents/manual",
    "software": [
      "hand-software",
      "ry-h6-software"
    ],
    "tags": [
      "RY-H6灵巧手",
      "6主动自由度",
      "5被动自由度"
    ],
    "description": "RY-H6 面向小尺寸人形机器人、轻量化机械臂与受限空间作业场景打造，在紧凑机身内集成空心杯无刷电机、触觉传感与柔性力控能力，实现小体积下的强抓力、高精度与稳定输出。",
    "cardTitle": "RY-H6L/R-S611-C1-A0-00",
    "cardAction": "RY-H6获取产品文档",
    "order": 3
  },
  {
    "slug": "ry-h1-16",
    "title": "RY-H1(16) 灵巧手",
    "group": "灵巧手",
    "image": "cards/ry-h1-16.png",
    "sourceDirectory": "zh-CN/products/hands/ry-h1-16/documents/manual",
    "software": [
      "hand-software",
      "ry-h1-16-software"
    ],
    "tags": [
      "RY-H1灵巧手",
      "16主动自由度",
      "5被动自由度"
    ],
    "description": "RY-H1 灵巧手具备16个主动自由度，21个关节，采用无刷空心杯电机与创新直线驱动，实现极致拟人动作。",
    "cardTitle": "RY-H1L/R-1621-C0-A1-00",
    "cardAction": "RY-H1获取产品文档",
    "order": 4
  },
  {
    "slug": "ry-h2",
    "title": "RY-H2 灵巧手",
    "group": "灵巧手",
    "image": "cards/ry-h2.png",
    "sourceDirectory": "zh-CN/products/hands/ry-h2/documents/manual",
    "software": [
      "hand-software",
      "ry-h2-software"
    ],
    "tags": [
      "RY-H2灵巧手",
      "6主动自由度",
      "5被动自由度"
    ],
    "description": "RY-H2 灵巧手拥有6个自由度和11个运动关节，内置6个高速高功率密度的空心杯无刷电机。缩小体积，增加抓握力的同时，反应速度更快，实现快速且流畅的动作响应。",
    "cardTitle": "RY-H2L/R-0611-C1-A0-00",
    "cardAction": "RY-H2获取产品文档",
    "order": 5
  },
  {
    "slug": "ry-h2-w0611",
    "group": "灵巧手",
    "title": "RY-H2-W0611 灵巧手",
    "image": "cards/ry-h2-a1.png",
    "sourceDirectory": "zh-CN/products/hands/ry-h2-w0611/documents/manual",
    "tags": [
      "6主动自由度",
      "11个运动关节",
      "55 N 最大抓握力"
    ],
    "description": "RY-H2-W0611 灵巧手具备 6 个自由度和 11 个运动关节，整手最大抓握力为 55 N，支持 CAN/CANFD、RS485 和 EtherCAT。",
    "cardTitle": "RY-H2-W0611",
    "cardAction": "RY-H2-W0611 获取产品文档",
    "order": 6
  },
  {
    "slug": "ry-j1-0102-120",
    "title": "RY-J1-0102-120 二指夹爪",
    "group": "夹爪",
    "image": "cards/ry-g1.png",
    "sourceDirectory": "zh-CN/products/grippers/ry-j1-0102-120/documents/manual",
    "tags": [],
    "description": "RY-J1夹爪，全系列采用自研闭环控制算法，支持夹持力、开合行程、运动速度的无级可调，搭配预紧消隙结构彻底消除反向空程，哪怕是微米级精密电子元件、大重量金属工件，都能实现力度均匀的稳定支持。",
    "cardTitle": "RY-J1-0102-120",
    "cardAction": "RY-J1获取产品文档",
    "order": 7
  },
  {
    "slug": "ry-j1-0102-110",
    "title": "RY-J1-0102-110 二指夹爪",
    "group": "夹爪",
    "image": "cards/ry-g1a.png",
    "sourceDirectory": "zh-CN/products/grippers/ry-j1-0102-110/documents/manual",
    "tags": [],
    "description": "RY-J1夹爪，全系列采用自研闭环控制算法，支持夹持力、开合行程、运动速度的无级可调，搭配预紧消隙结构彻底消除反向空程，哪怕是微米级精密电子元件、大重量金属工件，都能实现力度均匀的稳定支持。",
    "cardTitle": "RY-J1-0102-110",
    "cardAction": "RY-J1获取产品文档",
    "order": 8
  },
  {
    "slug": "ry-j1-0102-90",
    "title": "RY-J1-0102-90 二指夹爪",
    "group": "夹爪",
    "image": "card-artwork/category/ry-j1-0102-90.webp",
    "sourceDirectory": "zh-CN/products/grippers/ry-j1-0102-90/documents/manual",
    "tags": [],
    "description": "90mm 二指夹爪使用手册，包含产品参数、安装接线、通信协议、机械资料与 SDK。",
    "cardTitle": "RY-J1-0102-90",
    "cardAction": "获取产品文档",
    "order": 9
  },
  {
    "slug": "ry-e1",
    "title": "RY-E1 智能交互平台",
    "group": "生态产品",
    "image": "cards/ry-e1.png",
    "sourceDirectory": "zh-CN/products/ecosystem/ry-e1/documents/manual",
    "tags": [],
    "description": "RY-E1 桌面一体化仿生灵巧手智能交互终端，是专为具身智能与科研交互打造的桌面级硬核工作站。产品打破传统形态，创新性集成高性能主控台与高自由度仿生灵巧手，实现“强劲大脑”与“灵敏触觉”的完美一体化。",
    "cardTitle": "RY-E1L/R-0611-C1-A1-00",
    "cardAction": "RY-E1获取产品文档",
    "order": 12
  },
  {
    "slug": "aq-servo",
    "title": "AQ系列低压伺服驱动器",
    "group": "伺服器",
    "image": "cards/aq-servo.png",
    "sourceDirectory": "zh-CN/products/servos/aq-servo/documents/manual",
    "tags": [],
    "description": "1. 高性能矢量控制算法。\n2. 支持多种类型电机编码器接口（HALL、HALL+ABZ、BISS、多摩川编码器）。\n3. 支持 EtherCAT、CAN、RS485、RS232 多种通信接口。\n4. 支持经典三环控制及混合控制模式，可用于双足仿人或仿生四足机器人、协作机械臂、轮式机器人、消费等应用场景。\n5. 过流、过热、过压、电机堵转保护，确保驱动器系统安全。\n6. 支持电机参数自学习。\n7. 支持客户功能定制。",
    "cardAction": "获取产品文档",
    "order": 10
  },
  {
    "slug": "ar-servo",
    "title": "AR系列低压伺服驱动器",
    "group": "伺服器",
    "image": "cards/ar-servo.png",
    "sourceDirectory": "zh-CN/products/servos/ar-servo/documents/manual",
    "tags": [],
    "description": "1. 高性能矢量控制算法。\n2. 支持多种类型电机编码器接口（HALL、HALL+ABZ、BISS、多摩川编码器）。\n3. 支持 EtherCAT、CAN、RS485、RS232 多种通信接口。\n4. 支持经典三环控制及混合控制模式，可用于双足仿人或仿生四足机器人、协作机械臂、轮式机器人、消费等应用场景。\n5. 过流、过热、过压、电机堵转保护，确保驱动器系统安全。\n6. 支持电机参数自学习。\n7. 支持客户功能定制。",
    "cardAction": "获取产品文档",
    "order": 11
  },
  {
    "slug": "ethercat",
    "title": "EtherCAT",
    "group": "生态产品",
    "image": "cards/ethercat.png",
    "sourceDirectory": "zh-CN/products/ecosystem/ethercat/documents/manual",
    "tags": [],
    "description": "支持 EtherCAT 与多种工业总线协议（CANFD/CAN/RS485）之间的协议互转，参数可灵活自定义配置，实现不同协议设备的无缝通信对接。一机多用的转换方案，配置灵活，参数可存储，并支持远程固件升级，维护便捷。",
    "cardAction": "EtherCAT获取产品文档",
    "order": 13
  }
]

// 软件源资料可独立编辑，由关联产品组合展示，不作为独立产品。
export const softwareManuals = [
  {
    "slug": "hand-software",
    "title": "睿研智控灵巧手上位机",
    "group": "公共说明",
    "image": "products/software/hand-software.jpg",
    "kind": "software",
    "sourceDirectory": "zh-CN/products/hands/common/documents/hand-software"
  },
  {
    "slug": "ry-h1-16-software",
    "title": "RY-H1(16) 上位机",
    "group": "灵巧手",
    "image": "products/hands/ry-h1-16.jpg",
    "kind": "software",
    "parentSlug": "ry-h1-16",
    "sourceDirectory": "zh-CN/products/hands/ry-h1-16/documents/host-software"
  },
  {
    "slug": "ry-h1-16-a2-software",
    "title": "RY-H1(16)-A2 上位机",
    "group": "灵巧手",
    "image": "products/hands/ry-h1-16-a2.png",
    "kind": "software",
    "parentSlug": "ry-h1-16-a2",
    "sourceDirectory": "zh-CN/products/hands/ry-h1-16-a2/documents/host-software"
  },
  {
    "slug": "ry-h2-software",
    "title": "RY-H2 上位机",
    "group": "灵巧手",
    "image": "products/hands/ry-h2.jpg",
    "kind": "software",
    "parentSlug": "ry-h2",
    "sourceDirectory": "zh-CN/products/hands/ry-h2/documents/host-software"
  },
  {
    "slug": "ry-h2-a1-software",
    "title": "RY-H2-A1 上位机",
    "group": "灵巧手",
    "image": "products/hands/ry-h2-a1.jpg",
    "kind": "software",
    "parentSlug": "ry-h2-a1",
    "sourceDirectory": "zh-CN/products/hands/ry-h2-a1/documents/host-software"
  },
  {
    "slug": "ry-h5-software",
    "title": "RY-H5 上位机",
    "group": "灵巧手",
    "image": "products/hands/ry-h5.jpg",
    "kind": "software",
    "parentSlug": "ry-h5",
    "sourceDirectory": "zh-CN/products/hands/ry-h5/documents/host-software"
  },
  {
    "slug": "ry-h6-software",
    "title": "RY-H6 上位机",
    "group": "灵巧手",
    "image": "products/hands/ry-h6.png",
    "kind": "software",
    "parentSlug": "ry-h6",
    "sourceDirectory": "zh-CN/products/hands/ry-h6/documents/host-software"
  }
]

export const topics = [
  {
    "slug": "modbus-rtu",
    "title": "Modbus RTU 说明",
    "group": "协议资料",
    "kind": "topic",
    "sourceDirectory": "zh-CN/products/hands/common/documents/modbus-rtu"
  }
]

export const manualEntries = [...products, ...softwareManuals, ...topics]
export const groups = categories.map(category => category.name)

const originalCategories=structuredClone(categories),originalProducts=structuredClone(products)
export function reloadCatalog(filename=fileURLToPath(new URL('./legacy/site-config.json',import.meta.url))){
 const config=existsSync(filename)?JSON.parse(readFileSync(filename,'utf8')):{}
 const merge=(base,overrides,key)=>{const entries=new Map(base.map(item=>[item[key],structuredClone(item)]));for(const item of overrides??[])entries.set(item[key],{...entries.get(item[key]),...item});return [...entries.values()].sort((a,b)=>(a.order??9999)-(b.order??9999))}
 categories.splice(0,categories.length,...merge(originalCategories,config.categories,'id'))
 products.splice(0,products.length,...merge(originalProducts,config.products,'slug'))
 manualEntries.splice(0,manualEntries.length,...products,...softwareManuals,...topics)
 groups.splice(0,groups.length,...categories.map(c=>c.name))
}
reloadCatalog()
