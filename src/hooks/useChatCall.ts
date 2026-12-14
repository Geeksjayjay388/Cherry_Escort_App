import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  playCallConnectedChime,
  playCallEndedTone,
  startIncomingRingtone,
  startOutgoingRingback,
  stopCallRinging,
} from '../utils/callSounds';
import { generateId } from '../utils/format';
import { recordMissedCallInChat } from '../utils/missedCallLog';

type CallMode = 'audio' | 'video';
type CallRole = 'caller' | 'callee';

interface IncomingCall {
  id: string;
  mode: CallMode;
  callerName: string;
}

interface ChatCallOptions {
  conversationId: string | null;
  uid: string;
  displayName: string;
  remoteUserId: string;
  remoteUserName: string;
}

const rtcConfig: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
  iceCandidatePoolSize: 4,
};

const MAX_RING_AGE_MS = 65_000;

function isFreshRingingCall(data: Record<string, unknown>): boolean {
  if (data.status !== 'ringing') return false;
  const createdAt = data.createdAt as { toMillis?: () => number } | string | undefined;
  if (createdAt && typeof createdAt === 'object' && typeof createdAt.toMillis === 'function') {
    return Date.now() - createdAt.toMillis() < MAX_RING_AGE_MS;
  }
  const iso =
    typeof data.created_at === 'string'
      ? data.created_at
      : typeof createdAt === 'string'
      ? createdAt
      : null;
  if (iso) {
    const ms = Date.parse(iso);
    if (!Number.isNaN(ms)) {
      return Date.now() - ms < MAX_RING_AGE_MS;
    }
  }
  return true;
}

function formatCallError(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const maybeCode = (err as { code?: unknown }).code;
    const maybeName = (err as { name?: unknown }).name;
    const maybeMsg = (err as { message?: unknown }).message;
    const msgLower = typeof maybeMsg === 'string' ? maybeMsg.toLowerCase() : '';

    if (maybeCode === 'permission-denied' || msgLower.includes('insufficient permissions')) {
      return 'Call session could not be authorized. Please refresh and verify your account.';
    }
    if (
      maybeName === 'NotAllowedError' ||
      maybeName === 'PermissionDeniedError' ||
      msgLower.includes('permission denied')
    ) {
      return 'Microphone or camera permission was blocked. Allow access in your browser site settings and reload.';
    }
    if (maybeName === 'NotFoundError' || maybeName === 'DevicesNotFoundError') {
      return 'No working microphone or camera was found on this device.';
    }
    if (maybeName === 'NotReadableError' || maybeName === 'TrackStartError') {
      return 'Your microphone or camera is currently in use by another app or tab.';
    }
    if (typeof maybeMsg === 'string' && maybeMsg.trim()) {
      return maybeMsg;
    }
  }
  return fallback;
}

export function useChatCall({
  conversationId,
  uid,
  displayName,
  remoteUserId,
  remoteUserName,
}: ChatCallOptions) {
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [callId, setCallId] = useState<string | null>(null);
  const [callMode, setCallMode] = useState<CallMode | null>(null);
  const [callStatus, setCallStatus] = useState<'ringing' | 'connected' | null>(null);
  const [callDurationSec, setCallDurationSec] = useState(0);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [isVideoPaused, setIsVideoPaused] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [switchingToVideo, setSwitchingToVideo] = useState(false);
  const [isAcceptingCall, setIsAcceptingCall] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const peerRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const callDocUnsubRef = useRef<(() => void) | null>(null);
  const candidatesUnsubRef = useRef<(() => void) | null>(null);
  const ringTimeoutRef = useRef<number | null>(null);
  const processedReOfferRef = useRef<string | null>(null);
  const processedReAnswerRef = useRef<string | null>(null);
  const processedCandidateIdsRef = useRef<Set<string>>(new Set());
  const wasConnectedRef = useRef(false);
  const activeSessionRef = useRef<{
    convId: string;
    sessionId: string;
    role: CallRole;
    mode: CallMode;
  } | null>(null);

  const releaseMedia = useCallback(() => {
    stopCallRinging();
    if (ringTimeoutRef.current !== null) {
      window.clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = null;
    }
    callDocUnsubRef.current?.();
    callDocUnsubRef.current = null;
    candidatesUnsubRef.current?.();
    candidatesUnsubRef.current = null;
    peerRef.current?.close();
    peerRef.current = null;
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    processedReOfferRef.current = null;
    processedReAnswerRef.current = null;
    processedCandidateIdsRef.current.clear();
    wasConnectedRef.current = false;
    activeSessionRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setIsMuted(false);
    setIsVideoPaused(false);
    setIsSpeakerOn(true);
    setFacingMode('user');
    setSwitchingToVideo(false);
    setIsAcceptingCall(false);
    setCallDurationSec(0);
  }, []);

  // Call duration timer while connected
  useEffect(() => {
    if (callStatus !== 'connected') {
      setCallDurationSec(0);
      return;
    }
    if (!wasConnectedRef.current) {
      wasConnectedRef.current = true;
      playCallConnectedChime();
    }
    const timer = window.setInterval(() => {
      setCallDurationSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [callStatus]);

  // Incoming ringtone sound while incomingCall modal is visible
  useEffect(() => {
    if (incomingCall && !callId) {
      startIncomingRingtone();
      return () => {
        stopCallRinging();
      };
    }
    return undefined;
  }, [incomingCall, callId]);

  const listenCandidates = useCallback(
    (convId: string, sessionId: string, peer: RTCPeerConnection, source: string) => {
      candidatesUnsubRef.current?.();

      if (isSupabaseConfigured && supabase) {
        const sb = supabase;
        const remoteSide = source === 'callerCandidates' ? 'caller' : 'callee';

        const applyCandidateRow = (row: Record<string, unknown>) => {
          const rowId = String(row.id || '');
          if (rowId && processedCandidateIdsRef.current.has(rowId)) return;
          if (rowId) processedCandidateIdsRef.current.add(rowId);
          const candidateText = String(row.candidate || '').trim();
          if (!candidateText) return;
          void peer
            .addIceCandidate({
              candidate: candidateText,
              sdpMid: typeof row.sdp_mid === 'string' ? row.sdp_mid : null,
              sdpMLineIndex: typeof row.sdp_m_line_index === 'number' ? row.sdp_m_line_index : null,
            })
            .catch((candidateError: unknown) => {
              console.error('Could not apply remote call candidate.', candidateError);
            });
        };

        const channel = sb
          .channel(`call-cand-${sessionId}-${remoteSide}-${Date.now()}`)
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'call_candidates',
              filter: `call_id=eq.${sessionId}`,
            },
            (payload) => {
              const row = payload.new as Record<string, unknown>;
              if (row.side === remoteSide) {
                applyCandidateRow(row);
              }
            }
          )
          .subscribe();

        void sb
          .from('call_candidates')
          .select('id, candidate, sdp_mid, sdp_m_line_index, side')
          .eq('call_id', sessionId)
          .eq('side', remoteSide)
          .order('created_at', { ascending: true })
          .then(({ data }) => {
            (data || []).forEach((row) => applyCandidateRow(row as Record<string, unknown>));
          });

        candidatesUnsubRef.current = () => {
          void sb.removeChannel(channel);
        };
        return;
      }

      candidatesUnsubRef.current = onSnapshot(
        collection(db, 'conversations', convId, 'calls', sessionId, source),
        (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            if (change.type !== 'added') return;
            const data = change.doc.data();
            const candidateText = String(data.candidate || '').trim();
            if (!candidateText) return;
            void peer
              .addIceCandidate({
                candidate: candidateText,
                sdpMid: typeof data.sdpMid === 'string' ? data.sdpMid : null,
                sdpMLineIndex: typeof data.sdpMLineIndex === 'number' ? data.sdpMLineIndex : null,
              })
              .catch((candidateError: unknown) => {
                console.error('Could not apply remote call candidate.', candidateError);
              });
          });
        },
        (snapshotError) => {
          console.error('Could not listen for call network candidates.', snapshotError);
          setError('Call connection could not be established. Please try again.');
        }
      );
    },
    []
  );

  const makePeer = useCallback(
    (convId: string, sessionId: string, role: CallRole) => {
      const peer = new RTCPeerConnection(rtcConfig);
      peerRef.current = peer;
      peer.ontrack = (event) => {
        const [stream] = event.streams;
        if (stream) {
          // Clone wrapper reference so React state updates reliably when a video track is added later
          setRemoteStream(new MediaStream(stream.getTracks()));
        } else {
          setRemoteStream((prev) => {
            const next = prev ? new MediaStream(prev.getTracks()) : new MediaStream();
            if (!next.getTracks().some((t) => t.id === event.track.id)) {
              next.addTrack(event.track);
            }
            return next;
          });
        }
      };
      peer.onicecandidate = (event) => {
        if (!event.candidate || !event.candidate.candidate) return;
        const candidate = event.candidate.toJSON();
        if (!candidate.candidate) return;

        if (isSupabaseConfigured && supabase) {
          void supabase
            .from('call_candidates')
            .insert({
              id: generateId('cand'),
              call_id: sessionId,
              conversation_id: convId,
              sender_id: uid,
              side: role,
              candidate: candidate.candidate,
              sdp_mid: candidate.sdpMid ?? null,
              sdp_m_line_index: candidate.sdpMLineIndex ?? null,
            })
            .then(({ error: insertErr }) => {
              if (insertErr) {
                console.error('Could not send call network candidate.', insertErr);
              }
            });
          return;
        }

        const target = role === 'caller' ? 'callerCandidates' : 'calleeCandidates';
        void setDoc(doc(collection(db, 'conversations', convId, 'calls', sessionId, target)), {
          candidate: candidate.candidate,
          sdpMid: candidate.sdpMid ?? null,
          sdpMLineIndex: candidate.sdpMLineIndex ?? null,
          createdAt: serverTimestamp(),
        }).catch((candidateError: unknown) => {
          console.error('Could not send call network candidate.', candidateError);
        });
      };
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === 'connected') {
          stopCallRinging();
          setCallStatus('connected');
        }
        if (peer.connectionState === 'failed') {
          stopCallRinging();
          setError('The call could not connect. This network may require a TURN relay.');
        }
      };
      return peer;
    },
    [uid]
  );

  const addLocalMedia = useCallback(async (mode: CallMode, peer: RTCPeerConnection) => {
    if (
      typeof window !== 'undefined' &&
      !window.isSecureContext &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      throw new Error('Calls need a secure HTTPS connection. Open Cherry using its https:// address and try again.');
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone/camera access is unavailable. Use a supported browser over HTTPS and allow device access.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: mode === 'video' ? { facingMode: { ideal: 'user' } } : false,
    });
    localStreamRef.current = stream;
    setLocalStream(stream);
    stream.getTracks().forEach((track) => peer.addTrack(track, stream));
  }, []);

  const watchCallSession = useCallback(
    (convId: string, sessionId: string, peer: RTCPeerConnection, role: CallRole) => {
      callDocUnsubRef.current?.();

      if (isSupabaseConfigured && supabase) {
        const sb = supabase;
        let signalingUpdates = Promise.resolve();

        const applyCallData = async (data: Record<string, any>) => {
          if (data.status === 'ended' || data.status === 'rejected') {
            if (wasConnectedRef.current) {
              playCallEndedTone();
            } else {
              stopCallRinging();
            }
            activeSessionRef.current = null;
            wasConnectedRef.current = false;
            releaseMedia();
            setCallId(null);
            setCallMode(null);
            setCallStatus(null);
            return;
          }

          if (data.mode === 'video') {
            setCallMode((prev) => (prev === 'audio' ? 'video' : prev));
          }

          if (data.status === 'connected') {
            stopCallRinging();
            wasConnectedRef.current = true;
            setCallStatus('connected');
            if (ringTimeoutRef.current !== null) {
              window.clearTimeout(ringTimeoutRef.current);
              ringTimeoutRef.current = null;
            }
          }

          if (role === 'caller' && data.answer && !peer.remoteDescription) {
            try {
              await peer.setRemoteDescription(data.answer as RTCSessionDescriptionInit);
              listenCandidates(convId, sessionId, peer, 'calleeCandidates');
            } catch (sessionError) {
              console.error('Could not set the remote call answer.', sessionError);
              setError('Could not connect the call. Please try again.');
            }
          }

          const reOffer = data.re_offer as { sdp?: string; by?: string } | null | undefined;
          if (
            reOffer &&
            typeof reOffer.sdp === 'string' &&
            reOffer.by !== uid &&
            processedReOfferRef.current !== reOffer.sdp
          ) {
            processedReOfferRef.current = reOffer.sdp;
            try {
              await peer.setRemoteDescription({
                type: 'offer',
                sdp: reOffer.sdp,
              });
              const reAnswer = await peer.createAnswer();
              await peer.setLocalDescription(reAnswer);
              await sb
                .from('calls')
                .update({
                  re_answer: {
                    type: 'answer',
                    sdp: reAnswer.sdp || '',
                    by: uid,
                  },
                  updated_at: new Date().toISOString(),
                })
                .eq('id', sessionId);
            } catch (reError) {
              console.error('Could not accept video upgrade offer.', reError);
            }
          }

          const reAnswer = data.re_answer as { sdp?: string; by?: string } | null | undefined;
          if (
            reAnswer &&
            typeof reAnswer.sdp === 'string' &&
            reAnswer.by !== uid &&
            processedReAnswerRef.current !== reAnswer.sdp
          ) {
            processedReAnswerRef.current = reAnswer.sdp;
            try {
              await peer.setRemoteDescription({
                type: 'answer',
                sdp: reAnswer.sdp,
              });
            } catch (reAnsError) {
              console.error('Could not apply video upgrade answer.', reAnsError);
            }
          }
        };

        const enqueueCallUpdate = (data: Record<string, any>) => {
          signalingUpdates = signalingUpdates
            .then(() => applyCallData(data))
            .catch((sessionError: unknown) => {
              console.error('Could not apply call signaling update.', sessionError);
              setError('The call could not negotiate audio/video. Please end the call and try again.');
            });
        };

        const channel = sb
          .channel(`call-doc-${sessionId}-${Date.now()}`)
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'calls',
              filter: `id=eq.${sessionId}`,
            },
            (payload) => {
              enqueueCallUpdate(payload.new as Record<string, any>);
            }
          )
          .subscribe();

        void sb
          .from('calls')
          .select('*')
          .eq('id', sessionId)
          .maybeSingle()
          .then(({ data }) => {
            if (data) enqueueCallUpdate(data as Record<string, any>);
          });

        callDocUnsubRef.current = () => {
          void sb.removeChannel(channel);
        };
        return;
      }

      callDocUnsubRef.current = onSnapshot(
        doc(db, 'conversations', convId, 'calls', sessionId),
        async (snapshot) => {
          if (!snapshot.exists()) return;
          const data = snapshot.data();

          if (data.status === 'ended' || data.status === 'rejected') {
            if (wasConnectedRef.current) {
              playCallEndedTone();
            } else {
              stopCallRinging();
            }
            activeSessionRef.current = null;
            wasConnectedRef.current = false;
            releaseMedia();
            setCallId(null);
            setCallMode(null);
            setCallStatus(null);
            return;
          }

          if (data.mode === 'video') {
            setCallMode((prev) => (prev === 'audio' ? 'video' : prev));
          }

          if (data.status === 'connected') {
            stopCallRinging();
            wasConnectedRef.current = true;
            setCallStatus('connected');
            if (ringTimeoutRef.current !== null) {
              window.clearTimeout(ringTimeoutRef.current);
              ringTimeoutRef.current = null;
            }
          }

          if (role === 'caller' && data.answer && !peer.remoteDescription) {
            try {
              await peer.setRemoteDescription(data.answer as RTCSessionDescriptionInit);
              listenCandidates(convId, sessionId, peer, 'calleeCandidates');
            } catch (sessionError) {
              console.error('Could not set the remote call answer.', sessionError);
              setError('Could not connect the call. Please try again.');
            }
          }

          // Handle live Voice -> Video upgrade renegotiation from remote party
          if (
            data.reOffer &&
            typeof data.reOffer.sdp === 'string' &&
            data.reOffer.by !== uid &&
            processedReOfferRef.current !== data.reOffer.sdp
          ) {
            processedReOfferRef.current = data.reOffer.sdp;
            try {
              await peer.setRemoteDescription({
                type: 'offer',
                sdp: data.reOffer.sdp,
              });
              const reAnswer = await peer.createAnswer();
              await peer.setLocalDescription(reAnswer);
              await updateDoc(doc(db, 'conversations', convId, 'calls', sessionId), {
                reAnswer: {
                  type: 'answer',
                  sdp: reAnswer.sdp || '',
                  by: uid,
                },
                updatedAt: serverTimestamp(),
              });
            } catch (reError) {
              console.error('Could not accept video upgrade offer.', reError);
            }
          }

          if (
            data.reAnswer &&
            typeof data.reAnswer.sdp === 'string' &&
            data.reAnswer.by !== uid &&
            processedReAnswerRef.current !== data.reAnswer.sdp
          ) {
            processedReAnswerRef.current = data.reAnswer.sdp;
            try {
              await peer.setRemoteDescription({
                type: 'answer',
                sdp: data.reAnswer.sdp,
              });
            } catch (reAnsError) {
              console.error('Could not apply video upgrade answer.', reAnsError);
            }
          }
        },
        (snapshotError) => {
          console.error('Could not listen for call updates.', snapshotError);
          setError('Call connection was interrupted.');
        }
      );
    },
    [releaseMedia, listenCandidates, uid]
  );

  useEffect(() => {
    if (!conversationId || !uid) {
      setIncomingCall(null);
      return;
    }

    if (isSupabaseConfigured && supabase) {
      const sb = supabase;
      const refreshIncoming = async () => {
        const { data } = await sb
          .from('calls')
          .select('id, mode, caller_name, status, created_at')
          .eq('conversation_id', conversationId)
          .eq('callee_id', uid)
          .eq('status', 'ringing')
          .order('created_at', { ascending: false })
          .limit(5);

        const ringing = (data || []).find((item) =>
          isFreshRingingCall(item as unknown as Record<string, unknown>)
        );
        if (ringing && ringing.id !== callId) {
          setIncomingCall({
            id: ringing.id,
            mode: ringing.mode === 'video' ? 'video' : 'audio',
            callerName: String(ringing.caller_name || 'Cherry member'),
          });
        } else if (!ringing) {
          setIncomingCall(null);
        }
      };

      void refreshIncoming();
      const channel = sb
        .channel(`chat-incoming-${conversationId}-${uid}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'calls',
            filter: `conversation_id=eq.${conversationId}`,
          },
          () => {
            void refreshIncoming();
          }
        )
        .subscribe();

      return () => {
        void sb.removeChannel(channel);
      };
    }

    return onSnapshot(
      query(
        collection(db, 'conversations', conversationId, 'calls'),
        where('calleeId', '==', uid),
        limit(5)
      ),
      (snapshot) => {
        const ringing = snapshot.docs.find((item) => isFreshRingingCall(item.data()));
        if (ringing && ringing.id !== callId) {
          const data = ringing.data();
          setIncomingCall({
            id: ringing.id,
            mode: data.mode === 'video' ? 'video' : 'audio',
            callerName: String(data.callerName || 'Cherry member'),
          });
        } else if (!ringing) {
          setIncomingCall(null);
        }
      },
      (snapshotError) => {
        console.error('Could not listen for incoming calls.', snapshotError);
      }
    );
  }, [conversationId, uid, callId]);

  const startCall = useCallback(
    async (mode: CallMode) => {
      if (!conversationId || !uid || callId) return;
      if (!remoteUserId) {
        setError('This chat does not have a connected recipient for calling yet.');
        return;
      }
      setError(null);
      wasConnectedRef.current = false;
      startOutgoingRingback();
      try {
        const safeCallerName = displayName.trim().slice(0, 80) || 'Cherry member';
        const safeCalleeName = remoteUserName.trim().slice(0, 80) || 'Cherry member';

        if (isSupabaseConfigured && supabase) {
          const sb = supabase;
          const sessionId = generateId('call');
          const peer = makePeer(conversationId, sessionId, 'caller');
          setCallId(sessionId);
          setCallMode(mode);
          setCallStatus('ringing');
          await addLocalMedia(mode, peer);
          const offer = await peer.createOffer();
          const nowIso = new Date().toISOString();
          const { error: insertErr } = await sb.from('calls').insert({
            id: sessionId,
            conversation_id: conversationId,
            caller_id: uid,
            caller_name: safeCallerName,
            callee_id: remoteUserId,
            callee_name: safeCalleeName,
            mode,
            offer: { type: offer.type, sdp: offer.sdp },
            status: 'ringing',
            created_at: nowIso,
            updated_at: nowIso,
          });
          if (insertErr) throw new Error(insertErr.message);

          activeSessionRef.current = {
            convId: conversationId,
            sessionId,
            role: 'caller',
            mode,
          };
          watchCallSession(conversationId, sessionId, peer, 'caller');
          ringTimeoutRef.current = window.setTimeout(() => {
            const active = activeSessionRef.current;
            if (!active || wasConnectedRef.current) return;
            stopCallRinging();
            activeSessionRef.current = null;
            void sb
              .from('calls')
              .update({ status: 'ended', updated_at: new Date().toISOString() })
              .eq('id', sessionId);
            void recordMissedCallInChat({
              conversationId: active.convId,
              callId: active.sessionId,
              mode: active.mode,
              senderUid: uid,
              callerName: safeCallerName,
            });
          }, 45_000);
          await peer.setLocalDescription(offer);
          return;
        }

        const sessionRef = doc(collection(db, 'conversations', conversationId, 'calls'));
        const peer = makePeer(conversationId, sessionRef.id, 'caller');
        setCallId(sessionRef.id);
        setCallMode(mode);
        setCallStatus('ringing');
        await addLocalMedia(mode, peer);
        const offer = await peer.createOffer();
        await setDoc(sessionRef, {
          callerId: uid,
          callerName: safeCallerName,
          calleeId: remoteUserId,
          calleeName: safeCalleeName,
          mode,
          offer: { type: offer.type, sdp: offer.sdp },
          status: 'ringing',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        activeSessionRef.current = {
          convId: conversationId,
          sessionId: sessionRef.id,
          role: 'caller',
          mode,
        };
        watchCallSession(conversationId, sessionRef.id, peer, 'caller');
        ringTimeoutRef.current = window.setTimeout(() => {
          const active = activeSessionRef.current;
          if (!active || wasConnectedRef.current) return;
          stopCallRinging();
          activeSessionRef.current = null;
          void updateDoc(sessionRef, { status: 'ended', updatedAt: serverTimestamp() }).catch(
            (timeoutError: unknown) => {
              console.error('Could not expire unanswered call.', timeoutError);
            }
          );
          void recordMissedCallInChat({
            conversationId: active.convId,
            callId: active.sessionId,
            mode: active.mode,
            senderUid: uid,
            callerName: safeCallerName,
          });
        }, 45_000);
        await peer.setLocalDescription(offer);
      } catch (callError) {
        releaseMedia();
        setCallId(null);
        setCallMode(null);
        setCallStatus(null);
        setError(
          formatCallError(
            callError,
            'Could not start the call. Check camera or microphone permission and try again.'
          )
        );
      }
    },
    [
      conversationId,
      uid,
      callId,
      makePeer,
      addLocalMedia,
      displayName,
      remoteUserId,
      remoteUserName,
      watchCallSession,
      releaseMedia,
    ]
  );

  const acceptCall = useCallback(async () => {
    if (!conversationId || !uid || !incomingCall || isAcceptingCall) return;
    setError(null);
    setIsAcceptingCall(true);
    stopCallRinging();
    const sessionId = incomingCall.id;
    const requestedMode = incomingCall.mode;
    try {
      const peer = makePeer(conversationId, sessionId, 'callee');
      setCallId(sessionId);
      await addLocalMedia(requestedMode, peer);

      if (isSupabaseConfigured && supabase) {
        const sb = supabase;
        const { data, error: fetchErr } = await sb
          .from('calls')
          .select('offer, status')
          .eq('id', sessionId)
          .maybeSingle();
        if (fetchErr || !data?.offer || data.status !== 'ringing') {
          throw new Error('This call has already ended.');
        }
        await peer.setRemoteDescription(data.offer as RTCSessionDescriptionInit);
        listenCandidates(conversationId, sessionId, peer, 'callerCandidates');
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        const { error: updErr } = await sb
          .from('calls')
          .update({
            answer: { type: answer.type, sdp: answer.sdp },
            status: 'connected',
            updated_at: new Date().toISOString(),
          })
          .eq('id', sessionId);
        if (updErr) throw new Error(updErr.message);
      } else {
        const sessionRef = doc(db, 'conversations', conversationId, 'calls', sessionId);
        const session = await getDoc(sessionRef);
        const data = session.data();
        if (!data?.offer || data.status !== 'ringing') {
          throw new Error('This call has already ended.');
        }
        await peer.setRemoteDescription(data.offer as RTCSessionDescriptionInit);
        listenCandidates(conversationId, sessionId, peer, 'callerCandidates');
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        await updateDoc(sessionRef, {
          answer: { type: answer.type, sdp: answer.sdp },
          status: 'connected',
          updatedAt: serverTimestamp(),
        });
      }

      wasConnectedRef.current = true;
      activeSessionRef.current = {
        convId: conversationId,
        sessionId,
        role: 'callee',
        mode: requestedMode,
      };
      watchCallSession(conversationId, sessionId, peer, 'callee');
      setCallMode(requestedMode);
      setCallStatus('connected');
      setIncomingCall(null);
    } catch (callError) {
      releaseMedia();
      setCallId(null);
      setCallMode(null);
      setCallStatus(null);
      setError(formatCallError(callError, 'Could not answer the call.'));
    } finally {
      setIsAcceptingCall(false);
    }
  }, [
    conversationId,
    uid,
    incomingCall,
    isAcceptingCall,
    makePeer,
    addLocalMedia,
    listenCandidates,
    watchCallSession,
    releaseMedia,
  ]);

  const rejectCall = useCallback(async () => {
    if (!conversationId || !incomingCall || isAcceptingCall) return;
    const rejected = incomingCall;
    stopCallRinging();
    try {
      if (isSupabaseConfigured && supabase) {
        const { error: rejErr } = await supabase
          .from('calls')
          .update({ status: 'rejected', updated_at: new Date().toISOString() })
          .eq('id', rejected.id);
        if (rejErr) throw new Error(rejErr.message);
      } else {
        await updateDoc(doc(db, 'conversations', conversationId, 'calls', rejected.id), {
          status: 'rejected',
          updatedAt: serverTimestamp(),
        });
      }
      setIncomingCall(null);
      void recordMissedCallInChat({
        conversationId,
        callId: rejected.id,
        mode: rejected.mode,
        senderUid: uid,
        callerName: rejected.callerName,
        isDeclinedByCallee: true,
      });
    } catch (callError) {
      console.error('Could not reject incoming call.', callError);
      setError('Could not decline the call. Please try again.');
    }
  }, [conversationId, incomingCall, isAcceptingCall, uid]);

  const endCall = useCallback(async () => {
    if (!conversationId || !callId) return;
    const active = activeSessionRef.current;
    const wasConnected = wasConnectedRef.current;
    playCallEndedTone();
    wasConnectedRef.current = false;
    activeSessionRef.current = null;
    try {
      if (isSupabaseConfigured && supabase) {
        const { error: endErr } = await supabase
          .from('calls')
          .update({ status: 'ended', updated_at: new Date().toISOString() })
          .eq('id', callId);
        if (endErr) throw new Error(endErr.message);
      } else {
        await updateDoc(doc(db, 'conversations', conversationId, 'calls', callId), {
          status: 'ended',
          updatedAt: serverTimestamp(),
        });
      }
      if (active && active.role === 'caller' && !wasConnected) {
        void recordMissedCallInChat({
          conversationId: active.convId,
          callId: active.sessionId,
          mode: active.mode,
          senderUid: uid,
          callerName: displayName,
        });
      }
    } catch (callError) {
      console.error('Could not end call cleanly.', callError);
      setError('Could not update call status. Closing camera and microphone locally.');
    } finally {
      releaseMedia();
      setCallId(null);
      setCallMode(null);
      setCallStatus(null);
    }
  }, [conversationId, callId, displayName, releaseMedia, uid]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    setIsMuted((prev) => {
      const next = !prev;
      stream.getAudioTracks().forEach((track) => {
        track.enabled = !next;
      });
      return next;
    });
  }, []);

  const toggleSpeaker = useCallback(() => {
    setIsSpeakerOn((prev) => !prev);
  }, []);

  const toggleVideoPause = useCallback(async () => {
    const stream = localStreamRef.current;
    const peer = peerRef.current;
    if (!stream) return;

    const videoTracks = stream.getVideoTracks();
    if (videoTracks.length > 0) {
      setIsVideoPaused((prev) => {
        const next = !prev;
        videoTracks.forEach((track) => {
          track.enabled = !next;
        });
        return next;
      });
      return;
    }

    // Remote upgraded call to video; receiver hasn't started local camera yet -> start local camera cleanly
    if (peer && conversationId && callId) {
      if (peer.signalingState !== 'stable') {
        setError('Finishing call connection. Please tap again in a second.');
        return;
      }
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode } },
        });
        const [videoTrack] = camStream.getVideoTracks();
        if (!videoTrack) return;
        stream.addTrack(videoTrack);
        const emptyVideoTransceiver = peer
          .getTransceivers()
          .find((t) => t.receiver.track?.kind === 'video' && !t.sender.track);
        if (emptyVideoTransceiver) {
          await emptyVideoTransceiver.sender.replaceTrack(videoTrack);
          emptyVideoTransceiver.direction = 'sendrecv';
        } else {
          peer.addTrack(videoTrack, stream);
        }
        setLocalStream(new MediaStream(stream.getTracks()));
        setIsVideoPaused(false);
        const reOffer = await peer.createOffer();
        await peer.setLocalDescription(reOffer);
        if (isSupabaseConfigured && supabase) {
          await supabase
            .from('calls')
            .update({
              mode: 'video',
              re_offer: { type: 'offer', sdp: reOffer.sdp || '', by: uid },
              re_answer: null,
              updated_at: new Date().toISOString(),
            })
            .eq('id', callId);
        } else {
          await updateDoc(doc(db, 'conversations', conversationId, 'calls', callId), {
            mode: 'video',
            reOffer: { type: 'offer', sdp: reOffer.sdp || '', by: uid },
            reAnswer: null,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (camErr) {
        setError(formatCallError(camErr, 'Could not enable camera.'));
      }
    }
  }, [callId, conversationId, facingMode, uid]);

  const switchToVideo = useCallback(async () => {
    const peer = peerRef.current;
    const stream = localStreamRef.current;
    if (!peer || !stream || !conversationId || !callId || switchingToVideo) return;
    if (callStatus !== 'connected') {
      setError('Wait until the call connects before switching to video.');
      return;
    }
    if (peer.signalingState !== 'stable') {
      setError('Finishing call connection. Please tap again in a second.');
      return;
    }
    setSwitchingToVideo(true);
    try {
      if (stream.getVideoTracks().length === 0) {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode } },
        });
        const [videoTrack] = camStream.getVideoTracks();
        if (!videoTrack) throw new Error('No camera track available.');
        stream.addTrack(videoTrack);
        const emptyVideoTransceiver = peer
          .getTransceivers()
          .find((t) => t.receiver.track?.kind === 'video' && !t.sender.track);
        if (emptyVideoTransceiver) {
          await emptyVideoTransceiver.sender.replaceTrack(videoTrack);
          emptyVideoTransceiver.direction = 'sendrecv';
        } else {
          peer.addTrack(videoTrack, stream);
        }
        setLocalStream(new MediaStream(stream.getTracks()));
      } else {
        stream.getVideoTracks().forEach((t) => {
          t.enabled = true;
        });
      }
      setIsVideoPaused(false);
      setCallMode('video');
      const reOffer = await peer.createOffer();
      await peer.setLocalDescription(reOffer);
      if (isSupabaseConfigured && supabase) {
        await supabase
          .from('calls')
          .update({
            mode: 'video',
            re_offer: {
              type: 'offer',
              sdp: reOffer.sdp || '',
              by: uid,
            },
            re_answer: null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', callId);
      } else {
        await updateDoc(doc(db, 'conversations', conversationId, 'calls', callId), {
          mode: 'video',
          reOffer: {
            type: 'offer',
            sdp: reOffer.sdp || '',
            by: uid,
          },
          reAnswer: null,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (upgradeErr) {
      setError(
        formatCallError(
          upgradeErr,
          'Could not switch to video call. Check camera permissions.'
        )
      );
    } finally {
      setSwitchingToVideo(false);
    }
  }, [callId, callStatus, conversationId, facingMode, switchingToVideo, uid]);

  const flipCamera = useCallback(async () => {
    const peer = peerRef.current;
    const stream = localStreamRef.current;
    if (!peer || !stream || stream.getVideoTracks().length === 0) return;
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing },
      });
      const [newTrack] = nextStream.getVideoTracks();
      if (!newTrack) return;
      const oldTrack = stream.getVideoTracks()[0];
      const sender = peer.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(newTrack);
      }
      if (oldTrack) {
        stream.removeTrack(oldTrack);
        oldTrack.stop();
      }
      stream.addTrack(newTrack);
      newTrack.enabled = !isVideoPaused;
      setLocalStream(new MediaStream(stream.getTracks()));
      setFacingMode(nextFacing);
    } catch {
      setError('Could not switch camera on this device.');
    }
  }, [facingMode, isVideoPaused]);

  useEffect(
    () => () => {
      const active = activeSessionRef.current;
      const wasConnected = wasConnectedRef.current;
      if (active) {
        activeSessionRef.current = null;
        if (isSupabaseConfigured && supabase) {
          void supabase
            .from('calls')
            .update({ status: 'ended', updated_at: new Date().toISOString() })
            .eq('id', active.sessionId);
        } else {
          void updateDoc(doc(db, 'conversations', active.convId, 'calls', active.sessionId), {
            status: 'ended',
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
        if (active.role === 'caller' && !wasConnected) {
          void recordMissedCallInChat({
            conversationId: active.convId,
            callId: active.sessionId,
            mode: active.mode,
            senderUid: uid,
            callerName: displayName,
          });
        }
      }
      releaseMedia();
    },
    [conversationId, displayName, releaseMedia, uid]
  );

  return {
    incomingCall,
    callMode,
    callStatus,
    callDurationSec,
    localStream,
    remoteStream,
    isMuted,
    isSpeakerOn,
    isVideoPaused,
    switchingToVideo,
    isAcceptingCall,
    error,
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleSpeaker,
    toggleVideoPause,
    switchToVideo,
    flipCamera,
  };
}
