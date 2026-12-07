import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatCentsPlain } from '../lib/money'
import { formatShortDate } from '../lib/date'
import { categoryLabel } from '../i18n'
import { useCategories } from '../hooks/useItems'
import { useStats } from '../hooks/useStats'
import {
  type StatsRange,
  type CustomDateRange,
  getStatsRange,
  setStatsRange,
  getCustomDateRange,
  setCustomDateRange,
  currentMonthDateRange,
  todayDateString,
  rangeToTimestamps,
} from '../lib/statsRange'
import { BottomSheet } from '../components/BottomSheet'
import { BackButton } from '../components/BackButton'

const PRESET_RANGES: StatsRange[] = ['7d', '30d', '3m', '6m', 'all']

export function StatisticheScreen() {
  const { t } = useTranslation()

  const [range, setRangeState] = useState<StatsRange>(() => getStatsRange())
  const [customRange, setCustomRangeState] = useState<CustomDateRange>(() => getCustomDateRange())
  const [customOpen, setCustomOpen] = useState(false)
  const [draftFrom, setDraftFrom] = useState('')
  const [draftTo, setDraftTo] = useState('')

  const { fromTs, toTs } = rangeToTimestamps(range, customRange)
  const { data: stats, isLoading } = useStats(fromTs, toTs)
  const { data: categories = [] } = useCategories()

  const catLabelMap = Object.fromEntries(
    categories.map((c) => [c.name, categoryLabel(t, c.name)]),
  )

  function handleRangeSelect(r: StatsRange) {
    if (r === 'custom') {
      setDraftFrom(customRange.from)
      setDraftTo(customRange.to)
      setCustomOpen(true)
    } else {
      setStatsRange(r)
      setRangeState(r)
    }
  }

  function applyCustomRange(next: CustomDateRange) {
    setCustomDateRange(next)
    setCustomRangeState(next)
    setStatsRange('custom')
    setRangeState('custom')
    setCustomOpen(false)
  }

  function handleCurrentMonth() {
    applyCustomRange(currentMonthDateRange())
  }

  function handleCustomApply() {
    if (!draftFrom || !draftTo || draftFrom > draftTo) return
    applyCustomRange({ from: draftFrom, to: draftTo })
  }

  function rangeLabel(r: StatsRange): string {
    if (r !== 'custom') return t(`statistiche.range.${r}`)
    if (range !== 'custom' || fromTs === null || toTs === null) return t('statistiche.range.customLabel')
    return `${formatShortDate(fromTs)} – ${formatShortDate(toTs)}`
  }

  if (isLoading) {
    return (
      <div className="flex-1 overflow-y-auto px-5 pb-[120px] flex items-center justify-center">
        <div className="text-t-muted text-sm">{t('common.confirm')}</div>
      </div>
    )
  }

  const isEmpty = !stats || stats.sessionCount === 0

  return (
    <div className="flex-1 overflow-y-auto px-5 pb-[120px]">
      {/* Header */}
      <div className="flex items-center gap-2 pt-2 pb-[14px]">
        <BackButton />
        <span className="text-[26px] font-normal tracking-[-0.5px] text-t-fg">{t('statistiche.title')}</span>
      </div>

      {/* Selettore range */}
      <div className="overflow-x-auto -mx-5 px-5 pb-[14px]">
        <div className="flex gap-2 w-max">
          {PRESET_RANGES.map((r) => (
            <button
              key={r}
              onClick={() => handleRangeSelect(r)}
              className="px-3 py-[6px] rounded-full text-[13px] font-normal whitespace-nowrap transition-colors"
              style={{
                background: range === r ? 'var(--t-accent)' : 'var(--t-bg)',
                color: range === r ? 'var(--t-on)' : 'var(--t-muted)',
              }}
            >
              {rangeLabel(r)}
            </button>
          ))}
          <button
            onClick={() => handleRangeSelect('custom')}
            className="px-3 py-[6px] rounded-full text-[13px] font-normal whitespace-nowrap transition-colors"
            style={{
              background: range === 'custom' ? 'var(--t-accent)' : 'var(--t-bg)',
              color: range === 'custom' ? 'var(--t-on)' : 'var(--t-muted)',
            }}
          >
            {rangeLabel('custom')}
          </button>
        </div>
      </div>

      {isEmpty ? (
        <div className="flex flex-col items-center justify-center pt-16 text-center">
          <div className="text-[48px] mb-4">📊</div>
          <div className="text-[18px] font-normal text-t-fg mb-2">{t('statistiche.emptyTitle')}</div>
          <div className="text-[14px] text-t-muted">{t('statistiche.emptyBody')}</div>
        </div>
      ) : (
        <>
          {/* Riepilogo globale */}
          <div className="bg-t-surface rounded-[20px] p-[18px] mb-4">
            <div className="text-[12px] font-normal tracking-[1.2px] text-t-muted uppercase mb-3">
              {t('statistiche.globalTitle')}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <StatCell label={t('statistiche.totalSpent')} value={`€${formatCentsPlain(stats.totalCents)}`} big />
              <StatCell label={t('statistiche.outOfPocketTotal')} value={`€${formatCentsPlain(stats.outOfPocketCents)}`} big />
              <StatCell label={t('statistiche.sessions')} value={String(stats.sessionCount)} />
              <StatCell label={t('statistiche.avgPerSession')} value={`€${formatCentsPlain(stats.avgCents)}`} />
              {stats.topSupermarketName && (
                <StatCell label={t('statistiche.favoriteSupermarket')} value={stats.topSupermarketName} />
              )}
            </div>
          </div>

          {/* Buoni pasto e di tasca tua */}
          {stats.totalCents > 0 && (
            <div className="bg-t-surface rounded-[20px] p-[18px] mb-4">
              <div className="text-[12px] font-normal tracking-[1.2px] text-t-muted uppercase mb-3">
                {t('statistiche.buoniTitle')}
              </div>
              <BuoniSplit
                totalCents={stats.totalCents}
                buoniCoveredCents={stats.buoniCoveredCents}
                outOfPocketCents={stats.outOfPocketCents}
                buoniCount={stats.buoniCount}
              />
            </div>
          )}

          {/* Andamento settimanale */}
          <div className="bg-t-surface rounded-[20px] p-[18px] mb-4">
            <div className="text-[12px] font-normal tracking-[1.2px] text-t-muted uppercase mb-4">
              {t('statistiche.weeklyTitle')}
            </div>
            <WeeklyBarChart weeklyTotals={stats.weeklyTotals} />
          </div>

          {/* Top articoli */}
          {stats.topItems.length > 0 && (
            <div className="bg-t-surface rounded-[20px] p-[18px] mb-4">
              <div className="text-[12px] font-normal tracking-[1.2px] text-t-muted uppercase mb-3">
                {t('statistiche.topItemsTitle')}
              </div>
              <div className="flex flex-col gap-0">
                {stats.topItems.map((item, i) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between py-[11px]"
                    style={{ borderBottom: i < stats.topItems.length - 1 ? '1px solid var(--t-line)' : 'none' }}
                  >
                    <span className="text-[15px] text-t-fg">{item.name}</span>
                    <span className="text-[13px] text-t-muted tabular-nums">
                      ×{item.purchaseCount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Ripartizione per categoria */}
          {stats.categoryBreakdown.length > 0 && (
            <div className="bg-t-surface rounded-[20px] p-[18px] mb-4">
              <div className="text-[12px] font-normal tracking-[1.2px] text-t-muted uppercase mb-3">
                {t('statistiche.categoryTitle')}
              </div>
              <CategoryBreakdownList
                breakdown={stats.categoryBreakdown}
                catLabelMap={catLabelMap}
              />
            </div>
          )}
        </>
      )}

      {/* Bottom sheet range di date personalizzato */}
      <BottomSheet open={customOpen} onClose={() => setCustomOpen(false)} hasInput>
        <div className="text-[20px] font-normal text-t-fg px-0.5 pb-[14px]">
          {t('statistiche.range.customTitle')}
        </div>
        <button
          onClick={handleCurrentMonth}
          className="w-full mb-4 py-[13px] rounded-[14px] text-[15px] font-normal text-t-fg bg-t-surface2 active:bg-t-line"
        >
          {t('statistiche.range.currentMonth')}
        </button>
        <div className="flex items-center gap-3 mb-4">
          <div className="flex-1">
            <div className="text-[11px] text-t-muted mb-1 px-0.5">{t('statistiche.range.from')}</div>
            <input
              type="date"
              value={draftFrom}
              max={draftTo || todayDateString()}
              onChange={(e) => setDraftFrom(e.target.value)}
              onPointerDown={(e) => e.stopPropagation()}
              data-vaul-no-drag
              className="w-full bg-t-surface2 rounded-[12px] px-3 py-[10px] text-[15px] text-t-fg outline-none"
            />
          </div>
          <div className="flex-1">
            <div className="text-[11px] text-t-muted mb-1 px-0.5">{t('statistiche.range.to')}</div>
            <input
              type="date"
              value={draftTo}
              min={draftFrom}
              max={todayDateString()}
              onChange={(e) => setDraftTo(e.target.value)}
              onPointerDown={(e) => e.stopPropagation()}
              data-vaul-no-drag
              className="w-full bg-t-surface2 rounded-[12px] px-3 py-[10px] text-[15px] text-t-fg outline-none"
            />
          </div>
        </div>
        <button
          onClick={handleCustomApply}
          disabled={!draftFrom || !draftTo || draftFrom > draftTo}
          className="w-full py-[15px] rounded-[16px] text-[16px] font-normal text-t-on disabled:opacity-40"
          style={{ background: 'var(--t-accent)' }}
        >
          {t('statistiche.range.customApply')}
        </button>
      </BottomSheet>
    </div>
  )
}

function StatCell({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="bg-t-surface2 rounded-[14px] px-[14px] py-[12px]">
      <div className="text-[11px] text-t-muted mb-[3px]">{label}</div>
      <div className={`text-t-fg font-normal tabular-nums ${big ? 'text-[22px]' : 'text-[18px]'}`}>
        {value}
      </div>
    </div>
  )
}

function BuoniSplit({
  totalCents,
  buoniCoveredCents,
  outOfPocketCents,
  buoniCount,
}: {
  totalCents: number
  buoniCoveredCents: number
  outOfPocketCents: number
  buoniCount: number
}) {
  const { t } = useTranslation()
  // Percentuali sul totale speso; la seconda è il complemento così la somma fa sempre 100.
  const buoniPct = Math.round((buoniCoveredCents / totalCents) * 100)
  const oopPct = 100 - buoniPct
  return (
    <>
      <div className="flex h-[10px] rounded-full overflow-hidden bg-t-bg">
        <div className="h-full bg-t-faint" style={{ width: `${(buoniCoveredCents / totalCents) * 100}%` }} />
        <div className="h-full bg-t-accent" style={{ width: `${(outOfPocketCents / totalCents) * 100}%` }} />
      </div>
      <div className="flex flex-col gap-[10px] mt-[14px] tabular-nums">
        <div className="flex items-center justify-between text-[15px] text-t-fg">
          <span className="flex items-center gap-2">
            <span className="w-[10px] h-[10px] rounded-[3px] bg-t-faint" />
            {t('statistiche.buoniCovered')}
          </span>
          <span>
            €{formatCentsPlain(buoniCoveredCents)} <span className="text-[13px] text-t-muted">· {buoniPct}%</span>
          </span>
        </div>
        <div className="flex items-center justify-between text-[15px] text-t-fg">
          <span className="flex items-center gap-2">
            <span className="w-[10px] h-[10px] rounded-[3px] bg-t-accent" />
            {t('statistiche.outOfPocket')}
          </span>
          <span>
            €{formatCentsPlain(outOfPocketCents)} <span className="text-[13px] text-t-muted">· {oopPct}%</span>
          </span>
        </div>
        <div className="flex items-center justify-between text-[13px] text-t-muted">
          <span>{t('statistiche.buoniUsed')}</span>
          <span>{buoniCount}</span>
        </div>
      </div>
    </>
  )
}

function CategoryBreakdownList({
  breakdown,
  catLabelMap,
}: {
  breakdown: Array<{ name: string; totalCents: number }>
  catLabelMap: Record<string, string>
}) {
  const total = breakdown.reduce((s, c) => s + c.totalCents, 0)
  return (
    <div className="flex flex-col gap-3">
      {breakdown.map((cat) => {
        const pct = total > 0 ? (cat.totalCents / total) * 100 : 0
        return (
          <div key={cat.name}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[14px] text-t-fg">
                {catLabelMap[cat.name] ?? cat.name}
              </span>
              <span className="text-[13px] text-t-muted tabular-nums">
                €{formatCentsPlain(cat.totalCents)}
              </span>
            </div>
            <div className="h-[6px] bg-t-bg rounded-full overflow-hidden">
              <div
                className="h-full bg-t-accent rounded-full"
                style={{ width: `${pct.toFixed(1)}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function WeeklyBarChart({ weeklyTotals }: { weeklyTotals: Array<{ weekKey: string; totalCents: number }> }) {
  const firstNonEmpty = weeklyTotals.findIndex((w) => w.totalCents > 0)
  const visible = firstNonEmpty === -1 ? weeklyTotals.slice(-1) : weeklyTotals.slice(firstNonEmpty)
  const max = Math.max(...visible.map((w) => w.totalCents), 1)
  const BAR_HEIGHT = 80
  const AMOUNT_LABEL_HEIGHT = 14

  return (
    <div className="overflow-x-auto -mx-[18px] px-[18px]">
      <div className="flex items-end gap-[6px]" style={{ minWidth: visible.length * 40 }}>
        {visible.map((w) => {
          const h = Math.max(3, Math.round((w.totalCents / max) * BAR_HEIGHT))
          const [y, m, d] = w.weekKey.split('-').map(Number)
          const date = new Date(Date.UTC(y, m - 1, d))
          const dayLabel = `${date.getUTCDate()}/${date.getUTCMonth() + 1}`
          const hasData = w.totalCents > 0
          const euroLabel = hasData ? `€${Math.round(w.totalCents / 100)}` : ''
          return (
            <div key={w.weekKey} className="flex-1 flex flex-col items-center gap-1 min-w-0">
              <div className="relative w-full" style={{ height: BAR_HEIGHT + AMOUNT_LABEL_HEIGHT }}>
                {hasData && (
                  <div
                    className="absolute left-0 right-0 text-center text-[9px] text-t-muted tabular-nums leading-none"
                    style={{ bottom: h + 3 }}
                  >
                    {euroLabel}
                  </div>
                )}
                <div
                  className="absolute bottom-0 left-0 right-0 rounded-[4px]"
                  style={{ height: h, background: hasData ? 'var(--t-accent)' : 'var(--t-line)' }}
                />
              </div>
              <div className="text-[10px] text-t-muted tabular-nums">{dayLabel}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
