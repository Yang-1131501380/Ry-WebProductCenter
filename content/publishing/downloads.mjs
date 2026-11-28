export const downloadCategories = [
  { id: 'software', title: '上位机软件与驱动', description: '上位机安装包、调试工具及配套通信驱动。' },
  { id: 'mechanical', title: '机械与仿真资料', description: '机械安装用三维模型及运动仿真模型。' },
  { id: 'sdk-windows', title: 'Windows 开发资料', description: 'Windows 接口库、头文件和开发示例。' },
  { id: 'sdk-linux', title: 'Linux 开发资料', description: 'Linux x86/x64 接口库、CAN 配置脚本和开发示例。' },
  { id: 'sdk-arm', title: '嵌入式 / ARM 开发资料', description: 'ARM/ARM64 接口库及嵌入式开发示例。' },
  { id: 'actions', title: '手部动作组', description: '用于动作演示和调试的预设动作文件。' },
  { id: 'config', title: '配置文件', description: '设备配置及第三方平台集成文件。' },
  { id: 'repair', title: '修复工具', description: '用于排查和修复运行环境问题的工具。' }
]

export const downloadBundlesEnabled = true

// Keep display titles readable while making the archive name a single path segment.
export const bundleNamePart = value => value.replace(/\s*\/\s*/g, '-').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
export const bundleFilename = (model, title) => `${bundleNamePart(model)}-${bundleNamePart(title)}.zip`
