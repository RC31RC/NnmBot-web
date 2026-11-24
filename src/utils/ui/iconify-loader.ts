/**
 * 离线图标加载器
 *
 * 用于在内网环境下支持 Iconify 图标的离线加载。
 * 通过预加载图标集数据，避免运行时从 CDN 获取图标。
 *
 * 使用方式：
 * 1. 安装所需图标集：pnpm add -D @iconify-json/[icon-set-name]
 * 2. 在此文件中导入并注册图标集
 * 3. 在组件中使用：<ArtSvgIcon icon="ri:home-line" />
 *
 * @module utils/ui/iconify-loader
 * @author Art Design Pro Team
 */

import { addCollection } from '@iconify/vue'

// 根据参考项目的 Lotus 轮廓重新绘制，线宽适配菜单中的小尺寸。
const lotus = `<g fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
  <path d="M5.5 17.7c-4.4.2-4.2-3.3-3.1-6.5.5-1.4.8-2.7.4-4.2 1.9.8 3.7-.1 5.2-1.3L12 2.5l4 3.2c1.5 1.2 3.3 2.1 5.2 1.3-.4 1.5-.1 2.8.4 4.2 1.1 3.2 1.3 6.7-3.1 6.5"/>
  <path d="M7.5 16.1c-1.7-2.3-.6-4.3 1.3-5.8L12 7.6l3.2 2.7c1.9 1.5 3 3.5 1.3 5.8m-6.9 1.3c-1-1.5-.2-2.6 1-3.6l1.4-1.2 1.4 1.2c1.2 1 2 2.1 1 3.6M8 19.5l4 2 4-2"/>
</g>`

addCollection({
  prefix: 'nnm',
  width: 24,
  height: 24,
  icons: {
    'warframe-lotus': { body: lotus },
    'warframe-command': {
      body: `<g transform="translate(0.5 0.3) scale(0.8)">${lotus}</g>
      <path d="m15.5 18.3 2.2 2-2.2 2m4.7 0h2.5" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>`
    }
  }
})

// import { addCollection } from '@iconify/vue'

// // 导入离线图标数据

// // 系统必要图标库
// import riIcons from '@iconify-json/ri/icons.json'

// // 演示图标库（可选，生产环境可移除）
// import svgSpinners from '@iconify-json/svg-spinners/icons.json'
// import lineMd from '@iconify-json/line-md/icons.json'

// // 注册离线图标集

// addCollection(riIcons)
// addCollection(svgSpinners)
// addCollection(lineMd)
