import React, { useContext } from 'react';
import { CherryContext, type CherryContextValue } from './cherryContextDef';
import { SupabaseCherryProvider } from './SupabaseCherryContext';

export { CherryContext };
export type { CherryContextValue };

export function CherryProvider({ children }: { children: React.ReactNode }) {
  return <SupabaseCherryProvider>{children}</SupabaseCherryProvider>;
}

export function useCherry(): CherryContextValue {
  const ctx = useContext(CherryContext);
  if (!ctx) {
    throw new Error('useCherry must be used inside CherryProvider');
  }
  return ctx;
}
