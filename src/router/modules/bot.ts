import { AppRouteRecord } from '@/types/router'

export const botRoutes: AppRouteRecord = {
  path: '/bot-management',
  name: 'BotManagement',
  component: '/index/index',
  meta: {
    title: 'menus.bot.title',
    icon: 'ri:robot-2-line',
    roles: ['R_SUPER', 'R_ADMIN']
  },
  children: [
    {
      path: 'instance',
      name: 'BotInstanceManagement',
      component: '/bot/instance',
      meta: {
        title: 'menus.bot.instance',
        icon: 'ri:plug-2-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN'],
        authList: [
          { title: '查看机器人实例', authMark: 'bot:instance:view' },
          { title: '创建机器人实例', authMark: 'bot:instance:create' },
          { title: '修改机器人实例', authMark: 'bot:instance:update' },
          { title: '删除机器人实例', authMark: 'bot:instance:delete' },
          { title: '启动或停止机器人实例', authMark: 'bot:instance:operate' },
          { title: '获取 OneBot 登录账号', authMark: 'bot:instance:probe' }
        ]
      }
    },
    {
      path: 'command',
      name: 'BotCommandManagement',
      component: '',
      meta: {
        title: 'menus.bot.command.title',
        icon: 'ri:terminal-box-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      },
      children: [
        {
          path: 'system',
          name: 'BotSystemCommands',
          component: '/bot/command',
          meta: {
            title: 'menus.bot.command.system',
            icon: 'ri:settings-3-line',
            keepAlive: true,
            roles: ['R_SUPER', 'R_ADMIN'],
            authList: [
              { title: '查看命令配置', authMark: 'bot:command:view' },
              { title: '修改命令配置', authMark: 'bot:command:update' }
            ]
          }
        },
        {
          path: 'warframe',
          name: 'BotWarframeCommands',
          component: '/bot/command',
          meta: {
            title: 'menus.bot.command.warframe',
            icon: 'nnm:warframe-command',
            keepAlive: true,
            roles: ['R_SUPER', 'R_ADMIN']
          }
        },
        {
          path: 'template',
          name: 'BotTemplateManagement',
          component: '/bot/template',
          meta: {
            title: 'menus.bot.command.template',
            icon: 'ri:html5-line',
            keepAlive: true,
            roles: ['R_SUPER', 'R_ADMIN'],
            authList: [
              { title: '查看模板', authMark: 'bot:command:view' },
              { title: '修改模板', authMark: 'bot:command:update' }
            ]
          }
        },
        {
          path: 'robot-role',
          name: 'BotRobotRoleLegacy',
          component: '/bot/robot-role',
          meta: {
            title: '实例能力管理',
            icon: 'ri:shield-user-line',
            keepAlive: true,
            isHide: true,
            roles: ['R_SUPER', 'R_ADMIN']
          }
        }
      ]
    },
    {
      path: 'capability',
      name: 'BotCapabilityManagement',
      component: '/bot/robot-role',
      meta: {
        title: 'menus.bot.capability',
        icon: 'ri:shield-user-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN'],
        authList: [
          { title: '查看实例能力', authMark: 'bot:command:view' },
          { title: '修改实例能力', authMark: 'bot:command:update' }
        ]
      }
    },
    {
      path: 'group',
      name: 'BotGroupManagement',
      component: '/bot/group',
      meta: {
        title: 'menus.bot.group',
        icon: 'ri:group-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'notification',
      name: 'BotNotificationEditor',
      component: '/bot/notification',
      meta: {
        title: 'menus.bot.notification',
        icon: 'ri:notification-3-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN'],
        authList: [
          { title: '预览通知', authMark: 'bot:notification:preview' },
          { title: '上传通知图片', authMark: 'bot:notification:upload' },
          { title: '发送通知', authMark: 'bot:notification:send' }
        ]
      }
    },
    {
      path: 'cluster',
      name: 'BotClusterManagement',
      component: '/bot/cluster',
      meta: {
        title: 'menus.bot.cluster',
        icon: 'ri:server-line',
        keepAlive: true,
        isHide: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    }
  ]
}
