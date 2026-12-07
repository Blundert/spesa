/** Mese corrente, anno corrente (dall'inizio a oggi) o intervallo libero tra due date. */
export type StatsRange = 'month' | 'year' | 'custom'

const STATS_RANGES: readonly StatsRange[] = ['month', 'year', 'custom']

export const DEFAULT_STATS_RANGE: StatsRange = 'month'

const RANGE_KEY = 'statsRange'
const CUSTOM_FROM_KEY = 'statsRangeCustomFrom'
const CUSTOM_TO_KEY = 'statsRangeCustomTo'

export function getStatsRange(): StatsRange {
  const v = localStorage.getItem(RANGE_KEY)
  // Anche le scelte salvate dalle versioni con i vecchi preimpostati (7 giorni, 3 mesi…) tornano al predefinito.
  return STATS_RANGES.find((r) => r === v) ?? DEFAULT_STATS_RANGE
}

export function setStatsRange(r: StatsRange): void {
  localStorage.setItem(RANGE_KEY, r)
}

function dateToInputString(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Data odierna in formato "YYYY-MM-DD" (fuso orario locale), per i vincoli min/max degli input date. */
export function todayDateString(): string {
  return dateToInputString(new Date())
}

export interface CustomDateRange {
  /** "YYYY-MM-DD" */
  from: string
  /** "YYYY-MM-DD" */
  to: string
}

export function getCustomDateRange(): CustomDateRange {
  const from = localStorage.getItem(CUSTOM_FROM_KEY)
  const to = localStorage.getItem(CUSTOM_TO_KEY)
  // Senza scelta: dal primo del mese a oggi.
  return { from: from ?? currentMonthDateRange().from, to: to ?? todayDateString() }
}

export function setCustomDateRange(range: CustomDateRange): void {
  localStorage.setItem(CUSTOM_FROM_KEY, range.from)
  localStorage.setItem(CUSTOM_TO_KEY, range.to)
}

/** Dal primo giorno del mese a oggi. */
function currentMonthDateRange(): CustomDateRange {
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth(), 1)
  return { from: dateToInputString(first), to: dateToInputString(now) }
}

/** Un intervallo libero è valido se ha entrambe le date e la prima non viene dopo la seconda. */
export function isValidCustomRange(range: { from: string; to: string }): boolean {
  return range.from !== '' && range.to !== '' && range.from <= range.to
}

/**
 * Estremi del periodo in millisecondi. Mese e anno corrente vanno dalla mezzanotte locale del primo giorno a oggi
 * (senza limite finale): il valore finisce nella chiave della query e se cambiasse a ogni render la query
 * ripartirebbe di continuo (la pagina restava sul caricamento per sempre).
 */
export function rangeToTimestamps(
  range: StatsRange,
  custom: CustomDateRange,
): { fromTs: number; toTs: number | null } {
  if (range === 'custom') {
    return {
      fromTs: new Date(`${custom.from}T00:00:00`).getTime(),
      toTs: new Date(`${custom.to}T23:59:59.999`).getTime(),
    }
  }
  const now = new Date()
  const first = range === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1) : new Date(now.getFullYear(), 0, 1)
  return { fromTs: first.getTime(), toTs: null }
}
