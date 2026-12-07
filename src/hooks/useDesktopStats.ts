import { useQuery } from '@tanstack/react-query'
import { qk } from '../db/queryKeys'
import { getStats } from '../db/repositories/stats'
import {
  getSupermarketStats,
  getDayOfWeekPattern,
  getCategoryEvolution,
  getBudgetEfficiency,
} from '../db/repositories/statsExtended'
import { currentWeek } from '../lib/date'
import { getWeekStartDay } from '../lib/weekSettings'

export function useDesktopStats(fromTs: number | null, toTs: number | null) {
  const weekStartDay = getWeekStartDay()
  const weekKey = currentWeek()

  const stats = useQuery({
    queryKey: [...qk.stats(), weekStartDay, fromTs, toTs, 'desktop'],
    queryFn: () => getStats(weekKey, weekStartDay, fromTs, toTs),
  })

  const supermarketStats = useQuery({
    queryKey: ['desktopSupermarketStats', fromTs, toTs],
    queryFn: () => getSupermarketStats(fromTs, toTs),
  })

  const dayPattern = useQuery({
    queryKey: ['desktopDayPattern', fromTs, toTs],
    queryFn: () => getDayOfWeekPattern(fromTs, toTs),
  })

  const categoryEvolution = useQuery({
    queryKey: ['desktopCategoryEvolution', weekStartDay, fromTs, toTs],
    queryFn: () => getCategoryEvolution(weekKey, weekStartDay, fromTs, toTs),
  })

  const budgetEfficiency = useQuery({
    queryKey: ['desktopBudgetEfficiency', weekStartDay, fromTs, toTs],
    queryFn: () => getBudgetEfficiency(weekKey, weekStartDay, fromTs, toTs),
  })

  return { stats, supermarketStats, dayPattern, categoryEvolution, budgetEfficiency }
}
