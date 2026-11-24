type SourceKind = 'raw' | 'parsed' | 'shown'
export type WorldFieldSource = { kind: SourceKind; value: unknown }

export type WorldFieldRow = {
  key: string
  path: string
  label: string
  sources: WorldFieldSource[]
  raw: unknown
  parsed: unknown
  shown: unknown
  branch: boolean
  pending: number
  issues: Api.Warframe.WorldStateResolutionVO[]
  status: string
  showIntermediate: boolean
  matchedKey?: string
}

type FieldGroup = { key: string; label: string; sources: WorldFieldSource[] }

const record = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
const normalize = (key: string) => key.toLowerCase().replaceAll(/[_-]/g, '')
const scalar = (value: unknown) => typeof value === 'string' || typeof value === 'number'
const sourceLabel = { raw: '原始输入', parsed: '业务模型', shown: '解析结果' }

/** Mongo 扩展 JSON 的单值包装仍保留内部原值，便于与 Java 的标量并排。 */
const unwrap = (value: unknown): unknown => {
  const object = record(value)
  if (!object || Object.keys(object).length !== 1) return value
  const key = Object.keys(object)[0]
  return ['$oid', '$date', '$numberLong', '$numberInt'].includes(key) ? unwrap(object[key]) : value
}

const lookup = (value: unknown, key: string) => {
  const object = record(value)
  return object && unwrap(object[Object.keys(object).find((name) => normalize(name) === key) ?? ''])
}

/** 数组可能筛掉旧轮次或重排。用稳定身份对齐，缺少身份的多行单独列出。 */
const identity = (value: unknown): string | undefined => {
  if (!record(value)) return undefined
  const id = lookup(value, 'id')
  if (scalar(id) && id !== '') return `id:${id}`
  const job = lookup(value, 'jobtype') ?? lookup(value, 'typekey')
  const min = lookup(value, 'minenemylevel')
  const max = lookup(value, 'maxenemylevel')
  if (scalar(job) && job !== '' && scalar(min) && scalar(max)) return `job:${job}/${min}/${max}`
  const tag = lookup(value, 'tag') ?? lookup(value, 'syndicatekey') ?? lookup(value, 'syndicate')
  if (scalar(tag) && tag !== '') return `syndicate:${tag}`
  for (const key of [
    'tier',
    'stage',
    'index',
    'missionkey',
    'day',
    'weekcount',
    'nodekey',
    'itemkey',
    'seed'
  ]) {
    const ref = lookup(value, key)
    if (scalar(ref) && ref !== '') return `${key}:${ref}`
  }
  const conquest = lookup(value, 'typekey') ?? lookup(value, 'type')
  if (typeof conquest === 'string' && conquest.startsWith('CT_')) return `conquest:${conquest}`
  return undefined
}

const arrayGroups = (sources: WorldFieldSource[]): FieldGroup[] => {
  const lists = sources.flatMap((source) => {
    if (!Array.isArray(source.value)) return []
    const members = source.value as unknown[]
    const byId = new Map<string, number>()
    members.forEach((entry, index) => {
      const key = identity(entry)
      if (key) byId.set(key, byId.has(key) ? -1 : index)
    })
    return [{ kind: source.kind, members, byId, objectRows: members.some(record) }]
  })
  const primary =
    lists.find((list) => list.kind === 'shown') ??
    lists.find((list) => list.kind === 'parsed') ??
    lists[0]
  const used = new Map<SourceKind, Set<number>>(lists.map((list) => [list.kind, new Set()]))
  const matches = (value: unknown, index: number, other: (typeof lists)[number]) => {
    const key = identity(value)
    if (key) return other.byId.get(key) ?? -1
    if (!primary.objectRows && !other.objectRows && other.members.length === primary.members.length)
      return index
    if (primary.members.length === 1 && other.members.length === 1 && !identity(other.members[0]))
      return 0
    return -1
  }
  const groups = primary.members.map((value, index) => {
    const child: WorldFieldSource[] = lists.flatMap((list) => {
      const match = list === primary ? index : matches(value, index, list)
      if (match < 0 || used.get(list.kind)?.has(match)) return []
      used.get(list.kind)?.add(match)
      return [{ kind: list.kind, value: unwrap(list.members[match]) }]
    })
    return { key: `[${index}]`, label: `[${index}]`, sources: child }
  })
  for (const list of lists) {
    list.members.forEach((value, index) => {
      if (used.get(list.kind)?.has(index)) return
      groups.push({
        key: `@${list.kind}[${index}]`,
        label: `仅${sourceLabel[list.kind]} [${index}]`,
        sources: [{ kind: list.kind, value: unwrap(value) }]
      })
    })
  }
  return groups
}

const objectGroups = (sources: WorldFieldSource[]): FieldGroup[] => {
  const fields = new Map<string, FieldGroup>()
  for (const kind of ['shown', 'parsed', 'raw'] as const) {
    const source = sources.find((entry) => entry.kind === kind)
    if (!source) continue
    for (const [key, value] of Object.entries(record(source.value) ?? {})) {
      const normalized = normalize(key)
      const group = fields.get(normalized) ?? { key, label: key, sources: [] }
      if (group.sources.some((existing) => existing.kind === source.kind)) {
        // 仅归并命名形式不同的字段；同一来源确有两个键时分别保留。
        fields.set(`${source.kind}:${key}`, {
          key,
          label: key,
          sources: [{ kind: source.kind, value: unwrap(value) }]
        })
        continue
      }
      group.sources.push({ kind: source.kind, value: unwrap(value) })
      fields.set(normalized, group)
    }
  }
  return [...fields.values()]
}

const valueOf = (sources: WorldFieldSource[], kind: SourceKind) =>
  sources.find((source) => source.kind === kind)?.value
const isBranch = (value: unknown) =>
  Array.isArray(value) ? value.length > 0 : Object.keys(record(value) ?? {}).length > 0
const join = (path: string, key: string) =>
  key.startsWith('[') ? `${path}${key}` : path ? `${path}.${key}` : key

export const buildFieldRows = (
  sources: WorldFieldSource[],
  path: string,
  resolutions: Api.Warframe.WorldStateResolutionVO[]
): WorldFieldRow[] => {
  const projected = valueOf(sources, 'shown')
  const groups = [
    ...(sources.some((source) => Array.isArray(source.value)) ? arrayGroups(sources) : []),
    ...objectGroups(sources)
  ]
  return groups.map((group) => {
    const fieldPath = join(path, group.key)
    const issues = resolutions.filter((issue) => issue.fieldPath === fieldPath)
    const projectedValue = valueOf(group.sources, 'shown')
    const parsed = valueOf(group.sources, 'parsed')
    const input = valueOf(group.sources, 'raw')
    const rawKey = record(projected)?.[group.key + 'Key']
    const name = record(projected)?.[group.key + 'Name']
    const issue = issues[0]
    const raw = issue ? issue.reference : input === undefined && scalar(rawKey) ? rawKey : input
    const shown = issue
      ? issue.resolvedValue
      : scalar(name) && typeof projectedValue === 'string'
        ? name
        : projectedValue
    const matched = record(projected)?.[group.key + 'MatchedKey']
    const branch = group.sources.some((source) => isBranch(source.value))
    const status =
      raw === undefined
        ? shown === undefined
          ? '业务中间值'
          : '投影新增'
        : shown === undefined
          ? '未进入展示'
          : Object.is(raw, shown)
            ? '原值保留'
            : '已转换'
    return {
      key: group.key,
      path: fieldPath,
      label: group.label,
      sources: group.sources,
      raw,
      parsed,
      shown,
      branch,
      issues,
      pending: resolutions.filter(
        (entry) =>
          entry.fieldPath === fieldPath ||
          entry.fieldPath.startsWith(fieldPath + '.') ||
          entry.fieldPath.startsWith(fieldPath + '[')
      ).length,
      status,
      matchedKey: typeof matched === 'string' && matched !== raw ? matched : undefined,
      showIntermediate: parsed !== undefined && !Object.is(parsed, raw) && !Object.is(parsed, shown)
    }
  })
}

export const typeLabel = (value: unknown) => {
  if (Array.isArray(value)) return 'Array'
  if (value === null) return 'Null'
  if (record(value)) return 'Object'
  if (typeof value === 'string') return 'String'
  if (typeof value === 'number') return Number.isInteger(value) ? 'Integer' : 'Number'
  if (typeof value === 'boolean') return 'Boolean'
  return ''
}

export const formatValue = (value: unknown) => {
  if (value === undefined) return '—'
  if (value === null) return 'null'
  if (Array.isArray(value)) return value.length ? `数组 · ${value.length} 项` : '[]'
  const object = record(value)
  if (object)
    return Object.keys(object).length ? `对象 · ${Object.keys(object).length} 个字段` : '{}'
  return value === '' ? '""' : String(value)
}
