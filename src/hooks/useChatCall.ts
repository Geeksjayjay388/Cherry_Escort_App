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
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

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
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const callDocUnsubRef = useRef<(() => void) | null>(null);
  const candidatesUnsubRef = useRef<(() => void) | null>(null);
  const ringTimeoutRef = useRef<number | null>(null);

  const releaseMedia = useCallback(() => {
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
    setLocalStream(null);
    setRemoteStream(null);
  }, []);

  const listenCandidates = useCallback(
    (convId: string, sessionId: string, peer: RTCPeerConnection, source: string) => {
      candidatesUnsubRef.current?.();
      candidatesUnsubRef.current = onSnapshot(
        collection(db, 'conversations', convId, 'calls', sessionId, source),
        (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            if (change.type !== 'added') return;
            const data = change.doc.data();
            void peer
              .addIceCandidate({
                candidate: String(data.candidate || ''),
                sdpMid: typeof data.sdpMid === 'string' ? data.sdpMid : null,
                sdpMLineIndex: typeof data.sdpMLineIndex === 'number' ? data.sdpMLineIndex : null,
              })
              .catch((candidateError: unknown) => {
                console.error('Could not apply remote call candidate.', candidateError);
                setError('Call connection failed while negotiating your network.');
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
        if (stream) setRemoteStream(stream);
      };
      peer.onicecandidate = (event) => {
        if (!event.candidate) return;
        const target = role === 'caller' ? 'callerCandidates' : 'calleeCandidates';
        const candidate = event.candidate.toJSON();
        void setDoc(doc(collection(db, 'conversations', convId, 'calls', sessionId, target)), {
          candidate: candidate.candidate,
          sdpMid: candidate.sdpMid ?? null,
          sdpMLineIndex: candidate.sdpMLineIndex ?? null,
          createdAt: serverTimestamp(),
        }).catch((candidateError: unknown) => {
          console.error('Could not send call network candidate.', candidateError);
          setError('Call connection could not be established. Please try again.');
        });
      };
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === 'connected') setCallStatus('connected');
        if (peer.connectionState === 'failed') {
          setError('The call could not connect. This network may require a TURN relay.');
        }
      };
      return peer;
    },
    []
  );

  const addLocalMedia = useCallback(async (mode: CallMode, peer: RTCPeerConnection) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('This browser does not support microphone or camera access.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: mode === 'video' ? { facingMode: 'user' } : false,
    });
    localStreamRef.current = stream;
    setLocalStream(stream);
    stream.getTracks().forEach((track) => peer.addTrack(track, stream));
  }, []);

  const watchCallSession = useCallback(
    (convId: string, sessionId: string, peer: RTCPeerConnection, role: CallRole) => {
      callDocUnsubRef.current?.();
      callDocUnsubRef.current = onSnapshot(
        doc(db, 'conversations', convId, 'calls', sessionId),
        async (snapshot) => {
          if (!snapshot.exists()) return;
          const data = snapshot.data();
          if (data.status === 'ended' || data.status === 'rejected') {
            releaseMedia();
            setCallId(null);
            setCallMode(null);
            setCallStatus(null);
            return;
          }
          if (data.status === 'connected') {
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
        },
        (snapshotError) => {
          console.error('Could not listen for call updates.', snapshotError);
          setError('Call connection was interrupted.');
        }
      );
    },
    [releaseMedia, listenCandidates]
  );

  useEffect(() => {
    if (!conversationId || !uid) {
      setIncomingCall(null);
      return;
    }
    return onSnapshot(
      query(
        collection(db, 'conversations', conversationId, 'calls'),
        where('calleeId', '==', uid),
        limit(5)
      ),
      (snapshot) => {
        const ringing = snapshot.docs.find((item) => item.data().status === 'ringing');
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
      setError(null);
      try {
        const sessionRef = doc(collection(db, 'conversations', conversationId, 'calls'));
        const peer = makePeer(conversationId, sessionRef.id, 'caller');
        setCallId(sessionRef.id);
        setCallMode(mode);
        setCallStatus('ringing');
        await addLocalMedia(mode, peer);
        const offer = await peer.createOffer();
        await setDoc(sessionRef, {
          callerId: uid,
          callerName: displayName,
          calleeId: remoteUserId,
          calleeName: remoteUserName,
          mode,
          offer: { type: offer.type, sdp: offer.sdp },
          status: 'ringing',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        watchCallSession(conversationId, sessionRef.id, peer, 'caller');
        ringTimeoutRef.current = window.setTimeout(() => {
          void updateDoc(sessionRef, { status: 'ended', updatedAt: serverTimestamp() }).catch(
            (timeoutError: unknown) => {
              console.error('Could not expire unanswered call.', timeoutError);
            }
          );
        }, 45_000);
        await peer.setLocalDescription(offer);
      } catch (callError) {
        releaseMedia();
        setCallId(null);
        setCallMode(null);
        setCallStatus(null);
        setError(
          callError instanceof Error
            ? callError.message
            : 'Could not start the call. Check camera or microphone permission and try again.'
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
    if (!conversationId || !uid || !incomingCall) return;
    setError(null);
    const sessionId = incomingCall.id;
    try {
      const peer = makePeer(conversationId, sessionId, 'callee');
      setCallId(sessionId);
      setCallMode(incomingCall.mode);
      setCallStatus('ringing');
      await addLocalMedia(incomingCall.mode, peer);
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
      watchCallSession(conversationId, sessionId, peer, 'callee');
      setCallStatus('connected');
      setIncomingCall(null);
    } catch (callError) {
      releaseMedia();
      setCallId(null);
      setCallMode(null);
      setCallStatus(null);
      setError(callError instanceof Error ? callError.message : 'Could not answer the call.');
    }
  }, [
    conversationId,
    uid,
    incomingCall,
    makePeer,
    addLocalMedia,
    listenCandidates,
    watchCallSession,
    releaseMedia,
  ]);

  const rejectCall = useCallback(async () => {
    if (!conversationId || !incomingCall) return;
    try {
      await updateDoc(doc(db, 'conversations', conversationId, 'calls', incomingCall.id), {
        status: 'rejected',
        updatedAt: serverTimestamp(),
      });
      setIncomingCall(null);
    } catch (callError) {
      console.error('Could not reject incoming call.', callError);
      setError('Could not decline the call. Please try again.');
    }
  }, [conversationId, incomingCall]);

  const endCall = useCallback(async () => {
    if (!conversationId || !callId) return;
    try {
      await updateDoc(doc(db, 'conversations', conversationId, 'calls', callId), {
        status: 'ended',
        updatedAt: serverTimestamp(),
      });
    } catch (callError) {
      console.error('Could not end call cleanly.', callError);
      setError('Could not update call status. Closing camera and microphone locally.');
    } finally {
      releaseMedia();
      setCallId(null);
      setCallMode(null);
      setCallStatus(null);
    }
  }, [conversationId, callId, releaseMedia]);

  useEffect(
    () => () => {
      releaseMedia();
    },
    [conversationId, releaseMedia]
  );

  return {
    incomingCall,
    callMode,
    callStatus,
    localStream,
    remoteStream,
    error,
    startCall,
    acceptCall,
    rejectCall,
    endCall,
  };
}
