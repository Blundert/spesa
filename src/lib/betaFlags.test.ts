import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { isGithubSharingEnabled, setGithubSharingEnabled, onBetaFlagsChange } from './betaFlags'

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
