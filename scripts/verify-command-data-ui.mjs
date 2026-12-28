// 独立浏览器上下文和模拟 API，不读取真实账号，也不修改开发数据库。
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
const labelMap = JSON.parse(
  fs.readFileSync(
    '../NnmBot/nnm-warframe/src/main/resources/warframe/official-form-labels.json',
    'utf8'
  )
).WEAPON
const field = (key, kind = 'text', extra = {}) => ({
  key,
  kind,
  label: labelMap[key],
  fields: [],
  ...extra
})
const schema = [
  field('nameEn'),
  field('descriptionZh'),
  field('behaviours', 'array', {
    item: {
      key: 'item',
      label: '行为配置',
      kind: 'object',
      fields: [
        {
          key: 'burst__count',
          label: labelMap['behaviours/*/burst__count'],
          kind: 'number',
          fields: []
        }
      ]
    }
  })
]
const attributes = {
  nameEn: 'Form fixture',
  descriptionZh: null,
  behaviours: [{ burst__count: 2 }, { burst__count: 4 }]
}
const official = {
  id: 90001,
  domain: 'WEAPON',
  domainCode: 'WEAPON',
  bkey: 'fixture-only',
  officialName: 'Form fixture',
  localizedName: '表单验证资料',
  maintenanceType: 'OFFICIAL',
  attributes,
  enabled: true,
  productPath: 'equipment/weapons.json.gz'
}
const commands = Array.from({ length: 48 }, (_, i) => ({
  id: i + 1,
  code: `fixture-${i}`,
  name: `测试命令 ${i}`,
  gameCode: 'warframe',
  enabled: true,
  matchType: i === 0 ? 'EXACT' : 'PREFIX',
  leadingArgumentsEnabled: i === 1,
  isNew: false,
  description: '用于验证卡片滚动的模拟命令',
  preferredTrigger: null,
  triggers:
    i === 0
      ? ['入口甲', '入口乙', 'fixture-0', '测试命令 0'].map((name) => ({
          name,
          boundaryPolicy: 'WHITESPACE_REQUIRED'
        }))
      : [],
  cooldownSeconds: 0,
  mentionInvoker: false,
  permissionOverride: '',
  systemRoles: [],
  memberRecordRequired: false,
  templateScenes: []
}))
const menus = [
  {
    name: 'BotFixture',
    path: '/commands',
    component: '/index/index',
    meta: { title: '机器人' },
    children: [
      {
        name: 'BotWarframeCommands',
        path: 'warframe',
        component: '/bot/command',
        meta: { title: 'Warframe 命令' }
      }
    ]
  },
  {
    name: 'DataFixture',
    path: '/warframe',
    component: '/index/index',
    meta: { title: '游戏资料' },
    children: [
      {
        name: 'OfficialFixture',
        path: 'data',
        component: '/warframe/data',
        meta: { title: '官方数据' }
      }
    ]
  }
]
const settleLayout = async (page) => {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animation) =>
          animation.playState !== 'running' ||
          !Number.isFinite(animation.effect?.getComputedTiming().iterations ?? 1)
      )
  )
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  )
}
const checkDialogLayout = async (page, dialog) => {
  await settleLayout(page)
  const dimensions = await dialog.evaluate((el) => {
    const rect = el.getBoundingClientRect()
    const body = el.querySelector('.el-dialog__body')
    const footer = el.querySelector('.el-dialog__footer').getBoundingClientRect()
    return {
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
      footerBottom: footer.bottom,
      width: innerWidth,
      height: innerHeight,
      documentWidth: document.documentElement.scrollWidth,
      client: body.clientHeight,
      scroll: body.scrollHeight,
      overflow: getComputedStyle(body).overflowY
    }
  })
  assert.ok(
    dimensions.left >= 0 && dimensions.right <= dimensions.width,
    JSON.stringify(dimensions)
  )
  assert.ok(
    dimensions.top >= 0 && dimensions.bottom <= dimensions.height,
    JSON.stringify(dimensions)
  )
  assert.ok(dimensions.footerBottom <= dimensions.height, JSON.stringify(dimensions))
  assert.ok(dimensions.documentWidth <= dimensions.width, JSON.stringify(dimensions))
  assert.ok(
    dimensions.scroll > dimensions.client && dimensions.client > 0,
    JSON.stringify(dimensions)
  )
  assert.equal(dimensions.overflow, 'auto')
  await dialog.locator('.el-dialog__body').evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  const save = dialog.getByRole('button', { name: '保存完整资料' })
  assert.ok(await save.isVisible())
  await save.click({ trial: true })
  await dialog.locator('.el-dialog__body').evaluate((el) => {
    el.scrollTop = 0
  })
}
const buttons = [
  'bot:command:view',
  'bot:command:update',
  'warframe:game:view',
  'warframe:game:update'
]
let savedCommand,
  savedRecord,
  savedId,
  badLabels = false
const errors = []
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
      localStorage.setItem(`sys-v${version}-setting`, JSON.stringify({ mobileTableCardMode: true }))
    },
    { version, buttons }
  )
  await context.route('**/api/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      p = url.pathname.replace('/api/admin', '')
    if (!url.pathname.startsWith('/api/')) return route.continue()
    let data = []
    if (p === '/me') data = { userId: 90001, userName: 'fixture', roles: ['R_SUPER'], buttons }
    else if (p === '/menus/query') data = menus
    else if (p === '/bot-commands/query') data = commands
    else if (/\/bot-commands\/fixture-\d+\/update$/.test(p)) {
      savedCommand = req.postDataJSON()
      Object.assign(
        commands.find((command) => command.code === p.split('/')[2]),
        savedCommand
      )
      data = null
    } else if (/\/cost\/query$/.test(p))
      data = { costPoints: 0, enabled: false, rewardPoints: 0, rewardEnabled: false }
    else if (p === '/roles/query') data = { records: [], current: 1, size: 100, total: 0 }
    else if (p === '/warframe/official/records/query')
      data = { records: [official], current: 1, size: 20, total: 1 }
    else if (p.includes('/form-schema/'))
      data = badLabels ? [{ key: 'nameEn', label: 'nameEn', kind: 'text', fields: [] }] : schema
    else if (p.endsWith('/90001/detail')) data = official
    else if (/^\/warframe\/official\/records(?:\/\d+)?$/.test(p)) {
      savedRecord = req.postDataJSON()
      savedId = p.split('/').at(-1)
      data = 90002
    } else if (p.endsWith('/refresh/conflicts')) data = { tasks: [], previews: [] }
    await route.fulfill({ json: { code: 200, message: 'ok', data } })
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base + '/#/commands/warframe')
  await page.getByRole('heading', { name: 'Warframe 命令', exact: true }).waitFor()
  await page.addStyleTag({
    content:
      '* { transition: none !important; animation: none !important; scroll-behavior: auto !important; }'
  })
  await page.locator('.command-card').last().waitFor({ state: 'attached' })
  assert.equal(await page.getByText('关联命令', { exact: true }).count(), 0)
  const checkScroll = async () => {
    await settleLayout(page)
    const sizes = await page.locator('.command-card-list').evaluate((el) => ({
      client: el.clientHeight,
      scroll: el.scrollHeight,
      overflow: getComputedStyle(el).overflowY
    }))
    assert.ok(sizes.client > 0 && sizes.scroll > sizes.client, JSON.stringify(sizes))
    assert.equal(sizes.overflow, 'auto')
    await page.locator('.command-card').last().scrollIntoViewIfNeeded()
    const card = await page.locator('.command-card').last().boundingBox(),
      panel = await page.locator('.command-panel').boundingBox()
    assert.ok(card.y + card.height <= panel.y + panel.height + 2)
    const viewport = page.viewportSize()
    assert.ok(panel.y >= 0 && panel.y + panel.height <= viewport.height + 2)
    assert.ok(panel.x >= 0 && panel.x + panel.width <= viewport.width + 2)
  }
  await checkScroll()
  await page.screenshot({
    path: '/tmp/nnm-command-scroll-desktop.png',
    fullPage: false,
    animations: 'disabled'
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.command-card-list').waitFor()
  await checkScroll()
  await page.screenshot({
    path: '/tmp/nnm-command-scroll-mobile.png',
    fullPage: false,
    animations: 'disabled'
  })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.locator('.command-card').first().getByRole('button', { name: '编辑' }).click()
  const dialog = page.getByRole('dialog', { name: '编辑命令' })
  await dialog.waitFor()
  assert.equal(await dialog.getByText('交互动作', { exact: true }).count(), 0)
  assert.equal(await dialog.getByText('平台与会话覆盖', { exact: true }).count(), 0)
  const leading = dialog.getByRole('switch', { name: '允许前置参数' })
  const leadingSwitch = dialog
    .locator('.el-switch')
    .filter({ has: page.getByRole('switch', { name: '允许前置参数' }) })
  const preferred = dialog.getByRole('radiogroup', { name: '首选触发词' })
  assert.equal(await preferred.getByRole('radio').count(), 4)
  assert.equal(await preferred.getByRole('radio', { name: /编码/ }).count(), 0)
  assert.equal(await preferred.getByRole('radio', { name: 'fixture-0' }).count(), 1)
  assert.equal(await preferred.getByRole('radio', { name: /名称 · 测试命令 0/ }).isChecked(), true)
  await preferred.getByText('入口乙', { exact: true }).click()
  await dialog.getByRole('button', { name: '删除触发词' }).first().click()
  await dialog.locator('.trigger-editor__row input').first().fill('新入口')
  assert.equal(await preferred.getByRole('radio', { name: '新入口' }).isChecked(), true)
  assert.equal(await leading.isChecked(), false)
  await leadingSwitch.click()
  await dialog.getByRole('button', { name: /保存/ }).click()
  await dialog.waitFor({ state: 'hidden' })
  assert.ok(savedCommand)
  assert.equal(savedCommand.leadingArgumentsEnabled, true)
  assert.equal(savedCommand.preferredTrigger, '新入口')
  const firstCard = page.locator('.command-card').first()
  const flag = firstCard
    .locator('.el-switch')
    .filter({ has: page.getByRole('switch', { name: '启用命令' }) })
  await flag.click()
  await page.waitForFunction(
    () => document.querySelector('.command-card .el-switch input')?.checked === false
  )
  assert.equal(savedCommand.preferredTrigger, '新入口')
  assert.equal(savedCommand.enabled, false)
  await firstCard.getByRole('button', { name: '编辑' }).click()
  await dialog.waitFor()
  assert.equal(await preferred.getByRole('radio', { name: '新入口' }).isChecked(), true)
  await dialog.getByRole('button', { name: '删除触发词' }).first().click()
  assert.equal(await preferred.getByRole('radio', { name: /名称 · 测试命令 0/ }).isChecked(), true)
  await dialog.getByRole('button', { name: /保存/ }).click()
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(savedCommand.preferredTrigger, null)
  await page.locator('.command-card').nth(1).getByRole('button', { name: '编辑' }).click()
  await dialog.waitFor()
  await preferred.getByText(/名称 · 测试命令 1/).click()
  assert.equal(await leading.isChecked(), true)
  await leadingSwitch.click()
  await dialog.getByRole('button', { name: /保存/ }).click()
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(savedCommand.leadingArgumentsEnabled, false)
  assert.equal(savedCommand.preferredTrigger, null)
  assert.ok(!('presentation' in savedCommand))
  await page.goto(base + '/#/warframe/data')
  await page.getByRole('heading', { name: '官方数据' }).waitFor()
  await page.getByRole('button', { name: '新增自维护资料' }).click()
  const form = page.getByRole('dialog', { name: '新增自维护资料' })
  await form.locator('.art-form-field').first().waitFor()
  assert.equal(await form.getByText(/bkey/).count(), 0)
  for (const label of await form.locator('.art-form-field__label > span').allTextContents())
    assert.match(label, /[\u4e00-\u9fff]/)
  await form
    .locator('.art-form-field')
    .filter({ hasText: '英文名称' })
    .locator('input')
    .fill('Created fixture')
  await form.getByRole('button', { name: '保存完整资料' }).click()
  await form.waitFor({ state: 'hidden' })
  assert.equal(savedRecord.data.nameEn, 'Created fixture')
  assert.ok(!('bkey' in savedRecord))
  assert.ok(!('id' in savedRecord))
  // 从详情进入官方资料编辑，验证重复对象、null 和覆盖确认都不会丢失。
  await page
    .locator('.warframe-card-grid')
    .getByRole('button', { name: /原始|详情|查看/ })
    .first()
    .click()
  await page.getByRole('dialog').getByRole('button', { name: '编辑完整资料', exact: true }).click()
  const full = page.getByRole('dialog', { name: '编辑完整资料', exact: true })
  await full.locator('.official-field__index').first().waitFor()
  assert.equal(await full.locator('.official-field__index').count(), 2)
  await full.getByText('明确的 null', { exact: true }).waitFor()
  const alignment = await full.locator('.art-form-field__label').evaluateAll((labels) =>
    labels.map((label) => {
      const text = label.querySelector('span').getBoundingClientRect()
      const hint = label.querySelector('small').getBoundingClientRect()
      return Math.abs(text.y + text.height / 2 - hint.y - hint.height / 2)
    })
  )
  assert.ok(
    alignment.every((distance) => distance <= 1),
    JSON.stringify(alignment)
  )
  await checkDialogLayout(page, full)
  await page.screenshot({
    path: '/tmp/nnm-official-form-desktop.png',
    fullPage: false,
    animations: 'disabled'
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await checkDialogLayout(page, full)
  await page.screenshot({
    path: '/tmp/nnm-official-form-mobile.png',
    fullPage: false,
    animations: 'disabled'
  })
  await page.setViewportSize({ width: 390, height: 667 })
  await checkDialogLayout(page, full)
  await page.screenshot({
    path: '/tmp/nnm-official-form-mobile-short.png',
    fullPage: false,
    animations: 'disabled'
  })
  await full.getByRole('button', { name: '保存完整资料' }).click()
  await page
    .getByRole('dialog', { name: '确认自维护覆盖' })
    .getByRole('button', { name: '确定' })
    .click()
  await full.waitFor({ state: 'hidden' })
  assert.deepEqual(savedRecord.data, attributes)
  assert.equal(savedRecord.confirmed, true)
  assert.equal(savedId, '90001')
  badLabels = true
  await page.getByRole('button', { name: '新增自维护资料' }).click()
  await page.getByText('分类字段缺少中文释义，请更新并重启后端后重试', { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'PASS preferred command trigger, retired menu absent, automatic command presentation, desktop/mobile card scrolling, Chinese form labels and aligned JSON hints, bounded dialogs with visible save actions, server-assigned identity, nested/null round-trip and official override confirmation'
  )
} catch (error) {
  for (const page of browser.contexts().flatMap((c) => c.pages())) {
    console.error((await page.locator('body').innerText()).slice(-3000))
    await page.screenshot({
      path: '/tmp/nnm-command-data-debug.png',
      fullPage: false,
      animations: 'disabled'
    })
  }
  throw error
} finally {
  await browser.close()
}
