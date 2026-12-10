import { useEffect, useMemo, useState } from 'react';
import { Phone, PhoneOff, Video } from 'lucide-react';
import { collection, doc, limit, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useCherry } from '../hooks/useCherry';
import { SafeImage } from './SafeImage';
import { startIncomingRingtone, stopCallRinging } from '../utils/callSounds';
import { recordMissedCallInChat } from '../utils/missedCallLog';

interface GlobalIncomingInvite {
  conversationId: string;
  callId: string;
  mode: 'audio' | 'video';
  callerName: string;
  callerPhoto?: string;
}

const MAX_RING_AGE_MS = 65_000;

export function GlobalIncomingCallSheet() {
  const {
    firebaseUser,
    activeRole,
    activeProvider,
    conversations,
    activeConversationId,
    clientRoute,
    providerRoute,
    navigateClient,
    navigateProvider,
    setPendingCallAccept,
    pushToast,
  } = useCherry();

  const uid = firebaseUser?.uid ?? '';
  const isProvider = activeRole === 'provider';
  const isAdmin = activeRole === 'admin';
  const [invitesByConv, setInvitesByConv] = useState<Record<string, GlobalIncomingInvite>>({});
  const [acting, setActing] = useState(false);

  const isMessagesRoute =
    (activeRole === 'client' && clientRoute === 'messages') ||
    (activeRole === 'provider' && providerRoute === 'messages');

  const watchedConversations = useMemo(() => {
    if (!uid || isAdmin) return [];
    const scoped = conversations
      .filter((c) => {
        if (c.isBlocked) return false;
        if (isProvider) {
          return c.providerOwnerUid === uid || (activeProvider ? c.providerId === activeProvider.id : false);
        }
        return c.clientId === uid;
      })
      .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));

    const handledConvId = isMessagesRoute
      ? (scoped.find((c) => c.id === activeConversationId) ?? scoped[0])?.id
      : null;

    return scoped.filter((c) => c.id !== handledConvId).slice(0, 20);
  }, [uid, isAdmin, isProvider, activeProvider, conversations, isMessagesRoute, activeConversationId]);

  useEffect(() => {
    if (!uid || watchedConversations.length === 0) {
      setInvitesByConv({});
      return;
    }

    const activeConvIds = new Set(watchedConversations.map((c) => c.id));
    setInvitesByConv((prev) => {
      const next: Record<string, GlobalIncomingInvite> = {};
      for (const [key, value] of Object.entries(prev)) {
        if (activeConvIds.has(key)) next[key] = value;
      }
      return next;
    });

    const unsubs = watchedConversations.map((conv) =>
      onSnapshot(
        query(collection(db, 'conversations', conv.id, 'calls'), where('calleeId', '==', uid), limit(5)),
        (snapshot) => {
          const freshRinging = snapshot.docs.find((snap) => {
            const data = snap.data();
            if (data.status !== 'ringing') return false;
            const createdAt = data.createdAt as { toMillis?: () => number } | undefined;
            if (createdAt && typeof createdAt.toMillis === 'function') {
              return Date.now() - createdAt.toMillis() < MAX_RING_AGE_MS;
            }
            return true;
          });

          setInvitesByConv((prev) => {
            if (!freshRinging) {
              if (!prev[conv.id]) return prev;
              const next = { ...prev };
              delete next[conv.id];
              return next;
            }
            const data = freshRinging.data();
            return {
              ...prev,
              [conv.id]: {
                conversationId: conv.id,
                callId: freshRinging.id,
                mode: data.mode === 'video' ? 'video' : 'audio',
                callerName: String(
                  data.callerName || (isProvider ? conv.clientName : conv.providerName) || 'Cherry member'
                ),
                callerPhoto: !isProvider ? conv.providerPhoto : undefined,
              },
            };
          });
        },
        () => {
          // Ignore snapshot listener errors for non-active conversations
        }
      )
    );

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [uid, isProvider, watchedConversations]);

  const currentInvite = useMemo(() => {
    const entries = Object.values(invitesByConv);
    return entries[0] ?? null;
  }, [invitesByConv]);

  useEffect(() => {
    if (!currentInvite) return;
    startIncomingRingtone();
    return () => {
      stopCallRinging();
    };
  }, [currentInvite?.callId]);

  if (!currentInvite) return null;

  const handleDecline = async () => {
    if (acting) return;
    const invite = currentInvite;
    setActing(true);
    stopCallRinging();
    try {
      await updateDoc(doc(db, 'conversations', invite.conversationId, 'calls', invite.callId), {
        status: 'rejected',
        updatedAt: serverTimestamp(),
      });
      void recordMissedCallInChat({
        conversationId: invite.conversationId,
        callId: invite.callId,
        mode: invite.mode,
        senderUid: uid,
        callerName: invite.callerName,
        isDeclinedByCallee: true,
      });
    } catch {
      pushToast({
        title: 'Call issue',
        description: 'Could not decline the call cleanly.',
        variant: 'warning',
      });
    } finally {
      setActing(false);
    }
  };

  const handleAccept = () => {
    if (acting) return;
    setActing(true);
    stopCallRinging();
    setPendingCallAccept({
      conversationId: currentInvite.conversationId,
      callId: currentInvite.callId,
    });
    if (isProvider) {
      navigateProvider('messages', { conversationId: currentInvite.conversationId });
    } else {
      navigateClient('messages', { conversationId: currentInvite.conversationId });
    }
    setActing(false);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#12070E]/75 backdrop-blur-xl p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="global-incoming-call-title"
        className="cherry-sheet-enter w-full max-w-sm rounded-[36px] bg-gradient-to-b from-[#2E1624]/95 via-[#22101B]/95 to-[#180B13]/95 border border-white/15 p-7 text-center text-white shadow-[0_32px_90px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
      >
        <div className="relative mx-auto mb-5 w-24 h-24 flex items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-[#C13F69]/35 animate-ping" />
          <span className="absolute -inset-2 rounded-full border border-[#FFB3CA]/30 animate-pulse" />
          <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#C13F69] to-[#8F294E] text-white shadow-xl ring-2 ring-white/25 overflow-hidden">
            {currentInvite.callerPhoto ? (
              <SafeImage
                src={currentInvite.callerPhoto}
                alt={currentInvite.callerName}
                fallbackName={currentInvite.callerName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-display text-3xl font-semibold">
                {currentInvite.callerName.slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>
        </div>

        <p className="text-[11px] uppercase tracking-[0.22em] text-[#FFB3CA] font-semibold">
          {currentInvite.mode === 'video' ? 'Cherry Video' : 'Cherry Audio'}
        </p>
        <h2
          id="global-incoming-call-title"
          className="font-display mt-1.5 text-2xl font-semibold tracking-tight"
        >
          {currentInvite.callerName}
        </h2>
        <p className="mt-1 text-sm text-white/70">
          {currentInvite.mode === 'video' ? 'Incoming video call…' : 'Incoming voice call…'}
        </p>

        <div className="mt-8 flex items-center justify-center gap-8">
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              disabled={acting}
              onClick={() => void handleDecline()}
              className="h-16 w-16 rounded-full bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white flex items-center justify-center shadow-[0_12px_28px_rgba(225,29,72,0.45)] active:scale-95 transition-transform"
              aria-label="Decline call"
            >
              <PhoneOff className="h-6 w-6" />
            </button>
            <span className="text-xs font-medium text-white/80">Decline</span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              disabled={acting}
              onClick={handleAccept}
              className="h-16 w-16 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-white flex items-center justify-center shadow-[0_12px_28px_rgba(16,185,129,0.45)] active:scale-95 transition-transform"
              aria-label="Answer call"
            >
              {currentInvite.mode === 'video' ? (
                <Video className="h-6 w-6" />
              ) : (
                <Phone className="h-6 w-6" />
              )}
            </button>
            <span className="text-xs font-medium text-white/80">Accept</span>
          </div>
        </div>
      </div>
    </div>
  );
}
