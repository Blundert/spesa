import type { CSSProperties } from 'react'

interface DateFieldProps {
  value: string
  onChange: (value: string) => void
  min?: string
  max?: string
  label?: string
  /** `bar`: filtri sulle pagine desktop. `sheet`: campo a tutta larghezza dentro un bottom sheet. */
  variant?: 'bar' | 'sheet'
}

const BASE: CSSProperties = {
  boxSizing: 'border-box',
  color: 'var(--t-fg)',
  fontFamily: 'inherit',
  outline: 'none',
}

const VARIANTS: Record<NonNullable<DateFieldProps['variant']>, CSSProperties> = {
  bar: {
    padding: '8px 12px',
    borderRadius: '10px',
    border: '1px solid var(--t-line)',
    background: 'var(--t-surface)',
    fontSize: '13px',
  },
  sheet: {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '12px',
    border: 'none',
    background: 'var(--t-surface2)',
    fontSize: '15px',
  },
}

/**
 * Campo data nativo (formato e calendario sono del browser) con l'aspetto dei campi dell'app: stessi token di colore
 * in tutti i temi. Dentro un bottom sheet non deve far partire il trascinamento.
 */
export function DateField({ value, onChange, min, max, label, variant = 'bar' }: DateFieldProps) {
  return (
    <input
      type="date"
      className="date-field"
      value={value}
      min={min}
      max={max}
      aria-label={label}
      onChange={(e) => onChange(e.target.value)}
      onPointerDown={(e) => e.stopPropagation()}
      data-vaul-no-drag
      style={{ ...BASE, ...VARIANTS[variant] }}
    />
  )
}
