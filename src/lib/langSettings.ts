export const LANG_KEY = 'app-language'
export type Lang = 'it' | 'en'

/** Chi cambia davvero la lingua dell'interfaccia (i18next): lo registra `src/i18n`, così questo file resta puro. */
let applier: ((lng: Lang) => void) | null = null

export function registerLanguageApplier(fn: (lng: Lang) => void): void {
  applier = fn
}

export function coerceLang(value: unknown): Lang | null {
  return value === 'it' || value === 'en' ? value : null
}

/** Lingua scelta dall'utente su questo dispositivo; `null` se non ha mai scelto. */
export function getStoredLang(): Lang | null {
  try {
    return coerceLang(localStorage.getItem(LANG_KEY))
  } catch {
    return null
  }
}

/** Salva la scelta e cambia subito la lingua dell'interfaccia. */
export function setLanguage(lng: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, lng)
  } catch {
    // storage non disponibile: la scelta vale solo fino alla chiusura
  }
  applier?.(lng)
}
