import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance, AppState as RNAppState, Platform } from 'react-native';
import { notify } from '../components/confirm';
import { ThemeModeContext } from '../theme';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { syncAll } from './actions';
import { parseState, type AppState } from './state';

const STORAGE_KEY = 'spore-cast/state';

interface Store {
  state: AppState;
  /** Apply a pure update; the result is saved to device storage. */
  update: (fn: (s: AppState) => AppState) => void;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((json) => setState(syncAll(parseState(json))))
      .catch(() => setState(parseState(null)));
  }, []);

  const update = useCallback((fn: (s: AppState) => AppState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch((e) => {
          // Most likely browser storage is full (photos on the web build). Don't fail silently.
          notify(
            "Couldn't save",
            `Your last change may not be kept. ${Platform.OS === 'web' ? 'Browser storage may be full: export your history, then delete old photos. ' : ''}(${e?.message ?? e})`,
          );
        });
      }, 150);
      return next;
    });
  }, []);

  // Dates move on while the app sits in the background: re-sync on resume.
  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (st) => {
      if (st === 'active') update(syncAll);
    });
    return () => sub.remove();
  }, [update]);

  // Native pickers, alerts and the keyboard follow the app's theme choice too.
  const themeMode = state?.settings.theme ?? 'system';
  useEffect(() => {
    if (Platform.OS === 'web') return;
    Appearance.setColorScheme?.(themeMode === 'system' ? null : themeMode);
  }, [themeMode]);

  if (!state) return <>{fallback ?? null}</>;
  return (
    <ThemeModeContext.Provider value={themeMode}>
      <StoreContext.Provider value={{ state, update }}>{children}</StoreContext.Provider>
    </ThemeModeContext.Provider>
  );
}

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore must be used inside <StoreProvider>');
  return s;
}
