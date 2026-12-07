import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { isGithubSharingEnabled, setGithubSharingEnabled, onBetaFlagsChange, enableGithubSharingIfInUse } from './betaFlags'

function fakeWindow() {
  const target = new EventTarget()
  vi.stubGlobal('window', {
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target),
  })
}

function fakeStorage() {
  const map = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  })
}

beforeEach(() => {
  fakeWindow()
  fakeStorage()
})
afterEach(() => vi.unstubAllGlobals())

describe('betaFlags', () => {
  it('la condivisione via GitHub è spenta di default', () => {
    expect(isGithubSharingEnabled()).toBe(false)
  })

  it('si accende e si spegne, e avvisa chi ascolta', () => {
    const cb = vi.fn()
    const off = onBetaFlagsChange(cb)
    setGithubSharingEnabled(true)
    expect(isGithubSharingEnabled()).toBe(true)
    setGithubSharingEnabled(false)
    expect(isGithubSharingEnabled()).toBe(false)
    expect(cb).toHaveBeenCalledTimes(2)
    off()
    setGithubSharingEnabled(true)
    expect(cb).toHaveBeenCalledTimes(2)
  })

  it('senza storage resta spenta e non va in errore', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })
    const cb = vi.fn()
    onBetaFlagsChange(cb)
    expect(isGithubSharingEnabled()).toBe(false)
    setGithubSharingEnabled(true)
    expect(cb).toHaveBeenCalledTimes(1)
  })
})

describe('enableGithubSharingIfInUse', () => {
  it('con liste condivise e nessuna scelta accende la condivisione', () => {
    enableGithubSharingIfInUse(true)
    expect(isGithubSharingEnabled()).toBe(true)
  })

  it('senza liste condivise resta spenta e senza scelta', () => {
    enableGithubSharingIfInUse(false)
    expect(isGithubSharingEnabled()).toBe(false)
    enableGithubSharingIfInUse(true)
    expect(isGithubSharingEnabled()).toBe(true)
  })

  it('una scelta già fatta, anche "spento", non si tocca', () => {
    setGithubSharingEnabled(false)
    enableGithubSharingIfInUse(true)
    expect(isGithubSharingEnabled()).toBe(false)
  })

  it('senza storage non fa niente', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })
    expect(() => enableGithubSharingIfInUse(true)).not.toThrow()
    expect(isGithubSharingEnabled()).toBe(false)
  })
})

describe('senza finestra', () => {
  it('impostare il flag non va in errore', () => {
    vi.unstubAllGlobals()
    fakeStorage()
    expect(() => setGithubSharingEnabled(true)).not.toThrow()
    expect(isGithubSharingEnabled()).toBe(true)
  })
})
