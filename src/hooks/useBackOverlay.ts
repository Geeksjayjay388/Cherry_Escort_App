import { useEffect, useId, useRef } from 'react';

/**
 * Registers an in-page overlay or modal in browser history so pressing Back
 * on mobile or desktop dismisses the overlay instead of leaving the page.
 */
export function useBackOverlay(isOpen: boolean, onClose: () => void): void {
  const overlayId = useId();
  const onCloseRef = useRef(onClose);
  const pushedRef = useRef(false);

  onCloseRef.current = onClose;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isOpen) return;

    const baseState =
      window.history.state && typeof window.history.state === 'object'
        ? (window.history.state as Record<string, unknown>)
        : {};
    window.history.pushState({ ...baseState, __cherryOverlay: overlayId }, '');
    pushedRef.current = true;

    const handlePopState = () => {
      if (!pushedRef.current) return;
      const currentState = window.history.state as { __cherryOverlay?: string } | null;
      if (currentState?.__cherryOverlay !== overlayId) {
        pushedRef.current = false;
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (pushedRef.current) {
        pushedRef.current = false;
        const currentState = window.history.state as { __cherryOverlay?: string } | null;
        if (currentState?.__cherryOverlay === overlayId) {
          window.history.back();
        }
      }
    };
  }, [isOpen, overlayId]);
}
