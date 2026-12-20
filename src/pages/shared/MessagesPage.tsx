import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Ban,
  CalendarPlus,
  Check,
  CheckCheck,
  Clock,
  Film,
  Flag,
  ImagePlus,
  Lock,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  MoreVertical,
  Navigation,
  Phone,
  PhoneMissed,
  PhoneOff,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Star,
  SwitchCamera,
  Wallet,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { useCherry } from '../../hooks/useCherry';
import { useBackOverlay } from '../../hooks/useBackOverlay';
import { SafeImage } from '../../components/SafeImage';
import { ChatAttachment } from '../../components/ChatAttachment';
import { ConversationListSkeleton } from '../../components/CherrySkeletons';
import { PaymentSuccessCheck } from '../../components/PaymentSuccessCheck';
import { useChatCall } from '../../hooks/useChatCall';
import { PaymentRequest } from '../../types';
import { isValidKenyanPhone } from '../../utils/mpesa';
import {
  KES_PER_USD,
  formatCurrency,
  formatCurrencyDual,
  formatMessageClock,
  formatRelativeTime,
} from '../../utils/format';

const QUICK_REPLIES_CLIENT = [
  'Hi! Are you free this evening in Westlands?',
  'Looking forward to meeting you at the lounge.',
  'Please send your payment request here once we agree.',
];

const QUICK_REPLIES_PROVIDER = [
  'Hello! Thanks for reaching out on Cherry.',
  'I am available — let us confirm the venue and time.',
  'Once we agree, I can send an escrow payment request right here.',
];

const ESCROW_PRESET_DESCRIPTIONS = [
  'Standard companionship booking',
  'Dinner & social companion',
  'Evening out or event',
  'Weekend getaway',
  'Private time reservation',
  'Booking deposit',
];

export function MessagesPage() {
  const {
    firebaseUser,
    activeRole,
    activeProvider,
    userAccount,
    currency,
    bookings,
    providers,
    conversations,
    conversationsLoaded,
    activeMessages,
    paymentRequests,
    paymentTransactions,
    activeConversationId,
    setActiveConversationId,
    mobileChatOpen,
    openConversation,
    closeMobileChat,
    pendingCallAccept,
    setPendingCallAccept,
    sendMessage,
    sendChatMedia,
    pushToast,
    requestChatPayment,
    payEscrowPaymentRequestWithStk,
    verifyMpesaStkTransaction,
    declinePaymentRequest,
    releaseEscrowPayment,
    mySubmittedReviews,
    submitPaymentRequestReview,
    toggleLocationConsent,
    openBookingModal,
    markConversationRead,
    toggleBlockConversation,
    openReportModal,
    viewProviderProfile,
    navigateClient,
    navigateProvider,
  } = useCherry();

  const uid = firebaseUser?.uid ?? '';
  const isProvider = activeRole === 'provider';
  const [draft, setDraft] = useState('');
  const [otherPartyLastSeenAt, setOtherPartyLastSeenAt] = useState<string | null>(null);
  const [sendingText, setSendingText] = useState(false);
  const lastSentTypingRef = useRef<{ convId: string; typing: boolean } | null>(null);
  const [chatSearch, setChatSearch] = useState('');
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );
  const chatContainerRef = useRef<HTMLDivElement | null>(null);
  const chatStreamRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recorderStreamRef = useRef<MediaStream | null>(null);
  const recordingTimeoutRef = useRef<number | null>(null);
  const [isRecordingNote, setIsRecordingNote] = useState(false);
  const [uploadingMediaLabel, setUploadingMediaLabel] = useState<string | null>(null);
  const [mobileChatFrame, setMobileChatFrame] = useState<{ top: number; height: number } | null>(null);
  const [pendingMediaPreview, setPendingMediaPreview] = useState<{
    file: File;
    mediaType: 'image' | 'video_note';
    previewUrl: string;
    source: 'photo' | 'video' | 'note';
  } | null>(null);
  const [mediaCaption, setMediaCaption] = useState('');
  const [chatActionsOpen, setChatActionsOpen] = useState(false);
  const chatActionsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const url = pendingMediaPreview?.previewUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [pendingMediaPreview?.previewUrl]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const vv = window.visualViewport;
    if (!vv) return;

    const resetDocumentScroll = () => {
      if (window.innerWidth < 1024 && (window.scrollY !== 0 || window.scrollX !== 0)) {
        window.scrollTo(0, 0);
      }
    };

    const scrollStreamToBottom = () => {
      const stream = chatStreamRef.current;
      if (stream) {
        stream.scrollTop = stream.scrollHeight;
      }
    };

    const updateChatViewport = () => {
      if (window.innerWidth >= 1024) {
        setMobileChatFrame(null);
        return;
      }

      resetDocumentScroll();

      const active = document.activeElement;
      const inChat =
        Boolean(active) &&
        (active?.tagName === 'TEXTAREA' || active?.tagName === 'INPUT') &&
        Boolean(active?.closest('[data-cherry-chat]'));
      const fullHeight = Math.max(window.innerHeight, window.screen?.height || 0);
      const keyboardVisible =
        inChat && (window.innerHeight - vv.height > 100 || fullHeight - vv.height > 130);

      const headerEl = document.querySelector('[data-cherry-header]');
      const headerHeight = headerEl ? Math.round(headerEl.getBoundingClientRect().height) : 52;

      if (keyboardVisible) {
        const top = Math.max(0, Math.round(vv.offsetTop + headerHeight));
        const height = Math.max(220, Math.round(vv.height - headerHeight));
        setMobileChatFrame({ top, height });
        window.requestAnimationFrame(() => {
          resetDocumentScroll();
          scrollStreamToBottom();
        });
      } else {
        setMobileChatFrame(null);
      }
    };

    const onFocusIn = () => {
      resetDocumentScroll();
      window.setTimeout(updateChatViewport, 40);
      window.setTimeout(updateChatViewport, 220);
    };
    const onFocusOut = () => window.setTimeout(updateChatViewport, 90);

    vv.addEventListener('resize', updateChatViewport);
    vv.addEventListener('scroll', updateChatViewport);
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('focusout', onFocusOut);
    window.addEventListener('scroll', resetDocumentScroll, { passive: true });
    return () => {
      vv.removeEventListener('resize', updateChatViewport);
      vv.removeEventListener('scroll', updateChatViewport);
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('scroll', resetDocumentScroll);
    };
  }, []);

  // Companion Request Payment modal state
  const [payReqModalOpen, setPayReqModalOpen] = useState(false);
  const [reqAmountInput, setReqAmountInput] = useState('');
  const [reqDescription, setReqDescription] = useState('');
  const [reqBookingId, setReqBookingId] = useState('');
  const [sendingPayReq, setSendingPayReq] = useState(false);

  // Client Escrow Checkout modal state (M-Pesa only)
  const [checkoutTarget, setCheckoutTarget] = useState<PaymentRequest | null>(null);
  const [mpesaPhone, setMpesaPhone] = useState('');
  const [processingPayment, setProcessingPayment] = useState(false);
  const [pendingStkTxId, setPendingStkTxId] = useState<string | null>(null);
  const [paymentSucceeded, setPaymentSucceeded] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutErrorStatus, setCheckoutErrorStatus] = useState<'cancelled' | 'failed' | null>(null);
  const [checkoutStatusNote, setCheckoutStatusNote] = useState<string | null>(null);
  const [checkingStkStatus, setCheckingStkStatus] = useState(false);
  const [checkingBubblePrId, setCheckingBubblePrId] = useState<string | null>(null);
  const [releasingId, setReleasingId] = useState<string | null>(null);
  const [reviewTargetPr, setReviewTargetPr] = useState<PaymentRequest | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [localAttemptByPrId, setLocalAttemptByPrId] = useState<
    Record<
      string,
      { txId?: string; phoneNumber?: string; status: 'pending' | 'cancelled' | 'failed'; message?: string; updatedAt: string }
    >
  >({});

  useBackOverlay(Boolean(pendingMediaPreview), () => {
    setPendingMediaPreview(null);
    setMediaCaption('');
  });
  useBackOverlay(payReqModalOpen, () => setPayReqModalOpen(false));
  useBackOverlay(Boolean(checkoutTarget), () => {
    setCheckoutTarget(null);
    setPendingStkTxId(null);
    setCheckoutError(null);
    setCheckoutStatusNote(null);
  });
  useBackOverlay(Boolean(reviewTargetPr), () => {
    if (!submittingReview) setReviewTargetPr(null);
  });
  useBackOverlay(!isDesktop && chatActionsOpen, () => setChatActionsOpen(false));

  const scopedConversations = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    return conversations
      .filter((c) => {
        if (isProvider) {
          return c.providerOwnerUid === uid || (activeProvider ? c.providerId === activeProvider.id : false);
        }
        return c.clientId === uid;
      })
      .filter((c) => {
        if (!q) return true;
        const name = (isProvider ? c.clientName : c.providerName).toLowerCase();
        return (
          name.includes(q) ||
          c.lastMessageText.toLowerCase().includes(q) ||
          c.providerNeighborhood.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  }, [conversations, isProvider, uid, activeProvider, chatSearch]);

  const currentConv =
    scopedConversations.find((c) => c.id === activeConversationId) ??
    scopedConversations[0] ??
    null;
  const otherPartyUid = currentConv
    ? isProvider ? currentConv.clientId : currentConv.providerOwnerUid
    : null;

  useEffect(() => {
    const supabaseClient = supabase;
    if (!currentConv || !otherPartyUid || !supabaseClient) {
      setOtherPartyLastSeenAt(null);
      return;
    }

    let active = true;
    const refreshLastSeen = async () => {
      const { data, error } = await supabaseClient.rpc('get_chat_last_seen', {
        target_user_id: otherPartyUid,
      });
      if (active) setOtherPartyLastSeenAt(!error && typeof data === 'string' ? data : null);
    };
    void refreshLastSeen();
    const interval = window.setInterval(() => void refreshLastSeen(), 60_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [currentConv?.id, otherPartyUid]);

  const isOtherPartyRecentlyActive = otherPartyLastSeenAt
    ? Date.now() - new Date(otherPartyLastSeenAt).getTime() < 2 * 60_000
    : false;
  const otherPartyName = currentConv
    ? isProvider
      ? currentConv.clientName
      : currentConv.providerName
    : '';
  const otherPartyPhoto = isProvider ? currentConv?.clientPhoto : currentConv?.providerPhoto;
  const otherPartyInitials = isProvider
    ? currentConv?.clientInitials
    : currentConv?.providerName?.slice(0, 1);
  const chatProvider = currentConv
    ? providers.find((provider) => provider.id === currentConv.providerId)
    : undefined;
  const currentUserBlockedConversation = Boolean(
    currentConv?.isBlocked && currentConv.blockedBy === (isProvider ? 'provider' : 'client')
  );
  const {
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
    error: callError,
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleSpeaker,
    toggleVideoPause,
    switchToVideo,
    flipCamera,
  } = useChatCall({
    conversationId: currentConv?.id ?? null,
    uid,
    displayName: isProvider
      ? activeProvider?.displayName || userAccount?.displayName || 'Companion'
      : userAccount?.displayName || 'Member',
    remoteUserId: isProvider ? currentConv?.clientId ?? '' : currentConv?.providerOwnerUid ?? '',
    remoteUserName: isProvider
      ? currentConv?.clientName ?? 'Cherry member'
      : currentConv?.providerName ?? 'Companion',
  });
  const [isSelfPrimary, setIsSelfPrimary] = useState(false);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const hasLocalVideo = Boolean(localStream && localStream.getVideoTracks().length > 0);
  const hasRemoteVideo = Boolean(
    remoteStream && remoteStream.getVideoTracks().some((track) => track.readyState === 'live')
  );

  useEffect(() => {
    if (!callMode || !hasLocalVideo) setIsSelfPrimary(false);
  }, [callMode, hasLocalVideo]);

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
      if (localStream) void localVideoRef.current.play().catch(() => {});
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
      remoteVideoRef.current.volume = isSpeakerOn ? 1 : 0.35;
      if (remoteStream) void remoteVideoRef.current.play().catch(() => {});
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = remoteStream;
      remoteAudioRef.current.volume = isSpeakerOn ? 1 : 0.35;
      if (remoteStream) void remoteAudioRef.current.play().catch(() => {});
    }
  }, [localStream, remoteStream, callMode, isSpeakerOn]);

  useEffect(() => {
    if (!callError) return;
    pushToast({ title: 'Call issue', description: callError, variant: 'warning' });
  }, [callError, pushToast]);

  useEffect(() => {
    if (
      pendingCallAccept &&
      currentConv?.id === pendingCallAccept.conversationId &&
      incomingCall?.id === pendingCallAccept.callId
    ) {
      setPendingCallAccept(null);
      void acceptCall();
    }
  }, [pendingCallAccept, currentConv?.id, incomingCall?.id, setPendingCallAccept, acceptCall]);

  // Bookings shared between the current chat participants
  const conversationBookings = useMemo(() => {
    if (!currentConv) return [];
    return bookings.filter(
      (b) => b.clientId === currentConv.clientId && b.providerId === currentConv.providerId
    );
  }, [bookings, currentConv]);

  const activeConvBooking = useMemo(
    () =>
      conversationBookings.find((b) =>
        ['pending', 'accepted', 'confirmed', 'in_progress'].includes(b.status)
      ) ?? null,
    [conversationBookings]
  );

  const heldEscrowInConv = useMemo(() => {
    if (!currentConv) return [];
    return paymentRequests.filter(
      (pr) => pr.conversationId === currentConv.id && pr.status === 'held_in_escrow'
    );
  }, [paymentRequests, currentConv]);

  const totalHeldEscrowKes = useMemo(
    () => heldEscrowInConv.reduce((sum, pr) => sum + pr.amountKes, 0),
    [heldEscrowInConv]
  );

  const latestAttemptByPrId = useMemo(() => {
    const map: Record<
      string,
      {
        txId?: string;
        phoneNumber?: string;
        status: 'pending' | 'completed' | 'failed' | 'cancelled';
        message?: string;
        updatedAt: string;
      }
    > = {};
    for (const tx of paymentTransactions) {
      if (!tx.paymentRequestId || tx.transactionType !== 'stk_push') continue;
      const prev = map[tx.paymentRequestId];
      if (!prev || tx.updatedAt > prev.updatedAt) {
        map[tx.paymentRequestId] = {
          txId: tx.id,
          phoneNumber: tx.phoneNumber,
          status: tx.status,
          message: tx.errorMessage || undefined,
          updatedAt: tx.updatedAt,
        };
      }
    }
    for (const [prId, local] of Object.entries(localAttemptByPrId)) {
      const prev = map[prId];
      if (!prev || local.updatedAt >= prev.updatedAt) {
        map[prId] = local;
      }
    }
    return map;
  }, [paymentTransactions, localAttemptByPrId]);

  // Keep desktop pre-subscribed to first conversation without forcing mobile chat open
  useEffect(() => {
    if (!activeConversationId && scopedConversations[0]?.id) {
      setActiveConversationId(scopedConversations[0].id);
    }
  }, [activeConversationId, scopedConversations, setActiveConversationId]);

  const isChatVisible = isDesktop || mobileChatOpen;

  useEffect(() => {
    if (!currentConv || !isChatVisible) return;
    const hasUnreadCount = isProvider
      ? currentConv.unreadByProvider > 0
      : currentConv.unreadByClient > 0;
    const hasUnreadMessages = activeMessages.some(
      (m) =>
        m.conversationId === currentConv.id &&
        m.senderId !== uid &&
        m.senderRole !== 'system' &&
        !m.read
    );
    if (hasUnreadCount || hasUnreadMessages) {
      void markConversationRead(currentConv.id);
    }
  }, [currentConv, activeMessages, isProvider, uid, isChatVisible, markConversationRead]);

  useEffect(() => {
    setChatActionsOpen(false);
  }, [currentConv?.id]);

  useEffect(() => {
    if (!chatActionsOpen) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (
        chatActionsRef.current &&
        !chatActionsRef.current.contains(event.target as Node)
      ) {
        setChatActionsOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setChatActionsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [chatActionsOpen]);

  const otherPartyTyping = Boolean(
    currentConv &&
      !currentConv.isBlocked &&
      (isProvider ? currentConv.clientTyping : currentConv.providerTyping)
  );

  useEffect(() => {
    const stream = chatStreamRef.current;
    if (!stream) return;
    stream.scrollTo({ top: stream.scrollHeight, behavior: 'smooth' });
  }, [activeMessages.length, currentConv?.id, otherPartyTyping]);

  // Typing indicator sync (state-transition guarded so it never loops on snapshot updates)
  const activeConvIdForTyping = currentConv?.id ?? null;
  const activeConvBlockedForTyping = Boolean(currentConv?.isBlocked);

  useEffect(() => {
    if (!activeConvIdForTyping || activeConvBlockedForTyping) return;
    const convId = activeConvIdForTyping;
    const field = isProvider ? 'providerTyping' : 'clientTyping';
    const isTypingNow = draft.trim().length > 0;
    const lastSent = lastSentTypingRef.current;
    const alreadySynced =
      lastSent?.convId === convId ? lastSent.typing === isTypingNow : !isTypingNow;

    if (alreadySynced) return;

    const delayMs = isTypingNow ? 1000 : 400;
    const timer = window.setTimeout(() => {
      lastSentTypingRef.current = { convId, typing: isTypingNow };
      if (isSupabaseConfigured && supabase) {
        const col = isProvider ? 'provider_typing' : 'client_typing';
        void supabase
          .from('conversations')
          .update({ [col]: isTypingNow, updated_at: new Date().toISOString() })
          .eq('id', convId);
        return;
      }
      void updateDoc(doc(db, 'conversations', convId), {
        [field]: isTypingNow,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [draft, activeConvIdForTyping, activeConvBlockedForTyping, isProvider]);

  useEffect(() => {
    return () => {
      const lastSent = lastSentTypingRef.current;
      if (activeConvIdForTyping && lastSent?.convId === activeConvIdForTyping && lastSent.typing) {
        const field = isProvider ? 'providerTyping' : 'clientTyping';
        lastSentTypingRef.current = { convId: activeConvIdForTyping, typing: false };
        if (isSupabaseConfigured && supabase) {
          const col = isProvider ? 'provider_typing' : 'client_typing';
          void supabase
            .from('conversations')
            .update({ [col]: false, updated_at: new Date().toISOString() })
            .eq('id', activeConvIdForTyping);
          return;
        }
        void updateDoc(doc(db, 'conversations', activeConvIdForTyping), {
          [field]: false,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    };
  }, [activeConvIdForTyping, isProvider]);

  const handleSelectConv = (id: string) => {
    openConversation(id);
    void markConversationRead(id);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentConv || !draft.trim() || currentConv.isBlocked || sendingText) return;
    const textToSend = draft;
    const convId = currentConv.id;
    setDraft('');
    setSendingText(true);

    const lastSent = lastSentTypingRef.current;
    if (lastSent?.convId === convId && lastSent.typing) {
      const field = isProvider ? 'providerTyping' : 'clientTyping';
      lastSentTypingRef.current = { convId, typing: false };
      if (isSupabaseConfigured && supabase) {
        const col = isProvider ? 'provider_typing' : 'client_typing';
        void supabase
          .from('conversations')
          .update({ [col]: false, updated_at: new Date().toISOString() })
          .eq('id', convId);
      } else {
        void updateDoc(doc(db, 'conversations', convId), {
          [field]: false,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }

    try {
      await sendMessage(convId, textToSend);
    } catch {
      setDraft((prev) => (prev ? prev : textToSend));
    } finally {
      setSendingText(false);
    }
  };

  const stageMediaPreview = (
    file: File,
    mediaType: 'image' | 'video_note',
    source: 'photo' | 'video' | 'note'
  ) => {
    if (mediaType === 'image' && !file.type.startsWith('image/')) {
      pushToast({
        title: 'Unsupported photo format',
        description: 'Please choose a JPEG, PNG, or WebP image.',
        variant: 'warning',
      });
      return;
    }
    if (mediaType === 'video_note') {
      if (!file.type.startsWith('video/')) {
        pushToast({
          title: 'Unsupported video format',
          description: 'Please choose an MP4, WebM, or QuickTime video.',
          variant: 'warning',
        });
        return;
      }
      if (file.size > 9_500_000) {
        pushToast({
          title: 'Video is too large',
          description: 'Please select or record a video under 9.5 MB.',
          variant: 'warning',
        });
        return;
      }
    }
    const previewUrl = URL.createObjectURL(file);
    setPendingMediaPreview({ file, mediaType, previewUrl, source });
  };

  const handleImageSelected = (file?: File) => {
    if (!currentConv || !file) return;
    stageMediaPreview(file, 'image', 'photo');
    if (mediaInputRef.current) mediaInputRef.current.value = '';
  };

  const handleVideoFileSelected = (file?: File) => {
    if (!currentConv || !file) return;
    stageMediaPreview(file, 'video_note', 'video');
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const handleConfirmSendPendingMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentConv || !pendingMediaPreview || uploadingMediaLabel) return;
    const { file, mediaType, source } = pendingMediaPreview;
    const caption = mediaCaption.trim();
    setUploadingMediaLabel(
      mediaType === 'image'
        ? 'Sending photo...'
        : source === 'note'
        ? 'Sending video note...'
        : 'Sending video...'
    );
    try {
      await sendChatMedia(currentConv.id, file, mediaType);
      if (caption) {
        await sendMessage(currentConv.id, caption);
      }
      setPendingMediaPreview(null);
      setMediaCaption('');
    } catch (error) {
      pushToast({
        title: mediaType === 'image' ? 'Photo could not be sent' : 'Video could not be sent',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'warning',
      });
    } finally {
      setUploadingMediaLabel(null);
    }
  };

  const handleVideoNote = async () => {
    if (isRecordingNote) {
      recorderRef.current?.stop();
      return;
    }
    if (!currentConv || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      pushToast({
        title: 'Live camera unavailable',
        description: 'Use the video upload button to send a video from your device.',
        variant: 'warning',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 } },
        audio: true,
      });
      recorderStreamRef.current = stream;
      const mimeType = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((type) =>
        MediaRecorder.isTypeSupported(type)
      );
      if (!mimeType) throw new Error('This browser does not support a compatible video format.');

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 700_000,
      });
      recorderRef.current = recorder;
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => {
        pushToast({
          title: 'Video note failed',
          description: 'The recording could not be completed.',
          variant: 'warning',
        });
      };
      recorder.onstop = () => {
        const recorded = new File([new Blob(chunks, { type: mimeType })], `video-note-${Date.now()}.webm`, {
          type: mimeType.split(';')[0],
        });
        stream.getTracks().forEach((track) => track.stop());
        recorderStreamRef.current = null;
        recorderRef.current = null;
        setIsRecordingNote(false);
        if (recordingTimeoutRef.current !== null) {
          window.clearTimeout(recordingTimeoutRef.current);
          recordingTimeoutRef.current = null;
        }
        stageMediaPreview(recorded, 'video_note', 'note');
      };
      recorder.start();
      setIsRecordingNote(true);
      recordingTimeoutRef.current = window.setTimeout(() => recorder.stop(), 30_000);
    } catch (error) {
      recorderStreamRef.current?.getTracks().forEach((track) => track.stop());
      recorderStreamRef.current = null;
      setIsRecordingNote(false);
      pushToast({
        title: 'Camera permission needed',
        description: error instanceof Error ? error.message : 'Allow camera and microphone access to record a video note.',
        variant: 'warning',
      });
    }
  };

  useEffect(
    () => () => {
      if (recordingTimeoutRef.current !== null) window.clearTimeout(recordingTimeoutRef.current);
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      recorderStreamRef.current?.getTracks().forEach((track) => track.stop());
    },
    []
  );

  const openRequestPaymentModal = () => {
    if (!currentConv) return;
    const defaultKes =
      activeConvBooking?.totalAmountKes ??
      activeProvider?.startingPriceKes ??
      0;
    const initialVal = defaultKes > 0
      ? currency === 'USD'
        ? String(Math.max(1, Math.round(defaultKes / KES_PER_USD)))
        : String(defaultKes)
      : '';
    setReqAmountInput(initialVal);
    setReqDescription(
      activeConvBooking
        ? `${activeConvBooking.serviceTitle} (${activeConvBooking.referenceCode})`
        : ESCROW_PRESET_DESCRIPTIONS[0]
    );
    setReqBookingId(activeConvBooking?.id ?? '');
    setPayReqModalOpen(true);
  };

  const parsedReqAmountKes = useMemo(() => {
    const raw = Number(reqAmountInput);
    if (Number.isNaN(raw) || raw <= 0) return 0;
    return currency === 'USD' ? Math.round(raw * KES_PER_USD) : Math.round(raw);
  }, [reqAmountInput, currency]);

  const handleSubmitPaymentRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentConv || parsedReqAmountKes < 1 || !reqDescription.trim() || sendingPayReq) return;
    setSendingPayReq(true);
    try {
      const created = await requestChatPayment({
        conversationId: currentConv.id,
        amountKes: parsedReqAmountKes,
        description: reqDescription,
        ...(reqBookingId ? { bookingId: reqBookingId } : {}),
      });
      if (created) {
        setPayReqModalOpen(false);
      }
    } finally {
      setSendingPayReq(false);
    }
  };

  const successCloseTimerRef = useRef<number | null>(null);

  const resetCheckoutModal = () => {
    if (successCloseTimerRef.current !== null) {
      window.clearTimeout(successCloseTimerRef.current);
      successCloseTimerRef.current = null;
    }
    setCheckoutTarget(null);
    setPendingStkTxId(null);
    setPaymentSucceeded(false);
    setCheckoutError(null);
    setCheckoutErrorStatus(null);
    setCheckoutStatusNote(null);
    setCheckingStkStatus(false);
  };

  useEffect(() => () => {
    if (successCloseTimerRef.current !== null) window.clearTimeout(successCloseTimerRef.current);
  }, []);

  const triggerConfirmedSuccess = (message: string) => {
    setPendingStkTxId(null);
    setCheckoutError(null);
    setCheckoutErrorStatus(null);
    setCheckoutStatusNote(null);
    setPaymentSucceeded(true);
    pushToast({ title: 'Payment confirmed', description: message, variant: 'success' });
    if (successCloseTimerRef.current !== null) window.clearTimeout(successCloseTimerRef.current);
    successCloseTimerRef.current = window.setTimeout(() => {
      resetCheckoutModal();
    }, 2200);
  };

  useEffect(() => {
    if (!checkoutTarget || paymentSucceeded) return;
    const live = paymentRequests.find((p) => p.id === checkoutTarget.id);
    if (live && live.status === 'held_in_escrow') {
      triggerConfirmedSuccess('Funds are secured in Cherry escrow.');
    }
  }, [checkoutTarget, paymentRequests, paymentSucceeded]);

  useEffect(() => {
    if (!pendingStkTxId || !checkoutTarget) return;
    let cancelled = false;
    const targetPrId = checkoutTarget.id;
    const timer = window.setInterval(async () => {
      if (cancelled) return;
      const res = await verifyMpesaStkTransaction(pendingStkTxId);
      if (cancelled) return;
      if (res.status === 'completed') {
        triggerConfirmedSuccess(res.message);
      } else if (res.status === 'cancelled' || res.status === 'failed') {
        const finalStatus = res.status === 'cancelled' ? 'cancelled' : 'failed';
        setPendingStkTxId(null);
        setCheckoutErrorStatus(finalStatus);
        setCheckoutError(res.message);
        setLocalAttemptByPrId((prev) => ({
          ...prev,
          [targetPrId]: { status: finalStatus, message: res.message, updatedAt: new Date().toISOString() },
        }));
      }
    }, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pendingStkTxId, checkoutTarget, verifyMpesaStkTransaction, pushToast]);

  const handleConfirmEscrowPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutTarget || processingPayment) return;
    setCheckoutError(null);
    setCheckoutErrorStatus(null);
    setCheckoutStatusNote(null);

    if (!isValidKenyanPhone(mpesaPhone)) {
      setCheckoutError('Enter a valid Kenyan M-Pesa phone number (e.g. 0712345678 or 254712345678).');
      return;
    }

    setProcessingPayment(true);
    try {
      const res = await payEscrowPaymentRequestWithStk(checkoutTarget.id, mpesaPhone.trim());
      if (!res.success) {
        setCheckoutErrorStatus('failed');
        setCheckoutError(res.message || 'Could not initiate M-Pesa STK Push.');
        return;
      }
      setLocalAttemptByPrId((prev) => ({
        ...prev,
        [checkoutTarget.id]: {
          txId: res.transactionId,
          phoneNumber: mpesaPhone.trim(),
          status: 'pending',
          updatedAt: new Date().toISOString(),
        },
      }));
      setPendingStkTxId(res.transactionId);
      setCheckoutStatusNote('Prompt sent to your phone. Enter your M-Pesa PIN, then tap Check status if needed.');
    } finally {
      setProcessingPayment(false);
    }
  };

  const handleManualVerifyStk = async () => {
    if (!pendingStkTxId || checkingStkStatus) return;
    const targetPrId = checkoutTarget?.id;
    setCheckingStkStatus(true);
    setCheckoutError(null);
    setCheckoutErrorStatus(null);
    setCheckoutStatusNote(null);
    try {
      const res = await verifyMpesaStkTransaction(pendingStkTxId);
      if (res.status === 'completed') {
        triggerConfirmedSuccess(res.message);
      } else if (res.status === 'cancelled' || res.status === 'failed') {
        const finalStatus = res.status === 'cancelled' ? 'cancelled' : 'failed';
        setPendingStkTxId(null);
        setCheckoutErrorStatus(finalStatus);
        setCheckoutError(res.message);
        if (targetPrId) {
          setLocalAttemptByPrId((prev) => ({
            ...prev,
            [targetPrId]: {
              txId: pendingStkTxId,
              status: finalStatus,
              message: res.message,
              updatedAt: new Date().toISOString(),
            },
          }));
        }
        pushToast({
          title: finalStatus === 'cancelled' ? 'Payment cancelled' : 'Payment not completed',
          description: res.message,
          variant: 'warning',
        });
      } else if (!res.success && res.message) {
        setCheckoutError(res.message);
      } else {
        const checkedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        setCheckoutStatusNote(
          `Checked at ${checkedAt} — Still waiting for M-Pesa confirmation. Enter your PIN on your phone or tap Check status again shortly.`
        );
        pushToast({
          title: 'Still awaiting M-Pesa',
          description: 'No confirmation received yet. Approve the prompt on your phone, then check again.',
          variant: 'info',
        });
      }
    } finally {
      setCheckingStkStatus(false);
    }
  };

  const handleBubbleCheckStatus = async (pr: PaymentRequest, txId: string) => {
    if (!txId || checkingBubblePrId) return;
    setCheckingBubblePrId(pr.id);
    try {
      const res = await verifyMpesaStkTransaction(txId);
      if (res.status === 'completed') {
        pushToast({ title: 'Payment confirmed', description: res.message, variant: 'success' });
      } else if (res.status === 'cancelled' || res.status === 'failed') {
        const finalStatus = res.status === 'cancelled' ? 'cancelled' : 'failed';
        setLocalAttemptByPrId((prev) => ({
          ...prev,
          [pr.id]: {
            txId,
            status: finalStatus,
            message: res.message,
            updatedAt: new Date().toISOString(),
          },
        }));
        pushToast({
          title: finalStatus === 'cancelled' ? 'Payment cancelled' : 'Payment not completed',
          description: res.message,
          variant: 'warning',
        });
      } else {
        pushToast({
          title: !res.success && res.message ? 'Could not verify payment' : 'Still awaiting M-Pesa',
          description: !res.success && res.message ? res.message : 'Approve the M-Pesa prompt on your phone or retry payment.',
          variant: !res.success && res.message ? 'warning' : 'info',
        });
      }
    } finally {
      setCheckingBubblePrId(null);
    }
  };

  const getExistingPrRating = (pr: PaymentRequest) =>
    mySubmittedReviews[`rev_pr_${pr.id}`] ??
    (pr.bookingId ? mySubmittedReviews[`rev_bk_${pr.bookingId}`] : undefined);

  const hasReviewedPr = (pr: PaymentRequest) => {
    const linkedBk = pr.bookingId ? bookings.find((b) => b.id === pr.bookingId) : undefined;
    return Boolean(getExistingPrRating(pr) || linkedBk?.reviewSubmitted);
  };

  const openEscrowReviewModal = (pr: PaymentRequest) => {
    setReviewRating(5);
    setReviewComment('');
    setReviewTargetPr(pr);
  };

  const handleReleaseEscrow = async (id: string) => {
    const targetPr = paymentRequests.find((p) => p.id === id);
    setReleasingId(id);
    try {
      const released = await releaseEscrowPayment(id);
      if (released && targetPr && targetPr.clientId === uid && !hasReviewedPr(targetPr)) {
        openEscrowReviewModal(targetPr);
      }
    } finally {
      setReleasingId(null);
    }
  };

  const handleSubmitEscrowReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTargetPr || submittingReview) return;
    const trimmed = reviewComment.trim();
    if (!trimmed) {
      pushToast({
        title: 'Feedback required',
        description: 'Please write a short comment about your experience.',
        variant: 'warning',
      });
      return;
    }
    setSubmittingReview(true);
    try {
      const ok = await submitPaymentRequestReview(reviewTargetPr.id, reviewRating, trimmed);
      if (ok) {
        setReviewTargetPr(null);
        setReviewComment('');
        setReviewRating(5);
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  const quickReplies = isProvider ? QUICK_REPLIES_PROVIDER : QUICK_REPLIES_CLIENT;

  return (
    <div
      ref={chatContainerRef}
      data-cherry-chat=""
      style={
        mobileChatFrame
          ? {
              position: 'fixed',
              left: 0,
              right: 0,
              top: `${mobileChatFrame.top}px`,
              height: `${mobileChatFrame.height}px`,
              zIndex: 25,
            }
          : undefined
      }
      className="h-[calc(100dvh-116px)] min-h-0 lg:h-[calc(100dvh-64px)]"
    >
      {!conversationsLoaded && conversations.length === 0 ? (
        <div className="h-full min-h-0 bg-white md:rounded-[24px] md:border border-[#E8E3E5] overflow-hidden shadow-[0_12px_40px_rgba(35,23,29,0.07)]">
          <div className="px-5 pt-5 pb-4 border-b border-[#EEE6E9]">
            <h1 className="font-display text-[26px] tracking-tight font-semibold text-[#271E22]">Messages</h1>
          </div>
          <ConversationListSkeleton count={6} />
        </div>
      ) : conversations.length === 0 ? (
        <div className="bg-white border border-[#EFE0E7] rounded-3xl p-10 sm:p-14 text-center space-y-3.5 max-w-lg mx-auto mt-4">
          <div className="w-14 h-14 rounded-full bg-[#FCE7EF] text-[#D91F55] flex items-center justify-center mx-auto">
            <MessageCircle className="w-7 h-7" />
          </div>
          <p className="font-display text-2xl font-semibold text-[#25131F]">
            No chats yet
          </p>
          <p className="text-sm text-[#6B5362]">
            {isProvider
              ? 'Client messages and booking inquiries will appear here in real time.'
              : 'Tap Text or Swipe right on any Nairobi companion profile to message directly.'}
          </p>
          {!isProvider && (
            <button
              type="button"
              onClick={() => navigateClient('explore')}
              className="h-11 px-6 rounded-full bg-[#F42E85] text-white text-xs font-semibold hover:bg-[#D91F55] transition-colors"
            >
              Discover companions
            </button>
          )}
        </div>
      ) : (
        <div data-cherry-chat-shell="" className="h-full min-h-0 bg-white md:rounded-[24px] md:border border-[#E8E3E5] overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-[0_12px_40px_rgba(35,23,29,0.07)]">
          {/* Conversation list */}
          <aside
            className={`md:col-span-4 border-r border-[#EFE0E7] flex flex-col overflow-hidden bg-white ${
              mobileChatOpen ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="px-5 pt-5 pb-4 border-b border-[#EEE6E9] space-y-4 bg-white">
              <div className="flex items-center justify-between">
                <h1 className="font-display text-[26px] tracking-tight font-semibold text-[#271E22]">Messages</h1>
                <span className="text-[11px] font-medium text-[#6B5362] tabular-nums">
                  {scopedConversations.length} conversations
                </span>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8A7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={chatSearch}
                  onChange={(e) => setChatSearch(e.target.value)}
                  placeholder="Search or start a chat..."
                  className="w-full h-10 pl-10 pr-3.5 rounded-[12px] bg-[#F3F2F3] text-[13px] text-[#271E22] placeholder:text-[#898186] focus:outline-none focus:ring-2 focus:ring-[#C13F69]/20"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#F1EDEF] px-2 py-1">
              {scopedConversations.map((conv) => {
                const selected = currentConv?.id === conv.id;
                const unread = isProvider ? conv.unreadByProvider : conv.unreadByClient;
                const counterpartyName = isProvider ? conv.clientName : conv.providerName;
                const counterpartyVerified = !isProvider && providers.some((provider) => provider.id === conv.providerId && provider.verificationStatus === 'verified');
                const lastSentByMe = conv.lastMessageSenderId === uid;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConv(conv.id)}
                    className={`w-full px-3 py-3.5 text-left flex items-center gap-3 rounded-[14px] transition-colors ${
                      selected ? 'bg-[#F7F2F4]' : 'hover:bg-[#FAF8F9]'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <SafeImage
                        src={isProvider ? conv.clientPhoto : conv.providerPhoto}
                        alt={counterpartyName}
                        fallbackName={counterpartyName}
                        className="h-[50px] w-[50px] rounded-full"
                      />
                      {!isProvider && providers.some((provider) => provider.id === conv.providerId && provider.isOnline) && !conv.isBlocked && (
                        <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`text-sm truncate ${
                            unread > 0
                              ? 'font-bold text-[#25131F]'
                              : 'font-semibold text-[#25131F]'
                          }`}
                        >
                          {counterpartyName}{counterpartyVerified && <BadgeCheck className="ml-1 inline h-3.5 w-3.5 text-[#1D9BF0] align-[-2px]" aria-label="Verified companion" />}
                        </p>
                        <span
                          className={`text-[11px] tabular-nums shrink-0 ${
                            unread > 0 ? 'font-semibold text-red-600' : 'text-[#8A7280]'
                          }`}
                        >
                          {formatRelativeTime(conv.lastMessageAt)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p
                          className={`text-xs truncate flex items-center gap-1 ${
                            unread > 0 ? 'font-medium text-[#25131F]' : 'text-[#6B5362]'
                          }`}
                        >
                          {!conv.isBlocked &&
                          (conv.lastMessageText === 'Missed voice call' ||
                            conv.lastMessageText === 'Missed video call') ? (
                            conv.lastMessageText === 'Missed video call' ? (
                              <VideoOff className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            ) : (
                              <PhoneMissed className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            )
                          ) : (
                            lastSentByMe &&
                            !conv.isBlocked &&
                            ((isProvider ? conv.unreadByClient === 0 : conv.unreadByProvider === 0) ? (
                              <CheckCheck
                                className="w-4 h-4 stroke-[2.4] text-[#0EA5E9] shrink-0"
                                aria-label="Read"
                              />
                            ) : (
                              <CheckCheck
                                className="w-4 h-4 stroke-[2.4] text-[#64748B] shrink-0"
                                aria-label="Delivered"
                              />
                            ))
                          )}
                          <span
                            className={`truncate ${
                              !conv.isBlocked &&
                              (conv.lastMessageText === 'Missed voice call' ||
                                conv.lastMessageText === 'Missed video call')
                                ? 'text-rose-700 font-medium'
                                : ''
                            }`}
                          >
                            {conv.isBlocked ? 'Blocked chat' : conv.lastMessageText}
                          </span>
                        </p>
                        {unread > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0">
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Conversation */}
          <section
            className={`md:col-span-8 flex flex-col overflow-hidden ${
              mobileChatOpen ? 'flex' : 'hidden md:flex'
            }`}
          >
            {currentConv ? (
              <>
                {/* Conversation header */}
                <div data-cherry-chat-header="" className="relative z-20 px-3 sm:px-6 min-h-[72px] bg-white/92 backdrop-blur-xl border-b border-[#EEE6E9] flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={closeMobileChat}
                      className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[#9F3154] hover:bg-[#F7E9ED]/70"
                      aria-label="Back to chats"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>

                    {isProvider ? (
                      <SafeImage
                        src={currentConv.clientPhoto}
                        alt={currentConv.clientName}
                        fallbackName={currentConv.clientName}
                        className="h-10 w-10 shrink-0 rounded-full ring-1 ring-[#EFE0E7]"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => viewProviderProfile(currentConv.providerId)}
                        className="w-10 h-10 rounded-full overflow-hidden shrink-0 ring-1 ring-[#EFE0E7]"
                      >
                        <SafeImage
                          src={otherPartyPhoto}
                          alt={otherPartyName}
                          fallbackName={otherPartyName}
                          className="w-full h-full"
                        />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (!isProvider) viewProviderProfile(currentConv.providerId);
                      }}
                      className="min-w-0 text-left"
                    >
                      <p className="text-base sm:text-[17px] font-bold text-[#24181E] leading-tight truncate">
                        {isProvider ? currentConv.clientName : currentConv.providerName}
                        {!isProvider && chatProvider?.verificationStatus === 'verified' && <BadgeCheck className="ml-1 inline h-4 w-4 text-[#1D9BF0] align-[-2px]" aria-label="Verified companion" />}
                      </p>
                      <p className="text-[11px] text-[#6B5362] font-medium truncate">
                        <span className="truncate inline-flex items-center gap-1.5">
                          {currentConv.isBlocked
                            ? 'Blocked'
                            : <>
                                <span className={`w-1.5 h-1.5 rounded-full ${isOtherPartyRecentlyActive ? 'bg-emerald-500' : 'bg-[#A69BA0]'}`} />
                                {isOtherPartyRecentlyActive
                                  ? 'Online now'
                                  : otherPartyLastSeenAt
                                  ? `Last seen ${formatRelativeTime(otherPartyLastSeenAt)}`
                                  : 'Last seen unavailable'}
                                {!isProvider && ` · ${currentConv.providerNeighborhood}`}
                              </>}
                        </span>
                      </p>
                    </button>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!currentConv.isBlocked && !callMode && (
                      <>
                        <button
                          type="button"
                          onClick={() => void startCall('audio')}
                          className="w-9 h-9 rounded-full bg-[#F7E9ED] hover:bg-[#C13F69] text-[#9F3154] hover:text-white inline-flex items-center justify-center transition-colors"
                          title="Voice call"
                          aria-label="Start voice call"
                        >
                          <Phone className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void startCall('video')}
                          className="w-9 h-9 rounded-full bg-[#F7E9ED] hover:bg-[#C13F69] text-[#9F3154] hover:text-white inline-flex items-center justify-center transition-colors"
                          title="Video call"
                          aria-label="Start video call"
                        >
                          <Video className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    {isProvider && !currentConv.isBlocked ? (
                      <button
                        type="button"
                        onClick={openRequestPaymentModal}
                        className="w-9 h-9 rounded-full bg-[#F42E85] hover:bg-[#D91F55] text-white inline-flex items-center justify-center shadow-2xs transition-colors"
                        title="Request payment"
                        aria-label="Request payment"
                      >
                        <Wallet className="w-4 h-4" />
                      </button>
                    ) : (
                      !currentConv.isBlocked && (
                        <button
                          type="button"
                          onClick={() => openBookingModal(currentConv.providerId)}
                          className="h-9 px-3 rounded-full bg-[#FCE7EF] hover:bg-[#F42E85] text-[#D91F55] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>Book</span>
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        openReportModal({
                          targetType: 'message',
                          targetId: currentConv.id,
                          targetName: `Chat with ${
                            isProvider ? currentConv.clientName : currentConv.providerName
                          }`,
                        })
                      }
                      className="hidden md:inline-flex h-9 px-2.5 rounded-full text-xs text-[#6B5362] hover:text-[#D91F55] hover:bg-rose-50 items-center gap-1"
                      title="Report chat"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span className="hidden lg:inline">Report</span>
                    </button>
                    {(!currentConv.isBlocked || currentUserBlockedConversation) && (
                      <button
                        type="button"
                        onClick={() => void toggleBlockConversation(currentConv.id)}
                        className={`hidden md:inline-flex h-9 px-2.5 rounded-full text-xs items-center gap-1 ${
                          currentUserBlockedConversation
                            ? 'bg-rose-50 text-[#D91F55] font-semibold'
                            : 'text-[#6B5362] hover:text-[#D91F55] hover:bg-rose-50'
                        }`}
                        title={currentUserBlockedConversation ? 'Unblock' : 'Block'}
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span className="hidden lg:inline">
                          {currentUserBlockedConversation ? 'Unblock' : 'Block'}
                        </span>
                      </button>
                    )}

                    {/* Mobile 3-dots actions dropdown */}
                    <div ref={chatActionsRef} className="relative md:hidden">
                      <button
                        type="button"
                        onClick={() => setChatActionsOpen((prev) => !prev)}
                        className="w-9 h-9 rounded-full bg-[#F7E9ED]/85 hover:bg-[#F7E9ED] text-[#6B5362] hover:text-[#24181E] inline-flex items-center justify-center transition-colors"
                        aria-label="Chat options"
                        aria-expanded={chatActionsOpen}
                        aria-haspopup="menu"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {chatActionsOpen && (
                        <div
                          role="menu"
                          className="absolute right-0 top-11 z-40 w-48 rounded-2xl bg-white/96 backdrop-blur-xl border border-[#EFE0E7] shadow-[0_16px_40px_rgba(37,19,31,0.16)] py-1.5 overflow-hidden"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setChatActionsOpen(false);
                              openReportModal({
                                targetType: 'message',
                                targetId: currentConv.id,
                                targetName: `Chat with ${
                                  isProvider ? currentConv.clientName : currentConv.providerName
                                }`,
                              });
                            }}
                            className="w-full min-h-[42px] px-3.5 py-2 text-left text-xs font-medium text-[#25131F] hover:bg-[#FFF5F8] flex items-center gap-2.5 transition-colors"
                          >
                            <Flag className="w-4 h-4 text-[#D91F55] shrink-0" />
                            <span>Flag / Report chat</span>
                          </button>

                          {(!currentConv.isBlocked || currentUserBlockedConversation) && (
                            <>
                              <div className="h-px bg-[#EFE0E7] my-1" />
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setChatActionsOpen(false);
                                  void toggleBlockConversation(currentConv.id);
                                }}
                                className={`w-full min-h-[42px] px-3.5 py-2 text-left text-xs font-medium hover:bg-rose-50 flex items-center gap-2.5 transition-colors ${
                                  currentUserBlockedConversation
                                    ? 'text-[#D91F55] font-semibold'
                                    : 'text-[#6B5362] hover:text-[#D91F55]'
                                }`}
                              >
                                <Ban className="w-4 h-4 shrink-0" />
                                <span>
                                  {currentUserBlockedConversation
                                    ? 'Unblock account'
                                    : 'Block account'}
                                </span>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Active Booking Forced Location + Live Escrow Hold Banner */}
                {(activeConvBooking || totalHeldEscrowKes > 0) && (
                  <div className="px-3.5 sm:px-4 py-2 bg-[#FFF8FB] border-b border-[#EFE0E7] flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
                    {activeConvBooking ? (
                      <div className="flex items-center gap-2 text-emerald-800 font-medium min-w-0">
                        <Navigation className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate tabular-nums">
                          Booking {activeConvBooking.referenceCode} · Live location forced ON (
                          {activeConvBooking.locationSharing.clientLat &&
                          activeConvBooking.locationSharing.clientLng
                            ? `${activeConvBooking.locationSharing.clientLat.toFixed(3)}, ${activeConvBooking.locationSharing.clientLng.toFixed(3)}`
                            : activeConvBooking.providerNeighborhood}
                          )
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void toggleLocationConsent(
                              activeConvBooking.id,
                              isProvider ? 'provider' : 'client'
                            )
                          }
                          className="text-emerald-700 hover:underline inline-flex items-center gap-1 shrink-0 font-semibold"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Refresh
                        </button>
                      </div>
                    ) : (
                      <span className="text-[#6B5362]">Direct chat · Nairobi</span>
                    )}

                    <div className="flex items-center gap-3 shrink-0">
                      {totalHeldEscrowKes > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 font-semibold tabular-nums">
                          <ShieldCheck className="w-3 h-3 text-amber-700" />
                          Escrow holding {formatCurrency(totalHeldEscrowKes, currency)}
                        </span>
                      )}
                      {activeConvBooking && (
                        <button
                          type="button"
                          onClick={() =>
                            isProvider
                              ? navigateProvider('bookings')
                              : navigateClient('bookings')
                          }
                          className="font-semibold text-[#D91F55] hover:underline"
                        >
                          Manage booking
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Conversation messages */}
                <div ref={chatStreamRef} data-cherry-chat-stream="" className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-8 py-6 space-y-3">
                  <div className="flex justify-center mb-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 border border-[#ECE7E9] text-[10px] sm:text-[11px] text-[#756B70] shadow-[0_1px_4px_rgba(35,23,29,0.04)]">
                      <Lock className="w-3 h-3 text-[#9F3154]" />
                      Private Cherry chat · Escrow payments release only after service completion
                    </span>
                  </div>

                  {activeMessages.length === 0 ? (
                    <p className="text-center text-xs text-[#6B5362] py-8">
                      Send a friendly message to start chatting.
                    </p>
                  ) : (
                    activeMessages.map((msg) => {
                      // System missed calls & escrow confirmation pills
                      if (msg.messageType === 'system') {
                        const isMissedVideo = msg.text.startsWith('Missed video call');
                        const isMissedVoice = msg.text.startsWith('Missed voice call');
                        if (isMissedVideo || isMissedVoice) {
                          return (
                            <div key={msg.id} className="flex justify-center my-2">
                              <div className="px-3.5 py-2 rounded-2xl bg-rose-50/95 border border-rose-200/85 text-rose-800 text-xs shadow-2xs inline-flex items-center gap-2">
                                {isMissedVideo ? (
                                  <VideoOff className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                ) : (
                                  <PhoneMissed className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                )}
                                <span className="font-semibold">{msg.text}</span>
                                <span className="text-[10px] text-rose-500/90 tabular-nums">
                                  · {formatMessageClock(msg.timestamp)}
                                </span>
                              </div>
                            </div>
                          );
                        }
                        return (
                          <div key={msg.id} className="flex justify-center my-1.5">
                            <div className="max-w-[90%] sm:max-w-[78%] px-3.5 py-2 rounded-xl bg-white/95 border border-[#EFE0E7] text-[11.5px] text-[#43303C] text-center shadow-2xs inline-flex items-center gap-2">
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>{msg.text}</span>
                            </div>
                          </div>
                        );
                      }

                      // Interactive Escrow Payment Request card inside chat
                      if (msg.messageType === 'payment_request' && msg.paymentRequestId) {
                        const pr = paymentRequests.find((p) => p.id === msg.paymentRequestId);
                        const latestAttempt = pr ? latestAttemptByPrId[pr.id] : undefined;
                        const wasCancelled = pr?.status === 'requested' && latestAttempt?.status === 'cancelled';
                        const wasFailed = pr?.status === 'requested' && latestAttempt?.status === 'failed';
                        const isMine = msg.senderId === uid;
                        return (
                          <div
                            key={msg.id}
                            className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div className="w-full max-w-[320px] sm:max-w-[370px] rounded-[24px] bg-gradient-to-br from-[#281721] via-[#351923] to-[#542236] border border-[#FFB3CA]/30 shadow-[0_16px_45px_rgba(37,19,31,0.32)] text-white overflow-hidden relative">
                              <div className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-[#F42E85]/20 blur-2xl pointer-events-none" />
                              <div className="px-4.5 py-3 flex items-center justify-between border-b border-white/10 bg-black/25 backdrop-blur-md">
                                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#FFB3CA]">
                                  <Wallet className="w-4 h-4 text-[#FF8DB7]" />
                                  Cherry Escrow Bubble
                                </span>
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide border ${
                                    !pr
                                      ? 'bg-white/10 text-white/80 border-white/15'
                                      : pr.status === 'held_in_escrow'
                                      ? 'bg-amber-400/20 text-amber-200 border-amber-300/30'
                                      : pr.status === 'released'
                                      ? 'bg-emerald-400/20 text-emerald-200 border-emerald-300/30'
                                      : pr.status === 'declined' || wasCancelled || wasFailed
                                      ? 'bg-rose-500/25 text-rose-100 border-rose-300/45'
                                      : 'bg-[#F42E85]/30 text-[#FF8DB7] border-[#F42E85]/40'
                                  }`}
                                >
                                  {!pr
                                    ? 'Loading'
                                    : pr.status === 'held_in_escrow'
                                    ? 'Held in Escrow'
                                    : pr.status === 'released'
                                    ? 'Released'
                                    : pr.status === 'declined'
                                    ? 'Declined'
                                    : wasCancelled
                                    ? 'Cancelled'
                                    : wasFailed
                                    ? 'Failed'
                                    : 'Awaiting payment'}
                                </span>
                              </div>

                              <div className="p-4.5 space-y-3.5">
                                {pr ? (
                                  <>
                                    <div>
                                      <p className="font-mono text-2xl font-bold text-white tabular-nums">
                                        {formatCurrency(pr.amountKes, currency)}
                                      </p>
                                      <p className="text-[11px] text-[#FFB3CA]/80 tabular-nums">
                                        {formatCurrencyDual(pr.amountKes, currency)}
                                      </p>
                                    </div>

                                    <p className="text-xs text-white/90 leading-relaxed bg-black/20 border border-white/10 rounded-xl p-3">
                                      {pr.description}
                                    </p>

                                    {pr.status === 'requested' && (
                                      <>
                                        {(wasCancelled || wasFailed) ? (
                                          <div className="rounded-xl bg-rose-500/20 border border-rose-300/40 p-2.5 text-[11px] text-rose-100 space-y-1">
                                            <p className="font-semibold">
                                              {wasCancelled ? 'Payment cancelled' : 'Payment not completed'}
                                            </p>
                                            <p className="leading-relaxed text-rose-100/90">
                                              {latestAttempt?.message ||
                                                (wasCancelled
                                                  ? 'M-Pesa prompt was cancelled. No money was charged or held in Cherry escrow.'
                                                  : 'M-Pesa payment failed. No money was charged or held in Cherry escrow.')}
                                            </p>
                                          </div>
                                        ) : (
                                          <p className="text-[11px] text-[#FFB3CA]/90 flex items-start gap-1.5 leading-relaxed">
                                            <ShieldCheck className="w-3.5 h-3.5 text-[#FF8DB7] shrink-0 mt-0.5" />
                                            <span>
                                              Money paid is held safely by Cherry and released only after the service is completed.
                                            </span>
                                          </p>
                                        )}
                                        {pr.clientId === uid ? (
                                          <div className="space-y-2 pt-0.5">
                                            {latestAttempt?.status === 'pending' && latestAttempt.txId && (
                                              <button
                                                type="button"
                                                disabled={checkingBubblePrId === pr.id}
                                                onClick={() => void handleBubbleCheckStatus(pr, latestAttempt.txId!)}
                                                className="w-full h-9 px-3 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5"
                                              >
                                                <RefreshCw className={`w-3.5 h-3.5 ${checkingBubblePrId === pr.id ? 'animate-spin' : ''}`} />
                                                {checkingBubblePrId === pr.id ? 'Checking M-Pesa...' : 'Check status'}
                                              </button>
                                            )}
                                            <div className="flex items-center gap-2">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setCheckoutError(null);
                                                  setCheckoutErrorStatus(null);
                                                  setCheckoutStatusNote(null);
                                                  setPendingStkTxId(
                                                    latestAttempt?.status === 'pending' && latestAttempt.txId
                                                      ? latestAttempt.txId
                                                      : null
                                                  );
                                                  setMpesaPhone((prev) => latestAttempt?.phoneNumber || prev || userAccount?.phone || '');
                                                  setCheckoutTarget(pr);
                                                }}
                                                className="flex-1 h-10 px-3 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-xs font-semibold transition-colors shadow-md"
                                              >
                                                {wasCancelled || wasFailed
                                                  ? 'Retry M-Pesa Payment'
                                                  : latestAttempt?.status === 'pending' && latestAttempt.txId
                                                  ? 'Resume / Retry M-Pesa'
                                                  : 'Pay & Hold in Escrow'}
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => void declinePaymentRequest(pr.id)}
                                                className="h-10 px-3 rounded-xl border border-white/20 bg-white/5 text-xs font-medium text-white/80 hover:text-white hover:bg-white/10"
                                              >
                                                Decline
                                              </button>
                                            </div>
                                          </div>
                                        ) : (
                                          <p className="text-[11px] font-medium text-[#FF8DB7]">
                                            {wasCancelled
                                              ? `${pr.clientName} cancelled the M-Pesa prompt. No funds are held in escrow yet.`
                                              : wasFailed
                                              ? `Payment from ${pr.clientName} did not go through. No funds are held in escrow yet.`
                                              : `Waiting for ${pr.clientName} to pay into Cherry escrow...`}
                                          </p>
                                        )}
                                      </>
                                    )}

                                    {pr.status === 'held_in_escrow' && (
                                      <div className="space-y-2.5">
                                        <div className="rounded-xl bg-amber-500/15 border border-amber-300/30 p-2.5 text-[11px] text-amber-200 space-y-1">
                                          <p className="font-semibold inline-flex items-center gap-1">
                                            <Lock className="w-3 h-3 text-amber-300" />
                                            Funds safely held by Cherry
                                          </p>
                                          <p className="leading-relaxed text-amber-100/90">
                                            Companion net payout ({formatCurrency(pr.providerPayoutKes, currency)}) is held in escrow until {pr.clientName} confirms the service is done.
                                          </p>
                                        </div>

                                        {pr.clientId === uid ? (
                                          <button
                                            type="button"
                                            disabled={releasingId === pr.id}
                                            onClick={() => void handleReleaseEscrow(pr.id)}
                                            className="w-full h-10 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 shadow-md"
                                          >
                                            <CheckCheck className="w-4 h-4" />
                                            {releasingId === pr.id
                                              ? 'Releasing...'
                                              : 'Service Done — Release Funds'}
                                          </button>
                                        ) : (
                                          <p className="text-[11px] font-medium text-amber-200 bg-amber-500/10 border border-amber-300/25 rounded-lg px-2.5 py-2">
                                            Only {pr.clientName} can release these escrow funds after the service is completed.
                                          </p>
                                        )}
                                      </div>
                                    )}

                                    {pr.status === 'released' && (() => {
                                      const existingRating = getExistingPrRating(pr);
                                      const reviewed = hasReviewedPr(pr);
                                      return (
                                        <div className="space-y-2">
                                          <div className="rounded-xl bg-emerald-500/15 border border-emerald-300/30 p-2.5 text-[11px] text-emerald-200">
                                            <p className="font-semibold">
                                              Service completed · Escrow released
                                            </p>
                                            <p className="mt-0.5 text-emerald-100/90">
                                              {formatCurrency(pr.providerPayoutKes, currency)} settled to {pr.providerName}.
                                            </p>
                                          </div>
                                          {pr.clientId === uid &&
                                            (reviewed ? (
                                              <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-300/30 px-2.5 py-1.5 text-[11px] font-medium text-emerald-100">
                                                <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300 shrink-0" />
                                                <span>
                                                  Review submitted{existingRating ? ` · ${existingRating}/5` : ''}
                                                </span>
                                              </div>
                                            ) : (
                                              <button
                                                type="button"
                                                onClick={() => openEscrowReviewModal(pr)}
                                                className="w-full h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5"
                                              >
                                                <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                                                Leave review &amp; feedback
                                              </button>
                                            ))}
                                        </div>
                                      );
                                    })()}

                                    {pr.status === 'declined' && (
                                      <p className="text-[11px] text-white/60">
                                        This payment request was declined.
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <p className="text-xs text-white/85">{msg.text}</p>
                                )}

                                <div className="flex items-center justify-end gap-1.5 pt-0.5 select-none">
                                  <span className="text-[10px] text-white/60 tabular-nums">
                                    {formatMessageClock(msg.timestamp)}
                                  </span>
                                  {isMine &&
                                    (msg.read ? (
                                      <CheckCheck
                                        className="w-4 h-4 stroke-[2.4] text-[#38BDF8] shrink-0"
                                        aria-label="Read"
                                      />
                                    ) : msg.isPending ? (
                                      <span className="inline-flex items-center gap-1 text-[10px] text-white/75" aria-label="Sending">
                                        <Clock className="w-3.5 h-3.5 stroke-[2.2] shrink-0 animate-pulse" />
                                        <span>Sending</span>
                                      </span>
                                    ) : (
                                      <CheckCheck
                                        className="w-4 h-4 stroke-[2.4] text-white/60 shrink-0"
                                        aria-label="Sent"
                                      />
                                    ))}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      // Standard chat message bubble
                      const isMine = msg.senderId === uid;
                      return (
                        <div
                          key={msg.id}
                          className={`flex px-1.5 ${isMine ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            data-cherry-message-bubble={isMine ? 'sent' : 'received'}
                            className={`relative max-w-[82%] sm:max-w-[70%] px-3.5 py-2.5 text-[13.5px] leading-snug ${
                              isMine ? 'text-white' : 'text-[#351923]'
                            }`}
                          >
                            {msg.bookingRef && (
                              <p
                                className={`text-[10px] font-mono font-semibold mb-1 ${
                                  isMine ? 'text-[#FFD1E0]' : 'text-[#9F3154]'
                                }`}
                              >
                                Booking {msg.bookingRef}
                              </p>
                            )}
                            {msg.attachmentPath && msg.attachmentContentType && (
                              <ChatAttachment
                                conversationId={msg.conversationId}
                                messageId={msg.id}
                                attachmentPath={msg.attachmentPath}
                                contentType={msg.attachmentContentType}
                                isMine={isMine}
                              />
                            )}
                            {!msg.attachmentPath && (
                              <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                            )}
                            <div className="flex items-center justify-end gap-1.5 mt-1 select-none">
                              <span
                                data-cherry-message-meta=""
                                className={`text-[10px] tabular-nums ${
                                  isMine ? 'text-white/80' : 'text-[#7D6976]'
                                }`}
                              >
                                {formatMessageClock(msg.timestamp)}
                              </span>
                              {isMine &&
                                (msg.read ? (
                                  <CheckCheck
                                    className="w-4 h-4 stroke-[2.5] text-[#38BDF8] shrink-0"
                                    aria-label="Read"
                                  />
                                ) : msg.isPending ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] text-white/80" aria-label="Sending">
                                    <Clock className="w-3.5 h-3.5 stroke-[2.2] shrink-0 animate-pulse" />
                                    <span>Sending</span>
                                  </span>
                                ) : (
                                  <CheckCheck
                                    className="w-4 h-4 stroke-[2.4] text-white/75 shrink-0"
                                    aria-label="Sent"
                                  />
                                ))}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  {otherPartyTyping && (
                    <div className="flex justify-start">
                      <div
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl rounded-bl-[5px] bg-white border border-[#EEE6E9] shadow-[0_2px_10px_rgba(35,23,29,0.05)]"
                        aria-label="Typing indicator"
                        aria-live="polite"
                      >
                        <span className="sr-only">{otherPartyName} is typing</span>
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C13F69] animate-bounce [animation-delay:0ms]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C13F69]/80 animate-bounce [animation-delay:150ms]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C13F69]/60 animate-bounce [animation-delay:300ms]" />
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Floating Pill Composer */}
                {currentConv.isBlocked ? (
                  <div className="p-3.5 border-t border-[#EFE0E7] bg-rose-50/80 flex items-center justify-between gap-3 text-xs">
                    <span className="text-[#D91F55] font-medium">
                      {currentUserBlockedConversation
                        ? 'You blocked this account. Messages cannot be sent.'
                        : 'This account blocked the conversation. Messages cannot be sent.'}
                    </span>
                    {currentUserBlockedConversation && (
                      <button
                        type="button"
                        onClick={() => void toggleBlockConversation(currentConv.id)}
                        className="h-8 px-3 rounded-full bg-white border border-rose-200 text-[#D91F55] font-semibold"
                      >
                        Unblock
                      </button>
                    )}
                  </div>
                ) : (
                  <div data-cherry-chat-composer="" className="px-2.5 sm:px-6 pt-2.5 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] lg:pb-4 bg-white/95 backdrop-blur-xl border-t border-[#EEE6E9] space-y-2.5 shrink-0">
                    {uploadingMediaLabel && (
                      <div className="flex items-center gap-2 text-xs font-medium text-[#9F3154] bg-[#F7E9ED] px-3 py-1.5 rounded-full w-fit">
                        <span className="w-3 h-3 rounded-full border-2 border-[#C13F69]/30 border-t-[#C13F69] animate-spin" />
                        <span>{uploadingMediaLabel}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      {quickReplies.map((qr) => (
                        <button
                          key={qr}
                          type="button"
                          onClick={() => setDraft(qr)}
                          className="text-[11px] px-3 py-1.5 rounded-full bg-[#F7F5F6] border border-[#ECE7E9] text-[#665C61] hover:border-[#D8A8B7] hover:text-[#351923] whitespace-nowrap shrink-0"
                        >
                          {qr}
                        </button>
                      ))}
                    </div>

                    <form onSubmit={handleSend} className="flex items-center gap-1.5 sm:gap-2">
                      <input
                        ref={mediaInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(event) => void handleImageSelected(event.currentTarget.files?.[0])}
                        aria-label="Choose photo to send"
                      />
                      <input
                        ref={videoInputRef}
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,video/*"
                        className="hidden"
                        onChange={(event) => void handleVideoFileSelected(event.currentTarget.files?.[0])}
                        aria-label="Choose video to send"
                      />
                      <button
                        type="button"
                        disabled={Boolean(uploadingMediaLabel)}
                        onClick={() => mediaInputRef.current?.click()}
                        title="Send photo"
                        aria-label="Send photo"
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#EFE0E7] hover:border-[#F42E85] text-[#D91F55] disabled:opacity-50 flex items-center justify-center transition-colors shrink-0 shadow-2xs"
                      >
                        <ImagePlus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(uploadingMediaLabel)}
                        onClick={() => videoInputRef.current?.click()}
                        title="Send video"
                        aria-label="Send video"
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#EFE0E7] hover:border-[#F42E85] text-[#D91F55] disabled:opacity-50 flex items-center justify-center transition-colors shrink-0 shadow-2xs"
                      >
                        <Film className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(uploadingMediaLabel)}
                        onClick={() => void handleVideoNote()}
                        title={isRecordingNote ? 'Stop and send video note' : 'Record video note'}
                        aria-label={isRecordingNote ? 'Stop and send video note' : 'Record video note'}
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-colors shrink-0 shadow-2xs disabled:opacity-50 ${
                          isRecordingNote
                            ? 'bg-rose-600 border-rose-600 text-white animate-pulse'
                            : 'bg-white border-[#EFE0E7] hover:border-[#F42E85] text-[#D91F55]'
                        }`}
                      >
                        <Video className="w-4 h-4" />
                      </button>
                      {isProvider && (
                        <button
                          type="button"
                          onClick={openRequestPaymentModal}
                          title="Request payment in chat"
                          aria-label="Request payment"
                          className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white border border-[#EFE0E7] hover:border-[#F42E85] text-[#D91F55] flex items-center justify-center transition-colors shrink-0 shadow-2xs"
                        >
                          <Wallet className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                        </button>
                      )}
                      <textarea
                        rows={1}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            e.currentTarget.form?.requestSubmit();
                          }
                        }}
                        placeholder="Type a message"
                        className="flex-1 min-w-0 min-h-10 sm:min-h-11 max-h-28 py-2.5 sm:py-3 px-3.5 sm:px-4 rounded-[22px] bg-[#F4F2F3] border border-transparent text-sm leading-5 text-[#271E22] placeholder:text-[#898186] focus:border-[#D8A8B7] focus:bg-white focus:outline-none resize-none overflow-y-auto"
                        aria-label="Type a message"
                      />
                      <button
                        type="submit"
                        disabled={!draft.trim() || sendingText}
                        className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#C13F69] hover:bg-[#9F3154] disabled:opacity-45 text-white flex items-center justify-center transition-colors shadow-sm shrink-0"
                        aria-label="Send message"
                      >
                        <Send className="w-4 h-4 -ml-0.5" />
                      </button>
                    </form>
                  </div>
                )}
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-[#6B5362]">
                Select a chat from the list
              </div>
            )}
          </section>
        </div>
      )}

      {/* Apple iOS Incoming Call Sheet */}
      {incomingCall && currentConv && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#12070E]/75 backdrop-blur-xl p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="incoming-call-title"
            className="cherry-sheet-enter w-full max-w-sm rounded-[36px] bg-gradient-to-b from-[#2E1624]/95 via-[#22101B]/95 to-[#180B13]/95 border border-white/15 p-7 text-center text-white shadow-[0_32px_90px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
          >
            <div className="relative mx-auto mb-5 w-24 h-24 flex items-center justify-center">
              <span className="absolute inset-0 rounded-full bg-[#C13F69]/35 animate-ping" />
              <span className="absolute -inset-2 rounded-full border border-[#FFB3CA]/30 animate-pulse" />
              <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#C13F69] to-[#8F294E] text-white shadow-xl ring-2 ring-white/25 overflow-hidden">
                {otherPartyPhoto ? (
                  <SafeImage
                    src={otherPartyPhoto}
                    alt={otherPartyName}
                    fallbackName={otherPartyName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-display text-3xl font-semibold">
                    {(otherPartyInitials || incomingCall.callerName.slice(0, 1)).toUpperCase()}
                  </span>
                )}
              </div>
            </div>

            <p className="text-[11px] uppercase tracking-[0.22em] text-[#FFB3CA] font-semibold">
              {incomingCall.mode === 'video' ? 'Cherry Video' : 'Cherry Audio'}
            </p>
            <h2 id="incoming-call-title" className="font-display mt-1.5 text-2xl font-semibold tracking-tight">
              {incomingCall.callerName}
            </h2>
            <p className="mt-1 text-sm text-white/70">
              {isAcceptingCall
                ? 'Connecting…'
                : incomingCall.mode === 'video'
                ? 'Incoming video call…'
                : 'Incoming voice call…'}
            </p>

            <div className="mt-8 flex items-center justify-center gap-8">
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  disabled={isAcceptingCall}
                  onClick={() => void rejectCall()}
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
                  disabled={isAcceptingCall}
                  onClick={() => void acceptCall()}
                  className="h-16 w-16 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-white flex items-center justify-center shadow-[0_12px_28px_rgba(16,185,129,0.45)] active:scale-95 transition-transform"
                  aria-label="Answer call"
                >
                  {incomingCall.mode === 'video' ? (
                    <Video className="h-6 w-6" />
                  ) : (
                    <Phone className="h-6 w-6" />
                  )}
                </button>
                <span className="text-xs font-medium text-white/80">
                  {isAcceptingCall ? 'Joining…' : 'Accept'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Apple iOS FaceTime / Phone Call Experience */}
      {callMode && (
        <div className="fixed inset-0 z-[75] flex flex-col justify-between bg-[#140A10] text-white select-none overflow-hidden">
          {callMode === 'audio' && <audio ref={remoteAudioRef} autoPlay />}

          {/* Ambient backdrop for audio calls */}
          {callMode === 'audio' && (
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[520px] rounded-full bg-[#C13F69]/25 blur-[110px]" />
              <div className="absolute bottom-0 right-0 w-[420px] h-[420px] rounded-full bg-[#8F294E]/20 blur-[100px]" />
            </div>
          )}

          {/* Video Call Dual Stage: Tapping your PiP card swaps it to fullscreen! */}
          {callMode === 'video' && (
            <div className="absolute inset-0 bg-[#0E070B]">
              {/* Remote participant video (fullscreen by default, shrinks to PiP when isSelfPrimary=true) */}
              <div
                role={isSelfPrimary ? 'button' : undefined}
                tabIndex={isSelfPrimary ? 0 : undefined}
                onClick={isSelfPrimary ? () => setIsSelfPrimary(false) : undefined}
                onKeyDown={
                  isSelfPrimary
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') setIsSelfPrimary(false);
                      }
                    : undefined
                }
                aria-label={isSelfPrimary ? 'Tap to enlarge remote video' : undefined}
                className={
                  isSelfPrimary
                    ? 'group absolute top-20 right-4 z-30 h-44 w-32 sm:h-52 sm:w-38 rounded-[24px] overflow-hidden border border-white/30 bg-[#24101C] shadow-[0_18px_46px_rgba(0,0,0,0.55)] cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-95'
                    : 'absolute inset-0 z-10 bg-[#140A10] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]'
                }
              >
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="h-full w-full object-cover"
                  aria-label="Other participant video"
                />
                {!hasRemoteVideo && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#180C13]/85 backdrop-blur-sm p-3 text-center">
                    <div className="w-16 h-16 rounded-full bg-[#C13F69]/30 border border-white/20 flex items-center justify-center font-display text-2xl font-semibold mb-2">
                      {(otherPartyInitials || otherPartyName.slice(0, 1) || 'C').toUpperCase()}
                    </div>
                    <p className="text-xs text-white/75">
                      {callStatus === 'connected' ? 'Waiting for video…' : 'Ringing…'}
                    </p>
                  </div>
                )}
                {isSelfPrimary && (
                  <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/55 backdrop-blur-md border border-white/25 flex items-center justify-center text-white/90">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>

              {/* Local participant self-view (floating PiP by default; becomes HUGE fullscreen when tapped!) */}
              <div
                role={!isSelfPrimary ? 'button' : undefined}
                tabIndex={!isSelfPrimary ? 0 : undefined}
                onClick={
                  !isSelfPrimary
                    ? () => {
                        if (!hasLocalVideo) {
                          void toggleVideoPause();
                        } else {
                          setIsSelfPrimary(true);
                        }
                      }
                    : undefined
                }
                onKeyDown={
                  !isSelfPrimary
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          if (!hasLocalVideo) {
                            void toggleVideoPause();
                          } else {
                            setIsSelfPrimary(true);
                          }
                        }
                      }
                    : undefined
                }
                aria-label={
                  !isSelfPrimary
                    ? hasLocalVideo
                      ? 'Tap your video to make it large'
                      : 'Tap to turn camera on'
                    : undefined
                }
                className={
                  isSelfPrimary
                    ? 'absolute inset-0 z-10 bg-[#140A10] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]'
                    : 'group absolute top-20 right-4 z-30 h-44 w-32 sm:h-52 sm:w-38 rounded-[24px] overflow-hidden border border-white/35 bg-[#24101C] shadow-[0_18px_46px_rgba(0,0,0,0.55)] cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:scale-[1.03] active:scale-95'
                }
              >
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`h-full w-full object-cover ${
                    !hasLocalVideo || isVideoPaused ? 'opacity-0' : 'opacity-100'
                  }`}
                  aria-label="Your camera preview"
                />
                {(!hasLocalVideo || isVideoPaused) && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#23111C]/95 backdrop-blur-md text-center p-3">
                    {!hasLocalVideo ? (
                      <>
                        <Video className="w-6 h-6 text-[#FFB3CA] mb-1.5" />
                        <span className="text-[11px] font-semibold text-white/85">
                          Tap to turn camera on
                        </span>
                      </>
                    ) : (
                      <>
                        <VideoOff className="w-6 h-6 text-[#FFB3CA] mb-1.5" />
                        <span className="text-[11px] font-semibold text-white/85">Camera paused</span>
                      </>
                    )}
                  </div>
                )}
                {!isSelfPrimary && (
                  <>
                    <span className="absolute top-2 left-2 rounded-full bg-black/50 backdrop-blur-md px-2 py-0.5 text-[10px] font-medium text-white/90">
                      You
                    </span>
                    {hasLocalVideo && (
                      <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/55 backdrop-blur-md border border-white/25 flex items-center justify-center text-white/90">
                        <Maximize2 className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* Top iOS Glass Status Header */}
          <div className="relative z-40 px-4 sm:px-6 pt-[calc(1rem+env(safe-area-inset-top))] flex items-center justify-between gap-3 pointer-events-none">
            <div className="inline-flex items-center gap-3 rounded-full bg-black/38 backdrop-blur-2xl border border-white/15 pl-2 pr-4 py-1.5 shadow-lg pointer-events-auto">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#C13F69] to-[#8F294E] flex items-center justify-center text-xs font-semibold overflow-hidden shrink-0">
                {otherPartyPhoto ? (
                  <SafeImage
                    src={otherPartyPhoto}
                    alt={otherPartyName}
                    fallbackName={otherPartyName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  (otherPartyInitials || otherPartyName.slice(0, 1) || 'C').toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-tight truncate">
                  {isProvider ? currentConv?.clientName : currentConv?.providerName}
                </p>
                <p className="text-[11px] text-white/75 tabular-nums flex items-center gap-1.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      callStatus === 'connected' ? 'bg-emerald-400' : 'bg-[#FFB3CA] animate-pulse'
                    }`}
                  />
                  {callStatus === 'connected'
                    ? `${String(Math.floor(callDurationSec / 60)).padStart(2, '0')}:${String(
                        callDurationSec % 60
                      ).padStart(2, '0')}`
                    : 'Ringing…'}
                  {isMuted ? ' · Muted' : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pointer-events-auto">
              {callMode === 'video' && hasLocalVideo && (
                <button
                  type="button"
                  onClick={() => void flipCamera()}
                  className="w-10 h-10 rounded-full bg-black/38 hover:bg-black/55 backdrop-blur-2xl border border-white/15 text-white flex items-center justify-center transition-colors"
                  aria-label="Flip camera"
                  title="Flip camera"
                >
                  <SwitchCamera className="w-4.5 h-4.5" />
                </button>
              )}
              {callMode === 'video' && hasLocalVideo && (
                <button
                  type="button"
                  onClick={() => setIsSelfPrimary((v) => !v)}
                  className="h-10 px-3.5 rounded-full bg-black/38 hover:bg-black/55 backdrop-blur-2xl border border-white/15 text-xs font-semibold text-white/90 inline-flex items-center gap-1.5"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[#FFB3CA]" />
                  <span>{isSelfPrimary ? 'Show them' : 'Enlarge me'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Center Identity Stage (Audio Calls) */}
          {callMode === 'audio' && (
            <div className="relative z-20 flex-1 flex flex-col items-center justify-center px-6 text-center">
              <div className="relative mb-6 flex items-center justify-center">
                {callStatus !== 'connected' && (
                  <>
                    <span className="absolute -inset-6 rounded-full border border-[#FFB3CA]/25 animate-ping" />
                    <span className="absolute -inset-3 rounded-full border border-[#FFB3CA]/35 animate-pulse" />
                  </>
                )}
                <div className="relative flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-br from-[#C13F69] to-[#7A203F] text-4xl font-display font-semibold shadow-[0_24px_60px_rgba(193,63,105,0.45)] ring-4 ring-white/15 overflow-hidden">
                  {otherPartyPhoto ? (
                    <SafeImage
                      src={otherPartyPhoto}
                      alt={otherPartyName}
                      fallbackName={otherPartyName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    (otherPartyInitials || otherPartyName.slice(0, 1) || 'C').toUpperCase()
                  )}
                </div>
              </div>

              <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
                {isProvider ? currentConv?.clientName : currentConv?.providerName}
              </h2>
              <p className="mt-2 text-sm text-white/75 tabular-nums">
                {callStatus === 'connected'
                  ? `Connected · ${String(Math.floor(callDurationSec / 60)).padStart(2, '0')}:${String(
                      callDurationSec % 60
                    ).padStart(2, '0')}`
                  : 'Calling… Ringing'}
              </p>
            </div>
          )}

          {/* Bottom iOS Frosted Glass Call Control Dock */}
          <div className="relative z-40 px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] flex flex-col items-center gap-3">
            {callMode === 'video' && (
              <p className="text-[11px] font-medium text-white/75 bg-black/35 backdrop-blur-md px-3 py-1 rounded-full border border-white/10">
                {isSelfPrimary
                  ? 'Viewing your camera full screen · Tap corner preview to swap'
                  : 'Tap your corner preview to make your video huge'}
              </p>
            )}

            <div className="w-full max-w-md rounded-[32px] bg-[#21101B]/78 backdrop-blur-2xl border border-white/18 px-3 py-3.5 shadow-[0_24px_70px_rgba(0,0,0,0.55)] flex items-center justify-around gap-1.5">
              {/* Mute */}
              <button
                type="button"
                onClick={toggleMute}
                className="flex flex-col items-center gap-1.5 min-w-[60px] group"
                aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              >
                <span
                  className={`w-13 h-13 rounded-full flex items-center justify-center transition-all ${
                    isMuted
                      ? 'bg-white text-[#25131F] shadow-lg'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </span>
                <span className="text-[11px] font-medium text-white/85">
                  {isMuted ? 'Unmute' : 'Mute'}
                </span>
              </button>

              {/* Speaker */}
              <button
                type="button"
                onClick={toggleSpeaker}
                className="flex flex-col items-center gap-1.5 min-w-[60px]"
                aria-label={isSpeakerOn ? 'Turn speaker off' : 'Turn speaker on'}
              >
                <span
                  className={`w-13 h-13 rounded-full flex items-center justify-center transition-all ${
                    isSpeakerOn
                      ? 'bg-white text-[#25131F] shadow-lg'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  {isSpeakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                </span>
                <span className="text-[11px] font-medium text-white/85">Speaker</span>
              </button>

              {/* Video Call Toggle / Pause Video */}
              {callMode === 'audio' ? (
                <button
                  type="button"
                  disabled={switchingToVideo || callStatus !== 'connected'}
                  onClick={() => void switchToVideo()}
                  className="flex flex-col items-center gap-1.5 min-w-[60px] disabled:opacity-45"
                  aria-label="Switch to video call"
                >
                  <span className="w-13 h-13 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all">
                    <Video className="w-5 h-5 text-[#FFB3CA]" />
                  </span>
                  <span className="text-[11px] font-medium text-white/85">
                    {switchingToVideo ? 'Starting…' : 'Video'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void toggleVideoPause()}
                  className="flex flex-col items-center gap-1.5 min-w-[60px]"
                  aria-label={
                    !hasLocalVideo
                      ? 'Turn camera on'
                      : isVideoPaused
                      ? 'Resume video'
                      : 'Pause video'
                  }
                >
                  <span
                    className={`w-13 h-13 rounded-full flex items-center justify-center transition-all ${
                      !hasLocalVideo || isVideoPaused
                        ? 'bg-white text-[#25131F] shadow-lg'
                        : 'bg-white/15 hover:bg-white/25 text-white'
                    }`}
                  >
                    {!hasLocalVideo || isVideoPaused ? (
                      <VideoOff className="w-5 h-5" />
                    ) : (
                      <Video className="w-5 h-5" />
                    )}
                  </span>
                  <span className="text-[11px] font-medium text-white/85">
                    {!hasLocalVideo ? 'Camera on' : isVideoPaused ? 'Resume' : 'Pause'}
                  </span>
                </button>
              )}

              {/* End Call */}
              <button
                type="button"
                onClick={() => void endCall()}
                className="flex flex-col items-center gap-1.5 min-w-[60px]"
                aria-label="End call"
              >
                <span className="w-13 h-13 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-[0_10px_28px_rgba(225,29,72,0.5)] transition-all">
                  <PhoneOff className="w-5 h-5" />
                </span>
                <span className="text-[11px] font-medium text-white/85">End</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Companion Modal: Request Payment in Chat */}
      {payReqModalOpen && currentConv && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#180E14]/55 backdrop-blur-sm p-2 sm:p-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          <form
            onSubmit={handleSubmitPaymentRequest}
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-request-title"
            className="cherry-sheet-enter w-full sm:max-w-md max-h-[min(92dvh,720px)] overflow-y-auto bg-white text-[#351923] rounded-t-2xl sm:rounded-2xl border border-[#EEE6E9] shadow-[0_24px_70px_rgba(37,19,31,0.22)]"
          >
            <div className="sticky top-0 z-10 px-5 py-4 border-b border-[#EFE8EB] bg-white/95 backdrop-blur-xl flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <img src="/cherry.png" alt="Cherry" className="h-8 w-8 object-contain shrink-0" />
                <div className="min-w-0">
                  <h3 id="payment-request-title" className="text-base font-semibold text-[#351923]">
                    Request escrow payment
                  </h3>
                  <p className="text-xs text-[#75686F] truncate">
                    Select a description and enter the agreed amount for {currentConv.clientName}.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPayReqModalOpen(false)}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full text-[#75686F] hover:bg-[#F5F0F2]"
                aria-label="Close"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              <div>
                <label htmlFor="payment-request-amount" className="block text-xs font-semibold text-[#4A3B42] mb-1.5">
                  Amount ({currency})
                </label>
                <div className="flex items-center gap-3 rounded-xl border border-[#E2D8DC] bg-[#FAF8F9] px-3.5 focus-within:border-[#C13F69] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#C13F69]/15">
                  <input
                    id="payment-request-amount"
                    type="number"
                    min={currency === 'USD' ? 0.01 : 1}
                    step="any"
                    required
                    value={reqAmountInput}
                    onChange={(e) => setReqAmountInput(e.target.value)}
                    aria-label={`Amount in ${currency}`}
                    className="w-full h-12 bg-transparent text-2xl font-semibold text-[#351923] tabular-nums placeholder:text-[#B5A8AE] focus:outline-none"
                  />
                  <span className="shrink-0 text-xs font-semibold text-[#75686F]">
                    {currency}
                  </span>
                </div>
                {parsedReqAmountKes > 0 && (
                  <div className="mt-2.5 rounded-xl bg-[#FAF8F9] border border-[#EFE8EB] px-3.5 py-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-[#75686F]">
                      <span>Cherry fee (10%)</span>
                      <span className="tabular-nums">{formatCurrency(Math.round(parsedReqAmountKes * 0.1), currency)}</span>
                    </div>
                    <div className="flex items-center justify-between font-semibold text-[#351923]">
                      <span>Your payout</span>
                      <span className="text-[#9F3154] tabular-nums">
                        {formatCurrency(parsedReqAmountKes - Math.round(parsedReqAmountKes * 0.1), currency)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <p className="block text-xs font-semibold text-[#4A3B42] mb-2">
                  Select description
                </p>
                <div className="space-y-1.5" role="radiogroup" aria-label="Payment description">
                  {(activeConvBooking
                    ? [`${activeConvBooking.serviceTitle} (${activeConvBooking.referenceCode})`, ...ESCROW_PRESET_DESCRIPTIONS]
                    : ESCROW_PRESET_DESCRIPTIONS
                  ).map((option) => {
                    const selected = reqDescription === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setReqDescription(option)}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-[13px] font-medium flex items-center justify-between gap-3 transition-colors ${
                          selected
                            ? 'border-[#C13F69] bg-[#FDF2F6] text-[#9F3154]'
                            : 'border-[#E8E0E3] bg-white text-[#4A3B42] hover:bg-[#FAF8F9]'
                        }`}
                      >
                        <span className="truncate">{option}</span>
                        <span
                          className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                            selected ? 'border-[#C13F69] bg-[#C13F69]' : 'border-[#C8BCC1]'
                          }`}
                        >
                          {selected && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {conversationBookings.length > 0 && (
                <div>
                  <label htmlFor="payment-request-booking" className="block text-xs font-semibold text-[#4A3B42] mb-1.5">
                    Link a booking <span className="font-normal text-[#8D8187]">(optional)</span>
                  </label>
                  <select
                    id="payment-request-booking"
                    value={reqBookingId}
                    onChange={(e) => setReqBookingId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-[#E2D8DC] text-sm text-[#351923] bg-white focus:border-[#C13F69] focus:outline-none"
                  >
                    <option value="">Standalone chat agreement</option>
                    {conversationBookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.referenceCode} — {b.serviceTitle} ({b.status})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EFE8EB]">
                <button
                  type="button"
                  onClick={() => setPayReqModalOpen(false)}
                  className="h-11 px-4 rounded-xl border border-[#DDD5D9] text-sm font-medium text-[#52464C] hover:bg-[#F7F4F5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingPayReq || parsedReqAmountKes < 1 || !reqDescription.trim()}
                  className="h-11 px-5 rounded-xl bg-[#C13F69] hover:bg-[#9F3154] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
                >
                  {sendingPayReq ? 'Sending...' : 'Continue'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Client Modal: Fund Payment into Cherry Escrow */}
      {checkoutTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#180E14]/55 backdrop-blur-sm p-2 sm:p-4 pb-[env(safe-area-inset-bottom)]">
          <form
            onSubmit={handleConfirmEscrowPayment}
            role="dialog"
            aria-modal="true"
            aria-labelledby="escrow-checkout-title"
            className="cherry-sheet-enter w-full sm:max-w-md max-h-[min(92dvh,720px)] overflow-y-auto bg-white rounded-t-2xl sm:rounded-2xl border border-[#EEE6E9] shadow-[0_24px_70px_rgba(37,19,31,0.22)]"
          >
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xl px-5 py-4 border-b border-[#EFE8EB] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img src="/cherry.png" alt="Cherry" className="h-7 w-7 object-contain shrink-0" />
                <div>
                  <h3 id="escrow-checkout-title" className="text-[15px] font-semibold text-[#351923]">
                    Cherry Escrow
                  </h3>
                  <p className="text-[11px] text-[#75686F]">
                    Protected hold for {checkoutTarget.providerName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetCheckoutModal}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-[#75686F] hover:bg-[#F5F0F2]"
                aria-label="Close"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {paymentSucceeded ? (
              <div className="p-6">
                <PaymentSuccessCheck
                  title="Payment confirmed"
                  amountLabel={formatCurrency(checkoutTarget.amountKes, currency)}
                  subtitle={`Secured in Cherry escrow for ${checkoutTarget.providerName}.`}
                />
              </div>
            ) : (
              <div className="p-5 space-y-4">
                <div className="rounded-xl bg-[#FAF8F9] border border-[#EFE8EB] p-4 space-y-1">
                  <p className="text-xs text-[#75686F]">{checkoutTarget.description}</p>
                  <p className="text-2xl font-semibold text-[#351923] tabular-nums">
                    {formatCurrency(checkoutTarget.amountKes, currency)}
                  </p>
                  <p className="text-[11px] text-[#8D8187] tabular-nums">
                    {formatCurrencyDual(checkoutTarget.amountKes, currency)}
                  </p>
                </div>

                {pendingStkTxId ? (
                  <div className="rounded-xl bg-[#FAF8F9] border border-[#EAE1E5] p-6 text-center space-y-3">
                    <div className="cherry-logo-breathe flex justify-center">
                      <img src="/cherry.png" alt="Cherry" className="h-9 w-9 object-contain" />
                    </div>
                    <div className="mx-auto h-[2px] w-20 overflow-hidden rounded-full bg-[#ECE3E7]">
                      <div className="cherry-loading-bar h-full w-1/2 rounded-full bg-[#C13F69]" />
                    </div>
                    <p className="text-sm font-semibold text-[#351923]">
                      Waiting for the user...
                    </p>
                    <p className="text-xs text-[#75686F] leading-relaxed max-w-[260px] mx-auto">
                      Confirm the M-Pesa prompt on <strong>{mpesaPhone}</strong> to complete your escrow payment.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingStkTxId(null);
                        setCheckoutStatusNote(null);
                      }}
                      className="text-[11px] font-semibold text-[#9F3154] hover:underline"
                    >
                      Change number or send a fresh prompt
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2.5 text-xs text-[#5F4A52]">
                      <Smartphone className="w-4 h-4 text-[#C13F69] shrink-0" />
                      <span>Paid securely via M-Pesa</span>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#351923] mb-1">
                        M-Pesa mobile number
                      </label>
                      <input
                        type="tel"
                        required
                        value={mpesaPhone}
                        onChange={(e) => {
                          setMpesaPhone(e.target.value);
                          if (checkoutError) setCheckoutError(null);
                        }}
                        placeholder="07XX XXX XXX"
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E2D8DC] text-sm text-[#351923] focus:border-[#C13F69] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {checkoutStatusNote && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 leading-relaxed">
                    {checkoutStatusNote}
                  </div>
                )}

                {checkoutError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800 leading-relaxed space-y-0.5">
                    {checkoutErrorStatus === 'cancelled' && (
                      <p className="font-semibold text-rose-900">Payment Cancelled</p>
                    )}
                    {checkoutErrorStatus === 'failed' && (
                      <p className="font-semibold text-rose-900">Payment Not Completed</p>
                    )}
                    <p>{checkoutError}</p>
                  </div>
                )}

                <div className="rounded-xl bg-[#ECFDF5]/70 border border-[#D1FAE5] p-3 text-xs text-[#065F46] flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    Held safely in Cherry escrow until the service is completed.
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[#EFE8EB]">
                  <button
                    type="button"
                    onClick={resetCheckoutModal}
                    className="h-11 px-4 rounded-xl border border-[#DDD5D9] text-xs font-semibold text-[#52464C] hover:bg-[#F7F4F5]"
                  >
                    {pendingStkTxId ? 'Close' : 'Cancel'}
                  </button>
                  {pendingStkTxId ? (
                    <button
                      type="button"
                      disabled={checkingStkStatus}
                      onClick={() => void handleManualVerifyStk()}
                      className="h-11 px-5 rounded-xl bg-[#059669] hover:bg-[#047857] disabled:opacity-55 text-white text-xs font-semibold transition-colors"
                    >
                      {checkingStkStatus ? 'Checking...' : 'Check status'}
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={processingPayment}
                      className="h-11 px-5 rounded-xl bg-[#C13F69] hover:bg-[#9F3154] disabled:opacity-55 text-white text-xs font-semibold transition-colors"
                    >
                      {processingPayment
                        ? 'Waiting for the user...'
                        : `Continue · ${formatCurrency(checkoutTarget.amountKes, currency)}`}
                    </button>
                  )}
                </div>
              </div>
            )}
          </form>
        </div>
      )}
      {/* Pre-send Image / Video Preview & Confirm Modal */}
      {pendingMediaPreview && currentConv && (
        <div className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-[#180B12]/72 backdrop-blur-md p-2 sm:p-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          <form
            onSubmit={handleConfirmSendPendingMedia}
            role="dialog"
            aria-modal="true"
            aria-labelledby="media-preview-title"
            className="cherry-sheet-enter w-full sm:max-w-md max-h-[min(92dvh,740px)] flex flex-col overflow-hidden bg-white rounded-t-[28px] sm:rounded-[28px] border border-[#EDE3E7] shadow-[0_30px_90px_rgba(24,11,18,0.45)]"
          >
            <div className="px-5 py-4 border-b border-[#F2EAEF] flex items-center justify-between gap-3 bg-white/95 backdrop-blur-xl">
              <div className="min-w-0">
                <h3 id="media-preview-title" className="font-display text-lg font-semibold text-[#351923] truncate">
                  {pendingMediaPreview.mediaType === 'image'
                    ? 'Preview photo'
                    : pendingMediaPreview.source === 'note'
                    ? 'Preview video note'
                    : 'Preview video'}
                </h3>
                <p className="text-xs text-[#7D6976] truncate tabular-nums">
                  Sending to {isProvider ? currentConv.clientName : currentConv.providerName} ·{' '}
                  {Math.max(1, Math.round(pendingMediaPreview.file.size / 1024)) >= 1024
                    ? `${(pendingMediaPreview.file.size / (1024 * 1024)).toFixed(1)} MB`
                    : `${Math.max(1, Math.round(pendingMediaPreview.file.size / 1024))} KB`}
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(uploadingMediaLabel)}
                onClick={() => {
                  setPendingMediaPreview(null);
                  setMediaCaption('');
                }}
                className="w-9 h-9 rounded-full bg-[#FAF4F6] hover:bg-[#F7E9ED] text-[#351923] flex items-center justify-center shrink-0 disabled:opacity-40"
                aria-label="Cancel media preview"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              <div className="relative rounded-[20px] overflow-hidden bg-[#1D0E16] border border-[#EDE3E7] flex items-center justify-center max-h-[46dvh]">
                {pendingMediaPreview.mediaType === 'image' ? (
                  <img
                    src={pendingMediaPreview.previewUrl}
                    alt="Selected photo preview before sending"
                    className="w-full max-h-[46dvh] object-contain"
                  />
                ) : (
                  <video
                    src={pendingMediaPreview.previewUrl}
                    controls
                    playsInline
                    className="w-full max-h-[46dvh] object-contain"
                  />
                )}
              </div>

              <div>
                <label htmlFor="chat-media-caption" className="sr-only">
                  Add a caption (optional)
                </label>
                <input
                  id="chat-media-caption"
                  type="text"
                  maxLength={500}
                  value={mediaCaption}
                  onChange={(e) => setMediaCaption(e.target.value)}
                  placeholder="Add an optional note with this media..."
                  className="w-full h-11 px-4 rounded-[14px] bg-[#FAF6F8] border border-[#E8DCE1] text-sm text-[#351923] placeholder:text-[#8D8187] focus:bg-white focus:border-[#C13F69] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                {pendingMediaPreview.source !== 'note' ? (
                  <button
                    type="button"
                    disabled={Boolean(uploadingMediaLabel)}
                    onClick={() => {
                      if (pendingMediaPreview.mediaType === 'image') {
                        mediaInputRef.current?.click();
                      } else {
                        videoInputRef.current?.click();
                      }
                    }}
                    className="h-11 px-4 rounded-[14px] border border-[#E8DCE1] bg-white hover:border-[#C13F69] text-xs font-semibold text-[#351923] disabled:opacity-50 whitespace-nowrap"
                  >
                    Choose another
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(uploadingMediaLabel)}
                    onClick={() => {
                      setPendingMediaPreview(null);
                      setMediaCaption('');
                    }}
                    className="h-11 px-4 rounded-[14px] border border-[#E8DCE1] bg-white hover:border-[#C13F69] text-xs font-semibold text-[#351923] disabled:opacity-50 whitespace-nowrap"
                  >
                    Discard
                  </button>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    disabled={Boolean(uploadingMediaLabel)}
                    onClick={() => {
                      setPendingMediaPreview(null);
                      setMediaCaption('');
                    }}
                    className="h-11 px-4 rounded-[14px] bg-[#FAF4F6] hover:bg-[#F3EAEE] text-xs font-semibold text-[#6B5362] disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={Boolean(uploadingMediaLabel)}
                    className="h-11 px-5 rounded-[14px] bg-[#C13F69] hover:bg-[#9F3154] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 shadow-sm"
                  >
                    {uploadingMediaLabel ? (
                      <>
                        <span className="w-3.5 h-3.5 rounded-full border-2 border-white/35 border-t-white animate-spin" />
                        <span>{uploadingMediaLabel}</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          {pendingMediaPreview.mediaType === 'image' ? 'Send photo' : 'Send video'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Client Modal: Rate & Review after releasing escrow */}
      {reviewTargetPr && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#180E14]/55 backdrop-blur-sm p-2 sm:p-4 pb-[env(safe-area-inset-bottom)]"
          onClick={() => {
            if (!submittingReview) setReviewTargetPr(null);
          }}
        >
          <form
            onSubmit={handleSubmitEscrowReview}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="escrow-review-title"
            className="cherry-sheet-enter w-full sm:max-w-md max-h-[min(92dvh,680px)] overflow-y-auto bg-white rounded-t-2xl sm:rounded-2xl border border-[#EEE6E9] shadow-[0_24px_70px_rgba(37,19,31,0.22)]"
          >
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xl px-5 py-4 border-b border-[#EFE8EB] flex items-center justify-between">
              <div className="min-w-0 pr-3">
                <h2 id="escrow-review-title" className="text-base font-bold text-[#25131F] truncate">
                  Rate &amp; review {reviewTargetPr.providerName}
                </h2>
                <p className="text-xs text-[#6B5362] mt-0.5">
                  Share honest feedback to help the Cherry community.
                </p>
              </div>
              <button
                type="button"
                disabled={submittingReview}
                onClick={() => setReviewTargetPr(null)}
                aria-label="Close review dialog"
                className="w-8 h-8 rounded-full bg-[#F7F1F4] hover:bg-[#EFE5EA] text-[#5B4552] flex items-center justify-center shrink-0 disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-medium text-emerald-800">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  Funds released to {reviewTargetPr.providerName} ·{' '}
                  {formatCurrency(reviewTargetPr.providerPayoutKes, currency)}
                </span>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#4A3B42] mb-2">Your rating</p>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      disabled={submittingReview}
                      onClick={() => setReviewRating(star)}
                      aria-label={`Rate ${star} out of 5 stars`}
                      className="p-1.5 rounded-xl hover:bg-[#FCE7EF] transition-transform active:scale-95 disabled:opacity-60"
                    >
                      <Star
                        className={`w-7 h-7 transition-colors ${
                          star <= reviewRating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-[#DDD0D6]'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-semibold text-[#5B4552]">
                    {['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'][reviewRating]}
                  </span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="escrow-review-comment" className="text-xs font-semibold text-[#4A3B42]">
                    Your feedback
                  </label>
                  <span className="text-[11px] text-[#8D8187] tabular-nums">
                    {reviewComment.length}/800
                  </span>
                </div>
                <textarea
                  id="escrow-review-comment"
                  rows={4}
                  maxLength={800}
                  required
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  disabled={submittingReview}
                  placeholder={`How was your experience with ${reviewTargetPr.providerName}?`}
                  className="w-full rounded-xl border border-[#E2D8DC] bg-[#FCFAFB] px-3.5 py-2.5 text-sm text-[#25131F] placeholder:text-[#9A8B93] focus:border-[#C13F69] focus:bg-white focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center gap-2.5 pt-2 border-t border-[#EFE8EB]">
                <button
                  type="button"
                  disabled={submittingReview}
                  onClick={() => setReviewTargetPr(null)}
                  className="flex-1 h-11 px-4 rounded-xl border border-[#DDD5D9] text-sm font-medium text-[#52464C] hover:bg-[#F7F4F5] disabled:opacity-50"
                >
                  Maybe later
                </button>
                <button
                  type="submit"
                  disabled={submittingReview || !reviewComment.trim()}
                  className="flex-1 h-11 px-5 rounded-xl bg-[#C13F69] hover:bg-[#9F3154] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
                >
                  {submittingReview ? 'Submitting...' : 'Submit review'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
