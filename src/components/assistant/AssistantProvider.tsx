import { useEffect } from 'react';
import { useBusinessStore } from '../../stores/data/BusinessStore';
import { useSubscriptionStore, getEffectiveTier } from '../../stores/data/SubscriptionStore';
import { useAssistantStore } from '../../stores/data/AssistantStore';

/**
 * Loads assistant access (and conversations when unlocked) whenever the active
 * business or subscription tier changes. Call from any mounted assistant surface.
 */
export function useAssistantBootstrap(): void {
  const businessId = useBusinessStore(
    (s) => s.activeBusinessId ?? s.currentBusiness?.id ?? null,
  );
  const tier = useSubscriptionStore((s) => getEffectiveTier(s.currentSubscription));

  useEffect(() => {
    if (businessId == null) return;
    void useAssistantStore.getState().loadForBusiness(Number(businessId));
  }, [businessId, tier]);
}

/** Small helper for components that only need the active business id. */
export function useActiveBusinessId(): number | null {
  return useBusinessStore((s) => {
    const id = s.activeBusinessId ?? s.currentBusiness?.id ?? null;
    return id == null ? null : Number(id);
  });
}
