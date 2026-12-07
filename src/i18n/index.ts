import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import type { TFunction } from 'i18next'
import { it } from './locales/it'
import { en } from './locales/en'

import { getStoredLang, registerLanguageApplier } from '../lib/langSettings'

export { LANG_KEY, type Lang } from '../lib/langSettings'

const initialLng = getStoredLang() ?? 'it'

void i18n.use(initReactI18next).init({
  resources: {
    it: { translation: it },
    en: { translation: en },
  },
  lng: initialLng,
  fallbackLng: 'it',
  interpolation: { escapeValue: false },
})

registerLanguageApplier((lng) => {
  void i18n.changeLanguage(lng)
})

/** Etichetta di una categoria: sempre il nome DB, così una rinomina si riflette ovunque. */
export function categoryLabel(t: TFunction, name?: string): string {
  return name ?? t('categories.5')
}

export default i18n
