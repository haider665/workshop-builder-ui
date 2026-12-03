import { useEffect } from 'react'
import { useCwStore } from '../store/cwStore'

/**
 * Starts the shared backend hydration once. Pages consume the same store;
 * they must not each fan out their own copy of the initial dataset.
 */
export function useBackendData() {
  const hydrationStatus = useCwStore((state) => state.hydrationStatus)
  const hydrateFromBackend = useCwStore((state) => state.hydrateFromBackend)

  useEffect(() => {
    if (hydrationStatus !== 'idle') return
    void hydrateFromBackend()
  }, [hydrateFromBackend, hydrationStatus])
}

/** @deprecated Use useBackendData instead */
export const useCREData = useBackendData

export function useCollectionStatus(key: string) {
  return useCwStore((state) => state.collectionStatus[key] ?? 'idle')
}

/** True until the first page and all background pages for a collection arrive. */
export function useCollectionLoading(key: string) {
  return useCollectionStatus(key) !== 'ready'
}

export function useHydrationLoading() {
  return useCwStore((state) => state.hydrationStatus !== 'ready')
}
