import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useNavV2 } from '../hooks/useNavV2';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const navV2 = useNavV2();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className={`fixed ${
        navV2
          ? 'bottom-[calc(154px+env(safe-area-inset-bottom,0px))] lg:bottom-32'
          : 'bottom-[calc(148px+env(safe-area-inset-bottom,0px))] md:bottom-32'
      } left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 rounded-full bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-2xl border border-amber-400/60`}
    >
      <WifiOff size={15} className="text-slate-950 shrink-0" aria-hidden="true" />
      <span>Offline Mode — Playing cached Quran audio & saved preferences</span>
    </div>
  );
};
