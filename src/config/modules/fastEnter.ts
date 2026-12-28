/**
 * 快速入口配置
 * 包含：应用列表、快速链接等配置
 */
import type { FastEnterConfig } from '@/types/config'

const fastEnterConfig: FastEnterConfig = {
  minWidth: 1200,
  applications: [
    {
      name: '性能监控',
      description: '系统概览与运行状态',
      icon: 'ri:pie-chart-line',
      iconColor: '#377dff',
      enabled: true,
      order: 1,
      routeName: 'SystemPerformance'
    },
    {
      name: '机器人实例',
      description: '查看连接状态和运行操作',
      icon: 'ri:robot-2-line',
      iconColor: '#13DEB9',
      enabled: true,
      order: 2,
      routeName: 'BotInstanceManagement'
    },
    {
      name: '群组管理',
      description: '维护逻辑群组和机器人绑定',
      icon: 'ri:group-line',
      iconColor: '#ff6b6b',
      enabled: true,
      order: 3,
      routeName: 'BotGroupManagement'
    },
    {
      name: '动态数据',
      description: '查看 Warframe 动态排期',
      icon: 'ri:earth-line',
      iconColor: '#7A7FFF',
      enabled: true,
      order: 4,
      routeName: 'WarframeWorldState'
    }
  ],
  quickLinks: [
    { name: '个人中心', enabled: true, order: 1, routeName: 'UserCenter' },
    { name: '系统命令', enabled: true, order: 2, routeName: 'BotSystemCommands' },
    { name: 'Warframe 命令', enabled: true, order: 3, routeName: 'BotWarframeCommands' },
    { name: '消息模板', enabled: true, order: 4, routeName: 'BotTemplateManagement' },
    { name: '官方数据', enabled: true, order: 5, routeName: 'WarframeData' },
    { name: '社区数据', enabled: true, order: 6, routeName: 'WarframeCommunityData' }
  ]
}

export default Object.freeze(fastEnterConfig)
