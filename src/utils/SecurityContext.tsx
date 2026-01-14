import React, { createContext, useContext, useEffect, useState } from 'react';
import { NativeBiometric } from '@capgo/capacitor-native-biometric';
import { App } from '@capacitor/app';

interface SecurityContextType {
  isLocked: boolean;
  isBiometricAvailable: boolean;
  enableBiometric: () => Promise<boolean>;
  disableBiometric: () => void;
  unlock: () => Promise<boolean>;
  isEnabled: boolean;
}

const SecurityContext = createContext<SecurityContextType | undefined>(undefined);

export const SecurityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLocked, setIsLocked] = useState(false);
  const [isEnabled, setIsEnabled] = useState(false); 
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);

  useEffect(() => {
    checkAvailability();
    
    const savedPref = localStorage.getItem('biometric_enabled');
    if (savedPref === 'true') {
        setIsEnabled(true);
        setIsLocked(true); // Lock on load if enabled
    }

    // Lock on background
    App.addListener('appStateChange', ({ isActive }: { isActive: boolean }) => {
        if (!isActive && localStorage.getItem('biometric_enabled') === 'true') {
            setIsLocked(true);
        }
    });
  }, []);

  const checkAvailability = async () => {
    try {
      const result = await NativeBiometric.isAvailable();
      setIsBiometricAvailable(result.isAvailable);
    } catch (e) {
      console.log('Biometric not available', e);
      setIsBiometricAvailable(false);
    }
  };

  const enableBiometric = async () => {
    try {
        await NativeBiometric.verifyIdentity({
            reason: "Enable Biometric Security",
            title: "Confirm your identity",
            subtitle: "Use your fingerprint or face ID",
            description: " "
        });
        localStorage.setItem('biometric_enabled', 'true');
        setIsEnabled(true);
        return true;
    } catch (e) {
        console.error(e);
        return false;
    }
  };

  const disableBiometric = () => {
      localStorage.removeItem('biometric_enabled');
      setIsEnabled(false);
      setIsLocked(false);
  };

  const unlock = async () => {
      try {
        await NativeBiometric.verifyIdentity({
            reason: "Unlock PesaFlow",
            title: "Unlock PesaFlow",
            subtitle: "Use your fingerprint or face ID",
            description: " "
        });
        setIsLocked(false);
        return true;
      } catch (e) {
          console.error("Unlock failed", e);
          return false;
      }
  };

  return (
    <SecurityContext.Provider value={{ 
        isLocked, 
        isBiometricAvailable, 
        enableBiometric, 
        disableBiometric, 
        unlock,
        isEnabled
    }}>
      {children}
    </SecurityContext.Provider>
  );
};

export const useSecurity = () => {
  const context = useContext(SecurityContext);
  if (!context) throw new Error('useSecurity must be used within SecurityProvider');
  return context;
};