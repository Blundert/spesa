import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DateField } from '../../components/DateField'
import {
  type CustomDateRange,
  type StatsRange,
  isValidCustomRange,
  todayDateString,
} from '../../lib/statsRange'

interface RangeSelectorProps {
  range: StatsRange
  custom: CustomDateRange
  onSelect: (range: StatsRange) => void
  onApplyCustom: (range: CustomDateRange) => void
}

const OPTIONS: { labelKey: string; value: StatsRange }[] = [
  { labelKey: 'statistiche.range.month', value: 'month' },
  { labelKey: 'statistiche.range.year', value: 'year' },
  { labelKey: 'statistiche.range.customLabel', value: 'custom' },
]

/** Le due date dell'intervallo libero: si applicano appena sono valide (prima non dopo la seconda). */
function CustomDates({ custom, onApply }: { custom: CustomDateRange; onApply: (range: CustomDateRange) => void }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(custom)

  function change(next: CustomDateRange) {
    setDraft(next)
    if (isValidCustomRange(next)) onApply(next)
  }

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--t-muted)' }}>
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
        {t('statistiche.range.from')}
        <DateField
          value={draft.from}
          max={draft.to || todayDateString()}
          onChange={(from) => change({ ...draft, from })}
          label={t('statistiche.range.from')}
        />
      </label>
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
        {t('statistiche.range.to')}
        <DateField
          value={draft.to}
          min={draft.from}
          max={todayDateString()}
          onChange={(to) => change({ ...draft, to })}
          label={t('statistiche.range.to')}
        />
      </label>
    </div>
  )
}

export function RangeSelector({ range, custom, onSelect, onApplyCustom }: RangeSelectorProps) {
  const { t } = useTranslation()
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '12px', flexWrap: 'wrap' }}>
      {range === 'custom' && <CustomDates custom={custom} onApply={onApplyCustom} />}
      <div
        style={{
          display: 'inline-flex',
          background: 'var(--t-line)',
          borderRadius: '10px',
          padding: '3px',
          gap: '2px',
        }}
      >
        {OPTIONS.map((opt) => {
          const isActive = opt.value === range
          return (
            <button
              key={opt.value}
              onClick={() => onSelect(opt.value)}
              style={{
                padding: '6px 14px',
                borderRadius: '8px',
                border: 'none',
                background: isActive ? 'var(--t-surface)' : 'transparent',
                color: isActive ? 'var(--t-fg)' : 'var(--t-muted)',
                fontSize: '13px',
                fontWeight: isActive ? 500 : 400,
                cursor: 'pointer',
                transition: 'background 0.15s, color 0.15s',
                boxShadow: isActive ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              {t(opt.labelKey)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
