// 使用隔离浏览器和模拟 API 验证官方资料展示，不访问账号或修改开发数据库。
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const moduleRoot = process.env.PLAYWRIGHT_MODULE || '/tmp/nnm-ui-check/node_modules/playwright'
const { chromium } = await import(pathToFileURL(path.join(moduleRoot, 'index.mjs')).href)
const base = process.env.NNM_UI_URL || 'http://127.0.0.1:3006'
assert.match(base, /^http:\/\/(127\.0\.0\.1|localhost)(:[0-9]+)?$/)
const version = fs
  .readFileSync('.env', 'utf8')
  .match(/VITE_VERSION\s*=\s*([^\s]+)/)[1]
  .replace(/['"]/g, '')
const buttons = [
  'warframe:game:view',
  'warframe:game:update',
  'warframe:community:view',
  'warframe:community:update'
]
const errors = []
const queries = []
const fixture = (domain, attributes, extra = {}) => ({
  id: 90001,
  domain,
  domainCode: domain,
  bkey: 'fixture',
  productPath: 'fixture.json.gz',
  maintenanceType: 'OFFICIAL',
  enabled: true,
  localizedName: '展示验证资料',
  officialName: 'Display fixture',
  attributes,
  ...extra
})
const records = {
  WEAPON: [
    fixture('WEAPON', { totalDamage: 0, criticalChance: null, procChance: 0, masteryReq: 0 })
  ],
  ARCANE: [
    fixture('ARCANE', {
      rarity: 'RARE',
      fusionLimit: 5,
      distillPointValue: 21,
      ranks: Array(6).fill({})
    })
  ],
  RELIC: [
    fixture('RELIC', {
      tier: 'Lith',
      relicCode: 'A1',
      states: { Intact: [], Exceptional: [], Flawless: [], Radiant: [] },
      locations: []
    })
  ],
  BOUNTY: [
    fixture(
      'BOUNTY',
      { stageReferences: ['stage'] },
      { bkey: 'definitions/test', localizedName: '赏金定义样本' }
    ),
    fixture(
      'BOUNTY',
      { poolKey: 'pool', stages: [] },
      { id: 90002, bkey: 'rewardPools/pool', localizedName: '奖励池样本' }
    )
  ],
  MARKET_ITEM: [
    fixture(
      'MARKET_ITEM',
      { slug: 'melee_riven_mod_veiled' },
      {
        bkey: 'melee_riven_mod_veiled',
        localizedName: '近战裂罅 Mod',
        officialName: 'Melee Riven Mod (Veiled)'
      }
    )
  ]
}
const menus = [
  {
    name: 'WarframeFixture',
    path: '/warframe',
    component: '/index/index',
    meta: { title: '游戏资料' },
    children: [
      {
        name: 'WorldFixture',
        path: 'world-state',
        component: '/warframe/world-state',
        meta: { title: '动态数据' }
      },
      {
        name: 'CommunityFixture',
        path: 'community',
        component: '/warframe/community-datasets',
        meta: { title: '社区数据' }
      },
      {
        name: 'OfficialFixture',
        path: 'data',
        component: '/warframe/data',
        meta: { title: '官方数据' }
      }
    ]
  }
]
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
})
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  await context.addInitScript(
    ({ version, buttons }) => {
      const user = {
        isLogin: true,
        sessionId: 'mock-session',
        tokenRenewAt: Date.now() + 3600000,
        accessToken: 'mock-only',
        info: { userId: 90001, userName: 'fixture', roles: ['R_SUPER'], buttons }
      }
      localStorage.setItem(`sys-v${version}-user`, JSON.stringify(user))
      localStorage.setItem('user', JSON.stringify(user))
      localStorage.setItem('sys-version', version)
    },
    { version, buttons }
  )
  await context.route('**/api/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (!url.pathname.startsWith('/api/')) return route.continue()
    const endpoint = url.pathname.replace('/api/admin', '')
    let data = []
    if (endpoint === '/me')
      data = { userId: 90001, userName: 'fixture', roles: ['R_SUPER'], buttons }
    else if (endpoint === '/menus/query') data = menus
    else if (endpoint === '/warframe/world-state/query') data = { available: false, sections: [] }
    else if (endpoint === '/warframe/community/circuit-rotation') {
      data = ['NORMAL', 'HARD'].map((track, i) => ({
        track,
        weekNumber: i + 1,
        current: true,
        choices: [{ key: track, name: i ? '灵化测试奖励' : '普通测试战甲' }]
      }))
    } else if (endpoint === '/warframe/community/datasets')
      data = [
        {
          code: 'alias',
          label: '物品别名',
          editable: true,
          recordCount: 0,
          mappingScopes: [],
          targetDomains: [
            { code: 'MARKET_ITEM', label: 'WM 市场商品' },
            { code: 'WEAPON', label: '武器' }
          ]
        },
        {
          code: 'reference_mapping',
          label: '解析映射',
          editable: true,
          recordCount: 0,
          targetDomains: [],
          mappingScopes: [
            {
              code: 'bounty-pool',
              label: '赏金奖励池',
              category: '官方关联',
              sourceHint: '集团代码',
              targetHint: '奖励池',
              multiple: false,
              sources: ['Syndicate'],
              targetDomains: [{ code: 'BOUNTY', label: '赏金' }]
            }
          ]
        }
      ]
    else if (
      endpoint === '/warframe/community/alias/query' ||
      endpoint === '/warframe/community/reference_mapping/query'
    )
      data = { records: [], current: 1, total: 0, size: 20 }
    else if (
      endpoint === '/warframe/community/targets/query' ||
      endpoint === '/warframe/official/records/query'
    ) {
      const query = request.postDataJSON()
      queries.push(query)
      const rows = (records[query.domain] || []).filter(
        (row) => !query.group || row.bkey.startsWith(`${query.group}/`)
      )
      data = {
        records: rows.map((row) => ({
          ...row,
          marketSlugs: query.domain === 'WEAPON' ? ['example_prime_set'] : []
        })),
        current: query.current,
        size: query.size,
        total: rows.length
      }
    } else if (endpoint.includes('/records/overview/')) {
      data = {
        domain: endpoint.split('/').at(-1),
        productPath: 'fixture.json.gz',
        sourceRef: 'fixture-tag',
        buildId: 'fixture-build',
        adoptedSha256: 'abc',
        officialCount: 2,
        selfMaintainedCount: 1,
        metadata: { quality__relicCount: 2 }
      }
    } else if (endpoint.includes('/form-schema/')) {
      data = [{ key: 'quality__relicCount', label: '遗物数量', kind: 'number', fields: [] }]
    }
    await route.fulfill({ json: { code: 200, message: 'ok', data } })
  })
  const page = await context.newPage()
  page.on('console', (message) => {
    if (message.type() === 'error') console.error('BROWSER', message.text())
  })
  page.on('pageerror', (error) => {
    errors.push(error.message)
    console.error(error.stack)
  })
  await page.goto(base + '/#/warframe/community')
  await page.locator('.community-data-panel').waitFor({ timeout: 12000 })
  assert.equal(await page.locator('.community-data-page').getByRole('tablist').count(), 0)
  await page.getByText('新增资料', { exact: true }).click({ timeout: 12000 })
  const editor = page.getByRole('dialog')
  await editor.locator('.el-select').last().click()
  await editor.locator('.el-select input').last().fill('近战')
  await page
    .getByRole('option')
    .filter({ hasText: 'melee_riven_mod_veiled' })
    .click({ timeout: 8000 })
  await editor.getByText('melee_riven_mod_veiled', { exact: true }).waitFor({ timeout: 5000 })
  await editor.locator('.el-select').first().click()
  await page.getByRole('option', { name: '武器', exact: true }).click()
  assert.equal(await editor.getByText('melee_riven_mod_veiled', { exact: true }).count(), 0)
  await editor.locator('.el-select').last().click()
  await page
    .getByRole('option')
    .filter({ hasText: 'WM example_prime_set' })
    .click({ timeout: 5000 })
  await editor.getByText('取消', { exact: true }).click()
  await page.locator('.community-data-panel .el-select').first().click()
  await page.getByRole('option', { name: '解析映射 (0)' }).click({ timeout: 5000 })
  await page.getByText('新增资料', { exact: true }).click()
  await editor.locator('.el-select').first().click()
  await page.getByRole('option', { name: '赏金奖励池' }).click({ timeout: 5000 })
  await editor.locator('.el-select').last().click()
  await page.getByRole('option').filter({ hasText: 'rewardPools/pool' }).click({ timeout: 5000 })
  await editor.getByText('rewardPools/pool', { exact: true }).waitFor({ timeout: 5000 })
  assert.ok(queries.some((query) => query.domain === 'BOUNTY' && query.group === 'rewardPools'))
  await editor.getByText('取消', { exact: true }).click()
  assert.equal(await page.getByRole('button', { name: '维护物品昵称' }).count(), 0)
  await page.goto(base + '/#/warframe/world-state')
  await page.getByRole('tab', { name: '回廊轮换', exact: true }).click({ timeout: 12000 })
  await page.getByText('普通测试战甲', { exact: true }).waitFor({ timeout: 5000 })
  await page.getByRole('tab', { name: '钢铁之路 · 灵化适配器' }).click()
  await page.getByText('灵化测试奖励', { exact: true }).waitFor({ timeout: 5000 })
  await page.getByRole('tab', { name: '世界状态', exact: true }).click()
  await page.goto(base + '/#/warframe/data')
  const cards = page.locator('.warframe-card-grid')
  await cards.getByText('展示验证资料', { exact: true }).waitFor()
  assert.equal(await cards.getByText('父级名称', { exact: true }).count(), 0)
  assert.equal(await cards.getByText('记录类型', { exact: true }).count(), 0)
  assert.equal(await cards.getByText('0%', { exact: true }).count(), 1)
  // 在点击前订阅请求，避免极快的模拟响应先于等待器完成。
  const domain = async (label, code) => {
    await page.locator('.official-domain-select').click()
    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith('/records/query') &&
          response.request().postDataJSON()?.domain === code
      ),
      page.getByRole('option', { name: label, exact: true }).click()
    ])
  }
  await domain('奥术', 'ARCANE')
  await cards.getByText('6 档', { exact: true }).waitFor()
  assert.equal(await cards.getByText('遗物奖励', { exact: true }).count(), 0)
  await domain('遗物', 'RELIC')
  await cards.getByText('4 种', { exact: true }).waitFor()
  assert.equal(await cards.getByText(/Intact/).count(), 0)
  await page.getByRole('button', { name: '表格视图', exact: true }).click()
  await page.locator('.el-table').waitFor()
  assert.equal(await page.locator('.el-table__header-wrapper th').first().innerText(), '名称')
  await page.getByRole('button', { name: '数据集概览', exact: true }).click()
  const overview = page.getByRole('dialog', { name: '遗物 · 数据集概览', exact: true })
  await overview.getByText('fixture-tag', { exact: true }).waitFor()
  await overview.getByText('文件级信息与质量统计', { exact: true }).click()
  await overview.getByText('遗物数量', { exact: true }).waitFor()
  await overview.getByRole('button', { name: '关闭', exact: true }).click()
  await domain('赏金定义与奖励池', 'BOUNTY')
  await cards.getByText('奖励池样本', { exact: true }).waitFor()
  const group = page.locator('.el-form-item').filter({ hasText: '业务分组' }).locator('.el-select')
  await group.click()
  const combo = group.getByRole('combobox')
  await combo.press('ArrowDown')
  await combo.press('ArrowDown')
  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith('/records/query') &&
        response.request().postDataJSON()?.group === 'rewardPools'
    ),
    combo.press('Enter')
  ])
  await cards.getByText('0 项', { exact: true }).waitFor()
  assert.equal(await cards.getByText('赏金定义样本', { exact: true }).count(), 0)
  await domain('市场商品', 'MARKET_ITEM')
  await page.getByRole('button', { name: '表格视图', exact: true }).click()
  await page.locator('.el-table').getByText('近战裂罅 Mod', { exact: true }).waitFor()
  assert.equal(
    await page
      .getByRole('button', { name: '表格视图', exact: true })
      .getAttribute('class')
      .then((value) => value.includes('is-active')),
    true
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: '卡片视图', exact: true }).click()
  await cards.getByText('近战裂罅 Mod', { exact: true }).waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  await page.screenshot({ path: '/tmp/nnm-official-display-mobile.png', animations: 'disabled' })
  assert.deepEqual(errors, [])
  assert.ok(queries.some((query) => query.domain === 'BOUNTY' && query.group === 'rewardPools'))
  console.log(
    'PASS dynamic circuit rotation, community market and bounty target selectors, official fields, refinement counts, arcane ranks, name-first tables, metadata overview, group pagination, market names, desktop/mobile views'
  )
} catch (error) {
  for (const page of browser.contexts().flatMap((context) => context.pages())) {
    console.error(error.stack)
    console.error(
      'URL',
      page.url(),
      'ERRORS',
      errors,
      (await page.locator('body').innerText()).slice(-2500)
    )
    await page.screenshot({ path: '/tmp/nnm-official-display-debug.png', animations: 'disabled' })
  }
  throw error
} finally {
  await browser.close()
}
