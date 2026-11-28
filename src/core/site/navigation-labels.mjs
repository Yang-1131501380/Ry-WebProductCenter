// Display labels only: retain complete source headings and their bookmark URLs.
const FAQ_LABELS = new Map([
  ['连接灵巧手后，不能成功控制灵巧手', '未成功控制灵巧手'],
  ['RS485修改波特率后上位机软件拖动滑块后，灵巧手控制迟钝、卡顿', 'RS485控制迟钝或卡顿'],
  ['上位机进行RS485波特率修改失败', 'RS485波特率修改失败'],
  ['控制灵巧手控制时，灵巧手突然恢复初始位置', '灵巧手意外复位'],
  ['灵巧手抓取物体时，不管设置多大的电流，抓取物体时比较松垮', '抓取力度不足'],
  ['灵巧手抓取物体时很快出现个别电机上报“过温保护”、“过流保护”等状态信息', '电机过温或过流保护'],
  ['上位机安装失败问题', '上位机安装失败'],
  ['行程、速度、电流参数疑问', '行程、速度与电流参数'],
  ['Linux系统下关于执行setup_can_Linux.sh显示不存在问题', 'Linux脚本执行失败']
])

const ENGLISH_LABELS = new Map([
  ['dexterous hands', 'Hands'],
  ['servo drives', 'Servos'],
  ['ecosystem products', 'Ecosystem'],
  ['dexterous hand', 'Hand'],
  ['two-finger gripper', 'Gripper'],
  ['intelligent interaction platform', 'Platform'],
  ['about this manual', 'About This Manual'],
  ['manual instructions', 'Instructions'],
  ['manual revision status', 'Revision History'],
  ['delivery note', 'In the Box'],
  ['safety instructions', 'Safety Instructions'],
  ['special notes', 'Notes'],
  ['dexterous hand connection', 'Hand Connection'],
  ['performance parameters', 'Performance Specs'],
  ['mechanical related parameters', 'Mechanical Specs'],
  ['electrical related parameters', 'Electrical Specs'],
  ['software-related parameters', 'Software Specs'],
  ['related to mechanical drawings', 'Mechanical Drawings'],
  ['related mechanical drawings', 'Mechanical Drawings'],
  ['related to the mechanical drawings of the two-finger gripper', 'Mechanical Drawings'],
  ['mechanical drawings of two-finger gripper', 'Mechanical Drawings'],
  ['related to dexterous hand mechanical drawings', 'Mechanical Drawings'],
  ['physical dimensions - right hand', 'Right Hand Dimensions'],
  ['physical dimensions - left hand', 'Left Hand Dimensions'],
  ['quick change wrist mount interface', 'Wrist Mount'],
  ['product introduction and quick start', 'Quick Start'],
  ['product intro & quick start', 'Quick Start'],
  ['technical parameters and mechanical data', 'Specs & Mechanical Data'],
  ['technical specifications and parameters', 'Technical Specs'],
  ['sdk and secondary development', 'SDK & Development'],
  ['host computer usage', 'Host Software'],
  ['host computer software usage', 'Host Software'],
  ['host software', 'Host Software'],
  ['user manual for host computer', 'Host Manual'],
  ['detailed functional specifications', 'Functions'],
  ['usage specifications and warranty', 'Usage & Warranty'],
  ['shared documentation and downloads', 'Shared Resources'],
  ['description of common commands and parameters', 'Commands & Parameters'],
  ['windows x64 architecture static and dynamic link libraries', 'Windows x64 Libraries'],
  ['static and dynamic link libraries', 'Link Libraries'],
  ['recommended development tools', 'Recommended Tools'],
  ['instructions for use of haptic feedback', 'Haptic Feedback'],
  ['related to dexterous hand software', 'Hand Software'],
  ['related to the protocol of two-finger gripper', 'Communication Protocol'],
  ['related to the secondary development tool of dexterous hand', 'Development Tools'],
  ['mapping relationship between motor position and finger joint angle', 'Motor-to-Joint Mapping'],
  ['mapping relationship between fingers and ids', 'Finger ID Mapping'],
  ['the kinematic relationship between fingertip follow joints and active joints', 'Fingertip Joint Mapping'],
  ['rules for the dexterous hand physical interface pack and communication protocol', 'Interface Protocol'],
  ['rules for dexterous hand physical interface pack and communication protocol', 'Interface Protocol'],
  ['two-finger gripper physical interface pack rules and communication protocol', 'Interface Protocol'],
  ['physical interface protocol', 'Interface Protocol'],
  ['precautions', 'Precautions'],
  ['pre-sales and after-sales support', 'Sales & Support'],
  ['sdk and development', 'SDK & Development'],
  ['communication protocol sdk', 'Protocol SDK'],
  ['communication protocol', 'Protocol'],
  ['mechanical resources', 'Mechanical'],
  ['dexterous hand library and demo', 'Library & Demo'],
  ['can/canfd protocol specification', 'CAN/CANFD'],
  ['can/canfd protocol', 'CAN/CANFD'],
  ['description of ethercat version protocol', 'EtherCAT'],
  ['ethercat protocol version specification', 'EtherCAT'],
  ['ethercat protocol version description', 'EtherCAT'],
  ['ethercat protocol specification', 'EtherCAT'],
  ['rs485 protocol specification', 'RS485'],
  ['parameters of the dexterous hand body', 'Hand Specs'],
  ['parameters of main control box', 'Box Specs'],
  ['environment and reliability', 'Environment'],
  ['structure and appearance', 'Structure'],
  ['product overview', 'Product Overview'],
  ['product composition', 'Product Composition'],
  ['product positioning', 'Product Positioning'],
  ['usage & warranty', 'Usage & Warranty'],
  ['supporting software and basic control for dexterous hands', 'Software & Control'],
  ['supporting software and basic control', 'Software & Control'],
  ['software and basic control for dexterous hands', 'Software & Control'],
  ['angular motion range and mechanical relationships', 'Motion & Mechanics'],
  ['stroke, speed and current parameters explanation', 'Stroke/Speed/Current'],
  ['stroke, speed and current parameters', 'Stroke/Speed/Current'],
  ['trapezoidal lead screw version parameters', 'Lead Screw Specs'],
  ['ball screw version parameters', 'Ball Screw Specs'],
  ['link libraries for different cortex-m cores', 'Cortex-M Libraries'],
  ['application of dexterous hand ecosystem', 'Ecosystem Apps'],
  ['rock-paper-scissors game interaction', 'RPS Game'],
  ['available 3d files and documentation', '3D Files'],
  ['correspondence of each joint angle', 'Joint Angles'],
  ['failed to modify the entire-hand id', 'Hand ID Change Fails'],
  ['failed to modify the full-lot id', 'Batch ID Change Fails'],
  ['analysis of motor state feedback', 'Motor Feedback'],
  ['interface cable wiring sequence', 'Cable Wiring'],
  ['fingertip tactile data acquisition', 'Tactile Data'],
  ['tactile data reading methods', 'Tactile Data'],
  ['can fd mode active reporting', 'CAN FD Reporting'],
  ['can/canfd active reading', 'CAN/CANFD Read'],
  ['aviation connector pin layout', 'Connector Pins'],
  ['two-finger gripper connection', 'Gripper Connection'],
  ['supplied reference workbook', 'Workbook'],
  ['control command overview', 'Commands'],
  ['publication language notes', 'Language Notes'],
  ['host software install fails', 'Install Fails'],
  ['modbus rtu description', 'Modbus RTU'],
  ['commands & parameters', 'Commands & Parameters'],
  ['fingertip joint mapping', 'Fingertip Joint Mapping'],
  ['right hand dimensions', 'Right Hand Dimensions'],
  ['left hand dimensions', 'Left Hand Dimensions'],
  ['shared reference library', 'Shared Library'],
  ['installation instructions', 'Installation'],
  ['linux script not found', 'Linux Script'],
  ['version information', 'Version'],
  ['common library files', 'Common Libraries'],
  ['installation and drivers', 'Install & Drivers'],
  ['gesture following', 'Gesture Following'],
  ['music rhythm following', 'Music Rhythm'],
  ['custom control', 'Custom Control'],
  ['core functions', 'Core Functions'],
  ['i. product overview', 'Product Overview'],
  ['ii. product composition', 'Product Composition'],
  ['iii. product positioning', 'Product Positioning'],
  ['iv. structure and appearance', 'Structure'],
  ['v. technical specifications', 'Technical Specs'],
  ['vi. usage specifications', 'Usage'],
  ['vii. warranty and services', 'Warranty'],
  ['viii. version information', 'Version']
])

// TOC labels retain the subject and action; longer entries may wrap.
// Keep these overrides separate from sidebar and breadcrumb labels.
const ENGLISH_TOC_LABELS = new Map([
  ['sdks and examples', 'SDKs & Examples'],
  ['protocols and documents', 'Protocols & Documents'],
  ['documentation to be supplemented', 'Documentation Pending'],
  ['check whether the network adapter supports ethercat', 'EtherCAT Adapter Support'],
  ['method 1: check using device manager', 'Check in Device Manager'],
  ['connection and quick start', 'Connection & Quick Start'],
  ['host computer connection', 'Host Connection'],
  ['host computer installation', 'Host Software Installation'],
  ['basic function operation', 'Basic Operations'],
  ['dexterous hand control', 'Hand Control'],
  ['csv file analysis software', 'CSV Analysis Software'],
  ['adaptive gripper id modification', 'Change Gripper ID'],
  ['dexterous hand id modification', 'Change Hand ID'],
  ['baud rate modification', 'Change Baud Rate'],
  ['485 baud rate modification', 'Change RS485 Baud Rate'],
  ['rs485 low baud rate support', 'RS485 at Low Baud Rates'],
  ['action groups and demonstrations', 'Action Groups & Demos'],
  ['motion adjustment and recording', 'Adjust & Record Motion'],
  ['list action execution', 'Run Action Lists'],
  ['dexterous hand list action execution', 'Run Hand Action Lists'],
  ['shared documentation and downloads', 'Shared Docs & Downloads'],
  ['available 3d files and documentation', '3D Files & Documents'],
  ['trapezoidal lead screw version parameters', 'Trapezoidal Screw Specs'],
  ['ball screw version parameters', 'Ball Screw Specs'],
  ['environment and source information', 'Environment & Source'],
  ['can device preparation', 'CAN Device Setup'],
  ['building and running the ros programs', 'Build & Run ROS'],
  ['controlling both hands', 'Control Both Hands'],
  ['485 mode switching', 'Switch RS485 Mode'],
  ['switching between rs485 and can', 'Switch RS485 / CAN'],
  ['recommended tools and resources', 'Tools & Resources'],
  ['static and dynamic link libraries', 'Static & Dynamic Libraries'],
  ['the kinematic relationship between fingertip follow joints and active joints', 'Fingertip Joint Kinematics'],
  ['communication protocol', 'Communication Protocol'],
  ['mechanical resources', 'Mechanical Resources'],
  ['can/canfd protocol specification', 'CAN/CANFD Protocol'],
  ['can/canfd protocol', 'CAN/CANFD Protocol'],
  ['description of ethercat version protocol', 'EtherCAT Protocol'],
  ['ethercat protocol version specification', 'EtherCAT Protocol'],
  ['ethercat protocol version description', 'EtherCAT Protocol'],
  ['ethercat protocol specification', 'EtherCAT Protocol'],
  ['rs485 protocol specification', 'RS485 Protocol'],
  ['parameters of main control box', 'Control Box Specs'],
  ['environment and reliability', 'Environment & Reliability'],
  ['structure and appearance', 'Structure & Appearance'],
  ['rock-paper-scissors game interaction', 'Rock-Paper-Scissors Game'],
  ['analysis of motor state feedback', 'Motor State Feedback'],
  ['fingertip tactile data acquisition', 'Fingertip Tactile Data'],
  ['tactile data reading methods', 'Read Tactile Data'],
  ['can fd mode active reporting', 'CAN FD Active Reporting'],
  ['can/canfd active reading', 'CAN/CANFD Active Reading'],
  ['control command overview', 'Control Commands'],
  ['host software install fails', 'Host Software Install Fails'],
  ['linux script not found', 'Linux Script Not Found'],
  ['rs485 + realman robotic arm control', 'Realman Arm over RS485'],
  ['dexterous hand mechanical drawings', 'Hand Mechanical Drawings'],
  ['secondary development tools', 'Development Tools'],
  ['fingertip tactile data reading', 'Read Fingertip Tactile Data'],
  ['cortex-m3 case', 'Cortex-M3 Example'],
  ['python demo case', 'Python Demo'],
  ['c++ demo case', 'C++ Demo'],
  ['ros-related', 'ROS Resources'],
  ['wire sequence (with rj45 connector)', 'Wiring with RJ45'],
  ['wire sequence (without rj45 connector)', 'Wiring without RJ45'],
  ['host computer installation package (windows)', 'Windows Host Installer'],
  ['host computer installation package (linux x86_64)', 'Linux x86_64 Host Installer'],
  ['host computer installation package (linux arm64)', 'Linux ARM64 Host Installer']
])

export function tidyNavigationLabel(text) {
  const label = String(text ?? '')
    .replace(/\\([._])/g, '$1')
    .replace(/^\s*\d+\s*[.．、]\s*/, '')
    // Parentheses inside model numbers (e.g. H1(16)) are significant.
    .replace(/[（(]([^（）()]*)[）)]/g, (match, note) => /^\d+$/.test(note.trim()) ? match : '')
    .replace(/\s+/g, ' ')
    .replace(/[。．：:]+\s*$/, '')
    .trim()
  if (/^(?:灵巧手|二指夹爪)?物理接口封包规则及通信协议$/.test(label)) return '封包规则及通信协议'
  return FAQ_LABELS.get(label) ?? label.replace(/^(RY-J\d-\d+-\d+)(?:-\d+)*(?:\s*二指夹爪)?$/, '$1')
}

export function displayNavigationLabel(text, locale, options = {}) {
  const label = tidyNavigationLabel(text)
  if (locale !== 'en') return label
  const toc = options.toc === true
  // Preserve meaningful platform/connector qualifiers for the TOC only.
  const source = toc ? String(text ?? '').replace(/\\([._()])/g, '$1').trim() : ''

  const english = label.replace(/^[IVX]+\.\s*/i, '').replace(/^\d+\s+/, '').replace(/[.!?]+$/, '').trim()
  const fixed = (toc ? ENGLISH_TOC_LABELS.get(source.toLowerCase()) ?? ENGLISH_TOC_LABELS.get(english.toLowerCase()) : undefined) ?? ENGLISH_LABELS.get(english.toLowerCase())
  if (fixed) return fixed

  // Long source headings still get a concise, unambiguous lead phrase even
  // when they are not in the maintained map yet.
  const shortened = english
    .replace(/^(?:description of|parameters of|related to)\s+/i, '')
    .replace(/\bparameters?\b/gi, 'Specs')
    .replace(/\bspecifications?\b/gi, 'Specs')
    .replace(/\bexplanation\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (shortened !== english) {
    const shortFixed = (toc ? ENGLISH_TOC_LABELS.get(shortened.toLowerCase()) : undefined) ?? ENGLISH_LABELS.get(shortened.toLowerCase())
    if (shortFixed) return shortFixed
  }
  const normalized = english.toLowerCase()
  if (/after connecting .* cannot be controlled successfully/.test(normalized)) return 'Hand Control Fails'
  if (/after modifying .*baud rate.*(?:sluggish|laggy|unresponsive|lagging)/.test(normalized)) return 'RS485 Control Lag'
  if (/failed to modify .*id.*hand/.test(normalized)) return 'Hand ID Change Fails'
  if (/(?:fails|failed|failure).*modify .*rs485.*baud rate/.test(normalized)) return 'RS485 Baud Rate Change Fails'
  if (/returns? to the initial position|suddenly returns? to the initial position/.test(normalized)) return 'Unexpected Hand Reset'
  if (/grasps? an object.*(?:relatively loose|grasping is loose)/.test(normalized)) return 'Weak Grasp'
  if (/over temperature protection|overcurrent protection/.test(normalized)) return 'Motor Overheat or Overcurrent'
  if (/installation.*(?:host computer|upper computer)|(?:host computer|upper computer).*installation/.test(normalized)) return 'Host Software Install Fails'
  if (/questions? (?:regarding|about) stroke,? (?:velocity|speed) and current/.test(normalized)) return 'Stroke, Speed & Current'
  if (/setup_can_linux\.sh/.test(normalized)) return 'Linux Script Not Found'

  const result = shortened.replace(/\s+(?:Dexterous Hand|Two[- ]Finger Gripper|Intelligent Interaction Platform|Servo Drive)$/i, '')
  // Retain the model so host-manual entries remain distinguishable.
  if (toc) return result.replace(/(?:dexterous hand )?host computer (?:operation|instruction) manual/i, 'Host Manual')
  return result
}
