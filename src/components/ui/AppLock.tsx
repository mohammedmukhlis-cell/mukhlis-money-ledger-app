import { useState, useEffect } from 'react';
import { Fingerprint, Lock } from 'lucide-react';
import { useSecurity } from '../../utils/SecurityContext';

export const AppLock = ({ children }: { children: React.ReactNode }) => {
  const { isLocked, unlock, isEnabled } = useSecurity();
  const [shaking, setShaking] = useState(false);

  useEffect(() => {
    if (isLocked && isEnabled) {
        // Optional: Auto-prompt could go here
    }
  }, [isLocked, isEnabled]);

  const handleUnlock = async () => {
      const success = await unlock();
      if (!success) {
          setShaking(true);
          setTimeout(() => setShaking(false), 500);
      }
  };

  if (isLocked && isEnabled) {
    return (
      <div className="fixed inset-0 z-[100] bg-gray-50 dark:bg-gray-900 flex flex-col items-center justify-center p-6 animate-in fade-in duration-300">
         <div className={`flex flex-col items-center ${shaking ? 'animate-shake' : ''}`}>
             <div className="bg-blue-100 dark:bg-blue-900/30 p-6 rounded-full mb-6 text-blue-600 dark:text-blue-400">
                 <Lock size={48} />
             </div>
             <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">App Locked</h2>
             <p className="text-gray-500 mb-8">Authenticate to access your finances</p>
             
             <button 
               onClick={handleUnlock}
               className="flex items-center gap-2 bg-blue-600 text-white px-8 py-4 rounded-2xl font-bold shadow-lg shadow-blue-600/30 active:scale-95 transition transform"
             >
                 <Fingerprint size={24} />
                 Unlock
             </button>
         </div>
      </div>
    );
  }

  return <>{children}</>;
};