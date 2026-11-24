import { AppRouteRecord } from '@/types/router'

export const externalAppRoutes: AppRouteRecord[] = [
  {
    path: '/outside/iframe/snowluma',
    name: 'SnowLumaConsole',
    component: '',
    meta: {
      title: 'SnowLuma',
      icon: 'ri:snowflake-line',
      keepAlive: false,
      link: 'http://123.206.232.72:5099/',
      isIframe: true,
      roles: ['R_SUPER', 'R_ADMIN']
    }
  },
  {
    path: '/outside/iframe/qq-web-login',
    name: 'QqWebLogin',
    component: '',
    meta: {
      title: 'QQ 网页登录',
      icon: 'ri:qq-line',
      keepAlive: false,
      link: 'http://123.206.232.72:6081/',
      isIframe: true,
      roles: ['R_SUPER', 'R_ADMIN']
    }
  }
]
