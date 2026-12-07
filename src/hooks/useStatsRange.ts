import { useState } from 'react'
import {
  type StatsRange,
  type CustomDateRange,
  getStatsRange,
  setStatsRange,
  getCustomDateRange,
  setCustomDateRange,
  rangeToTimestamps,
} from '../lib/statsRange'

/**
 * Periodo delle statistiche (mese corrente, anno corrente o libero), salvato sul dispositivo e uguale su mobile e
 * desktop. `fromTs`/`toTs` vanno nelle chiavi delle query.
 */
export function useStatsRange() {
  const [range, setRangeState] = useState<StatsRange>(() => getStatsRange())
  const [custom, setCustomState] = useState<CustomDateRange>(() => getCustomDateRange())
  const { fromTs, toTs } = rangeToTimestamps(range, custom)

  function select(next: StatsRange) {
    setStatsRange(next)
    setRangeState(next)
  }

  /** Applica un intervallo libero (già validato) e lo seleziona. */
  function applyCustom(next: CustomDateRange) {
    setCustomDateRange(next)
    setCustomState(next)
    select('custom')
  }

  return { range, custom, fromTs, toTs, select, applyCustom }
}
