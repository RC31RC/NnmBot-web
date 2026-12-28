import request, { ADMIN_API_PREFIX } from '@/utils/http'

export interface FencingItem {
  id?: number
  name: string
  icon: string
  effect:
    | 'CAPTURE'
    | 'SHIELD'
    | 'RELEASE'
    | 'EXTEND'
    | 'SHRINK'
    | 'GROW'
    | 'MAGNET'
    | 'MIRROR'
    | 'DICE'
    | 'RAGE'
    | 'GUARD'
    | 'CHEST'
    | 'HASTE'
    | 'SIPHON'
    | 'LIFE_STEAL'
    | 'CURSE'
    | 'DOUBLE_COINS'
    | 'CRIT_IMMUNITY'
    | 'COMBO_RUSH'
    | 'ADRENALINE'
  tier: number
  price: number
  enabled: boolean
  version: number
}

const root = ADMIN_API_PREFIX + '/bot-fencing'

export function fetchFencingItems() {
  return request.post<FencingItem[]>({ url: root + '/query', data: {} })
}

export function saveFencingItem(data: FencingItem) {
  return request.post<FencingItem>({ url: root + '/save', data })
}
