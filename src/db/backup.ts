import { db, newDefaultList } from './db'
import type {
  Category,
  Item,
  Supermarket,
  WeekBudget,
  ListItem,
  Session,
  Purchase,
  MealPlan,
  Dish,
  DishIngredient,
  ShoppingList,
} from './types'
import { getWeekStartDay, setWeekStartDay } from '../lib/weekSettings'
import { coerceThemePref, type ThemePref } from '../lib/theme'
import { getThemePref, setThemePref } from '../theme/themeStore'
import { getDefaultBuonoValueCents, setDefaultBuonoValueCents } from '../lib/buoniSettings'
import { getStoredLang, setLanguage, coerceLang, type Lang } from '../lib/langSettings'
import { enableGithubSharingIfInUse, isGithubSharingEnabled, setGithubSharingEnabled } from '../lib/betaFlags'

/** Versione del formato di backup (allineata allo schema Dexie). */
export const BACKUP_VERSION = 8

export interface BackupData {
  version: number
  exportedAt: number
  categories: Category[]
  items: Item[]
  supermarkets: Supermarket[]
  weekBudgets: WeekBudget[]
  listItems: ListItem[]
  sessions: Session[]
  purchases: Purchase[]
  mealPlans: MealPlan[]
  /** Assente nei backup precedenti alla v7 (catalogo piatti). */
  dishes?: Dish[]
  dishIngredients?: DishIngredient[]
  /** Assente nei backup precedenti alla v8 (più liste): tutto finisce nella lista iniziale. */
  shoppingLists?: ShoppingList[]
  /** `theme` assente nei backup precedenti alla v1.4.13 e `defaultBuonoValueCents` a quelli precedenti alla v1.8.3 (`language` alla v1.8.4): in quel caso il dispositivo non cambia. */
  settings?: { weekStartDay: number; theme?: ThemePref; githubSharing?: boolean; defaultBuonoValueCents?: number; language?: Lang }
}

/**
 * Toglie dalle liste lo stato di sync con il repo condiviso (`lastSha`): non è un dato della lista e
 * cambierebbe l'impronta del backup a ogni sync. Soprattutto: dopo un ripristino la lista condivisa non
 * sa cosa c'è nel repo, quindi la prima sync scarica e non sovrascrive mai il lavoro degli altri.
 */
function withoutSharedSyncState(lists: ShoppingList[]): ShoppingList[] {
  return lists.map((l) => {
    if (!l.shared) return l
    const { lastSha, ...link } = l.shared
    void lastSha
    return { ...l, shared: link }
  })
}

/** Serializza tutte le tabelle in un oggetto di backup (id inclusi → relazioni preservate). */
export async function exportData(): Promise<BackupData> {
  const [
    categories,
    items,
    supermarkets,
    weekBudgets,
    listItems,
    sessions,
    purchases,
    mealPlans,
    dishes,
    dishIngredients,
    shoppingLists,
  ] = await Promise.all([
    db.categories.toArray(),
    db.items.toArray(),
    db.supermarkets.toArray(),
    db.weekBudgets.toArray(),
    db.listItems.toArray(),
    db.sessions.toArray(),
    db.purchases.toArray(),
    db.mealPlans.toArray(),
    db.dishes.toArray(),
    db.dishIngredients.toArray(),
    db.shoppingLists.toArray(),
  ])
  // Quello che arriva dal repo condiviso (voci delle liste condivise, spese degli altri) non è del backup
  // personale: il repo comanda e dopo un ripristino si ripopola alla prima sync. Tenerlo qui farebbe
  // risultare "diversi" i backup dei vari dispositivi (ognuno riceve i dati per conto suo, con id propri).
  const sharedListIds = new Set(shoppingLists.filter((l) => l.shared).map((l) => l.id))
  const foreignSessionIds = new Set(sessions.filter((s) => s.doneBy !== undefined).map((s) => s.id))
  const ownListItems = listItems.filter((li) => !sharedListIds.has(li.listId))
  const ownSessions = sessions.filter((s) => s.doneBy === undefined)
  const ownPurchases = purchases.filter((p) => !foreignSessionIds.has(p.sessionId))

  // Anche gli articoli e i supermercati che esistono SOLO per quei dati (una voce condivisa, la spesa di un altro)
  // restano fuori: ogni dispositivo li crea per conto suo, in momenti diversi, e basterebbe questo per far risultare
  // "diversi" i backup. Si ricreano dal repo alla sync. Restano se servono anche a qualcosa di mio.
  const sharedItemIds = new Set([
    ...listItems.filter((li) => sharedListIds.has(li.listId)).map((li) => li.itemId),
    ...purchases.filter((p) => foreignSessionIds.has(p.sessionId)).map((p) => p.itemId),
  ])
  const ownItemIds = new Set([
    ...ownListItems.map((li) => li.itemId),
    ...ownPurchases.map((p) => p.itemId),
    ...dishIngredients.map((di) => di.itemId),
    ...shoppingLists.flatMap((l) => [...(l.quickItemIds ?? []), ...(l.usualItemIds ?? [])]),
  ])
  const sharedStoreIds = new Set(sessions.filter((s) => s.doneBy !== undefined).map((s) => s.supermarketId))
  const ownStoreIds = new Set([
    ...ownSessions.map((s) => s.supermarketId),
    ...shoppingLists.map((l) => l.supermarketId).filter((id): id is number => id !== null),
  ])
  return {
    version: BACKUP_VERSION,
    exportedAt: Date.now(),
    categories,
    items: items.filter((i) => !sharedItemIds.has(i.id as number) || ownItemIds.has(i.id as number)),
    supermarkets: supermarkets.filter((m) => !sharedStoreIds.has(m.id as number) || ownStoreIds.has(m.id as number)),
    weekBudgets,
    listItems: ownListItems,
    sessions: ownSessions,
    purchases: ownPurchases,
    mealPlans,
    dishes,
    dishIngredients,
    shoppingLists: withoutSharedSyncState(shoppingLists),
    settings: {
      weekStartDay: getWeekStartDay(),
      theme: getThemePref(),
      githubSharing: isGithubSharingEnabled(),
      defaultBuonoValueCents: getDefaultBuonoValueCents(),
      language: getStoredLang() ?? undefined,
    },
  }
}

/** Validazione leggera della struttura di un backup. */
export function isBackupData(x: unknown): x is BackupData {
  if (!x || typeof x !== 'object') return false
  const d = x as Record<string, unknown>
  return (
    typeof d.version === 'number' &&
    Array.isArray(d.categories) &&
    Array.isArray(d.items) &&
    Array.isArray(d.supermarkets) &&
    Array.isArray(d.weekBudgets) &&
    Array.isArray(d.listItems) &&
    Array.isArray(d.sessions) &&
    Array.isArray(d.purchases) &&
    Array.isArray(d.mealPlans)
  )
}

/** Sostituisce tutti i dati con quelli del backup (transazione: svuota + ripopola). */
export async function importData(data: BackupData): Promise<void> {
  if (!isBackupData(data)) throw new Error('Formato backup non valido')
  if (data.version < 4 || data.version > BACKUP_VERSION) {
    throw new Error(`Versione backup non compatibile (${data.version})`)
  }
  await db.transaction(
    'rw',
    [
      db.categories,
      db.items,
      db.supermarkets,
      db.weekBudgets,
      db.listItems,
      db.sessions,
      db.purchases,
      db.mealPlans,
      db.dishes,
      db.dishIngredients,
      db.shoppingLists,
    ],
    async () => {
      await Promise.all([
        db.categories.clear(),
        db.items.clear(),
        db.supermarkets.clear(),
        db.weekBudgets.clear(),
        db.listItems.clear(),
        db.sessions.clear(),
        db.purchases.clear(),
        db.mealPlans.clear(),
        db.dishes.clear(),
        db.dishIngredients.clear(),
        db.shoppingLists.clear(),
      ])
      // Backup senza liste: voci e spese vanno nella lista iniziale, come nella migrazione v9.
      let fallbackListId = 0
      if (data.shoppingLists) await db.shoppingLists.bulkAdd(withoutSharedSyncState(data.shoppingLists))
      else fallbackListId = (await db.shoppingLists.add(newDefaultList())) as number
      await Promise.all([
        db.categories.bulkAdd(data.categories),
        db.items.bulkAdd(data.items),
        db.supermarkets.bulkAdd(data.supermarkets),
        db.weekBudgets.bulkAdd(data.weekBudgets),
        db.listItems.bulkAdd(data.listItems.map((li) => ({ ...li, listId: li.listId ?? fallbackListId }))),
        db.sessions.bulkAdd(data.sessions.map((s) => ({ ...s, listId: s.listId ?? fallbackListId }))),
        db.purchases.bulkAdd(data.purchases),
        db.mealPlans.bulkAdd(data.mealPlans),
        db.dishes.bulkAdd(data.dishes ?? []),
        db.dishIngredients.bulkAdd(data.dishIngredients ?? []),
      ])
    },
  )
  if (data.settings?.weekStartDay !== undefined) {
    setWeekStartDay(data.settings.weekStartDay)
  }
  if (data.settings?.theme !== undefined) {
    setThemePref(coerceThemePref(data.settings.theme))
  }
  // Valore predefinito del buono pasto (assente nei backup precedenti alla v1.8.3: il dispositivo non cambia).
  if (typeof data.settings?.defaultBuonoValueCents === 'number' && Number.isFinite(data.settings.defaultBuonoValueCents)) {
    setDefaultBuonoValueCents(data.settings.defaultBuonoValueCents)
  }
  // Lingua scelta (assente nei backup precedenti alla v1.8.4, o se il dispositivo non ha mai scelto: non cambia).
  const language = coerceLang(data.settings?.language)
  if (language !== null) setLanguage(language)
  // Interruttore beta della condivisione: dal backup; un backup vecchio con liste condivise la lascia accesa.
  if (typeof data.settings?.githubSharing === 'boolean') {
    setGithubSharingEnabled(data.settings.githubSharing)
  } else {
    enableGithubSharingIfInUse((data.shoppingLists ?? []).some((l) => l.shared))
  }
}
