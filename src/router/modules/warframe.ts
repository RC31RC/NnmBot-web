import { AppRouteRecord } from '@/types/router'

export const warframeRoutes: AppRouteRecord = {
  path: '/warframe',
  name: 'Warframe',
  component: '/index/index',
  meta: {
    title: 'menus.warframe.title',
    icon: 'nnm:warframe-lotus',
    roles: ['R_SUPER', 'R_ADMIN']
  },
  children: [
    {
      path: 'world-state',
      name: 'WarframeWorldState',
      component: '/warframe/world-state',
      meta: {
        title: 'menus.warframe.worldState',
        icon: 'ri:earth-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'data',
      name: 'WarframeData',
      component: '/warframe/data',
      meta: {
        title: 'menus.warframe.data',
        icon: 'ri:database-2-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'community',
      name: 'WarframeCommunityData',
      component: '/warframe/community-datasets',
      meta: {
        title: 'menus.warframe.community',
        icon: 'ri:git-branch-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'forum',
      name: 'WarframeForum',
      component: '/warframe/forum',
      meta: {
        title: 'menus.warframe.forum',
        icon: 'ri:book-open-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'forum/manage-detail/:id',
      name: 'WarframeForumManageDetail',
      component: '/warframe/forum/detail',
      meta: {
        title: 'menus.warframe.forumDetail',
        isHide: true,
        keepAlive: false,
        activePath: '/warframe/forum',
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'forum/publish',
      name: 'WarframeForumPublish',
      component: '/warframe/forum/publish',
      meta: {
        title: 'menus.warframe.forumPublish',
        isHide: true,
        keepAlive: false,
        activePath: '/warframe/forum',
        roles: ['R_SUPER', 'R_ADMIN']
      }
    }
  ]
}
