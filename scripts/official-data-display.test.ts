import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  officialDisplayDefinitions,
  officialCardFields,
  officialFieldValue,
  officialGroupOptions,
  officialTableFields,
  officialRecordName,
  officialRecordSection,
  officialRecordDescription,
  officialRecordImage
} from '../src/views/warframe/modules/official-data-display'

type Domain = Api.Warframe.OfficialDataDomain
type Item = Api.Warframe.OfficialRecordVO
const item = (domain: Domain, attributes: Record<string, unknown>, bkey = 'fixture'): Item => ({
  id: 1,
  domain,
  domainCode: domain,
  bkey,
  productPath: '',
  maintenanceType: 'OFFICIAL',
  enabled: true,
  attributes,
  createdAt: '',
  updatedAt: ''
})
const models = JSON.parse(
  readFileSync(
    new URL(
      '../../NnmBot/nnm-warframe/src/main/resources/warframe/official-models.json',
      import.meta.url
    ),
    'utf8'
  )
)

test('all 71 datasets and grouped fields use their own current model contract', () => {
  assert.equal(Object.keys(officialDisplayDefinitions).length, 71)
  for (const domain of Object.keys(officialDisplayDefinitions) as Domain[]) {
    const root = models.models.find(
      (model: { domain: string; path: string }) => model.domain === domain && model.path === ''
    )
    assert.ok(root, domain)
    const keys = new Set(root.fields.children.map((field: { path: string[] }) => field.path[0]))
    assert.ok(officialDisplayDefinitions[domain].card.length <= 4, domain)
    for (const group of ['', ...officialGroupOptions(domain).map((group) => group.value)]) {
      for (const field of officialTableFields(domain, group)) {
        for (const key of [field.key, field.endKey, ...(field.fallbackKeys ?? [])].filter(
          Boolean
        )) {
          assert.ok(keys.has(key), `${domain}/${group}: ${key}`)
        }
      }
    }
  }
})

test('null percentages remain absent while real zero and false are retained', () => {
  const field = { key: 'criticalChance', label: '暴击率', format: 'fraction' as const }
  assert.equal(officialFieldValue(item('WEAPON', { criticalChance: null }), field), '未提供')
  assert.equal(officialFieldValue(item('WEAPON', { criticalChance: 0 }), field), '0%')
  assert.equal(officialFieldValue(item('WEAPON', { criticalChance: 0.35 }), field), '35%')
  assert.equal(
    officialFieldValue(item('KEYS', { replayable: false }), { key: 'replayable', label: '可重玩' }),
    '否'
  )
  assert.equal(officialCardFields(item('KEYS', { replayable: false })).length, 1)
})

test('probability fractions and source percentages have distinct units', () => {
  const record = item('DROP_TABLE', { activationProbability: 0.25, sourceDropChancePercent: 25 })
  const fields = officialTableFields('DROP_TABLE')
  for (const key of ['activationProbability', 'sourceDropChancePercent']) {
    assert.equal(officialFieldValue(record, fields.find((field) => field.key === key)!), '25%')
  }
})

test('relic refinement dictionaries and empty collections show counts', () => {
  const record = item('RELIC', {
    states: { Intact: [], Exceptional: [], Flawless: [], Radiant: [] },
    locations: []
  })
  const fields = officialCardFields(record)
  assert.equal(officialFieldValue(record, fields.find((field) => field.key === 'states')!), '4 种')
  assert.equal(
    officialFieldValue(record, fields.find((field) => field.key === 'locations')!),
    '0 处'
  )
})

test('arcane maximum rank is distinct from the number of rank entries', () => {
  const record = item('ARCANE', { fusionLimit: 5, ranks: Array.from({ length: 6 }, () => ({})) })
  const fields = officialCardFields(record)
  assert.equal(
    officialFieldValue(record, fields.find((field) => field.key === 'fusionLimit')!),
    '5'
  )
  assert.equal(officialFieldValue(record, fields.find((field) => field.key === 'ranks')!), '6 档')
  assert.ok(
    !officialTableFields('ARCANE').some((field) =>
      ['relicRewards', 'levelStats', 'type'].includes(field.key)
    )
  )
})

test('localized names follow each dataset identity and keep descriptions readable', () => {
  assert.equal(
    officialRecordName(item('LANGUAGE_STRING', { key: '/Lotus/Language/Test', zhText: '测试' })),
    '/Lotus/Language/Test'
  )
  assert.equal(officialRecordName(item('USAGE_2025', { item: 'Braton' })), 'Braton')
  assert.equal(officialRecordName(item('INBOX', { message__titleZh: '邮件主题' })), '邮件主题')
  assert.equal(
    officialRecordName(item('FUSION_BUNDLES', { displayNameZh: '内融核心包', name: '/Internal' })),
    '内融核心包'
  )
  assert.equal(officialRecordName(item('TILESET', {}, '/Lotus/Levels/Test')), 'Test')
  assert.equal(officialRecordDescription(item('WEAPON', { descriptionZh: '中文说明' })), '中文说明')
})

test('mixed JSON records expose their real groups and applicable business fields', () => {
  const reward = item('NIGHTWAVE', { itemCount: 0, standing: null }, 'rewards/item/0')
  assert.equal(officialRecordSection(reward), '奖励')
  assert.deepEqual(
    officialCardFields(reward).map((field) => field.key),
    ['itemCount']
  )
  assert.equal(officialFieldValue(reward, officialCardFields(reward)[0]!), '0')
  const pool = item('BOUNTY', { stages: [] }, 'rewardPools/pool')
  assert.equal(officialRecordSection(pool), '奖励池')
  assert.deepEqual(
    officialCardFields(pool).map((field) => field.key),
    ['stages']
  )
  assert.equal(officialTableFields('BOUNTY', 'rewardPools')[0]?.key, 'stages')
  const resource = item('DROP_TABLE', { resources: [{}, {}], systemIndex: 1 }, 'regionResources/1')
  assert.deepEqual(
    officialCardFields(resource).map((field) => field.key),
    ['systemIndex', 'resources']
  )
})

test('enemy levels combine both bounds and use available localized definitions', () => {
  const record = item('REGION', { minEnemyLevel: 0, maxEnemyLevel: 5, systemName: 'Earth' })
  const fields = officialCardFields(record)
  assert.equal(
    officialFieldValue(record, fields.find((field) => field.key === 'minEnemyLevel')!),
    '0 ～ 5'
  )
  assert.equal(
    officialFieldValue(record, fields.find((field) => field.key === 'zhSystemName')!),
    'Earth'
  )
})

test('internal asset paths are not used as browser images', () => {
  assert.equal(officialRecordImage(item('WEAPON', { iconUrl: '/Lotus/Icons/Test' })), '')
  assert.equal(
    officialRecordImage(item('WEAPON', { iconUrl: '/api/image/test' })),
    '/api/image/test'
  )
})
