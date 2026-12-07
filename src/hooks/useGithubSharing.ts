import { useSyncExternalStore } from 'react'
import { isGithubSharingEnabled, onBetaFlagsChange } from '../lib/betaFlags'

/** La condivisione via GitHub (beta) è accesa? Si aggiorna appena cambia l'interruttore in Impostazioni. */
export function useGithubSharing(): boolean {
  return useSyncExternalStore(onBetaFlagsChange, isGithubSharingEnabled)
}
