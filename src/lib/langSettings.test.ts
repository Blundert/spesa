import { vi, describe, it, expect, beforeEach } from 'vitest'
import { LANG_KEY, coerceLang, getStoredLang, registerLanguageApplier, setLanguage } from './langSettings'

const store: Record<string, string> = {}
const storage = {
  getItem: (key: string) => store[key] ?? null,
  setItem: (key: string, val: string) => {
    store[key] = val
  },
}

beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k]
  vi.stubGlobal('localStorage', storage)
})

describe('coerceLang', () => {
  it('accetta solo it ed en', () => {
    expect(coerceLang('en')).toBe('en')
    expect(coerceLang('it')).toBe('it')
    expect(coerceLang('fr')).toBeNull()
    expect(coerceLang(undefined)).toBeNull()
  })
})

describe('getStoredLang', () => {
  it('è null senza scelta o con valore non valido', () => {
    expect(getStoredLang()).toBeNull()
    store[LANG_KEY] = 'xx'
    expect(getStoredLang()).toBeNull()
  })
  it('legge la scelta salvata', () => {
    store[LANG_KEY] = 'en'
    expect(getStoredLang()).toBe('en')
  })
  it('è null se lo storage non è disponibile', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('no storage')
      },
    })
    expect(getStoredLang()).toBeNull()
  })
})

describe('setLanguage', () => {
  it('salva la scelta e la applica all\'interfaccia', () => {
    const apply = vi.fn()
    registerLanguageApplier(apply)
    setLanguage('en')
    expect(store[LANG_KEY]).toBe('en')
    expect(apply).toHaveBeenCalledWith('en')
  })
  it('applica la lingua anche se lo storage non è disponibile', () => {
    const apply = vi.fn()
    registerLanguageApplier(apply)
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new Error('no storage')
      },
    })
    setLanguage('it')
    expect(apply).toHaveBeenCalledWith('it')
  })
})
