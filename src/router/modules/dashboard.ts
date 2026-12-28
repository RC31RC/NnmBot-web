import { AppRouteRecord } from '@/types/router'

export const dashboardRoutes: AppRouteRecord = {
  name: 'Dashboard',
  path: '/dashboard',
  component: '/index/index',
  meta: {
    title: 'menus.dashboard.title',
    icon: 'ri:pie-chart-line',
    roles: ['R_SUPER']
  },
  children: [
    {
      path: 'performance',
      name: 'SystemPerformance',
      component: '/dashboard/performance',
      meta: {
        title: 'menus.dashboard.performance',
        icon: 'ri:pulse-line',
        keepAlive: true,
        fixedTab: true,
        roles: ['R_SUPER'],
        authList: [{ title: '查看性能监控', authMark: 'system:performance:view' }]
      }
    },
    {
      path: 'session',
      name: 'OnlineSession',
      component: '/system/session',
      meta: {
        title: 'menus.system.session',
        icon: 'ri:computer-line',
        keepAlive: true,
        roles: ['R_SUPER'],
        authList: [
          { title: '查看在线会话', authMark: 'system:session:view' },
          { title: '强制会话下线', authMark: 'system:session:kickout' }
        ]
      }
    },
    {
      path: 'audit',
      name: 'OperationLog',
      component: '/system/audit',
      meta: {
        title: 'menus.system.audit',
        icon: 'ri:file-list-3-line',
        keepAlive: true,
        roles: ['R_SUPER'],
        authList: [{ title: '查看操作审计', authMark: 'system:audit:view' }]
      }
    }
  ]
}
