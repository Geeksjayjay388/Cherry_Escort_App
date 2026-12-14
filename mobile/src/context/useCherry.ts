import { useContext } from 'react';
import { CherryContext, CherryContextValue } from './MobileCherryContext';

export function useCherry(): CherryContextValue {
  const ctx = useContext(CherryContext);
  if (!ctx) {
    throw new Error('useCherry must be used inside MobileCherryProvider');
  }
  return ctx;
}
