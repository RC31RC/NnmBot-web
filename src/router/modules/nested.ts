import type { AppRouteRecord } from '@/types/router'

export const nestedMenuRoutes: AppRouteRecord = {
  path: '/system/nested',
  name: 'Nested',
  component: '/index/index',
  meta: {
    title: 'menus.system.nested',
    icon: 'ri:menu-unfold-3-line',
    keepAlive: true,
    roles: ['R_SUPER', 'R_ADMIN']
  },
  children: [
    {
      path: 'menu1',
      name: 'NestedMenu1',
      component: '/system/nested/menu1',
      meta: {
        title: 'menus.system.menu1',
        icon: 'ri:align-justify',
        keepAlive: true
      }
    },
    {
      path: 'menu2',
      name: 'NestedMenu2',
      component: '',
      meta: {
        title: 'menus.system.menu2',
        icon: 'ri:align-justify',
        keepAlive: true
      },
      children: [
        {
          path: 'menu2-1',
          name: 'NestedMenu2-1',
          component: '/system/nested/menu2',
          meta: {
            title: 'menus.system.menu21',
            icon: 'ri:align-justify',
            keepAlive: true
          }
        }
      ]
    },
    {
      path: 'menu3',
      name: 'NestedMenu3',
      component: '',
      meta: {
        title: 'menus.system.menu3',
        icon: 'ri:align-justify',
        keepAlive: true
      },
      children: [
        {
          path: 'menu3-1',
          name: 'NestedMenu3-1',
          component: '/system/nested/menu3',
          meta: {
            title: 'menus.system.menu31',
            keepAlive: true
          }
        },
        {
          path: 'menu3-2',
          name: 'NestedMenu3-2',
          component: '',
          meta: {
            title: 'menus.system.menu32',
            keepAlive: true
          },
          children: [
            {
              path: 'menu3-2-1',
              name: 'NestedMenu3-2-1',
              component: '/system/nested/menu3/menu3-2',
              meta: {
                title: 'menus.system.menu321',
                keepAlive: true
              }
            }
          ]
        }
      ]
    }
  ]
}
