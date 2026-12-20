import { AppRouteRecord } from '@/types/router'

export const templateRoutes: AppRouteRecord = {
  path: '/template',
  name: 'Template',
  component: '/index/index',
  meta: {
    title: 'menus.template.title',
    icon: 'ri:apps-2-line'
  },
  children: [
    {
      path: 'console',
      name: 'Console',
      component: '/dashboard/console',
      meta: {
        title: 'menus.dashboard.console',
        icon: 'ri:home-smile-2-line',
        roles: ['R_SUPER', 'R_ADMIN'],
        keepAlive: false
      }
    },
    {
      path: 'analysis',
      name: 'Analysis',
      component: '/dashboard/analysis',
      meta: {
        title: 'menus.dashboard.analysis',
        icon: 'ri:align-item-bottom-line',
        roles: ['R_SUPER', 'R_ADMIN'],
        keepAlive: false
      }
    },
    {
      path: 'ecommerce',
      name: 'Ecommerce',
      component: '/dashboard/ecommerce',
      meta: {
        title: 'menus.dashboard.ecommerce',
        icon: 'ri:bar-chart-box-line',
        roles: ['R_SUPER', 'R_ADMIN'],
        keepAlive: false
      }
    },
    {
      path: 'cards',
      name: 'Cards',
      component: '/template/cards',
      meta: {
        title: 'menus.template.cards',
        icon: 'ri:wallet-line',
        keepAlive: false
      }
    },
    {
      path: 'banners',
      name: 'Banners',
      component: '/template/banners',
      meta: {
        title: 'menus.template.banners',
        icon: 'ri:rectangle-line',
        keepAlive: false
      }
    },
    {
      path: 'charts',
      name: 'Charts',
      component: '/template/charts',
      meta: {
        title: 'menus.template.charts',
        icon: 'ri:bar-chart-box-line',
        keepAlive: false
      }
    },
    {
      path: 'map',
      name: 'Map',
      component: '/template/map',
      meta: {
        title: 'menus.template.map',
        icon: 'ri:map-pin-line',
        keepAlive: true
      }
    },
    {
      path: 'chat',
      name: 'Chat',
      component: '/template/chat',
      meta: {
        title: 'menus.template.chat',
        icon: 'ri:message-3-line',
        keepAlive: true
      }
    },
    {
      path: 'calendar',
      name: 'Calendar',
      component: '/template/calendar',
      meta: {
        title: 'menus.template.calendar',
        icon: 'ri:calendar-2-line',
        keepAlive: true
      }
    },
    {
      path: 'pricing',
      name: 'Pricing',
      component: '/template/pricing',
      meta: {
        title: 'menus.template.pricing',
        icon: 'ri:money-cny-box-line',
        keepAlive: true,
        isFullPage: true
      }
    }
  ]
}
