import { useState, useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, Link, useRouterState, useNavigate } from '@tanstack/react-router'
import { currentWeek } from '../lib/date'
import { formatCentsPlain } from '../lib/money'
import { weekSpendSummary } from '../lib/budgetSelectors'
import { useWeekBudget, useSessionsByWeek, useCreateSession } from '../hooks/useShopping'
import { useSupermarkets } from '../hooks/useItems'
import { useAutoSync } from '../hooks/useAutoSync'
import { useMergeNavigator } from '../hooks/useMergeNavigator'
import { useActiveList } from '../hooks/useShoppingLists'
import { getDebugViewport, onDebugViewportChange } from '../lib/debugFlag'
import { getDefaultBuonoValueCents } from '../lib/buoniSettings'
import { isPrimaryPath, rememberPrimary } from '../lib/primarySection'
import { navTransition } from '../lib/navTransition'
import { qk } from '../db/queryKeys'
import { useQuery } from '@tanstack/react-query'
import { db } from '../db/db'
import { BottomSheet } from './BottomSheet'
import { BuoniSteppers } from './BuoniSheet'
import { WeekSummary } from './WeekSummary'
import { ListPickerRow } from './ListPickerRow'
import { displayName, isReadOnly } from '../lib/sharedLists'
import { useGithubSharing } from '../hooks/useGithubSharing'
import { useJoinShopping } from '../hooks/useSharedLists'
import { activeLists } from '../lib/activeList'
import { onTourPillSheet } from '../tutorial/tutorialStore'

const isoWeek = currentWeek()

function usePurchasesForWeek() {
  return useQuery({
    queryKey: qk.purchasesForWeek(isoWeek),
    queryFn: async () => {
      const sessions = await db.sessions.where('isoWeek').equals(isoWeek).toArray()
      if (!sessions.length) return []
      const all = await Promise.all(
        sessions.map((s) => db.purchases.where('sessionId').equals(s.id as number).toArray()),
      )
      return all.flat()
    },
  })
}

export function AppShell() {
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [newBuoni, setNewBuoni] = useState(0)
  const [newVal, setNewVal] = useState(getDefaultBuonoValueCents)
  const [newListId, setNewListId] = useState<number | undefined>(undefined)
  const [showDebug, setShowDebug] = useState(getDebugViewport())
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const href = useRouterState({ select: (s) => s.location.href })

  useAutoSync()
  useMergeNavigator()
  useEffect(() => rememberPrimary(pathname, href), [pathname, href])

  // Animazione della pagina che entra, calcolata confrontando con il percorso precedente.
  const [nav, setNav] = useState({ pathname, cls: '' })
  if (nav.pathname !== pathname) setNav({ pathname, cls: `nav-${navTransition(nav.pathname, pathname)}` })
  useEffect(() => onDebugViewportChange(() => setShowDebug(getDebugViewport())), [])

  const { data: budget } = useWeekBudget(isoWeek)
  const { data: sessions = [] } = useSessionsByWeek(isoWeek)
  const { data: purchases = [] } = usePurchasesForWeek()
  const { lists, list } = useActiveList()
  const { data: supermarkets = [] } = useSupermarkets()
  const supermarketNames = Object.fromEntries(supermarkets.map((s) => [s.id ?? 0, s.name]))
  const createSession = useCreateSession(isoWeek)

  const summary = weekSpendSummary(sessions, purchases, budget?.buoniAvailable ?? 0)
  // Una lista condivisa in sola lettura non può far partire una spesa.
  const startableLists = activeLists(lists).filter((l) => !isReadOnly(l))

  // Init della config nuova spesa nel click di apertura (no effetto → no lint).
  const openNewShopping = () => {
    setNewBuoni(summary.buoniRemaining)
    setNewVal(getDefaultBuonoValueCents())
    setNewListId(startableLists.find((l) => l.id === list?.id)?.id ?? startableLists[0]?.id)
    setSheetOpen(true)
  }
  // Il tour apre il pannello per mostrare buoni e "Inizia la spesa", poi lo richiude.
  useEffect(
    () =>
      onTourPillSheet((open) => {
        if (open) openNewShopping()
        else setSheetOpen(false)
      }),
  )

  // Spesa già iniziata da un'altra persona su questa lista condivisa: si può partire con le sue impostazioni.
  const joinShopping = useJoinShopping()
  const sharing = useGithubSharing()
  const chosenList = startableLists.find((l) => l.id === newListId) ?? startableLists[0]
  const joining = !sharing || sessions.some((s) => s.finishedAt === null) ? undefined : chosenList?.shared?.shopping?.[0]
  const joiningName = joining ? displayName(chosenList?.shared, joining.by) : ''

  const startShopping = async () => {
    setSheetOpen(false)
    if (joining && chosenList?.id !== undefined) {
      await joinShopping(joining, chosenList.id)
      return
    }
    const buoni = newBuoni
    const val = newVal
    const chosen = chosenList
    const listId = chosen?.id
    // Lista con supermercato: la spesa parte subito lì (se non ce n'è già una in corso).
    const storeId = chosen?.supermarketId
    if (
      listId !== undefined &&
      storeId != null &&
      supermarkets.some((s) => s.id === storeId) &&
      !sessions.some((s) => s.finishedAt === null)
    ) {
      await createSession.mutateAsync({ supermarketId: storeId, buoniSpent: buoni, buoniValueCents: val, listId })
    }
    setTimeout(() => void navigate({ to: '/spesa', search: { buoni, val, list: listId } }), 300)
  }

  return (
    <div className="relative w-full h-full bg-t-bg overflow-hidden">
      {showDebug && <ViewportDebug />}
      {/* ── SCREEN ── */}
      <div className="absolute inset-0 bg-t-bg flex flex-col overflow-hidden">
        {/* Spazio in alto: con status bar 'default' la web view parte già sotto la status bar,
            quindi serve solo un po' di respiro (e si adatta se mai si riattiva viewport-fit=cover). */}
        <div className="flex-none" style={{ height: 'max(16px, env(safe-area-inset-top))' }} />

        {/* Screen content — fade in basso stile Claude (mask sull'opacità del contenuto) */}
        <div className="flex-1 flex flex-col overflow-hidden scroll-fade-bottom">
          <div key={pathname} className={`flex-1 flex flex-col min-h-0 ${nav.cls}`}>
            <Outlet />
          </div>
        </div>

        {/* Barra fissa: pill riepilogo + cerchio menu, galleggianti.
            absolute dentro lo shell, che ora riempie esattamente il viewport (position: fixed
            in main.tsx): così resta sempre a 18px+safe-area dal fondo reale, senza saltare. */}
        <div
          className="absolute left-0 right-0 z-[20] px-[18px] flex items-stretch gap-2.5"
          style={{ bottom: 'calc(18px + env(safe-area-inset-bottom))' }}
        >
          <button
            data-tour="session-pill"
            onClick={openNewShopping}
            className="flex-1 bg-t-surface rounded-3xl px-5 py-3 flex items-center justify-between active:scale-[.99] transition-transform text-left"
          >
            <div>
              <div className="flex items-baseline text-t-fg">
                <span className="text-base text-t-faint mr-0.5">€</span>
                <span className="text-2xl font-normal tabular-nums tracking-tight">
                  {formatCentsPlain(summary.outOfPocketCents)}
                </span>
              </div>
              <div className="text-[11px] text-t-muted mt-0.5">{t('home.outOfPocket')}</div>
            </div>
            <div className="text-right">
              <div className="text-[13px] text-t-text2 tabular-nums">€{formatCentsPlain(summary.totalSpentCents)} {t('common.spentWord')}</div>
              <div className="text-[13px] text-t-muted mt-0.5 tabular-nums">{summary.buoniSpentCount} {t('common.buoni')}</div>
            </div>
          </button>
          <button
            data-tour="menu-button"
            onClick={() => setMenuOpen(true)}
            aria-label={t('nav.openMenu')}
            className="flex-none self-center w-14 h-14 rounded-full bg-t-accent flex items-center justify-center active:scale-[.95] transition-transform"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--t-on)" strokeWidth="2" strokeLinecap="round">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        </div>
      </div>

      {/* Pannello della pill: riepilogo settimana + nuova spesa (buoni pre-compilati coi rimanenti) */}
      <NewShoppingSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        summary={
          <WeekSummary
            isoWeek={isoWeek}
            summary={summary}
            sessions={sessions}
            purchases={purchases}
            onNavigate={() => setSheetOpen(false)}
          />
        }
        buoni={newBuoni}
        valueCents={newVal}
        onBuoni={setNewBuoni}
        onValue={setNewVal}
        onStart={() => void startShopping()}
        joinInfo={
          joining
            ? t('shared.shoppingInfo', {
                name: joiningName,
                store: joining.supermarketName,
                buoni: joining.buoniSpent,
                value: formatCentsPlain(joining.buoniValueCents),
              })
            : undefined
        }
        startLabel={joining ? t('shared.shoppingJoin', { name: joiningName }) : undefined}
        listRow={
          <ListPickerRow
            lists={startableLists}
            value={newListId}
            onChange={setNewListId}
            supermarketNames={supermarketNames}
          />
        }
      />

      {/* Menu di navigazione (bottom sheet) */}
      <MenuSheet open={menuOpen} onClose={() => setMenuOpen(false)} pathname={pathname} />
    </div>
  )
}

function NewShoppingSheet({
  open,
  onClose,
  buoni,
  valueCents,
  onBuoni,
  onValue,
  onStart,
  summary,
  listRow,
  joinInfo,
  startLabel,
}: {
  summary: ReactNode
  listRow: ReactNode
  /** Spesa già iniziata da un'altra persona (lista condivisa): al posto dei buoni si mostra cosa ha scelto. */
  joinInfo?: string
  startLabel?: string
  open: boolean
  onClose: () => void
  buoni: number
  valueCents: number
  onBuoni: (n: number) => void
  onValue: (v: number) => void
  onStart: () => void
}) {
  const { t } = useTranslation()
  return (
    <BottomSheet open={open} onClose={onClose}>
      {summary}
      <div data-tour="new-shopping">
        <div className="text-[12px] font-normal tracking-[1.4px] text-t-muted uppercase px-0.5 pb-[14px]">
          {t('spesa.newTitle')}
        </div>
        {joinInfo ? (
          <div className="mb-3">
            <div className="mb-3">{listRow}</div>
            <p className="text-[14px] text-t-text2 leading-relaxed px-0.5" data-testid="shopping-join-info">
              {joinInfo}
            </p>
          </div>
        ) : (
          <BuoniSteppers buoni={buoni} valueCents={valueCents} onBuoni={onBuoni} onValue={onValue} top={listRow} />
        )}
        <button
          onClick={onStart}
          className="w-full bg-t-accent text-t-on text-[17px] font-normal py-[17px] rounded-[18px] flex items-center justify-center gap-2 active:scale-[.98] transition-transform"
        >
          {startLabel ?? t('nav.startShopping')}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </BottomSheet>
  )
}

function MenuSheet({
  open,
  onClose,
  pathname,
}: {
  open: boolean
  onClose: () => void
  pathname: string
}) {
  const { t } = useTranslation()
  const groups: { title?: string; items: { to: string; label: string }[] }[] = [
    {
      title: t('nav.groupSpending'),
      items: [
        { to: '/storico', label: t('nav.history') },
        { to: '/statistiche', label: t('nav.statistics') },
      ],
    },
    {
      title: t('nav.groupManage'),
      items: [
        { to: '/liste', label: t('nav.lists') },
        { to: '/catalogo', label: t('nav.catalog') },
        { to: '/piatti', label: t('nav.dishes') },
        { to: '/supermercati', label: t('nav.supermarkets') },
        { to: '/sincronizzazione', label: t('nav.sync') },
      ],
    },
    { items: [{ to: '/impostazioni', label: t('nav.settings') }] },
  ]
  // Fuori dalle sezioni principali le pagine del menu si sostituiscono a vicenda.
  const replace = !isPrimaryPath(pathname)
  return (
    <BottomSheet open={open} onClose={onClose}>
      {groups.map((group, g) => (
        <div key={g} className={g < groups.length - 1 ? 'mb-[18px]' : ''}>
          {group.title && (
            <div className="text-[12px] font-normal tracking-[1.4px] text-t-muted uppercase px-0.5 pb-2">
              {group.title}
            </div>
          )}
          <div className="bg-t-surface2 rounded-[18px] overflow-hidden">
            {group.items.map((item, i) => {
              const active = pathname === item.to
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  replace={replace}
                  onClick={onClose}
                  className="flex items-center justify-between px-[18px] py-[15px] active:opacity-50"
                  style={{ borderBottom: i < group.items.length - 1 ? '1px solid var(--t-line3)' : 'none' }}
                >
                  <span className={`text-[17px] text-t-fg ${active ? 'font-semibold' : 'font-normal'}`}>
                    {item.label}
                  </span>
                  {active ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--t-fg)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12l4 4 10-10" />
                    </svg>
                  ) : (
                    <ChevronRight />
                  )}
                </Link>
              )
            })}
          </div>
        </div>
      ))}
    </BottomSheet>
  )
}

function ChevronRight() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--t-chev)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}

// TEMPORANEO: riquadro diagnostico per capire perché lo shell non riempie lo schermo su iOS.
// Da rimuovere una volta individuata e risolta la causa.
function ViewportDebug() {
  const [txt, setTxt] = useState('…')
  useEffect(() => {
    const probe = document.createElement('div')
    probe.style.cssText =
      'position:fixed;inset:0;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);visibility:hidden;pointer-events:none'
    document.body.appendChild(probe)
    const read = () => {
      const cs = getComputedStyle(probe)
      const vv = window.visualViewport
      const shell = document.querySelector('[data-vaul-drawer-wrapper]')
      const r = shell?.getBoundingClientRect()
      const nav = window.navigator as Navigator & { standalone?: boolean }
      setTxt(
        [
          `inner ${window.innerHeight} · client ${document.documentElement.clientHeight}`,
          `vv ${vv ? Math.round(vv.height) : '-'} · screen ${window.screen.height} · dpr ${window.devicePixelRatio}`,
          `safe top ${cs.paddingTop} · bottom ${cs.paddingBottom}`,
          r ? `shell top ${Math.round(r.top)} · bottom ${Math.round(r.bottom)} · h ${Math.round(r.height)}` : 'no shell',
          `GAP bottom ${r ? Math.round(window.innerHeight - r.bottom) : '-'}`,
          `standalone ${String(nav.standalone)}`,
        ].join('\n'),
      )
    }
    const raf = requestAnimationFrame(read)
    const id = setInterval(read, 1000)
    window.addEventListener('resize', read)
    window.visualViewport?.addEventListener('resize', read)
    return () => {
      cancelAnimationFrame(raf)
      clearInterval(id)
      window.removeEventListener('resize', read)
      window.visualViewport?.removeEventListener('resize', read)
      probe.remove()
    }
  }, [])
  return (
    <div
      style={{
        position: 'fixed',
        top: 56,
        left: 8,
        zIndex: 9999,
        background: 'rgba(200,0,0,.92)',
        color: 'var(--t-on)',
        font: '10px/1.45 ui-monospace, monospace',
        padding: '6px 9px',
        borderRadius: 8,
        whiteSpace: 'pre',
        pointerEvents: 'none',
      }}
    >
      {txt}
    </div>
  )
}
