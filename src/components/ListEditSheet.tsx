import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { ShoppingList, Supermarket } from '../db/types'
import { useArchiveList, useCreateList, useShoppingLists, useUpdateList, useUsualItems } from '../hooks/useShoppingLists'
import { useItems } from '../hooks/useItems'
import { SuggestionPicker } from './SuggestionPicker'
import { AUTO_USUAL_LIMIT } from '../lib/listSuggestions'
import { setActiveListId } from '../lib/activeList'
import { BottomSheet } from './BottomSheet'
import { useGithubSharing } from '../hooks/useGithubSharing'
import { ShareSection } from './shared/ShareSection'
import { JoinSharedList } from './shared/JoinSharedList'

// Crea una lista (list null) o modifica quella passata: nome, supermercato facoltativo,
// e in modifica "Archivia lista" (assente se è l'ultima attiva).
export function ListEditSheet({
  open,
  onClose,
  list,
  canArchive,
  supermarkets,
}: {
  open: boolean
  onClose: () => void
  list: ShoppingList | null
  canArchive: boolean
  supermarkets: Supermarket[]
}) {
  return (
    <BottomSheet open={open} onClose={onClose} hasInput>
      {/* key: il form riparte dai valori della lista a ogni apertura */}
      {open && (
        <ListForm key={list?.id ?? 'new'} list={list} canArchive={canArchive} supermarkets={supermarkets} onDone={onClose} />
      )}
    </BottomSheet>
  )
}

function ListForm({
  list,
  canArchive,
  supermarkets,
  onDone,
}: {
  list: ShoppingList | null
  canArchive: boolean
  supermarkets: Supermarket[]
  onDone: () => void
}) {
  const { t } = useTranslation()
  const sharing = useGithubSharing()
  const [name, setName] = useState(list?.name ?? '')
  const [supermarketId, setSupermarketId] = useState<number | null>(list?.supermarketId ?? null)
  const [quickIds, setQuickIds] = useState<number[] | undefined>(list?.quickItemIds)
  const [usualIds, setUsualIds] = useState<number[] | undefined>(list?.usualItemIds)
  const { data: items = [] } = useItems()
  const { data: usual = [] } = useUsualItems(list?.id)
  // Chi apre il modulo può averlo avuto da una copia della lista (Liste): la condivisione cambia mentre è aperto
  // (Condividi, Invita, Smetti di condividere…), quindi quella sezione legge sempre la lista aggiornata.
  const { data: allLists = [] } = useShoppingLists()
  const liveList = list ? (allLists.find((l) => l.id === list.id) ?? list) : null
  const createList = useCreateList()
  const updateList = useUpdateList()
  const archiveList = useArchiveList()
  const [showJoin, setShowJoin] = useState(false)

  const handleSave = async () => {
    const trimmed = name.trim()
    if (!trimmed) return
    if (list?.id !== undefined) {
      await updateList.mutateAsync({
        id: list.id,
        name: trimmed,
        supermarketId,
        quickItemIds: quickIds,
        usualItemIds: usualIds,
      })
    } else {
      const id = await createList.mutateAsync({ name: trimmed, supermarketId })
      setActiveListId(id)
      toast(t('lists.created', { name: trimmed }))
    }
    onDone()
  }

  const handleArchive = async () => {
    if (list?.id === undefined) return
    await archiveList.mutateAsync(list.id)
    toast(t('lists.archived', { name: list.name }))
    onDone()
  }

  const options: Array<{ id: number | null; label: string }> = [
    { id: null, label: t('lists.noSupermarket') },
    ...supermarkets.map((s) => ({ id: s.id as number, label: s.name })),
  ]

  return (
    <>
      <div className="text-[20px] font-normal text-t-fg px-0.5 pb-[6px]">
        {list ? t('lists.editTitle') : t('lists.newTitle')}
      </div>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t('lists.namePlaceholder')}
        data-autofocus={list ? undefined : true}
        onKeyDown={(e) => e.key === 'Enter' && void handleSave()}
        className="w-full border-0 border-b border-t-line outline-none bg-transparent px-0.5 py-3 text-[18px] text-t-fg mb-5"
      />

      <div className="text-[12px] font-normal tracking-[1.4px] text-t-muted uppercase px-0.5 pb-2">
        {t('lists.supermarket')}
      </div>
      <div className="bg-t-surface2 rounded-[18px] overflow-hidden mb-5">
        {options.map((o, i) => (
          <button
            key={o.id ?? 'none'}
            onClick={() => setSupermarketId(o.id)}
            className="w-full flex items-center justify-between px-[18px] py-[14px] text-left active:bg-t-line"
            style={{ borderBottom: i < options.length - 1 ? '1px solid var(--t-line3)' : 'none' }}
          >
            <span className={`text-[16px] ${o.id === null ? 'text-t-text2' : 'text-t-fg'}`}>{o.label}</span>
            {supermarketId === o.id && (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--t-fg)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12l4 4 10-10" />
              </svg>
            )}
          </button>
        ))}
      </div>

      {list && (
        <>
          <SuggestionPicker
            title={t('lists.quickTitle')}
            autoHint={t('lists.quickAutoHint')}
            value={quickIds}
            onChange={setQuickIds}
            items={items}
            prefill={[...items]
              .sort((a, b) => (b.purchaseCount ?? 0) - (a.purchaseCount ?? 0))
              .slice(0, 6)
              .map((it) => it.id as number)}
          />
          <SuggestionPicker
            title={t('lists.usualTitle')}
            autoHint={t('lists.usualAutoHint')}
            value={usualIds}
            onChange={setUsualIds}
            items={items}
            prefill={usual.slice(0, AUTO_USUAL_LIMIT).map((u) => u.itemId)}
          />
        </>
      )}

      {sharing && liveList && <ShareSection list={liveList} onNavigate={onDone} />}

      <button
        onClick={() => void handleSave()}
        disabled={!name.trim()}
        className="w-full bg-t-accent text-t-on text-[17px] py-[18px] rounded-[20px] mb-3 active:scale-[.98] transition-transform disabled:opacity-40"
      >
        {list ? t('common.save') : t('lists.create')}
      </button>
      {!list && sharing && (
        <>
          <button
            onClick={() => setShowJoin((v) => !v)}
            className="w-full bg-t-bg text-t-fg text-[17px] py-[18px] rounded-[20px] mb-3 active:scale-[.98] transition-transform"
          >
            {t('shared.join')}
          </button>
          {showJoin && (
            <JoinSharedList
              onNavigate={onDone}
              onJoined={(id) => {
                setActiveListId(id)
                onDone()
              }}
            />
          )}
        </>
      )}
      {list && canArchive && (
        <button
          onClick={() => void handleArchive()}
          className="w-full bg-t-bg text-t-fg text-[17px] py-[18px] rounded-[20px] active:scale-[.98] transition-transform"
        >
          {t('lists.archive')}
        </button>
      )}
    </>
  )
}
