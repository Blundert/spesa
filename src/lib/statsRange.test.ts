import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  getStatsRange,
  setStatsRange,
  getCustomDateRange,
  setCustomDateRange,
  isValidCustomRange,
  todayDateString,
  rangeToTimestamps,
  DEFAULT_STATS_RANGE,
} from './statsRange'

const store = new Map<string, string>()

beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('getStatsRange / setStatsRange', () => {
  it('senza scelta usa il valore predefinito', () => {
    expect(getStatsRange()).toBe(DEFAULT_STATS_RANGE)
  })

  it('il predefinito è il mese corrente', () => {
    expect(DEFAULT_STATS_RANGE).toBe('month')
  })

  it('restituisce la scelta salvata', () => {
    for (const r of ['month', 'year', 'custom'] as const) {
      setStatsRange(r)
      expect(getStatsRange()).toBe(r)
    }
  })

  it('una scelta salvata dai vecchi preimpostati torna al predefinito', () => {
    for (const old of ['7d', '30d', '3m', '6m', 'all']) {
      store.set('statsRange', old)
      expect(getStatsRange()).toBe(DEFAULT_STATS_RANGE)
    }
  })

  it('ignora un valore salvato non valido', () => {
    store.set('statsRange', 'boh')
    expect(getStatsRange()).toBe(DEFAULT_STATS_RANGE)
  })
})

describe('intervallo personalizzato', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 5, 17, 15, 30))
  })

  it('senza scelta va dal primo del mese a oggi', () => {
    expect(todayDateString()).toBe('2026-06-17')
    expect(getCustomDateRange()).toEqual({ from: '2026-06-01', to: '2026-06-17' })
  })

  it('restituisce quello salvato', () => {
    setCustomDateRange({ from: '2026-05-01', to: '2026-05-31' })
    expect(getCustomDateRange()).toEqual({ from: '2026-05-01', to: '2026-05-31' })
  })

  it('valida l\'intervallo: due date, la prima non dopo la seconda', () => {
    expect(isValidCustomRange({ from: '2026-05-01', to: '2026-05-31' })).toBe(true)
    expect(isValidCustomRange({ from: '2026-05-10', to: '2026-05-10' })).toBe(true)
    expect(isValidCustomRange({ from: '2026-05-11', to: '2026-05-10' })).toBe(false)
    expect(isValidCustomRange({ from: '', to: '2026-05-10' })).toBe(false)
    expect(isValidCustomRange({ from: '2026-05-10', to: '' })).toBe(false)
  })
})

describe('rangeToTimestamps', () => {
  const custom = { from: '2026-05-01', to: '2026-05-31' }

  beforeEach(() => {
    vi.useFakeTimers()
  })

  it('personalizzato: dall\'inizio del primo giorno alla fine dell\'ultimo', () => {
    expect(rangeToTimestamps('custom', custom)).toEqual({
      fromTs: new Date(2026, 4, 1, 0, 0, 0, 0).getTime(),
      toTs: new Date(2026, 4, 31, 23, 59, 59, 999).getTime(),
    })
  })

  it('mese corrente: dalla mezzanotte locale del primo del mese, senza limite finale', () => {
    vi.setSystemTime(new Date(2026, 5, 17, 15, 30))
    expect(rangeToTimestamps('month', custom)).toEqual({ fromTs: new Date(2026, 5, 1).getTime(), toTs: null })
  })

  it('anno corrente: dalla mezzanotte locale del 1° gennaio, senza limite finale', () => {
    vi.setSystemTime(new Date(2026, 5, 17, 15, 30))
    expect(rangeToTimestamps('year', custom)).toEqual({ fromTs: new Date(2026, 0, 1).getTime(), toTs: null })
  })

  it('il valore è stabile durante la giornata: è nella chiave della query e non deve cambiare a ogni render', () => {
    vi.setSystemTime(new Date(2026, 5, 17, 0, 0, 1))
    const early = rangeToTimestamps('month', custom).fromTs
    vi.setSystemTime(new Date(2026, 5, 17, 23, 59, 59))
    expect(rangeToTimestamps('month', custom).fromTs).toBe(early)
  })

  it('il primo del mese successivo il mese riparte', () => {
    vi.setSystemTime(new Date(2026, 5, 30, 12))
    expect(rangeToTimestamps('month', custom).fromTs).toBe(new Date(2026, 5, 1).getTime())
    vi.setSystemTime(new Date(2026, 6, 1, 12))
    expect(rangeToTimestamps('month', custom).fromTs).toBe(new Date(2026, 6, 1).getTime())
  })
})
