import { AppRouteRecord } from '@/types/router'

export const userCenterRoute: AppRouteRecord = {
  path: '/system/user-center',
  name: 'UserCenter',
  component: '/system/user-center',
  meta: {
    title: 'menus.system.userCenter',
    icon: 'ri:user-line',
    isHide: true,
    keepAlive: true,
    isHideTab: true
  }
}

export const systemRoutes: AppRouteRecord = {
  path: '/system',
  name: 'System',
  component: '/index/index',
  meta: {
    title: 'menus.system.title',
    icon: 'ri:user-3-line',
    roles: ['R_SUPER', 'R_ADMIN']
  },
  children: [
    {
      path: 'user',
      name: 'User',
      component: '/system/user',
      meta: {
        title: 'menus.system.user',
        icon: 'ri:user-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN'],
        authList: [
          { title: '查看用户', authMark: 'system:user:view' },
          { title: '创建用户', authMark: 'system:user:create' },
          { title: '修改用户', authMark: 'system:user:update' },
          { title: '禁用用户', authMark: 'system:user:disable' }
        ]
      }
    },
    {
      path: 'role',
      name: 'Role',
      component: '/system/role',
      meta: {
        title: 'menus.system.role',
        icon: 'ri:user-settings-line',
        keepAlive: true,
        roles: ['R_SUPER'],
        authList: [
          { title: '查看角色', authMark: 'system:role:view' },
          { title: '创建角色', authMark: 'system:role:create' },
          { title: '修改角色', authMark: 'system:role:update' },
          { title: '删除角色', authMark: 'system:role:delete' },
          { title: '分配权限', authMark: 'system:role:assign' }
        ]
      }
    },
    userCenterRoute,
    {
      path: 'menu',
      name: 'Menus',
      component: '/system/menu',
      meta: {
        title: 'menus.system.menu',
        icon: 'ri:menu-line',
        keepAlive: true,
        roles: ['R_SUPER'],
        authList: [
          { title: '查看菜单', authMark: 'system:menu:view' },
          { title: '创建菜单', authMark: 'system:menu:create' },
          { title: '修改菜单', authMark: 'system:menu:update' },
          { title: '删除菜单', authMark: 'system:menu:delete' }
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
      path: 'performance',
      name: 'SystemPerformance',
      component: '/system/performance',
      meta: {
        title: '性能监控',
        icon: 'ri:pulse-line',
        keepAlive: true,
        roles: ['R_SUPER'],
        authList: [{ title: '查看性能监控', authMark: 'system:performance:view' }]
      }
    },
    {
      path: 'notifications',
      name: 'AdminNoticePublisher',
      component: '/system/notifications',
      meta: {
        title: '发布管理通知',
        icon: 'ri:notification-3-line',
        keepAlive: true,
        roles: ['R_SUPER'],
        authList: [{ title: '发布管理通知', authMark: 'system:notification:publish' }]
      }
    }
  ]
}
