import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { clearAiCredential, readAiCredential, saveAiCredential, type AiCredential } from '@/services/ai/credential';

export type AiSettingsStatus = 'loading' | 'ready';

export interface AiSettingsContextValue {
  status: AiSettingsStatus;
  credential: AiCredential | null;
  enabled: boolean;
  enable: (credential: AiCredential) => Promise<void>;
  disable: () => Promise<void>;
}

const AiSettingsContext = createContext<AiSettingsContextValue>({
  status: 'ready',
  credential: null,
  enabled: false,
  enable: async () => {},
  disable: async () => {},
});

export function AiSettingsProvider({ children }: { children: ReactNode }) {
  const [credential, setCredential] = useState<AiCredential | null>(null);
  const [status, setStatus] = useState<AiSettingsStatus>('loading');

  useEffect(() => {
    let active = true;
    readAiCredential()
      .then(next => {
        if (active) {
          setCredential(next);
        }
      })
      .catch(() => {
        if (active) {
          setCredential(null);
        }
      })
      .finally(() => {
        if (active) {
          setStatus('ready');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const enable = useCallback(async (next: AiCredential) => {
    await saveAiCredential(next);
    setCredential(next);
  }, []);

  const disable = useCallback(async () => {
    await clearAiCredential();
    setCredential(null);
  }, []);

  const value = useMemo(
    () => ({ status, credential, enabled: credential !== null, enable, disable }),
    [status, credential, enable, disable],
  );

  return <AiSettingsContext.Provider value={value}>{children}</AiSettingsContext.Provider>;
}

export function useAiSettings(): AiSettingsContextValue {
  return useContext(AiSettingsContext);
}

export function describeAiCredential(credential: AiCredential | null): string | null {
  if (!credential) {
    return null;
  }
  return credential.models.join(', ');
}
