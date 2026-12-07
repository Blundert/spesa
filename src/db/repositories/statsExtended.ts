import { db } from '../db'
import type { Purchase, Session } from '../types'

// ---------------------------------------------------------------------------
// Helpers (duplicated from stats.ts to avoid i18n dependency in Node tests)
// ---------------------------------------------------------------------------

function sessionWeekKey(startedAt: number, startDay: number): string {
  const date = new Date(startedAt)
  const ourDay = (date.getUTCDay() + 6) % 7
  const offset = (ourDay - startDay + 7) % 7
  const ws = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  ws.setUTCDate(ws.getUTCDate() - offset)
  const y = ws.getUTCFullYear()
  const m = String(ws.getUTCMonth() + 1).padStart(2, '0')
  const d = String(ws.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function shiftWeekKey(weekKey: string, delta: number): string {
  const [y, m, d] = weekKey.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  date.setUTCDate(date.getUTCDate() + delta * 7)
  const yr = date.getUTCFullYear()
  const mo = String(date.getUTCMonth() + 1).padStart(2, '0')
  const dy = String(date.getUTCDate()).padStart(2, '0')
  return `${yr}-${mo}-${dy}`
}

/** Sessioni concluse, opzionalmente da `fromTs` a `toTs` (estremi inclusi). */
function finishedBetween(sessions: Session[], fromTs: number | null, toTs: number | null): Session[] {
  // Le spese di estranei (liste condivise) non entrano nelle statistiche.
  return sessions.filter(
    (s) =>
      s.finishedAt !== null &&
      !s.uncounted &&
      (fromTs === null || s.startedAt >= fromTs) &&
      (toTs === null || s.startedAt <= toTs),
  )
}

/** Ultima settimana da mostrare: quella di `toTs` se il periodo finisce prima di oggi, altrimenti la corrente. */
function lastWeekOf(currentWeekKey: string, weekStartDay: number, toTs: number | null): string {
  return toTs === null ? currentWeekKey : sessionWeekKey(toTs, weekStartDay)
}

/** Totale calcolato dagli acquisti, per sessione. */
function purchaseTotals(purchases: Purchase[]): Map<number, number> {
  const totals = new Map<number, number>()
  for (const p of purchases) {
    totals.set(p.sessionId, (totals.get(p.sessionId) ?? 0) + p.priceCents * p.quantity)
  }
  return totals
}

/** Totale della sessione: importo confermato se presente, altrimenti somma degli acquisti. */
function sessionTotal(s: Session, totals: Map<number, number>): number {
  return s.confirmedTotalCents ?? totals.get(s.id!) ?? 0
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface WeeklyBudgetRow {
  weekKey: string
  totalCents: number
  buoniCoveredCents: number
  outOfPocketCents: number
  coveragePercent: number
}

export interface SupermarketStat {
  id: number
  name: string
  sessionCount: number
  totalCents: number
  avgCents: number
  lastVisitTs: number
}

/** One bar in the day-of-week pattern chart (0=Mon … 6=Sun). */
export interface DayPattern {
  dayIndex: number
  sessionCount: number
}

/** One week slice for the stacked category evolution chart. */
export interface CategoryEvolutionRow {
  weekKey: string
  categories: Record<string, number> // categoryName → totalCents
}

export interface BudgetEfficiencyResult {
  weeks: WeeklyBudgetRow[]
}

// ---------------------------------------------------------------------------
// getSupermarketStats
// ---------------------------------------------------------------------------

export async function getSupermarketStats(
  fromTs: number | null,
  toTs: number | null,
): Promise<SupermarketStat[]> {
  const [sessions, supermarkets] = await Promise.all([
    db.sessions.toArray(),
    db.supermarkets.toArray(),
  ])

  const finished = finishedBetween(sessions, fromTs, toTs)

  const totals = purchaseTotals(await db.purchases.toArray())

  const smMap = new Map<
    number,
    { sessionCount: number; totalCents: number; lastVisitTs: number }
  >()

  for (const s of finished) {
    const totalCents = sessionTotal(s, totals)
    const cur = smMap.get(s.supermarketId) ?? { sessionCount: 0, totalCents: 0, lastVisitTs: 0 }
    smMap.set(s.supermarketId, {
      sessionCount: cur.sessionCount + 1,
      totalCents: cur.totalCents + totalCents,
      lastVisitTs: Math.max(cur.lastVisitTs, s.startedAt),
    })
  }

  return supermarkets
    .filter((sm) => smMap.has(sm.id!))
    .map((sm) => {
      const agg = smMap.get(sm.id!)!
      return {
        id: sm.id!,
        name: sm.name,
        sessionCount: agg.sessionCount,
        totalCents: agg.totalCents,
        avgCents: Math.round(agg.totalCents / agg.sessionCount),
        lastVisitTs: agg.lastVisitTs,
      }
    })
    .sort((a, b) => b.totalCents - a.totalCents)
}

// ---------------------------------------------------------------------------
// getDayOfWeekPattern
// ---------------------------------------------------------------------------

export async function getDayOfWeekPattern(
  fromTs: number | null,
  toTs: number | null,
): Promise<DayPattern[]> {
  const sessions = await db.sessions.toArray()
  const finished = finishedBetween(sessions, fromTs, toTs)

  const counts = new Array<number>(7).fill(0)
  for (const s of finished) {
    const d = new Date(s.startedAt)
    // dayIndex: 0=Mon … 6=Sun (our convention)
    const dayIndex = (d.getUTCDay() + 6) % 7
    counts[dayIndex]++
  }

  return counts.map((sessionCount, dayIndex) => ({ dayIndex, sessionCount }))
}

// ---------------------------------------------------------------------------
// getCategoryEvolution
// ---------------------------------------------------------------------------

export async function getCategoryEvolution(
  currentWeekKey: string,
  weekStartDay: number,
  fromTs: number | null,
  toTs: number | null,
): Promise<CategoryEvolutionRow[]> {
  const [sessions, purchases, items, categories] = await Promise.all([
    db.sessions.toArray(),
    db.purchases.toArray(),
    db.items.toArray(),
    db.categories.toArray(),
  ])

  const finished = finishedBetween(sessions, fromTs, toTs)
  const sessionStart = new Map(finished.map((s) => [s.id!, s.startedAt]))

  const itemCatMap = new Map<number, number>()
  for (const it of items) itemCatMap.set(it.id!, it.categoryId)
  const catNameMap = new Map<number, string>()
  for (const c of categories) catNameMap.set(c.id!, c.name)

  // weekKey → categoryName → cents
  const weekCatMap = new Map<string, Map<string, number>>()

  for (const p of purchases) {
    if (!sessionStart.has(p.sessionId)) continue
    const wk = sessionWeekKey(sessionStart.get(p.sessionId)!, weekStartDay)
    const catName = catNameMap.get(itemCatMap.get(p.itemId) ?? 0) ?? 'Altro'
    if (!weekCatMap.has(wk)) weekCatMap.set(wk, new Map())
    const cm = weekCatMap.get(wk)!
    cm.set(catName, (cm.get(catName) ?? 0) + p.priceCents * p.quantity)
  }

  if (weekCatMap.size === 0) return []

  const allWeeks = Array.from(weekCatMap.keys()).sort()
  const firstWeek = allWeeks[0]
  const rows: CategoryEvolutionRow[] = []
  let wk = firstWeek
  const lastWeek = lastWeekOf(currentWeekKey, weekStartDay, toTs)
  while (wk <= lastWeek) {
    const cm = weekCatMap.get(wk) ?? new Map()
    const categories: Record<string, number> = {}
    for (const [name, cents] of cm) categories[name] = cents
    rows.push({ weekKey: wk, categories })
    wk = shiftWeekKey(wk, 1)
  }

  return rows
}

// ---------------------------------------------------------------------------
// getBudgetEfficiency
// ---------------------------------------------------------------------------

export async function getBudgetEfficiency(
  currentWeekKey: string,
  weekStartDay: number,
  fromTs: number | null,
  toTs: number | null,
): Promise<WeeklyBudgetRow[]> {
  const sessions = await db.sessions.toArray()
  const finished = finishedBetween(sessions, fromTs, toTs)

  const totals = purchaseTotals(await db.purchases.toArray())

  // weekKey → { totalCents, buoniCoveredCents }
  const weekMap = new Map<string, { totalCents: number; buoniCoveredCents: number }>()

  for (const s of finished) {
    const totalCents = sessionTotal(s, totals)
    const buoniCoveredCents = s.buoniSpent * s.buoniValueCents
    const wk = sessionWeekKey(s.startedAt, weekStartDay)
    const cur = weekMap.get(wk) ?? { totalCents: 0, buoniCoveredCents: 0 }
    weekMap.set(wk, {
      totalCents: cur.totalCents + totalCents,
      buoniCoveredCents: cur.buoniCoveredCents + Math.min(buoniCoveredCents, totalCents),
    })
  }

  if (weekMap.size === 0) return []

  const allWeekKeys = Array.from(weekMap.keys()).sort()
  const firstWeek = allWeekKeys[0]
  const rows: WeeklyBudgetRow[] = []
  let wk = firstWeek
  const lastWeek = lastWeekOf(currentWeekKey, weekStartDay, toTs)
  while (wk <= lastWeek) {
    const agg = weekMap.get(wk) ?? { totalCents: 0, buoniCoveredCents: 0 }
    const outOfPocketCents = Math.max(0, agg.totalCents - agg.buoniCoveredCents)
    rows.push({
      weekKey: wk,
      totalCents: agg.totalCents,
      buoniCoveredCents: agg.buoniCoveredCents,
      outOfPocketCents,
      coveragePercent:
        agg.totalCents > 0 ? Math.round((agg.buoniCoveredCents / agg.totalCents) * 100) : 0,
    })
    wk = shiftWeekKey(wk, 1)
  }

  return rows
}
