export type CollectionKey<T> = keyof T | ((item: T) => string | number | undefined | null)

type StableKey = string | number

function resolveKey<T>(item: T, key: CollectionKey<T>): StableKey | undefined {
  const value = typeof key === 'function' ? key(item) : item[key]
  return typeof value === 'string' || typeof value === 'number' ? value : undefined
}

/**
 * 按稳定主键原地同步响应式列表。
 *
 * 既保留已有记录的对象引用，也保留服务端未返回的本地临时字段；
 * 只有记录增删或排序变化时才调整数组结构，从而避免列表组件被整体卸载。
 */
export function mergeReactiveList<T>(
  target: T[],
  incoming: readonly T[],
  key: CollectionKey<T>
): void {
  const existingByKey = new Map<StableKey, T>()
  for (const item of target) {
    const itemKey = resolveKey(item, key)
    if (itemKey === undefined || existingByKey.has(itemKey)) {
      target.splice(0, target.length, ...incoming)
      return
    }
    existingByKey.set(itemKey, item)
  }

  const nextRecords: T[] = []
  const incomingKeys = new Set<StableKey>()
  for (const item of incoming) {
    const itemKey = resolveKey(item, key)
    if (itemKey === undefined || incomingKeys.has(itemKey)) {
      target.splice(0, target.length, ...incoming)
      return
    }

    incomingKeys.add(itemKey)
    const existing = existingByKey.get(itemKey)
    if (existing && isObject(existing) && isObject(item)) {
      assignChangedFields(existing, item)
      nextRecords.push(existing)
    } else {
      nextRecords.push(item)
    }
  }

  if (
    target.length !== nextRecords.length ||
    target.some((item, index) => item !== nextRecords[index])
  ) {
    target.splice(0, target.length, ...nextRecords)
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function assignChangedFields(
  target: Record<string, unknown>,
  source: Record<string, unknown>
): void {
  for (const [field, value] of Object.entries(source)) {
    if (!Object.is(target[field], value)) {
      target[field] = value
    }
  }
}
