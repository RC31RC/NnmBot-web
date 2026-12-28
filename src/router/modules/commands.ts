import type { AppRouteRecord } from '@/types/router'

export const commandRoutes: AppRouteRecord = {
  path: '/commands',
  name: 'BotCommandManagement',
  component: '/index/index',
  meta: {
    title: 'menus.bot.command.title',
    icon: 'ri:terminal-box-line',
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
    },
    {
      path: 'fencing',
      name: 'BotFencing',
      component: '/bot/fencing',
      meta: {
        title: 'menus.bot.command.fencing',
        icon: 'ri:sword-line',
        keepAlive: true,
        roles: ['R_SUPER'],
        authList: [
          { title: '查看击剑道具', authMark: 'bot:fencing:view' },
          { title: '管理击剑道具', authMark: 'bot:fencing:update' }
        ]
      }
    }
  ]
}
