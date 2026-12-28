// Mock APIs only. A fresh browser context never uses local accounts or sends real messages.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE
    ? pathToFileURL(path.join(process.env.PLAYWRIGHT_MODULE, 'index.mjs')).href
    : 'playwright'
)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const baseUrl = process.env.NNM_UI_URL || 'http://127.0.0.1:3006'
assert.match(baseUrl, /^http:\/\/(127\.0\.0\.1|localhost)(:[0-9]+)?$/)
const screenshots = process.env.NNM_UI_SCREENSHOTS || '/tmp'
const version = fs
  .readFileSync(path.join(root, '.env'), 'utf8')
  .match(/VITE_VERSION\s*=\s*([^\s]+)/)[1]
  .replace(/['"]/g, '')
const buttons = [
  'bot:group:view',
  'bot:group:update',
  'bot:instance:view',
  'bot:notification:send',
  'bot:notification:preview',
  'bot:notification:upload',
  'bot:command:view',
  'bot:command:update'
]
const menus = [
  {
    name: 'BotUiTest',
    path: '/bot-management',
    component: '/index/index',
    meta: { title: '机器人测试', icon: 'ri:robot-line' },
    children: [
      {
        name: 'BotGroupManagement',
        path: 'group',
        component: '/bot/group',
        meta: { title: '群组管理' }
      },
      {
        name: 'BotNotificationEditor',
        path: 'notification',
        component: '/bot/notification',
        meta: { title: '群组通知' }
      }
    ]
  },
  {
    name: 'BotCommandManagement',
    path: '/commands',
    component: '/index/index',
    meta: { title: '命令与功能' },
    children: [
      {
        name: 'BotTemplateManagement',
        path: 'template',
        component: '/bot/template',
        meta: { title: '消息模板' }
      }
    ]
  }
]
const command = {
  id: 1,
  isNew: false,
  code: 'wiki',
  name: 'Wiki',
  gameCode: 'warframe',
  description: '',
  matchType: 'PREFIX',
  enabled: true,
  showInHelp: true,
  triggers: [],
  cooldownSeconds: 0,
  mentionInvoker: false,
  permissionOverride: '',
  templateId: null
}
;(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_BIN })
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    await context.addInitScript(
      ({ version, buttons }) => {
        const user = {
          isLogin: true,
          sessionId: 'mock-session',
          tokenRenewAt: Date.now() + 3600000,
          accessToken: 'mock-ui-only',
          info: { userId: 90001, userName: 'ui-test', roles: ['R_SUPER'], buttons, email: '' }
        }
        localStorage.setItem(`sys-v${version}-user`, JSON.stringify(user))
        localStorage.setItem('user', JSON.stringify(user))
        localStorage.setItem('sys-version', version)
      },
      { version, buttons }
    )
    let jobs = []
    let instanceQueries = 0
    let bound = false
    const official = { id: 2, displayName: '官方', platform: 'QQ_OFFICIAL', botAccountId: '222' }
    const oneBot = { id: 3, displayName: '新实例', platform: 'ONEBOT', botAccountId: '333' }
    let submitted
    let cancelled = false
    let resourceSequence = 0
    const deletedResources = []
    await context.route('**/api/**', async (route) => {
      if (!new URL(route.request().url()).pathname.startsWith('/api/')) {
        await route.continue()
        return
      }
      const request = route.request()
      const path = new URL(request.url()).pathname.replace('/api/admin', '')
      const eventStream = /\/events$/.test(path)
      assert.equal(request.method(), eventStream ? 'GET' : 'POST', `接口方法不符合约定: ${path}`)
      let data = []
      if (path === '/me')
        data = { userId: 90001, userName: 'ui-test', roles: ['R_SUPER'], buttons, email: '' }
      else if (path === '/bot-notification-resources' && request.method() === 'POST') {
        resourceSequence += 1
        data = {
          id: `draft-image-${resourceSequence}`,
          contentType: 'image/png',
          size: 68,
          width: 1,
          height: 1,
          expiresAt: new Date(Date.now() + 3600000).toISOString()
        }
      } else if (
        path.startsWith('/bot-notification-resources/draft-image-') &&
        path.endsWith('/delete') &&
        request.method() === 'POST'
      ) {
        deletedResources.push(path.split('/').at(-2))
        data = null
      } else if (path === '/menus/query') data = menus
      else if (path === '/bot-instances/query')
        data = ++instanceQueries === 1 ? [official] : [official, oneBot]
      else if (path === '/bot-groups/1/bots/preview' || path === '/bot-groups/1/bots') {
        assert.equal(request.postDataJSON().botInstanceId, oneBot.id)
        if (path.endsWith('/preview')) data = { requiresConfirmation: false, moves: [] }
        else bound = true
      } else if (path === '/bot-groups/query')
        data = [
          {
            id: 1,
            name: '测试群',
            enabled: true,
            memberCount: 1,
            oneBotGroupId: '10001',
            bots: (bound ? [official, oneBot] : [official]).map((bot) => ({
              ...bot,
              enabled: true,
              botInstanceId: bot.id,
              replyPriority: 100,
              canMentionAll: bot === oneBot
            }))
          }
        ]
      else if (path === '/bot-groups/notifications/preview')
        data = [
          {
            groupId: 1,
            groupName: '测试群',
            platform: 'ONEBOT',
            botAccountId: 'bot',
            conversationId: 'g',
            feasible: true,
            reason: '',
            messages: [
              {
                logicalMessage: 0,
                part: 0,
                blocks: request.postDataJSON().mentionAll ? ['MENTION_ALL', 'TEXT'] : ['TEXT'],
                text: '测试通知',
                actions: []
              }
            ]
          }
        ]
      else if (path === '/bot-groups/notifications' && request.method() === 'POST') {
        submitted = request.postDataJSON()
        assert.ok(submitted.scheduledAt)
        assert.ok(new Date(submitted.scheduledAt) > new Date())
        data = {
          id: 'job-test',
          status: 'SCHEDULED',
          scheduledAt: submitted.scheduledAt,
          taskId: null,
          groupIds: [1],
          report: null,
          error: null
        }
        jobs = [data]
      } else if (path === '/bot-groups/notifications/query') data = jobs
      else if (path === '/bot-groups/notifications/job-test/cancel') {
        cancelled = true
        jobs[0].status = 'CANCELLED'
        data = jobs[0]
      } else if (path === '/bot-commands/query') data = [command]
      else if (path === '/bot-templates/query')
        data = [{ theme: { id: 1, name: '测试主题', defaultTheme: true }, templates: [] }]
      await route.fulfill({ json: { code: 200, message: 'ok', data } })
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(baseUrl + '/#/bot-management/group')
    await page.locator('.group-panel-title').first().click()
    const bind = page.getByRole('button', { name: '绑定机器人' })
    await bind.click()
    const dialog = page.getByRole('dialog', { name: '添加机器人绑定' })
    await dialog.getByText('新实例 · OneBot · 333', { exact: true }).waitFor({ timeout: 5000 })
    await dialog.getByRole('button', { name: '绑定', exact: true }).click()
    await dialog.waitFor({ state: 'hidden' })
    assert.ok(bound)
    await bind.click()
    await dialog.getByText(/当前没有可添加的实例/).waitFor()
    assert.equal(await dialog.getByText('0', { exact: true }).count(), 0)
    assert.ok(await dialog.getByRole('button', { name: '绑定', exact: true }).isDisabled())
    await dialog.getByRole('button', { name: '取消' }).click()
    await page.getByRole('button', { name: '文字通知', exact: true }).click()
    const quick = page.getByRole('dialog', { name: '发送群组通知' })
    await quick.getByText('@全体成员', { exact: true }).click()
    await quick.getByPlaceholder('请输入要发送的文字通知').fill('测试内容')
    await quick.getByText('全选当前可发送群组').click()
    await quick.getByRole('button', { name: '发送通知' }).click()
    await page.getByRole('button', { name: '确认提醒全体' }).waitFor()
    await page.getByRole('button', { name: '继续编辑' }).click()
    await quick.getByRole('button', { name: '取消' }).click()
    await page.goto(baseUrl + '/#/bot-management/notification')
    await page
      .getByRole('heading', { name: '群组通知', exact: true })
      .waitFor({ timeout: 12000 })
      .catch(async (error) => {
        console.log(
          'DEBUG',
          page.url(),
          errors,
          (await page.locator('body').innerText()).slice(0, 1800)
        )
        throw error
      })
    await page.locator('.el-select').first().click()
    await page.getByRole('option', { name: '测试群' }).click()
    await page.getByText('定时提交', { exact: true }).click()
    const when = new Date(Date.now() + 3600000)
    const pad = (x) => String(x).padStart(2, '0')
    const input = `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())} ${pad(when.getHours())}:${pad(when.getMinutes())}:${pad(when.getSeconds())}`
    await page.getByPlaceholder('选择本地时间').fill(input)
    await page.getByPlaceholder('选择本地时间').press('Enter')
    await page.getByPlaceholder('选择本地时间').press('Tab')
    await page.getByPlaceholder('通知文字', { exact: true }).fill('定时通知内容')
    await page.getByPlaceholder('通知文字', { exact: true }).press('Tab')
    await page
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        name: 'notice.png',
        mimeType: 'image/png',
        buffer: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p4sAAAAASUVORK5CYII=',
          'base64'
        )
      })
    await page.getByText('draft-image-1', { exact: true }).waitFor()
    await page.getByRole('button', { name: '预览投递方案' }).click()
    await page
      .getByRole('heading', { name: '各目标的可行展示方案' })
      .waitFor({ timeout: 8000 })
      .catch(async (error) => {
        console.log('PREVIEW DEBUG', (await page.locator('body').innerText()).slice(-2400))
        await page.screenshot({
          path: path.join(screenshots, 'nnm-notification-debug.png'),
          fullPage: true
        })
        throw error
      })
    const everyone = page.getByRole('checkbox', { name: '@全体成员' })
    assert.ok(!(await everyone.isChecked()))
    await page.getByText('@全体成员', { exact: true }).click()
    await page.locator('.preview-message').waitFor({ state: 'detached' })
    await page.getByRole('button', { name: '预览投递方案' }).click()
    await page
      .locator('.preview-message')
      .getByText(/@全体成员/)
      .waitFor()
    await page.getByRole('button', { name: '发送通知', exact: true }).click()
    await page.getByRole('button', { name: '确认提醒全体', exact: true }).click()
    await page.getByText('等待提交', { exact: true }).waitFor()
    assert.ok(submitted)
    assert.equal(submitted.mentionAll, true)
    assert.equal(Date.parse(submitted.scheduledAt), Math.floor(when.getTime() / 1000) * 1000)
    assert.deepEqual(submitted.groupIds, [1])
    assert.equal(submitted.content.messages[0].blocks[0].text, '定时通知内容')
    assert.equal(submitted.content.messages[0].blocks[1].resourceId, 'draft-image-1')
    assert.equal(await page.getByPlaceholder('通知文字', { exact: true }).isDisabled(), true)
    await page.waitForFunction(() => document.body.innerText.includes('等待提交'))
    assert.deepEqual(deletedResources, ['draft-image-1'])
    await page.getByRole('button', { name: '取消后续发送', exact: true }).click()
    await page
      .getByRole('dialog', { name: '取消通知', exact: true })
      .getByRole('button', { name: '确定', exact: true })
      .click()
    await page.getByText('已取消后续发送', { exact: true }).waitFor()
    assert.ok(cancelled)
    await page.screenshot({
      path: path.join(screenshots, 'nnm-notification-desktop.png'),
      fullPage: true
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(700)
    await page.screenshot({
      path: path.join(screenshots, 'nnm-notification-mobile.png'),
      fullPage: true
    })
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.getByRole('button', { name: '新建通知' }).click()
    await page.getByPlaceholder('通知文字', { exact: true }).waitFor()
    assert.ok(!(await everyone.isChecked()))
    await page
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        name: 'discard.png',
        mimeType: 'image/png',
        buffer: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p4sAAAAASUVORK5CYII=',
          'base64'
        )
      })
    await page.getByText('draft-image-2', { exact: true }).waitFor()
    await page
      .locator('.block-editor')
      .filter({ hasText: 'draft-image-2' })
      .getByRole('button', { name: '移除', exact: true })
      .click()
    await page.waitForFunction(() => document.body.innerText.includes('添加逻辑消息'))
    assert.deepEqual(deletedResources, ['draft-image-1', 'draft-image-2'])
    await page.goto(baseUrl + '/#/commands/template')
    await page.getByRole('button', { name: '展开测试主题' }).click()
    await page
      .getByRole('button', { name: '新增模板' })
      .click({ timeout: 8000 })
      .catch(async (error) => {
        console.log(
          'TEMPLATE DEBUG',
          page.url(),
          errors,
          (await page.locator('body').innerText()).slice(-1800)
        )
        throw error
      })
    for (const label of ['HTML 内容'])
      await page.locator('.el-dialog .el-form-item').filter({ hasText: label }).first().waitFor()
    await page.waitForFunction(() => {
      const dialog = document
        .querySelector('.el-dialog:last-of-type .el-form')
        ?.closest('.el-dialog')
      return (
        dialog &&
        getComputedStyle(dialog).opacity === '1' &&
        dialog.getBoundingClientRect().width < innerWidth
      )
    })
    await page.waitForTimeout(500)
    await page.screenshot({
      path: path.join(screenshots, 'nnm-template-mobile.png'),
      fullPage: true
    })
    assert.deepEqual(errors, [])
    console.log(
      'PASS mocked browser: scheduled content snapshot, UTC time, preview-confirm-submit, persisted history, cancel, HTML editor, desktop/mobile, no page errors; no real sends.'
    )
  } finally {
    await browser.close()
  }
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
