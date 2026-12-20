import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useCherry } from '../hooks/useCherry';

export function SignOutConfirmModal() {
  const { signOutConfirmOpen, cancelSignOut, confirmSignOut } = useCherry();
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!signOutConfirmOpen) {
      setSigningOut(false);
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !signingOut) {
        cancelSignOut();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [signOutConfirmOpen, signingOut, cancelSignOut]);

  const handleConfirm = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await confirmSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <AnimatePresence>
      {signOutConfirmOpen && (
        <motion.div
          key="sign-out-confirm-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          onClick={() => {
            if (!signingOut) cancelSignOut();
          }}
          className="fixed inset-0 z-[130] flex items-center justify-center bg-[#1D0B15]/40 px-6 backdrop-blur-[6px]"
          role="presentation"
        >
          <motion.section
            key="sign-out-confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="sign-out-dialog-title"
            aria-describedby="sign-out-dialog-message"
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 4 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-[310px] overflow-hidden rounded-[22px] border border-white/80 bg-white/95 text-center shadow-[0_24px_64px_rgba(37,19,31,0.24)] backdrop-blur-2xl"
          >
            <div className="px-6 pt-6 pb-5">
              <h2
                id="sign-out-dialog-title"
                className="text-[17px] font-semibold tracking-[-0.02em] text-[#25131F]"
              >
                Sign out?
              </h2>
              <p
                id="sign-out-dialog-message"
                className="mt-1.5 text-[13px] leading-[1.45] text-[#6B5362]"
              >
                Are you sure you want to sign out of your Cherry account?
              </p>
            </div>

            <div className="grid grid-cols-2 divide-x divide-[#EFE4E9] border-t border-[#EFE4E9]">
              <button
                type="button"
                disabled={signingOut}
                onClick={cancelSignOut}
                className="h-[48px] text-[15px] font-medium text-[#6B5362] transition-colors hover:bg-[#FAF6F8] active:bg-[#F3EAEE] disabled:opacity-50 focus:outline-none focus-visible:bg-[#FAF6F8]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleConfirm()}
                className="h-[48px] text-[15px] font-semibold text-[#C13F69] transition-colors hover:bg-[#FFF3F7] active:bg-[#FCE7EF] disabled:opacity-50 focus:outline-none focus-visible:bg-[#FFF3F7]"
              >
                {signingOut ? 'Signing out…' : 'Sign Out'}
              </button>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
