// Funzioni in beta: spente finché non le accendi da Impostazioni (default OFF, scelta salvata sul dispositivo).
const GITHUB_SHARING_KEY = 'beta-github-sharing'
const EVENT = 'beta-flags-change'

/** Condivisione delle liste via GitHub (liste condivise, inviti, spesa condivisa). */
export function isGithubSharingEnabled(): boolean {
  try {
    return localStorage.getItem(GITHUB_SHARING_KEY) === '1'
  } catch {
    return false
  }
}

export function setGithubSharingEnabled(on: boolean): void {
  try {
    localStorage.setItem(GITHUB_SHARING_KEY, on ? '1' : '0')
  } catch {
    // storage non disponibile: la scelta non può essere salvata
  }
  // Senza finestra (test, codice di backup) non c'è nessuno da avvisare.
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT))
}

/**
 * Chi ha già liste condivise (prima che la condivisione diventasse beta) la trova accesa: se non c'è ancora una
 * scelta e ci sono liste condivise, si accende. Una scelta già fatta, anche "spento", non si tocca.
 */
export function enableGithubSharingIfInUse(hasSharedLists: boolean): void {
  let chosen = true
  try {
    chosen = localStorage.getItem(GITHUB_SHARING_KEY) !== null
  } catch {
    // storage non disponibile: niente da migrare
  }
  if (!chosen && hasSharedLists) setGithubSharingEnabled(true)
}

/** Registra un callback al cambio di un flag beta; ritorna la funzione di cleanup. */
export function onBetaFlagsChange(cb: () => void): () => void {
  window.addEventListener(EVENT, cb)
  return () => window.removeEventListener(EVENT, cb)
}
