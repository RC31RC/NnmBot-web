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
        title: '性能监控',
        icon: 'ri:pulse-line',
        keepAlive: true,
        fixedTab: true,
        roles: ['R_SUPER'],
        authList: [{ title: '查看性能监控', authMark: 'system:performance:view' }]
      }
    }
  ]
}
