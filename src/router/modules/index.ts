import { AppRouteRecord } from '@/types/router'
import { dashboardRoutes } from './dashboard'
import { templateRoutes } from './template'
import { widgetsRoutes } from './widgets'
import { examplesRoutes } from './examples'
import { systemRoutes } from './system'
import { articleRoutes } from './article'
import { resultRoutes } from './result'
import { exceptionRoutes } from './exception'
import { safeguardRoutes } from './safeguard'
import { nestedMenuRoutes } from './nested'
import { helpRoutes } from './help'
import { botRoutes } from './bot'
import { warframeRoutes } from './warframe'
import { externalAppRoutes } from './external-apps'

/**
 * 导出所有模块化路由
 */
export const routeModules: AppRouteRecord[] = [
  dashboardRoutes,
  systemRoutes,
  ...externalAppRoutes,
  botRoutes,
  warframeRoutes,
  templateRoutes,
  widgetsRoutes,
  examplesRoutes,
  articleRoutes,
  resultRoutes,
  exceptionRoutes,
  safeguardRoutes,
  nestedMenuRoutes,
  ...helpRoutes
]
