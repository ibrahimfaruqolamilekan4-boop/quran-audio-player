import { useState, useEffect } from 'react';
import { isFeatureEnabled } from '../lib/featureFlags';
import { useAuth } from '../context/AuthContext';

/**
 * Reactive hook for the `nav_v2` feature flag.
 * Default OFF for standard users; auto-enabled for admins unless overridden via /diag kill switch.
 */
export function useNavV2(): boolean {
  const { user, role } = useAuth();
  const [enabled, setEnabled] = useState<boolean>(() =>
    isFeatureEnabled('navV2', user?.email, role === 'admin')
  );

  useEffect(() => {
    const sync = () => {
      setEnabled(isFeatureEnabled('navV2', user?.email, role === 'admin'));
    };
    sync();
    window.addEventListener('nooraya-feature-flags-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('nooraya-feature-flags-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, [user?.email, role]);

  return enabled;
}
