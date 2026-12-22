import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { CherryDoodleBackdrop } from '../components/CherryDoodleBackdrop';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CalendarPlus,
  Check,
  CheckCheck,
  Clock,
  Eraser,
  Film,
  Flag,
  ImagePlus,
  Lock,
  MessageCircle,
  MoreVertical,
  Navigation,
  Phone,
  PhoneMissed,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Smile,
  Star,
  Trash2,
  Video,
  VideoOff,
  Wallet,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { supabase } from '../lib/supabase';
import { loadChatMediaAttachmentUrl, type MobileMediaAsset } from '../lib/chatMedia';
import type { Conversation, PaymentRequest } from '../types';
import { isValidKenyanPhone } from '../utils/mpesa';
import {
  formatCurrency,
  formatCurrencyDual,
  formatLastSeenStatus,
  formatMessageClock,
  formatRelativeTime,
  KES_PER_USD,
} from '../utils/format';
import { ConversationRowSkeleton } from '../components/CherrySkeletons';
import {
  C,
  CherryAvatar,
  PaymentSuccessCheck,
  triggerImpactHaptic,
  triggerSelectionHaptic,
  useReducedMotion,
  VerifiedCheck,
} from '../components/CherryUI';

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

const QUICK_EMOJIS = ['😊', '❤️', '😘', '🔥', '✨', '🥂', '👋', '👍', '😍', '🙏', '🎉', '💬'];

function WaitingUserPulse({ phone }: { phone: string }) {
  const reduced = useReducedMotion();
  const breathe = useRef(new Animated.Value(reduced ? 1 : 0.72)).current;
  const bar = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) {
      breathe.setValue(1);
      bar.setValue(0.5);
      return;
    }
    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 850, useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0.7, duration: 850, useNativeDriver: true }),
      ])
    );
    const barLoop = Animated.loop(
      Animated.timing(bar, { toValue: 1, duration: 1200, useNativeDriver: true })
    );
    breatheLoop.start();
    barLoop.start();
    return () => {
      breatheLoop.stop();
      barLoop.stop();
    };
  }, [bar, breathe, reduced]);

  const tx = bar.interpolate({ inputRange: [0, 1], outputRange: [-40, 80] });

  return (
    <View style={styles.waitingCard}>
      <Animated.Image
        source={require('../../assets/cherry.png')}
        style={{ width: 34, height: 34, opacity: breathe }}
        resizeMode="contain"
      />
      <View style={styles.waitingTrack}>
        <Animated.View style={[styles.waitingBar, { transform: [{ translateX: tx }] }]} />
      </View>
      <Text style={styles.waitingTitle}>Waiting for the user...</Text>
      <Text style={styles.waitingSub}>
        Confirm the M-Pesa prompt on {phone} to complete your escrow payment.
      </Text>
    </View>
  );
}

function MessageEntrance({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const anim = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) {
      anim.setValue(1);
      return;
    }
    Animated.timing(anim, {
      toValue: 1,
      duration: 210,
      useNativeDriver: true,
    }).start();
  }, [anim, reduced]);

  return (
    <Animated.View
      style={{
        opacity: anim,
        transform: [
          { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

interface PendingMediaPreview {
  asset: MobileMediaAsset;
  mediaType: 'image' | 'video_note';
  source: 'photo' | 'video' | 'note';
}

function ChatVideoPlayer({ uri, style }: { uri: string; style: object }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  return <VideoView player={player} style={style} nativeControls contentFit="contain" />;
}

const ChatAttachmentBubble = React.memo(function ChatAttachmentBubble({
  conversationId,
  messageId,
  attachmentPath,
  contentType,
  isMine,
  captionText,
  onOpenZoom,
}: {
  conversationId: string;
  messageId: string;
  attachmentPath: string;
  contentType: string;
  isMine: boolean;
  captionText?: string;
  onOpenZoom: (uri: string, isVideo: boolean) => void;
}) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const isVideo = contentType.startsWith('video/');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    void loadChatMediaAttachmentUrl({
      conversationId,
      messageId,
      attachmentPath,
    })
      .then((url) => {
        if (active) {
          setSignedUrl(url);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setError(true);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [conversationId, messageId, attachmentPath]);

  const showCaption =
    captionText &&
    captionText !== '📷 Sent a photo' &&
    captionText !== '🎥 Sent a video';

  return (
    <View style={{ marginBottom: 4 }}>
      {loading ? (
        <View style={[styles.mediaPlaceholder, isMine ? styles.mediaPlaceholderMine : styles.mediaPlaceholderOther]}>
          <ActivityIndicator size="small" color={isMine ? '#FFFFFF' : C.roseButton} />
          <Text style={[styles.mediaPlaceholderText, isMine && { color: 'rgba(255,255,255,0.85)' }]}>
            Loading {isVideo ? 'video' : 'photo'}…
          </Text>
        </View>
      ) : error || !signedUrl ? (
        <View style={[styles.mediaPlaceholder, isMine ? styles.mediaPlaceholderMine : styles.mediaPlaceholderOther]}>
          <Text style={[styles.mediaPlaceholderText, isMine && { color: 'rgba(255,255,255,0.85)' }]}>
            Media unavailable
          </Text>
        </View>
      ) : isVideo ? (
        <Pressable
          onPress={() => onOpenZoom(signedUrl, true)}
          style={styles.videoWrap}
        >
          <ChatVideoPlayer uri={signedUrl} style={styles.chatVideo} />
        </Pressable>
      ) : (
        <Pressable onPress={() => onOpenZoom(signedUrl, false)}>
          <Image
            source={{ uri: signedUrl }}
            style={styles.chatImage}
            resizeMode="cover"
          />
        </Pressable>
      )}
      {showCaption ? (
        <Text style={[styles.bubbleText, { marginTop: 6 }, isMine && styles.bubbleTextMine]}>
          {captionText}
        </Text>
      ) : null}
    </View>
  );
});

function TypingDots() {
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animateDot = (val: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, { toValue: -4, duration: 240, useNativeDriver: true }),
          Animated.timing(val, { toValue: 0, duration: 240, useNativeDriver: true }),
          Animated.delay(360),
        ])
      );
    const a1 = animateDot(dot1, 0);
    const a2 = animateDot(dot2, 140);
    const a3 = animateDot(dot3, 280);
    a1.start();
    a2.start();
    a3.start();
    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [dot1, dot2, dot3]);

  return (
    <View style={styles.typingRow}>
      <View style={styles.typingPill}>
        <Animated.View style={[styles.typingDot, { transform: [{ translateY: dot1 }] }]} />
        <Animated.View style={[styles.typingDot, { opacity: 0.8, transform: [{ translateY: dot2 }] }]} />
        <Animated.View style={[styles.typingDot, { opacity: 0.6, transform: [{ translateY: dot3 }] }]} />
      </View>
    </View>
  );
}

export function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const {
    firebaseUser,
    activeRole,
    userAccount,
    currency,
    bookings,
    providers,
    conversations,
    conversationsLoaded,
    activeMessages,
    activeMessagesLoaded,
    chatLastSeenMap,
    paymentRequests,
    activeConversationId,
    mobileChatOpen,
    openConversation,
    closeMobileChat,
    sendMessage,
    sendChatMedia,
    setTypingStatus,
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
    clearConversation,
    deleteConversation,
    toggleBlockConversation,
    openReportModal,
    viewProviderProfile,
    startCallInvite,
    navigateClient,
    navigateProvider,
    pushToast,
  } = useCherry();

  const uid = firebaseUser?.uid ?? '';
  const isProvider = activeRole === 'provider';

  const [chatSearch, setChatSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [sendingText, setSendingText] = useState(false);
  const [chatActionsOpen, setChatActionsOpen] = useState(false);
  const [uploadingMediaLabel, setUploadingMediaLabel] = useState<string | null>(null);
  const [pendingMediaPreview, setPendingMediaPreview] = useState<PendingMediaPreview | null>(null);
  const [mediaCaption, setMediaCaption] = useState('');
  const [zoomMedia, setZoomMedia] = useState<{ uri: string; isVideo: boolean } | null>(null);

  const [payReqModalOpen, setPayReqModalOpen] = useState(false);
  const [reqAmountInput, setReqAmountInput] = useState('15000');
  const [reqDescription, setReqDescription] = useState('');
  const [reqBookingId, setReqBookingId] = useState('');
  const [sendingPayReq, setSendingPayReq] = useState(false);

  const [checkoutTarget, setCheckoutTarget] = useState<PaymentRequest | null>(null);
  const [mpesaPhone, setMpesaPhone] = useState(userAccount?.phone || '');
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
  const [latestAttemptByPrId, setLatestAttemptByPrId] = useState<
    Record<
      string,
      {
        txId?: string;
        phoneNumber?: string;
        status: 'pending' | 'completed' | 'failed' | 'cancelled';
        message?: string;
        updatedAt: string;
      }
    >
  >({});
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [androidKeyboardInset, setAndroidKeyboardInset] = useState(0);
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [composerFocused, setComposerFocused] = useState(false);
  const [visibleMsgCount, setVisibleMsgCount] = useState(36);
  const [chatMenuConv, setChatMenuConv] = useState<Conversation | null>(null);
  const [chatConfirmAction, setChatConfirmAction] = useState<'clear' | 'delete' | null>(null);
  const [chatActionBusy, setChatActionBusy] = useState(false);
  const [chatActionError, setChatActionError] = useState<string | null>(null);
  const longPressHandledRef = useRef(false);
  const chatSheetFade = useRef(new Animated.Value(0)).current;
  const chatSheetSlide = useRef(new Animated.Value(280)).current;
  const chatReducedMotion = useReducedMotion();
  const successCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const chatContainerRef = useRef<View | null>(null);
  const scrollRef = useRef<{ scrollToEnd: (opts?: { animated?: boolean }) => void } | null>(null);
  const lastTypingRef = useRef<{ convId: string; typing: boolean } | null>(null);
  const initialScrolledConvRef = useRef<string | null>(null);
  const chatOpenedAtMsRef = useRef<number>(Date.now());

  const scopedConversations = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    return conversations.filter((c) => {
      if (!q) return true;
      const name = (isProvider ? c.clientName : c.providerName).toLowerCase();
      return name.includes(q) || c.lastMessageText.toLowerCase().includes(q);
    });
  }, [conversations, chatSearch, isProvider]);

  const currentConv = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const chatProvider = useMemo(
    () => (currentConv ? providers.find((p) => p.id === currentConv.providerId) ?? null : null),
    [currentConv, providers]
  );

  const otherPartyUid = currentConv
    ? isProvider
      ? currentConv.clientId
      : currentConv.providerOwnerUid || currentConv.providerId
    : '';
  const otherPartyLastSeenAt = otherPartyUid ? chatLastSeenMap[otherPartyUid] : null;
  const lastSeenInfo = formatLastSeenStatus(otherPartyLastSeenAt);

  const otherPartyName = currentConv
    ? isProvider
      ? currentConv.clientName
      : currentConv.providerName
    : '';
  const otherPartyPhoto = currentConv
    ? isProvider
      ? currentConv.clientPhoto
      : currentConv.providerPhoto
    : undefined;

  const otherPartyTyping = Boolean(
    currentConv && (isProvider ? currentConv.clientTyping : currentConv.providerTyping)
  );

  const currentUserBlockedConversation = Boolean(
    currentConv &&
      currentConv.isBlocked &&
      (!currentConv.blockedBy || currentConv.blockedBy === uid)
  );

  const conversationBookings = useMemo(() => {
    if (!currentConv) return [];
    return bookings.filter(
      (b) =>
        b.clientId === currentConv.clientId &&
        (b.providerId === currentConv.providerId ||
          b.providerOwnerUid === currentConv.providerOwnerUid)
    );
  }, [bookings, currentConv]);

  const activeConvBooking = useMemo(
    () =>
      conversationBookings.find((b) =>
        ['pending', 'accepted', 'confirmed', 'in_progress'].includes(b.status)
      ) ?? null,
    [conversationBookings]
  );

  const totalHeldEscrowKes = useMemo(() => {
    if (!currentConv) return 0;
    return paymentRequests
      .filter((pr) => pr.conversationId === currentConv.id && pr.status === 'held_in_escrow')
      .reduce((acc, pr) => acc + pr.amountKes, 0);
  }, [paymentRequests, currentConv]);

  useEffect(() => {
    if (!mobileChatOpen || !activeConversationId) {
      initialScrolledConvRef.current = null;
      return;
    }
    chatOpenedAtMsRef.current = Date.now();
    setVisibleMsgCount(36);
  }, [mobileChatOpen, activeConversationId]);

  const visibleMessages = useMemo(
    () => (activeMessages.length > visibleMsgCount ? activeMessages.slice(-visibleMsgCount) : activeMessages),
    [activeMessages, visibleMsgCount]
  );

  useEffect(() => {
    if (!currentConv || !mobileChatOpen) return;
    const convId = currentConv.id;
    const ric = (globalThis as { requestIdleCallback?: (fn: () => void, opts?: { timeout?: number }) => number })
      .requestIdleCallback;
    const cic = (globalThis as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
    if (typeof ric === 'function') {
      const idleId = ric(() => {
        void markConversationRead(convId);
      }, { timeout: 250 });
      return () => {
        if (typeof cic === 'function') cic(idleId);
      };
    }
    const timer = setTimeout(() => {
      void markConversationRead(convId);
    }, 32);
    return () => clearTimeout(timer);
  }, [currentConv?.id, mobileChatOpen, activeMessages.length, markConversationRead]);

  useEffect(() => {
    if (!mobileChatOpen || !currentConv || visibleMessages.length === 0) return;
    const isFirstScrollForConv = initialScrolledConvRef.current !== currentConv.id;
    if (isFirstScrollForConv) {
      initialScrolledConvRef.current = currentConv.id;
      const frame = requestAnimationFrame(() => {
        scrollRef.current?.scrollToEnd({ animated: false });
      });
      return () => cancelAnimationFrame(frame);
    }
    const frame = requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [mobileChatOpen, currentConv?.id, visibleMessages.length, otherPartyTyping]);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    let measureTimer: ReturnType<typeof setTimeout> | null = null;
    let scrollTimer1: ReturnType<typeof setTimeout> | null = null;
    let scrollTimer2: ReturnType<typeof setTimeout> | null = null;

    const updateAndroidOverlap = (screenY: number, kbHeight: number) => {
      if (Platform.OS !== 'android') return;
      const winHeight = Dimensions.get('window').height;
      const keyboardTop = screenY > 0 && screenY < winHeight ? screenY : winHeight - kbHeight;
      const measure = () => {
        if (!chatContainerRef.current?.measureInWindow) {
          setAndroidKeyboardInset(Math.max(0, Math.round(kbHeight)));
          return;
        }
        chatContainerRef.current.measureInWindow((_x, y, _w, h) => {
          const containerBottom = y + h;
          const overlap = Math.max(0, Math.round(containerBottom - keyboardTop));
          setAndroidKeyboardInset(overlap);
        });
      };
      requestAnimationFrame(measure);
      if (measureTimer) clearTimeout(measureTimer);
      measureTimer = setTimeout(measure, 120);
    };

    const subShow = Keyboard.addListener(showEvt, (e) => {
      setKeyboardVisible(true);
      setAttachmentsOpen(false);
      updateAndroidOverlap(e.endCoordinates?.screenY ?? 0, e.endCoordinates?.height ?? 0);
      if (mobileChatOpen) {
        if (scrollTimer1) clearTimeout(scrollTimer1);
        if (scrollTimer2) clearTimeout(scrollTimer2);
        scrollTimer1 = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
        scrollTimer2 = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 220);
      }
    });
    const subHide = Keyboard.addListener(hideEvt, () => {
      setKeyboardVisible(false);
      setAndroidKeyboardInset(0);
    });
    return () => {
      subShow.remove();
      subHide.remove();
      if (measureTimer) clearTimeout(measureTimer);
      if (scrollTimer1) clearTimeout(scrollTimer1);
      if (scrollTimer2) clearTimeout(scrollTimer2);
    };
  }, [mobileChatOpen]);

  useEffect(() => {
    if (!mobileChatOpen) {
      setAndroidKeyboardInset(0);
      setAttachmentsOpen(false);
    }
  }, [mobileChatOpen]);

  useEffect(() => {
    if (!currentConv || !mobileChatOpen) return;
    const isTyping = draft.trim().length > 0 && !currentConv.isBlocked;
    if (
      lastTypingRef.current?.convId === currentConv.id &&
      lastTypingRef.current.typing === isTyping
    ) {
      return;
    }
    lastTypingRef.current = { convId: currentConv.id, typing: isTyping };
    void setTypingStatus(currentConv.id, isTyping);
  }, [currentConv?.id, currentConv?.isBlocked, mobileChatOpen, draft, setTypingStatus]);

  const handleSendText = async () => {
    if (!currentConv || !draft.trim() || sendingText) return;
    const text = draft.trim();
    setDraft('');
    setSendingText(true);
    triggerImpactHaptic();
    try {
      await sendMessage(currentConv.id, text);
    } finally {
      setSendingText(false);
    }
  };

  const handlePickPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        pushToast({
          title: 'Permission required',
          description: 'Allow photo library access to send photos in chat.',
          variant: 'warning',
        });
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (res.canceled || !res.assets[0]) return;
      const a = res.assets[0];
      setMediaCaption('');
      setPendingMediaPreview({
        asset: {
          uri: a.uri,
          mimeType: a.mimeType ?? 'image/jpeg',
          fileName: a.fileName ?? 'photo.jpg',
          fileSize: a.fileSize ?? null,
        },
        mediaType: 'image',
        source: 'photo',
      });
    } catch {
      pushToast({
        title: 'Could not open photos',
        description: 'Try picking another image.',
        variant: 'error',
      });
    }
  };

  const handlePickVideo = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        pushToast({
          title: 'Permission required',
          description: 'Allow library access to send videos in chat.',
          variant: 'warning',
        });
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        videoMaxDuration: 45,
        quality: 0.8,
      });
      if (res.canceled || !res.assets[0]) return;
      const a = res.assets[0];
      setMediaCaption('');
      setPendingMediaPreview({
        asset: {
          uri: a.uri,
          mimeType: a.mimeType ?? 'video/mp4',
          fileName: a.fileName ?? 'video.mp4',
          fileSize: a.fileSize ?? null,
        },
        mediaType: 'video_note',
        source: 'video',
      });
    } catch {
      pushToast({
        title: 'Could not open videos',
        description: 'Keep videos under 9.5 MB.',
        variant: 'error',
      });
    }
  };

  const handleRecordVideoNote = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        pushToast({
          title: 'Camera permission needed',
          description: 'Allow camera access to record a quick video note.',
          variant: 'warning',
        });
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['videos'],
        videoMaxDuration: 25,
        quality: 0.75,
      });
      if (res.canceled || !res.assets[0]) return;
      const a = res.assets[0];
      setMediaCaption('');
      setPendingMediaPreview({
        asset: {
          uri: a.uri,
          mimeType: a.mimeType ?? 'video/mp4',
          fileName: a.fileName ?? 'video-note.mp4',
          fileSize: a.fileSize ?? null,
        },
        mediaType: 'video_note',
        source: 'note',
      });
    } catch {
      pushToast({
        title: 'Camera unavailable',
        description: 'Could not record video note on this device.',
        variant: 'error',
      });
    }
  };

  const handleConfirmSendPendingMedia = async () => {
    if (!currentConv || !pendingMediaPreview || uploadingMediaLabel) return;
    setUploadingMediaLabel(
      pendingMediaPreview.mediaType === 'image' ? 'Uploading photo…' : 'Uploading video…'
    );
    try {
      await sendChatMedia(
        currentConv.id,
        pendingMediaPreview.asset,
        pendingMediaPreview.mediaType,
        mediaCaption.trim() || undefined
      );
      setPendingMediaPreview(null);
      setMediaCaption('');
    } finally {
      setUploadingMediaLabel(null);
    }
  };

  const openRequestPaymentModal = () => {
    setReqAmountInput(
      currency === 'USD'
        ? String(Math.max(10, Math.round((activeConvBooking?.subtotalKes ?? 15000) / KES_PER_USD)))
        : String(activeConvBooking?.subtotalKes ?? 15000)
    );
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

  const handleSubmitPaymentRequest = async () => {
    if (!currentConv || parsedReqAmountKes < 1 || !reqDescription.trim() || sendingPayReq) return;
    setSendingPayReq(true);
    try {
      const created = await requestChatPayment({
        conversationId: currentConv.id,
        amountKes: parsedReqAmountKes,
        description: reqDescription.trim(),
        ...(reqBookingId ? { bookingId: reqBookingId } : {}),
      });
      if (created) setPayReqModalOpen(false);
    } finally {
      setSendingPayReq(false);
    }
  };

  const resetCheckoutModal = () => {
    if (successCloseTimerRef.current) {
      clearTimeout(successCloseTimerRef.current);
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
    if (successCloseTimerRef.current) clearTimeout(successCloseTimerRef.current);
  }, []);

  const triggerConfirmedSuccess = (message: string) => {
    setPendingStkTxId(null);
    setCheckoutError(null);
    setCheckoutErrorStatus(null);
    setCheckoutStatusNote(null);
    setPaymentSucceeded(true);
    pushToast({ title: 'Payment confirmed', description: message, variant: 'success' });
    if (successCloseTimerRef.current) clearTimeout(successCloseTimerRef.current);
    successCloseTimerRef.current = setTimeout(() => {
      resetCheckoutModal();
    }, 2200);
  };

  useEffect(() => {
    if (!supabase || !currentConv || !mobileChatOpen) return;
    const reqIds = paymentRequests
      .filter((pr) => pr.conversationId === currentConv.id && pr.status === 'requested')
      .map((pr) => pr.id);
    if (reqIds.length === 0) return;
    let active = true;
    const runFetch = () => {
      if (!active || !supabase) return;
      void supabase
        .from('payment_transactions')
        .select('id, payment_request_id, phone_number, status, error_message, updated_at')
        .in('payment_request_id', reqIds)
        .eq('transaction_type', 'stk_push')
        .order('updated_at', { ascending: false })
        .then(({ data }) => {
          if (!active || !data) return;
          const nextMap: Record<
            string,
            {
              txId?: string;
              phoneNumber?: string;
              status: 'pending' | 'completed' | 'failed' | 'cancelled';
              message?: string;
              updatedAt: string;
            }
          > = {};
          for (const row of data as Array<{
            id: string;
            payment_request_id: string | null;
            phone_number: string | null;
            status: 'pending' | 'completed' | 'failed' | 'cancelled';
            error_message: string | null;
            updated_at: string;
          }>) {
            if (!row.payment_request_id || nextMap[row.payment_request_id]) continue;
            nextMap[row.payment_request_id] = {
              txId: row.id,
              phoneNumber: row.phone_number || undefined,
              status: row.status,
              message: row.error_message || undefined,
              updatedAt: row.updated_at,
            };
          }
          setLatestAttemptByPrId((prev) => ({ ...prev, ...nextMap }));
        });
    };
    const ric = (globalThis as { requestIdleCallback?: (fn: () => void, opts?: { timeout?: number }) => number })
      .requestIdleCallback;
    const cic = (globalThis as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
    if (typeof ric === 'function') {
      const idleId = ric(runFetch, { timeout: 250 });
      return () => {
        active = false;
        if (typeof cic === 'function') cic(idleId);
      };
    }
    const timer = setTimeout(runFetch, 32);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [currentConv?.id, mobileChatOpen, paymentRequests]);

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
    const timer = setInterval(() => {
      void verifyMpesaStkTransaction(pendingStkTxId).then((res) => {
        if (cancelled) return;
        if (res.status === 'completed') {
          triggerConfirmedSuccess(res.message);
        } else if (res.status === 'cancelled' || res.status === 'failed') {
          const finalStatus = res.status === 'cancelled' ? 'cancelled' : 'failed';
          setPendingStkTxId(null);
          setCheckoutErrorStatus(finalStatus);
          setCheckoutError(res.message);
          setLatestAttemptByPrId((prev) => ({
            ...prev,
            [targetPrId]: { status: finalStatus, message: res.message, updatedAt: new Date().toISOString() },
          }));
        }
      });
    }, 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [pendingStkTxId, checkoutTarget, verifyMpesaStkTransaction, pushToast]);

  const handleConfirmEscrowPayment = async () => {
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
      setLatestAttemptByPrId((prev) => ({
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
          setLatestAttemptByPrId((prev) => ({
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
          `Checked at ${checkedAt} — Still awaiting M-Pesa PIN confirmation. Tap Check status again shortly.`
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
        setLatestAttemptByPrId((prev) => ({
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

  const handleSubmitEscrowReview = async () => {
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

  const openChatMenu = (conv: Conversation) => {
    longPressHandledRef.current = true;
    triggerImpactHaptic();
    setChatConfirmAction(null);
    setChatActionError(null);
    setChatActionBusy(false);
    setChatMenuConv(conv);
    if (chatReducedMotion) {
      chatSheetFade.setValue(1);
      chatSheetSlide.setValue(0);
    } else {
      chatSheetFade.setValue(0);
      chatSheetSlide.setValue(240);
      Animated.parallel([
        Animated.timing(chatSheetFade, { toValue: 1, duration: 190, useNativeDriver: true }),
        Animated.spring(chatSheetSlide, {
          toValue: 0,
          damping: 26,
          stiffness: 300,
          mass: 0.9,
          useNativeDriver: true,
        }),
      ]).start();
    }
  };

  const closeChatMenu = (force = false) => {
    if (chatActionBusy && !force) return;
    if (chatReducedMotion) {
      setChatMenuConv(null);
      setChatConfirmAction(null);
      setChatActionError(null);
      return;
    }
    Animated.parallel([
      Animated.timing(chatSheetFade, { toValue: 0, duration: 150, useNativeDriver: true }),
      Animated.timing(chatSheetSlide, { toValue: 260, duration: 170, useNativeDriver: true }),
    ]).start(() => {
      setChatMenuConv(null);
      setChatConfirmAction(null);
      setChatActionError(null);
    });
  };

  const handleConfirmChatAction = async () => {
    if (!chatMenuConv || !chatConfirmAction || chatActionBusy) return;
    setChatActionBusy(true);
    setChatActionError(null);
    try {
      const res =
        chatConfirmAction === 'clear'
          ? await clearConversation(chatMenuConv.id)
          : await deleteConversation(chatMenuConv.id);
      if (res.ok) {
        triggerSelectionHaptic();
        closeChatMenu(true);
      } else {
        setChatActionError(res.error || 'Action could not be completed. Please try again.');
      }
    } finally {
      setChatActionBusy(false);
    }
  };

  const quickReplies = isProvider ? QUICK_REPLIES_PROVIDER : QUICK_REPLIES_CLIENT;

  // ------------------------------------------------------------------
  // INBOX LIST VIEW (mobileChatOpen === false)
  // ------------------------------------------------------------------
  if (!mobileChatOpen || !currentConv) {
    return (
      <View style={styles.inboxPage}>
        {!conversationsLoaded && conversations.length === 0 ? (
          <View style={styles.inboxContainer}>
            <View style={styles.inboxHeader}>
              <View style={styles.inboxTitleRow}>
                <Text style={styles.inboxTitle}>Messages</Text>
                <Text style={styles.inboxCount}>Loading…</Text>
              </View>
            </View>
            <ConversationRowSkeleton count={6} />
          </View>
        ) : conversations.length === 0 ? (
          <View style={styles.emptyInboxWrap}>
            <View style={styles.emptyInboxCard}>
              <View style={styles.emptyInboxIcon}>
                <MessageCircle size={28} color={C.roseDark} />
              </View>
              <Text style={styles.emptyInboxTitle}>No chats yet</Text>
              <Text style={styles.emptyInboxSub}>
                {isProvider
                  ? 'Client messages and booking inquiries will appear here in real time.'
                  : 'Tap Text or Swipe right on any Nairobi companion profile to message directly.'}
              </Text>
              {!isProvider && (
                <Pressable
                  onPress={() => navigateClient('explore')}
                  style={styles.emptyInboxBtn}
                >
                  <Text style={styles.emptyInboxBtnText}>Discover companions</Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.inboxContainer}>
            <View style={styles.inboxHeader}>
              <View style={styles.inboxTitleRow}>
                <Text style={styles.inboxTitle}>Messages</Text>
                <Text style={styles.inboxCount}>
                  {scopedConversations.length} conversations
                </Text>
              </View>

              <View style={styles.searchBox}>
                <Search size={15} color="#8A7280" />
                <TextInput
                  value={chatSearch}
                  onChangeText={setChatSearch}
                  placeholder="Search or start a chat..."
                  placeholderTextColor="#898186"
                  style={styles.searchInput}
                />
              </View>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.convList,
                { paddingBottom: Math.max(insets.bottom, 20) + 88 },
              ]}
            >
              {scopedConversations.map((conv) => {
                const unread = isProvider ? conv.unreadByProvider : conv.unreadByClient;
                const counterpartyName = isProvider ? conv.clientName : conv.providerName;
                const counterpartyPhoto = isProvider ? conv.clientPhoto : conv.providerPhoto;
                const counterpartyVerified =
                  !isProvider &&
                  providers.some(
                    (p) => p.id === conv.providerId && p.verificationStatus === 'verified'
                  );
                const isOnline =
                  !isProvider &&
                  providers.some((p) => p.id === conv.providerId && p.isOnline) &&
                  !conv.isBlocked;
                const lastSentByMe = conv.lastMessageSenderId === uid;
                const isMissed =
                  !conv.isBlocked &&
                  (conv.lastMessageText === 'Missed voice call' ||
                    conv.lastMessageText === 'Missed video call');
                const isReadByOther = isProvider
                  ? conv.unreadByClient === 0
                  : conv.unreadByProvider === 0;

                return (
                  <Pressable
                    key={conv.id}
                    delayLongPress={320}
                    onLongPress={() => openChatMenu(conv)}
                    onPressOut={() => {
                      if (longPressHandledRef.current) {
                        setTimeout(() => {
                          longPressHandledRef.current = false;
                        }, 180);
                      }
                    }}
                    onPress={() => {
                      if (longPressHandledRef.current) {
                        longPressHandledRef.current = false;
                        return;
                      }
                      triggerSelectionHaptic();
                      openConversation(conv.id);
                    }}
                    accessibilityHint="Tap to open chat, or press and hold for chat actions"
                    style={({ pressed }) => [
                      styles.convRow,
                      chatMenuConv?.id === conv.id && styles.convRowSelected,
                      pressed && styles.rowPressed,
                    ]}
                  >
                    <View style={styles.convAvatarWrap}>
                      <CherryAvatar
                        uri={counterpartyPhoto}
                        initials={counterpartyName.slice(0, 2) || 'CH'}
                        size={50}
                      />
                      {isOnline && <View style={styles.onlineDot} />}
                    </View>

                    <View style={styles.convMeta}>
                      <View style={styles.convTopRow}>
                        <View style={styles.convNameRow}>
                          <Text
                            numberOfLines={1}
                            style={[styles.convName, unread > 0 && { fontWeight: '700' }]}
                          >
                            {counterpartyName}
                          </Text>
                          {counterpartyVerified && <VerifiedCheck size={14} />}
                        </View>
                        <Text
                          style={[
                            styles.convTime,
                            unread > 0 && { fontWeight: '700', color: '#DC2626' },
                          ]}
                        >
                          {formatRelativeTime(conv.lastMessageAt)}
                        </Text>
                      </View>

                      <View style={styles.convBottomRow}>
                        <View style={styles.convPreviewRow}>
                          {isMissed ? (
                            conv.lastMessageText === 'Missed video call' ? (
                              <VideoOff size={13} color="#E11D48" />
                            ) : (
                              <PhoneMissed size={13} color="#E11D48" />
                            )
                          ) : lastSentByMe && !conv.isBlocked ? (
                            <CheckCheck
                              size={15}
                              color={isReadByOther ? '#0EA5E9' : '#64748B'}
                            />
                          ) : null}
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.convPreview,
                              unread > 0 && { fontWeight: '600', color: C.inkDark },
                              isMissed && { color: '#BE123C', fontWeight: '600' },
                            ]}
                          >
                            {conv.isBlocked ? 'Blocked chat' : conv.lastMessageText}
                          </Text>
                        </View>
                        {unread > 0 && (
                          <View style={styles.unreadBadge}>
                            <Text style={styles.unreadBadgeText}>{unread}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* WhatsApp-style long-press contextual menu & confirmation sheet */}
        <Modal
          visible={Boolean(chatMenuConv)}
          transparent
          animationType="none"
          statusBarTranslucent
          onRequestClose={() => closeChatMenu()}
        >
          <View style={styles.chatMenuOverlay}>
            <Animated.View style={[styles.chatMenuBackdrop, { opacity: chatSheetFade }]}>
              <Pressable style={StyleSheet.absoluteFill} onPress={() => closeChatMenu()} />
            </Animated.View>

            {chatMenuConv && (() => {
              const targetName = isProvider ? chatMenuConv.clientName : chatMenuConv.providerName;
              const targetPhoto = isProvider ? chatMenuConv.clientPhoto : chatMenuConv.providerPhoto;
              return (
                <Animated.View
                  style={[
                    styles.chatMenuSheet,
                    {
                      paddingBottom: Math.max(insets.bottom, 16) + 8,
                      transform: [{ translateY: chatSheetSlide }],
                    },
                  ]}
                >
                  <View style={styles.chatMenuHandle} />

                  {!chatConfirmAction ? (
                    <>
                      <View style={styles.chatMenuHeader}>
                        <CherryAvatar
                          uri={targetPhoto}
                          initials={targetName.slice(0, 2) || 'CH'}
                          size={42}
                        />
                        <View style={styles.chatMenuHeaderText}>
                          <Text numberOfLines={1} style={styles.chatMenuTitle}>
                            {targetName}
                          </Text>
                          <Text style={styles.chatMenuSub}>
                            Manage this conversation
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => closeChatMenu()}
                          style={styles.chatMenuCloseBtn}
                          accessibilityLabel="Close menu"
                        >
                          <X size={18} color="#6D5865" />
                        </Pressable>
                      </View>

                      <View style={styles.chatMenuDivider} />

                      <Pressable
                        onPress={() => {
                          triggerSelectionHaptic();
                          setChatActionError(null);
                          setChatConfirmAction('clear');
                        }}
                        style={({ pressed }) => [
                          styles.chatMenuActionRow,
                          pressed && styles.chatMenuActionRowPressed,
                        ]}
                      >
                        <View style={styles.chatMenuIconNeutral}>
                          <Eraser size={19} color="#8B5A12" />
                        </View>
                        <View style={styles.chatMenuActionTextWrap}>
                          <Text style={styles.chatMenuActionTitle}>Clear Chat</Text>
                          <Text style={styles.chatMenuActionSub}>
                            Remove messages from your view, keep the conversation in your list
                          </Text>
                        </View>
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          triggerSelectionHaptic();
                          setChatActionError(null);
                          setChatConfirmAction('delete');
                        }}
                        style={({ pressed }) => [
                          styles.chatMenuActionRow,
                          pressed && styles.chatMenuActionRowPressed,
                        ]}
                      >
                        <View style={styles.chatMenuIconDanger}>
                          <Trash2 size={19} color="#B4233C" />
                        </View>
                        <View style={styles.chatMenuActionTextWrap}>
                          <Text style={[styles.chatMenuActionTitle, { color: '#B4233C' }]}>
                            Delete Chat
                          </Text>
                          <Text style={styles.chatMenuActionSub}>
                            Remove this chat and its messages from your conversation list
                          </Text>
                        </View>
                      </Pressable>

                      <Pressable
                        onPress={() => closeChatMenu()}
                        style={({ pressed }) => [
                          styles.chatMenuCancelBtn,
                          pressed && styles.rowPressed,
                        ]}
                      >
                        <Text style={styles.chatMenuCancelText}>Cancel</Text>
                      </Pressable>
                    </>
                  ) : (
                    <View style={styles.chatConfirmBody}>
                      <View
                        style={[
                          styles.chatConfirmIconWrap,
                          chatConfirmAction === 'delete'
                            ? styles.chatMenuIconDanger
                            : styles.chatMenuIconNeutral,
                        ]}
                      >
                        <AlertTriangle
                          size={22}
                          color={chatConfirmAction === 'delete' ? '#B4233C' : '#8B5A12'}
                        />
                      </View>
                      <Text style={styles.chatConfirmTitle}>
                        {chatConfirmAction === 'clear'
                          ? `Clear chat with ${targetName}?`
                          : `Delete chat with ${targetName}?`}
                      </Text>
                      <Text style={styles.chatConfirmDesc}>
                        {chatConfirmAction === 'clear'
                          ? 'Messages will be cleared from your view while the conversation stays in your inbox. This only affects your account.'
                          : 'This conversation and its messages will be removed from your inbox. If a new message arrives later, the chat will reappear.'}
                      </Text>

                      {chatActionError ? (
                        <View style={styles.chatActionErrorBox}>
                          <Text style={styles.chatActionErrorText}>{chatActionError}</Text>
                        </View>
                      ) : null}

                      <View style={styles.chatConfirmBtnRow}>
                        <Pressable
                          disabled={chatActionBusy}
                          onPress={() => {
                            setChatActionError(null);
                            setChatConfirmAction(null);
                          }}
                          style={({ pressed }) => [
                            styles.chatConfirmSecondaryBtn,
                            pressed && styles.rowPressed,
                            chatActionBusy && { opacity: 0.6 },
                          ]}
                        >
                          <Text style={styles.chatConfirmSecondaryText}>Back</Text>
                        </Pressable>

                        <Pressable
                          disabled={chatActionBusy}
                          onPress={() => void handleConfirmChatAction()}
                          style={({ pressed }) => [
                            styles.chatConfirmPrimaryBtn,
                            chatConfirmAction === 'delete'
                              ? { backgroundColor: '#B4233C' }
                              : { backgroundColor: '#351923' },
                            pressed && { opacity: 0.9 },
                            chatActionBusy && { opacity: 0.75 },
                          ]}
                        >
                          {chatActionBusy ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <Text style={styles.chatConfirmPrimaryText}>
                              {chatConfirmAction === 'clear' ? 'Clear Chat' : 'Delete Chat'}
                            </Text>
                          )}
                        </Pressable>
                      </View>
                    </View>
                  )}
                </Animated.View>
              );
            })()}
          </View>
        </Modal>
      </View>
    );
  }

  // ------------------------------------------------------------------
  // ACTIVE CHAT ROOM VIEW (mobileChatOpen === true)
  // ------------------------------------------------------------------
  return (
    <>
    <View
      ref={chatContainerRef}
      collapsable={false}
      style={[
        styles.chatScreen,
        Platform.OS === 'android' && androidKeyboardInset > 0
          ? { paddingBottom: androidKeyboardInset }
          : null,
      ]}
    >
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      // Account for TopHeader (safe-area top + 58px bar + 1px border) sitting above MessagesScreen
      keyboardVerticalOffset={Platform.OS === 'ios' ? Math.max(insets.top, 8) + 59 : 0}
    >
      {/* iOS Glass Chat Header */}
      <View style={styles.chatHeader}>
        <View style={styles.chatHeaderLeft}>
              <Pressable
            onPress={() => {
              setChatActionsOpen(false);
              closeMobileChat();
            }}
            style={({ pressed }) => [styles.backBtn, pressed && styles.controlPressed]}
            accessibilityLabel="Back to chats"
          >
            <ArrowLeft size={20} color="#9F3154" />
          </Pressable>

          <Pressable
            onPress={() => {
              if (!isProvider) viewProviderProfile(currentConv.providerId);
            }}
            style={styles.chatIdentityTap}
          >
            <CherryAvatar
              uri={otherPartyPhoto}
              initials={otherPartyName.slice(0, 2) || 'CH'}
              size={40}
              borderColor={C.border}
            />
            <View style={{ minWidth: 0, flex: 1 }}>
              <View style={styles.chatNameLine}>
                <Text numberOfLines={1} style={styles.chatHeaderName}>
                  {otherPartyName}
                </Text>
                {!isProvider && chatProvider?.verificationStatus === 'verified' && (
                  <VerifiedCheck size={15} />
                )}
              </View>
              <View style={styles.chatStatusLine}>
                {currentConv.isBlocked ? (
                  <Text style={styles.chatStatusText}>Blocked</Text>
                ) : (
                  <>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: lastSeenInfo.isOnline ? '#10B981' : '#A69BA0' },
                      ]}
                    />
                    <Text numberOfLines={1} style={styles.chatStatusText}>
                      {lastSeenInfo.label}
                      {!isProvider ? ` · ${currentConv.providerNeighborhood}` : ''}
                    </Text>
                  </>
                )}
              </View>
            </View>
          </Pressable>
        </View>

        <View style={styles.chatHeaderRight}>
          {!currentConv.isBlocked && (
            <>
              <Pressable
                onPress={() => {
                  triggerImpactHaptic();
                  void startCallInvite(currentConv.id, 'audio');
                }}
                style={({ pressed }) => [styles.callCircleBtn, pressed && styles.controlPressed]}
                accessibilityLabel="Start voice call"
              >
                <Phone size={16} color="#9F3154" />
              </Pressable>
              <Pressable
                onPress={() => {
                  triggerImpactHaptic();
                  void startCallInvite(currentConv.id, 'video');
                }}
                style={({ pressed }) => [styles.callCircleBtn, pressed && styles.controlPressed]}
                accessibilityLabel="Start video call"
              >
                <Video size={16} color="#9F3154" />
              </Pressable>
            </>
          )}

          {isProvider && !currentConv.isBlocked ? (
            <Pressable
              onPress={openRequestPaymentModal}
              style={styles.walletCircleBtn}
              accessibilityLabel="Request payment"
            >
              <Wallet size={16} color="#FFFFFF" />
            </Pressable>
          ) : (
            !currentConv.isBlocked && (
              <Pressable
                onPress={() => openBookingModal(currentConv.providerId)}
                style={styles.bookMiniBtn}
              >
                <CalendarPlus size={14} color={C.roseDark} />
                <Text style={styles.bookMiniText}>Book</Text>
              </Pressable>
            )
          )}

          <View style={{ position: 'relative' }}>
            <Pressable
              onPress={() => setChatActionsOpen((v) => !v)}
              style={({ pressed }) => [styles.moreBtn, pressed && styles.controlPressed]}
              accessibilityLabel="Chat options"
            >
              <MoreVertical size={17} color="#6B5362" />
            </Pressable>
          </View>
        </View>
      </View>

      {/* Dropdown menu for Report / Block */}
      {chatActionsOpen && (
        <View style={styles.actionsDropdownWrap}>
          <Pressable
            onPress={() => {
              setChatActionsOpen(false);
              openReportModal({
                targetType: 'message',
                targetId: currentConv.id,
                targetName: `Chat with ${otherPartyName}`,
              });
            }}
            style={styles.dropdownItem}
          >
            <Flag size={15} color={C.roseDark} />
            <Text style={styles.dropdownText}>Flag / Report chat</Text>
          </Pressable>
          {(!currentConv.isBlocked || currentUserBlockedConversation) && (
            <>
              <View style={styles.dropdownDivider} />
              <Pressable
                onPress={() => {
                  setChatActionsOpen(false);
                  void toggleBlockConversation(currentConv.id);
                }}
                style={styles.dropdownItem}
              >
                <Ban size={15} color={currentUserBlockedConversation ? C.roseDark : '#6B5362'} />
                <Text
                  style={[
                    styles.dropdownText,
                    currentUserBlockedConversation && { color: C.roseDark, fontWeight: '700' },
                  ]}
                >
                  {currentUserBlockedConversation ? 'Unblock account' : 'Block account'}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      {/* Active Booking Live Location & Held Escrow Banner */}
      {(activeConvBooking || totalHeldEscrowKes > 0) && (
        <View style={styles.bookingBanner}>
          {activeConvBooking ? (
            <View style={styles.bookingBannerLeft}>
              <Navigation size={13} color="#059669" />
              <Text numberOfLines={1} style={styles.bookingBannerText}>
                Booking {activeConvBooking.referenceCode} · Live location ON (
                {activeConvBooking.locationSharing.clientLat &&
                activeConvBooking.locationSharing.clientLng
                  ? `${activeConvBooking.locationSharing.clientLat.toFixed(3)}, ${activeConvBooking.locationSharing.clientLng.toFixed(3)}`
                  : activeConvBooking.providerNeighborhood}
                )
              </Text>
              <Pressable
                onPress={() =>
                  void toggleLocationConsent(
                    activeConvBooking.id,
                    isProvider ? 'provider' : 'client'
                  )
                }
                style={styles.refreshGpsBtn}
              >
                <RefreshCw size={11} color="#047857" />
                <Text style={styles.refreshGpsText}>Refresh</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={styles.directChatLabel}>Direct chat · Kenya</Text>
          )}

          <View style={styles.bookingBannerRight}>
            {totalHeldEscrowKes > 0 && (
              <View style={styles.escrowHoldPill}>
                <ShieldCheck size={12} color="#B45309" />
                <Text style={styles.escrowHoldText}>
                  Escrow holding {formatCurrency(totalHeldEscrowKes, currency)}
                </Text>
              </View>
            )}
            {activeConvBooking && (
              <Pressable
                onPress={() =>
                  isProvider ? navigateProvider('bookings') : navigateClient('bookings')
                }
              >
                <Text style={styles.manageBookingLink}>Manage booking</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}

        {/* Chat Stream */}
        <View style={styles.streamContainer}>
        {/* Full Cherry Vector Doodle Wallpaper */}
        <CherryDoodleBackdrop variant="chat" />

        <ScrollView
          ref={scrollRef as unknown as React.Ref<any>}
          contentContainerStyle={styles.streamContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onContentSizeChange={() => {
            if (mobileChatOpen) {
              scrollRef.current?.scrollToEnd({
                animated: initialScrolledConvRef.current === currentConv?.id && visibleMessages.length > 0,
              });
            }
          }}
        >
          <View style={styles.encryptionNoticeWrap}>
            <View style={styles.encryptionNotice}>
              <Lock size={11} color="#9F3154" />
              <Text style={styles.encryptionText}>
                Private Cherry chat · Escrow payments release only after service completion
              </Text>
            </View>
          </View>

          {activeMessages.length > visibleMsgCount && (
            <Pressable
              onPress={() => setVisibleMsgCount((prev) => prev + 36)}
              style={{
                alignSelf: 'center',
                paddingHorizontal: 14,
                paddingVertical: 6,
                borderRadius: 99,
                backgroundColor: 'rgba(255,255,255,0.9)',
                borderWidth: 1,
                borderColor: C.border,
                marginVertical: 4,
              }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '600', color: C.roseDark }}>
                Show earlier messages ({activeMessages.length - visibleMsgCount} more)
              </Text>
            </Pressable>
          )}

          {visibleMessages.length === 0 ? (
            <View style={styles.emptyStreamWrap}>
              {activeMessagesLoaded ? (
                <Text style={styles.emptyStreamHint}>Send a friendly message to start chatting.</Text>
              ) : (
                <ActivityIndicator size="small" color={C.roseButton} />
              )}
            </View>
          ) : (
            visibleMessages.map((msg) => {
              if (msg.messageType === 'system') {
                const isMissedVideo = msg.text.startsWith('Missed video call');
                const isMissedVoice = msg.text.startsWith('Missed voice call');
                if (isMissedVideo || isMissedVoice) {
                  return (
                    <View key={msg.id} style={styles.systemCenterWrap}>
                      <View style={styles.missedCallPill}>
                        {isMissedVideo ? (
                          <VideoOff size={13} color="#E11D48" />
                        ) : (
                          <PhoneMissed size={13} color="#E11D48" />
                        )}
                        <Text style={styles.missedCallText}>{msg.text}</Text>
                        <Text style={styles.missedCallClock}>
                          · {formatMessageClock(msg.timestamp)}
                        </Text>
                      </View>
                    </View>
                  );
                }

                return (
                  <View key={msg.id} style={styles.systemCenterWrap}>
                    <View style={styles.systemPill}>
                      <ShieldCheck size={13} color="#059669" />
                      <Text style={styles.systemText}>{msg.text}</Text>
                    </View>
                  </View>
                );
              }

              // Interactive Cherry Escrow Bubble
              if (msg.messageType === 'payment_request' && msg.paymentRequestId) {
                const pr = paymentRequests.find((p) => p.id === msg.paymentRequestId);
                const latestAttempt = pr ? latestAttemptByPrId[pr.id] : undefined;
                const wasCancelled = pr?.status === 'requested' && latestAttempt?.status === 'cancelled';
                const wasFailed = pr?.status === 'requested' && latestAttempt?.status === 'failed';
                const isMine = msg.senderId === uid;
                return (
                  <View
                    key={msg.id}
                    style={[styles.bubbleRow, isMine ? styles.bubbleRowMine : styles.bubbleRowOther]}
                  >
                    <LinearGradient
                      colors={['#281721', '#351923', '#542236']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.escrowCard}
                    >
                      <View style={styles.escrowCardHeader}>
                        <View style={styles.escrowHeaderTitleRow}>
                          <Wallet size={14} color="#FF8DB7" />
                          <Text style={styles.escrowHeaderTitle}>Cherry Escrow Bubble</Text>
                        </View>
                        <View
                          style={[
                            styles.escrowStatusBadge,
                            pr?.status === 'held_in_escrow'
                              ? { backgroundColor: 'rgba(251,191,36,0.2)', borderColor: 'rgba(252,211,77,0.35)' }
                              : pr?.status === 'released'
                              ? { backgroundColor: 'rgba(52,211,153,0.2)', borderColor: 'rgba(110,231,183,0.35)' }
                              : pr?.status === 'declined' || wasCancelled || wasFailed
                              ? { backgroundColor: 'rgba(244,63,94,0.28)', borderColor: 'rgba(253,164,175,0.48)' }
                              : { backgroundColor: 'rgba(244,46,133,0.28)', borderColor: 'rgba(244,46,133,0.45)' },
                          ]}
                        >
                          <Text style={styles.escrowStatusText}>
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
                          </Text>
                        </View>
                      </View>

                      <View style={styles.escrowCardBody}>
                        {pr ? (
                          <>
                            <View>
                              <Text style={styles.escrowAmount}>
                                {formatCurrency(pr.amountKes, currency)}
                              </Text>
                              <Text style={styles.escrowAmountDual}>
                                {formatCurrencyDual(pr.amountKes, currency)}
                              </Text>
                            </View>

                            <View style={styles.escrowDescBox}>
                              <Text style={styles.escrowDescText}>{pr.description}</Text>
                            </View>

                            {pr.status === 'requested' && (
                              <>
                                {wasCancelled || wasFailed ? (
                                  <View
                                    style={{
                                      borderRadius: 12,
                                      backgroundColor: 'rgba(244,63,94,0.2)',
                                      borderWidth: 1,
                                      borderColor: 'rgba(253,164,175,0.42)',
                                      padding: 10,
                                      gap: 3,
                                    }}
                                  >
                                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#FFE4E6' }}>
                                      {wasCancelled ? 'Payment cancelled' : 'Payment not completed'}
                                    </Text>
                                    <Text style={{ fontSize: 11, color: '#FECDD3', lineHeight: 16 }}>
                                      {latestAttempt?.message ||
                                        (wasCancelled
                                          ? 'M-Pesa prompt was cancelled. No money was charged or held in Cherry escrow.'
                                          : 'M-Pesa payment failed. No money was charged or held in Cherry escrow.')}
                                    </Text>
                                  </View>
                                ) : (
                                  <View style={styles.escrowGuaranteeRow}>
                                    <ShieldCheck size={13} color="#FF8DB7" style={{ marginTop: 2 }} />
                                    <Text style={styles.escrowGuaranteeText}>
                                      Money paid is held safely by Cherry and released only after the service is completed.
                                    </Text>
                                  </View>
                                )}
                                {pr.clientId === uid ? (
                                  <View style={{ gap: 8 }}>
                                    {latestAttempt?.status === 'pending' && latestAttempt.txId && (
                                      <Pressable
                                        disabled={checkingBubblePrId === pr.id}
                                        onPress={() => void handleBubbleCheckStatus(pr, latestAttempt.txId!)}
                                        style={[
                                          {
                                            height: 36,
                                            borderRadius: 11,
                                            backgroundColor: '#059669',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexDirection: 'row',
                                            gap: 6,
                                          },
                                          checkingBubblePrId === pr.id && { opacity: 0.6 },
                                        ]}
                                      >
                                        <RefreshCw size={13} color="#FFFFFF" />
                                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}>
                                          {checkingBubblePrId === pr.id ? 'Checking M-Pesa...' : 'Check status'}
                                        </Text>
                                      </Pressable>
                                    )}
                                    <View style={styles.escrowBtnRow}>
                                      <Pressable
                                        onPress={() => {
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
                                        style={styles.escrowPayBtn}
                                      >
                                        <Text style={styles.escrowPayBtnText}>
                                          {wasCancelled || wasFailed
                                            ? 'Retry M-Pesa Payment'
                                            : latestAttempt?.status === 'pending' && latestAttempt.txId
                                            ? 'Resume / Retry M-Pesa'
                                            : 'Pay & Hold in Escrow'}
                                        </Text>
                                      </Pressable>
                                      <Pressable
                                        onPress={() => void declinePaymentRequest(pr.id)}
                                        style={styles.escrowDeclineBtn}
                                      >
                                        <Text style={styles.escrowDeclineText}>Decline</Text>
                                      </Pressable>
                                    </View>
                                  </View>
                                ) : (
                                  <Text style={styles.escrowWaitText}>
                                    {wasCancelled
                                      ? `${pr.clientName} cancelled the M-Pesa prompt. No funds are held in escrow yet.`
                                      : wasFailed
                                      ? `Payment from ${pr.clientName} did not go through. No funds are held in escrow yet.`
                                      : `Waiting for ${pr.clientName} to pay into Cherry escrow...`}
                                  </Text>
                                )}
                              </>
                            )}

                            {pr.status === 'held_in_escrow' && (
                              <View style={{ gap: 8 }}>
                                <View style={styles.escrowHeldBox}>
                                  <View style={styles.escrowHeldTitleRow}>
                                    <Lock size={12} color="#FCD34D" />
                                    <Text style={styles.escrowHeldTitle}>Funds safely held by Cherry</Text>
                                  </View>
                                  <Text style={styles.escrowHeldDesc}>
                                    Companion net payout ({formatCurrency(pr.providerPayoutKes, currency)}) is held in escrow until {pr.clientName} confirms the service is done.
                                  </Text>
                                </View>
                                {pr.clientId === uid ? (
                                  <Pressable
                                    disabled={releasingId === pr.id}
                                    onPress={() => void handleReleaseEscrow(pr.id)}
                                    style={styles.escrowReleaseBtn}
                                  >
                                    <CheckCheck size={15} color="#FFFFFF" />
                                    <Text style={styles.escrowReleaseText}>
                                      {releasingId === pr.id
                                        ? 'Releasing...'
                                        : 'Service Done — Release Funds'}
                                    </Text>
                                  </Pressable>
                                ) : (
                                  <View style={styles.escrowProviderWaitBox}>
                                    <Text style={styles.escrowProviderWaitText}>
                                      Only {pr.clientName} can release these escrow funds after the service is completed.
                                    </Text>
                                  </View>
                                )}
                              </View>
                            )}

                            {pr.status === 'released' && (() => {
                              const existingRating = getExistingPrRating(pr);
                              const reviewed = hasReviewedPr(pr);
                              return (
                                <View style={{ gap: 8 }}>
                                  <View style={styles.escrowReleasedBox}>
                                    <Text style={styles.escrowReleasedTitle}>
                                      Service completed · Escrow released
                                    </Text>
                                    <Text style={styles.escrowReleasedSub}>
                                      {formatCurrency(pr.providerPayoutKes, currency)} settled to {pr.providerName}.
                                    </Text>
                                  </View>
                                  {pr.clientId === uid &&
                                    (reviewed ? (
                                      <View style={styles.escrowReviewedBadge}>
                                        <Star size={12} color="#FCD34D" fill="#FCD34D" />
                                        <Text style={styles.escrowReviewedBadgeText}>
                                          Review submitted{existingRating ? ` · ${existingRating}/5` : ''}
                                        </Text>
                                      </View>
                                    ) : (
                                      <Pressable
                                        onPress={() => openEscrowReviewModal(pr)}
                                        style={styles.escrowLeaveReviewBtn}
                                      >
                                        <Star size={13} color="#FCD34D" fill="#FCD34D" />
                                        <Text style={styles.escrowLeaveReviewText}>
                                          Leave review &amp; feedback
                                        </Text>
                                      </Pressable>
                                    ))}
                                </View>
                              );
                            })()}

                            {pr.status === 'declined' && (
                              <Text style={styles.escrowDeclinedMsg}>
                                This payment request was declined.
                              </Text>
                            )}
                          </>
                        ) : (
                          <Text style={styles.escrowDescText}>{msg.text}</Text>
                        )}

                        <View style={styles.bubbleMetaRow}>
                          <Text style={styles.bubbleClockMine}>{formatMessageClock(msg.timestamp)}</Text>
                          {isMine &&
                            (msg.read ? (
                              <CheckCheck size={15} color="#38BDF8" />
                            ) : msg.isPending ? (
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                                <Clock size={12} color="rgba(255,255,255,0.78)" />
                                <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.78)' }}>
                                  Sending
                                </Text>
                              </View>
                            ) : (
                              <CheckCheck size={15} color="rgba(255,255,255,0.72)" />
                            ))}
                        </View>
                      </View>
                    </LinearGradient>
                  </View>
                );
              }

              // Standard Chat Bubble
              const isMine = msg.senderId === uid;
              const bubbleBody = (
                <>
                  {msg.bookingRef ? (
                    <Text style={[styles.bookingRefLabel, isMine && { color: '#FFD1E0' }]}>
                      Booking {msg.bookingRef}
                    </Text>
                  ) : null}

                  {msg.attachmentPath && msg.attachmentContentType ? (
                    <ChatAttachmentBubble
                      conversationId={msg.conversationId}
                      messageId={msg.id}
                      attachmentPath={msg.attachmentPath}
                      contentType={msg.attachmentContentType}
                      isMine={isMine}
                      captionText={msg.text}
                      onOpenZoom={(uri, isVideo) => setZoomMedia({ uri, isVideo })}
                    />
                  ) : (
                    <Text style={[styles.bubbleText, isMine && styles.bubbleTextMine]}>
                      {msg.text}
                    </Text>
                  )}

                  <View style={styles.bubbleMetaRow}>
                    <Text style={[styles.bubbleClock, isMine && styles.bubbleClockMine]}>
                      {formatMessageClock(msg.timestamp)}
                    </Text>
                    {isMine &&
                      (msg.read ? (
                        <CheckCheck size={15} color="#38BDF8" />
                      ) : msg.isPending ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                          <Clock size={12} color="rgba(255,255,255,0.82)" />
                          <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.82)' }}>
                            Sending
                          </Text>
                        </View>
                      ) : (
                        <CheckCheck size={15} color="rgba(255,255,255,0.76)" />
                      ))}
                  </View>
                </>
              );

              const shouldAnimateEntrance =
                Boolean(msg.isPending) ||
                new Date(msg.timestamp).getTime() > chatOpenedAtMsRef.current;
              const bubbleNode = (
                <View
                  key={msg.id}
                  style={[styles.bubbleRow, isMine ? styles.bubbleRowMine : styles.bubbleRowOther]}
                >
                  <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther]}>
                    {bubbleBody}
                  </View>
                </View>
              );

              return shouldAnimateEntrance ? (
                <MessageEntrance key={msg.id}>{bubbleNode}</MessageEntrance>
              ) : (
                bubbleNode
              );
            })
          )}

          {otherPartyTyping && <TypingDots />}
        </ScrollView>
      </View>

      {/* Bottom Floating Pill Composer */}
      {currentConv.isBlocked ? (
        <View
          style={[
            styles.blockedComposerBar,
            { paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <Text style={styles.blockedComposerText}>
            {currentUserBlockedConversation
              ? 'You blocked this account. Messages cannot be sent.'
              : 'This account blocked the conversation. Messages cannot be sent.'}
          </Text>
          {currentUserBlockedConversation && (
            <Pressable
              onPress={() => void toggleBlockConversation(currentConv.id)}
              style={styles.unblockBtn}
            >
              <Text style={styles.unblockBtnText}>Unblock</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <View
          style={[
            styles.composerContainer,
            {
              paddingBottom: keyboardVisible ? 10 : Math.max(insets.bottom, 12),
            },
          ]}
        >
          {uploadingMediaLabel && (
            <View style={styles.uploadingBadge}>
              <ActivityIndicator size="small" color={C.roseButton} />
              <Text style={styles.uploadingBadgeText}>{uploadingMediaLabel}</Text>
            </View>
          )}

          {attachmentsOpen && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.attachmentTray}
            >
              <Pressable
                disabled={Boolean(uploadingMediaLabel)}
                onPress={() => {
                  setAttachmentsOpen(false);
                  void handlePickPhoto();
                }}
                style={({ pressed }) => [styles.attachmentChip, pressed && styles.controlPressed]}
                accessibilityLabel="Send photo"
              >
                <View style={styles.attachmentChipIcon}>
                  <ImagePlus size={16} color={C.roseDark} />
                </View>
                <Text style={styles.attachmentChipLabel}>Photo</Text>
              </Pressable>

              <Pressable
                disabled={Boolean(uploadingMediaLabel)}
                onPress={() => {
                  setAttachmentsOpen(false);
                  void handlePickVideo();
                }}
                style={({ pressed }) => [styles.attachmentChip, pressed && styles.controlPressed]}
                accessibilityLabel="Send video"
              >
                <View style={styles.attachmentChipIcon}>
                  <Film size={16} color={C.roseDark} />
                </View>
                <Text style={styles.attachmentChipLabel}>Video</Text>
              </Pressable>

              <Pressable
                disabled={Boolean(uploadingMediaLabel)}
                onPress={() => {
                  setAttachmentsOpen(false);
                  void handleRecordVideoNote();
                }}
                style={({ pressed }) => [styles.attachmentChip, pressed && styles.controlPressed]}
                accessibilityLabel="Record video note"
              >
                <View style={styles.attachmentChipIcon}>
                  <Video size={16} color={C.roseDark} />
                </View>
                <Text style={styles.attachmentChipLabel}>Video note</Text>
              </Pressable>

              {isProvider && (
                <Pressable
                  onPress={() => {
                    setAttachmentsOpen(false);
                    openRequestPaymentModal();
                  }}
                  style={({ pressed }) => [styles.attachmentChip, pressed && styles.controlPressed]}
                  accessibilityLabel="Request payment"
                >
                  <View style={[styles.attachmentChipIcon, { backgroundColor: '#FCE7EF' }]}>
                    <Wallet size={16} color={C.roseButton} />
                  </View>
                  <Text style={styles.attachmentChipLabel}>Escrow request</Text>
                </Pressable>
              )}
            </ScrollView>
          )}

          {emojiOpen && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.emojiTray}
            >
              {QUICK_EMOJIS.map((emoji) => (
                <Pressable
                  key={emoji}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setDraft((prev) => `${prev}${emoji}`);
                  }}
                  style={({ pressed }) => [styles.emojiChip, pressed && styles.controlPressed]}
                >
                  <Text style={styles.emojiText}>{emoji}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {!keyboardVisible && !attachmentsOpen && !emojiOpen && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.quickRepliesRow}
            >
              {quickReplies.map((qr) => (
                <Pressable
                  key={qr}
                  onPress={() => setDraft(qr)}
                  style={styles.quickReplyPill}
                >
                  <Text style={styles.quickReplyText}>{qr}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          <View style={styles.composerInputRow}>
            <Pressable
              onPress={() => {
                setEmojiOpen(false);
                setAttachmentsOpen((prev) => !prev);
              }}
              style={({ pressed }) => [
                styles.attachToggleBtn,
                attachmentsOpen && styles.attachToggleBtnActive,
                pressed && styles.controlPressed,
              ]}
              accessibilityLabel={attachmentsOpen ? 'Close attachments' : 'Open attachments'}
            >
              {attachmentsOpen ? (
                <X size={19} color="#FFFFFF" />
              ) : (
                <Plus size={20} color={C.roseButton} />
              )}
            </Pressable>

            <View style={[styles.inputPillWrap, composerFocused && styles.inputPillWrapFocused]}>
              <TextInput
                value={draft}
                onChangeText={(next) => {
                  setDraft(next);
                  if (mobileChatOpen) {
                    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 40);
                  }
                }}
                onFocus={() => {
                  setComposerFocused(true);
                  setAttachmentsOpen(false);
                  setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
                }}
                onBlur={() => setComposerFocused(false)}
                placeholder="Message"
                placeholderTextColor="#8D8187"
                multiline
                maxLength={2000}
                textAlignVertical="center"
                style={styles.messageInput}
              />
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  setAttachmentsOpen(false);
                  setEmojiOpen((prev) => !prev);
                }}
                hitSlop={6}
                style={styles.emojiToggleBtn}
                accessibilityLabel={emojiOpen ? 'Hide emoji picker' : 'Show emoji picker'}
              >
                <Smile size={20} color={emojiOpen ? C.roseButton : '#75686F'} />
              </Pressable>
            </View>

            <Pressable
              disabled={!draft.trim() || sendingText}
              onPress={() => void handleSendText()}
              style={({ pressed }) => [
                styles.sendCircleBtn,
                (!draft.trim() || sendingText) && { opacity: 0.45 },
                pressed && styles.sendButtonPressed,
              ]}
              accessibilityLabel="Send message"
            >
              <Send size={17} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
    </View>

      {/* Pre-Send Image / Video Preview & Caption Modal */}
      <Modal
        visible={Boolean(pendingMediaPreview)}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => {
          setPendingMediaPreview(null);
          setMediaCaption('');
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={[styles.previewSheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.previewHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.previewTitle}>
                  {pendingMediaPreview?.mediaType === 'image'
                    ? 'Preview photo'
                    : pendingMediaPreview?.source === 'note'
                    ? 'Preview video note'
                    : 'Preview video'}
                </Text>
                <Text style={styles.previewSub}>
                  Sending to {otherPartyName}
                  {pendingMediaPreview?.asset.fileSize
                    ? ` · ${(pendingMediaPreview.asset.fileSize / (1024 * 1024)).toFixed(1)} MB`
                    : ''}
                </Text>
              </View>
              <Pressable
                disabled={Boolean(uploadingMediaLabel)}
                onPress={() => {
                  setPendingMediaPreview(null);
                  setMediaCaption('');
                }}
                style={styles.previewCloseBtn}
              >
                <X size={18} color={C.ink} />
              </Pressable>
            </View>

            <View style={styles.previewMediaBox}>
              {pendingMediaPreview?.mediaType === 'image' ? (
                <Image
                  source={{ uri: pendingMediaPreview.asset.uri }}
                  style={styles.previewImage}
                  resizeMode="contain"
                />
              ) : pendingMediaPreview?.asset.uri ? (
                <ChatVideoPlayer
                  uri={pendingMediaPreview.asset.uri}
                  style={styles.previewImage}
                />
              ) : null}
            </View>

            <TextInput
              value={mediaCaption}
              onChangeText={setMediaCaption}
              maxLength={500}
              placeholder="Add an optional note with this media..."
              placeholderTextColor="#8D8187"
              style={styles.captionInput}
            />

            <View style={styles.previewActions}>
              <Pressable
                disabled={Boolean(uploadingMediaLabel)}
                onPress={() => {
                  if (pendingMediaPreview?.source === 'photo') {
                    void handlePickPhoto();
                  } else if (pendingMediaPreview?.source === 'video') {
                    void handlePickVideo();
                  } else {
                    setPendingMediaPreview(null);
                    setMediaCaption('');
                  }
                }}
                style={styles.previewSecondaryBtn}
              >
                <Text style={styles.previewSecondaryText}>
                  {pendingMediaPreview?.source === 'note' ? 'Discard' : 'Choose another'}
                </Text>
              </Pressable>

              <Pressable
                disabled={Boolean(uploadingMediaLabel)}
                onPress={() => void handleConfirmSendPendingMedia()}
                style={styles.previewSendBtn}
              >
                {uploadingMediaLabel ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.previewSendText}>
                    {pendingMediaPreview?.mediaType === 'image' ? 'Send photo' : 'Send video'}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Fullscreen Media Viewer */}
      <Modal
        visible={Boolean(zoomMedia)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setZoomMedia(null)}
      >
        <View style={styles.zoomBackdrop}>
          <Pressable
            onPress={() => setZoomMedia(null)}
            style={[styles.zoomCloseBtn, { top: Math.max(insets.top, 18) }]}
          >
            <X size={22} color="#FFFFFF" />
          </Pressable>
          {zoomMedia?.isVideo ? (
            <ChatVideoPlayer uri={zoomMedia.uri} style={styles.zoomMedia} />
          ) : zoomMedia ? (
            <Image source={{ uri: zoomMedia.uri }} style={styles.zoomMedia} resizeMode="contain" />
          ) : null}
        </View>
      </Modal>

      {/* Companion Modal: Request Payment in Chat */}
      <Modal
        visible={payReqModalOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setPayReqModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={[styles.payReqSheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
            <View style={styles.payReqHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Image
                  source={require('../../assets/cherry.png')}
                  style={{ width: 28, height: 28 }}
                  resizeMode="contain"
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.payReqTitle}>Request escrow payment</Text>
                  <Text numberOfLines={1} style={styles.payReqSub}>
                    Select a description for {currentConv.clientName}
                  </Text>
                </View>
              </View>
              <Pressable onPress={() => setPayReqModalOpen(false)} style={styles.payReqCloseBtn}>
                <X size={18} color="#75686F" />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.payReqBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.payReqLabel}>Amount ({currency})</Text>
              <View style={styles.payReqAmountBox}>
                <TextInput
                  value={reqAmountInput}
                  onChangeText={setReqAmountInput}
                  keyboardType="numeric"
                  style={styles.payReqAmountInput}
                  placeholderTextColor="#B5A8AE"
                />
                <Text style={styles.payReqCurrencyText}>{currency}</Text>
              </View>

              {parsedReqAmountKes > 0 && (
                <View style={styles.payReqBreakdown}>
                  <View style={styles.breakdownRow}>
                    <Text style={styles.breakdownLabel}>Cherry fee (10%)</Text>
                    <Text style={styles.breakdownValueMuted}>
                      {formatCurrency(Math.round(parsedReqAmountKes * 0.1), currency)}
                    </Text>
                  </View>
                  <View style={[styles.breakdownRow, styles.breakdownTotalRow]}>
                    <Text style={styles.breakdownTotalLabel}>Your payout</Text>
                    <Text style={styles.breakdownTotalValue}>
                      {formatCurrency(
                        parsedReqAmountKes - Math.round(parsedReqAmountKes * 0.1),
                        currency
                      )}
                    </Text>
                  </View>
                </View>
              )}

              <Text style={[styles.payReqLabel, { marginTop: 16 }]}>Select description</Text>
              <View style={{ gap: 7 }}>
                {(activeConvBooking
                  ? [`${activeConvBooking.serviceTitle} (${activeConvBooking.referenceCode})`, ...ESCROW_PRESET_DESCRIPTIONS]
                  : ESCROW_PRESET_DESCRIPTIONS
                ).map((option) => {
                  const selected = reqDescription === option;
                  return (
                    <Pressable
                      key={option}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setReqDescription(option);
                      }}
                      style={[
                        styles.presetOptionRow,
                        selected && styles.presetOptionRowSelected,
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.presetOptionText,
                          selected && styles.presetOptionTextSelected,
                        ]}
                      >
                        {option}
                      </Text>
                      <View
                        style={[
                          styles.presetRadio,
                          selected && styles.presetRadioSelected,
                        ]}
                      >
                        {selected ? <Check size={11} color="#FFFFFF" strokeWidth={3} /> : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {conversationBookings.length > 0 && (
                <View style={{ marginTop: 14 }}>
                  <Text style={styles.payReqLabel}>Link a booking (optional)</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    <Pressable
                      onPress={() => setReqBookingId('')}
                      style={[styles.bookingLinkPill, !reqBookingId && styles.bookingLinkPillActive]}
                    >
                      <Text style={[styles.bookingLinkText, !reqBookingId && styles.bookingLinkTextActive]}>
                        Standalone
                      </Text>
                    </Pressable>
                    {conversationBookings.map((b) => (
                      <Pressable
                        key={b.id}
                        onPress={() => setReqBookingId(b.id)}
                        style={[
                          styles.bookingLinkPill,
                          reqBookingId === b.id && styles.bookingLinkPillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.bookingLinkText,
                            reqBookingId === b.id && styles.bookingLinkTextActive,
                          ]}
                        >
                          {b.referenceCode} — {b.serviceTitle}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              )}

              <View style={styles.payReqFooter}>
                <Pressable onPress={() => setPayReqModalOpen(false)} style={styles.payReqCancelBtn}>
                  <Text style={styles.payReqCancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  disabled={sendingPayReq || parsedReqAmountKes < 1 || !reqDescription.trim()}
                  onPress={() => void handleSubmitPaymentRequest()}
                  style={[
                    styles.payReqSubmitBtn,
                    (sendingPayReq || parsedReqAmountKes < 1 || !reqDescription.trim()) && {
                      opacity: 0.5,
                    },
                  ]}
                >
                  <Text style={styles.payReqSubmitText}>
                    {sendingPayReq ? 'Sending...' : 'Continue'}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Client Modal: Cherry Escrow Checkout */}
      <Modal
        visible={Boolean(checkoutTarget)}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={resetCheckoutModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={[styles.checkoutSheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
            <View style={styles.checkoutHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Image
                  source={require('../../assets/cherry.png')}
                  style={{ width: 26, height: 26 }}
                  resizeMode="contain"
                />
                <View>
                  <Text style={styles.checkoutTitle}>Cherry Escrow</Text>
                  <Text style={styles.checkoutSub}>
                    Protected hold for {checkoutTarget?.providerName}
                  </Text>
                </View>
              </View>
              <Pressable onPress={resetCheckoutModal} style={styles.payReqCloseBtn}>
                <X size={18} color="#75686F" />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.checkoutBody} keyboardShouldPersistTaps="handled">
              {checkoutTarget && paymentSucceeded ? (
                <PaymentSuccessCheck
                  title="Payment confirmed"
                  amountLabel={formatCurrency(checkoutTarget.amountKes, currency)}
                  subtitle={`Secured in Cherry escrow for ${checkoutTarget.providerName}.`}
                />
              ) : checkoutTarget ? (
                <>
                  <View style={styles.checkoutSummary}>
                    <Text style={styles.checkoutDesc}>{checkoutTarget.description}</Text>
                    <Text style={styles.checkoutAmount}>
                      {formatCurrency(checkoutTarget.amountKes, currency)}
                    </Text>
                    <Text style={styles.checkoutDual}>
                      {formatCurrencyDual(checkoutTarget.amountKes, currency)}
                    </Text>
                  </View>

                  {pendingStkTxId ? (
                    <View style={{ gap: 10 }}>
                      <WaitingUserPulse phone={mpesaPhone} />
                      <Pressable
                        onPress={() => {
                          setPendingStkTxId(null);
                          setCheckoutStatusNote(null);
                        }}
                        style={{ alignSelf: 'center', paddingVertical: 4 }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '600', color: C.roseDark }}>
                          Change number or send a fresh prompt
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View style={{ gap: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                        <Smartphone size={15} color={C.roseButton} />
                        <Text style={{ fontSize: 12, color: '#5F4A52', fontWeight: '500' }}>
                          Paid securely via M-Pesa
                        </Text>
                      </View>
                      <Text style={styles.methodLabel}>M-Pesa mobile number</Text>
                      <TextInput
                        value={mpesaPhone}
                        onChangeText={(text) => {
                          setMpesaPhone(text);
                          if (checkoutError) setCheckoutError(null);
                        }}
                        keyboardType="phone-pad"
                        placeholder="07XX XXX XXX"
                        placeholderTextColor="#9A8C92"
                        style={styles.mpesaInput}
                      />
                    </View>
                  )}

                  {checkoutStatusNote && (
                    <View
                      style={{
                        marginTop: 12,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: '#FDE68A',
                        backgroundColor: '#FFFBEB',
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                      }}
                    >
                      <Text style={{ fontSize: 12, color: '#92400E', lineHeight: 17 }}>
                        {checkoutStatusNote}
                      </Text>
                    </View>
                  )}

                  {checkoutError && (
                    <View
                      style={{
                        marginTop: 12,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: '#FECDD3',
                        backgroundColor: '#FFF1F2',
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        gap: 2,
                      }}
                    >
                      {checkoutErrorStatus === 'cancelled' && (
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#881337' }}>
                          Payment Cancelled
                        </Text>
                      )}
                      {checkoutErrorStatus === 'failed' && (
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#881337' }}>
                          Payment Not Completed
                        </Text>
                      )}
                      <Text style={{ fontSize: 12, color: '#9F1239', lineHeight: 17 }}>{checkoutError}</Text>
                    </View>
                  )}

                  <View style={styles.guaranteeBox}>
                    <Lock size={14} color="#059669" style={{ marginTop: 2 }} />
                    <Text style={styles.guaranteeText}>
                      Held safely in Cherry escrow until the service is completed.
                    </Text>
                  </View>

                  <View style={styles.checkoutFooter}>
                    <Pressable onPress={resetCheckoutModal} style={styles.checkoutCancelBtn}>
                      <Text style={styles.checkoutCancelText}>{pendingStkTxId ? 'Close' : 'Cancel'}</Text>
                    </Pressable>
                    {pendingStkTxId ? (
                      <Pressable
                        disabled={checkingStkStatus}
                        onPress={() => void handleManualVerifyStk()}
                        style={[
                          styles.checkoutSubmitBtn,
                          { backgroundColor: '#059669' },
                          checkingStkStatus && { opacity: 0.6 },
                        ]}
                      >
                        <Text style={styles.checkoutSubmitText}>
                          {checkingStkStatus ? 'Checking...' : 'Check status'}
                        </Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        disabled={processingPayment}
                        onPress={() => void handleConfirmEscrowPayment()}
                        style={[styles.checkoutSubmitBtn, processingPayment && { opacity: 0.6 }]}
                      >
                        <Text style={styles.checkoutSubmitText}>
                          {processingPayment
                            ? 'Waiting for the user...'
                            : `Continue · ${formatCurrency(checkoutTarget.amountKes, currency)}`}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </>
              ) : null}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Client Modal: Rate & Review after releasing escrow */}
      <Modal
        visible={Boolean(reviewTargetPr)}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!submittingReview) setReviewTargetPr(null);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={[styles.checkoutSheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
            <View style={styles.checkoutHeader}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.checkoutTitle} numberOfLines={1}>
                  Rate &amp; review {reviewTargetPr?.providerName ?? ''}
                </Text>
                <Text style={styles.checkoutSub}>
                  Share honest feedback to help the Cherry community.
                </Text>
              </View>
              <Pressable
                disabled={submittingReview}
                onPress={() => setReviewTargetPr(null)}
                hitSlop={10}
                style={{ opacity: submittingReview ? 0.5 : 1 }}
              >
                <X size={20} color="#5C5055" />
              </Pressable>
            </View>

            <ScrollView
              style={styles.checkoutBody}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 12 }}
            >
              {reviewTargetPr && (
                <View style={styles.reviewReleasedPill}>
                  <ShieldCheck size={14} color="#059669" />
                  <Text style={styles.reviewReleasedPillText}>
                    Funds released to {reviewTargetPr.providerName} ·{' '}
                    {formatCurrency(reviewTargetPr.providerPayoutKes, currency)}
                  </Text>
                </View>
              )}

              <Text style={styles.methodLabel}>Your rating</Text>
              <View style={styles.reviewStarsRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Pressable
                    key={star}
                    disabled={submittingReview}
                    onPress={() => setReviewRating(star)}
                    hitSlop={6}
                    style={styles.reviewStarBtn}
                  >
                    <Star
                      size={28}
                      color={star <= reviewRating ? '#F59E0B' : '#DDD0D6'}
                      fill={star <= reviewRating ? '#FBBF24' : 'transparent'}
                    />
                  </Pressable>
                ))}
                <Text style={styles.reviewRatingLabel}>
                  {['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'][reviewRating]}
                </Text>
              </View>

              <View style={styles.reviewCommentHeader}>
                <Text style={styles.methodLabel}>Your feedback</Text>
                <Text style={styles.reviewCharCount}>{reviewComment.length}/800</Text>
              </View>
              <TextInput
                value={reviewComment}
                onChangeText={setReviewComment}
                editable={!submittingReview}
                maxLength={800}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                placeholder={`How was your experience with ${reviewTargetPr?.providerName ?? 'your companion'}?`}
                placeholderTextColor="#9A8B93"
                style={styles.reviewTextarea}
              />

              <View style={styles.checkoutFooter}>
                <Pressable
                  disabled={submittingReview}
                  onPress={() => setReviewTargetPr(null)}
                  style={[styles.checkoutCancelBtn, submittingReview && { opacity: 0.5 }]}
                >
                  <Text style={styles.checkoutCancelText}>Maybe later</Text>
                </Pressable>
                <Pressable
                  disabled={submittingReview || !reviewComment.trim()}
                  onPress={() => void handleSubmitEscrowReview()}
                  style={[
                    styles.checkoutSubmitBtn,
                    (submittingReview || !reviewComment.trim()) && { opacity: 0.5 },
                  ]}
                >
                  <Text style={styles.checkoutSubmitText}>
                    {submittingReview ? 'Submitting...' : 'Submit review'}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  inboxPage: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  emptyInboxWrap: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },
  emptyInboxCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    padding: 32,
    alignItems: 'center',
    gap: 12,
  },
  emptyInboxIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: C.roseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyInboxTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: C.inkDark,
  },
  emptyInboxSub: {
    fontSize: 13.5,
    color: C.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyInboxBtn: {
    marginTop: 4,
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 99,
    backgroundColor: C.roseBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyInboxBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  inboxContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  inboxHeader: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEE6E9',
    gap: 12,
    backgroundColor: '#FFFFFF',
  },
  inboxTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inboxTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: '#271E22',
    letterSpacing: -0.5,
  },
  inboxCount: {
    fontSize: 11.5,
    fontWeight: '600',
    color: C.muted,
  },
  searchBox: {
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F3F2F3',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#271E22',
  },
  convList: {
    paddingHorizontal: 8,
    paddingTop: 4,
  },
  convRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#F5EFF2',
  },
  rowPressed: {
    backgroundColor: '#FCE7EF',
    opacity: 0.86,
  },
  controlPressed: {
    opacity: 0.68,
    transform: [{ scale: 0.94 }],
  },
  sendButtonPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.92 }],
  },
  convAvatarWrap: {
    position: 'relative',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  convMeta: {
    flex: 1,
    minWidth: 0,
  },
  convTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  convNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    minWidth: 0,
  },
  convName: {
    fontSize: 14.5,
    fontWeight: '600',
    color: C.inkDark,
    flexShrink: 1,
  },
  convTime: {
    fontSize: 11,
    color: '#8A7280',
  },
  convBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 3,
  },
  convPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    minWidth: 0,
  },
  convPreview: {
    fontSize: 12.5,
    color: C.muted,
    flex: 1,
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },

  // Active chat screen
  chatScreen: {
    flex: 1,
    backgroundColor: '#F4ECEF',
  },
  keyboardAvoidingStage: {
    flex: 1,
  },
  chatHeader: {
    minHeight: 64,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: Platform.OS === 'ios' ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.96)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(53,25,35,0.10)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  chatHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatIdentityTap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
    minWidth: 0,
  },
  chatNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  chatHeaderName: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#24181E',
    flexShrink: 1,
  },
  chatStatusLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  chatStatusText: {
    fontSize: 11,
    color: C.muted,
    fontWeight: '500',
    flexShrink: 1,
  },
  chatHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  callCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F7E9ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.roseBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookMiniBtn: {
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 17,
    backgroundColor: C.roseSoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bookMiniText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: C.roseDark,
  },
  moreBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F7E9ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsDropdownWrap: {
    position: 'absolute',
    right: 12,
    top: 66,
    zIndex: 50,
    width: 196,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    shadowColor: '#25131F',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
    paddingVertical: 4,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  dropdownText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: C.inkDark,
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: C.border,
    marginVertical: 2,
  },
  bookingBanner: {
    backgroundColor: '#FFF8FB',
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 6,
  },
  bookingBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bookingBannerText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
    color: '#065F46',
  },
  refreshGpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  refreshGpsText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
  },
  directChatLabel: {
    fontSize: 11,
    color: C.muted,
  },
  bookingBannerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  escrowHoldPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  escrowHoldText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  manageBookingLink: {
    fontSize: 11.5,
    fontWeight: '700',
    color: C.roseDark,
  },
  streamContainer: {
    flex: 1,
    position: 'relative',
  },
  streamContent: {
    paddingHorizontal: 12,
    paddingVertical: 16,
    gap: 10,
    backgroundColor: 'transparent',
  },
  emptyStreamWrap: {
    minHeight: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  encryptionNoticeWrap: {
    alignItems: 'center',
    marginBottom: 4,
  },
  encryptionNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: '#ECE7E9',
  },
  encryptionText: {
    fontSize: 10.5,
    color: '#756B70',
    fontWeight: '500',
  },
  emptyStreamHint: {
    textAlign: 'center',
    fontSize: 12.5,
    color: C.muted,
    paddingVertical: 28,
  },
  systemCenterWrap: {
    alignItems: 'center',
    marginVertical: 4,
  },
  missedCallPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  missedCallText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9F1239',
  },
  missedCallClock: {
    fontSize: 10.5,
    color: '#E11D48',
  },
  systemPill: {
    maxWidth: '88%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1,
    borderColor: C.border,
  },
  systemText: {
    fontSize: 11.5,
    color: C.ink2,
    flexShrink: 1,
  },
  bubbleRow: {
    flexDirection: 'row',
    paddingHorizontal: 2,
  },
  bubbleRowMine: {
    justifyContent: 'flex-end',
  },
  bubbleRowOther: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    shadowColor: '#25131F',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  bubbleMine: {
    backgroundColor: '#D44777',
    borderWidth: 0,
    borderBottomRightRadius: 5,
  },
  bubbleOther: {
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E6DCE0',
    borderBottomLeftRadius: 5,
  },
  bookingRefLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#9F3154',
    marginBottom: 3,
  },
  bubbleText: {
    fontSize: 14,
    lineHeight: 20,
    color: C.ink,
  },
  bubbleTextMine: {
    color: '#FFFFFF',
  },
  bubbleMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
    marginTop: 4,
  },
  bubbleClock: {
    fontSize: 10,
    color: '#7D6976',
  },
  bubbleClockMine: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.8)',
  },
  chatImage: {
    width: 220,
    height: 220,
    borderRadius: 14,
    backgroundColor: '#F3E8ED',
  },
  videoWrap: {
    width: 220,
    height: 220,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#190C13',
  },
  chatVideo: {
    width: 220,
    height: 220,
  },
  mediaPlaceholder: {
    width: 200,
    height: 120,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  mediaPlaceholderMine: {
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  mediaPlaceholderOther: {
    backgroundColor: '#F7EFF3',
  },
  mediaPlaceholderText: {
    fontSize: 11.5,
    color: C.muted,
    fontWeight: '600',
  },
  typingRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  typingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 18,
    borderBottomLeftRadius: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEE6E9',
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.roseButton,
  },

  // Escrow Bubble Card
  escrowCard: {
    width: '86%',
    maxWidth: 340,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,179,202,0.32)',
    overflow: 'hidden',
  },
  escrowCardHeader: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(0,0,0,0.22)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  escrowHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  escrowHeaderTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFB3CA',
  },
  escrowStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    borderWidth: 1,
  },
  escrowStatusText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#FFFFFF',
    textTransform: 'uppercase',
  },
  escrowCardBody: {
    padding: 15,
    gap: 10,
  },
  escrowAmount: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  escrowAmountDual: {
    fontSize: 11,
    color: 'rgba(255,179,202,0.85)',
  },
  escrowDescBox: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    padding: 10,
  },
  escrowDescText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.92)',
    lineHeight: 17,
  },
  escrowGuaranteeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  escrowGuaranteeText: {
    flex: 1,
    fontSize: 11,
    color: 'rgba(255,179,202,0.9)',
    lineHeight: 16,
  },
  escrowBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  escrowPayBtn: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.roseBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  escrowPayBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  escrowDeclineBtn: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  escrowDeclineText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    fontWeight: '600',
  },
  escrowWaitText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FF8DB7',
  },
  escrowHeldBox: {
    borderRadius: 12,
    backgroundColor: 'rgba(245,158,11,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(252,211,77,0.3)',
    padding: 10,
    gap: 4,
  },
  escrowHeldTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  escrowHeldTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FDE68A',
  },
  escrowHeldDesc: {
    fontSize: 11,
    color: '#FEF3C7',
    lineHeight: 16,
  },
  escrowReleaseBtn: {
    height: 40,
    borderRadius: 12,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  escrowReleaseText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  escrowProviderWaitBox: {
    borderRadius: 10,
    backgroundColor: 'rgba(245,158,11,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(252,211,77,0.25)',
    padding: 9,
  },
  escrowProviderWaitText: {
    fontSize: 11,
    color: '#FDE68A',
    lineHeight: 16,
  },
  escrowReleasedBox: {
    borderRadius: 12,
    backgroundColor: 'rgba(16,185,129,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(110,231,183,0.32)',
    padding: 10,
  },
  escrowReleasedTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#A7F3D0',
  },
  escrowReleasedSub: {
    fontSize: 11,
    color: '#D1FAE5',
    marginTop: 2,
  },
  escrowDeclinedMsg: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.6)',
  },

  // Composer
  blockedComposerBar: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 14,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  blockedComposerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: C.roseDark,
  },
  unblockBtn: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FECDD3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unblockBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: C.roseDark,
  },
  composerContainer: {
    backgroundColor: '#F9F6F7',
    borderTopWidth: 1,
    borderTopColor: '#E6DCDE',
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 8,
  },
  uploadingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.roseTrack,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
  },
  uploadingBadgeText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#9F3154',
  },
  quickRepliesRow: {
    gap: 6,
    paddingRight: 8,
  },
  quickReplyPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: '#F7F5F6',
    borderWidth: 1,
    borderColor: '#ECE7E9',
  },
  quickReplyText: {
    fontSize: 11,
    color: '#665C61',
  },
  composerInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  attachmentTray: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 2,
    paddingRight: 8,
  },
  attachmentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 12,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6D8DE',
  },
  attachmentChipIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FAF1F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachmentChipLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: C.inkDark,
  },
  attachToggleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2D8DD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachToggleBtnActive: {
    backgroundColor: C.roseDark,
    borderColor: C.roseDark,
  },
  inputPillWrap: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DED4D8',
    paddingLeft: 14,
    paddingRight: 6,
  },
  inputPillWrapFocused: {
    borderColor: C.roseButton,
  },
  emojiToggleBtn: {
    width: 34,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiTray: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 2,
    paddingRight: 8,
  },
  emojiChip: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5DCE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiText: {
    fontSize: 19,
  },
  messageInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    maxHeight: 112,
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
    fontSize: 15,
    lineHeight: 20,
    color: '#1C1619',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  messageInputFocused: {
    borderColor: C.roseButton,
  },
  sendCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.roseButton,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Modals
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 9, 14, 0.72)',
    justifyContent: 'flex-end',
  },
  previewSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 16,
    gap: 12,
    maxHeight: '90%',
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  previewTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: C.ink,
  },
  previewSub: {
    fontSize: 12,
    color: C.muted,
    marginTop: 2,
  },
  previewCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FAF4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewMediaBox: {
    height: 280,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#1D0E16',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    width: '100%',
    height: 280,
  },
  captionInput: {
    height: 46,
    borderRadius: 14,
    backgroundColor: '#FAF6F8',
    borderWidth: 1,
    borderColor: '#E8DCE1',
    paddingHorizontal: 14,
    fontSize: 13.5,
    color: C.ink,
  },
  previewActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  previewSecondaryBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8DCE1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewSecondaryText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: C.ink,
  },
  previewSendBtn: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: C.roseButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewSendText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  zoomBackdrop: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomCloseBtn: {
    position: 'absolute',
    right: 18,
    zIndex: 10,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomMedia: {
    width: '100%',
    height: '80%',
  },

  // Pay Req Sheet (clean minimal iOS modal)
  payReqSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  payReqHeader: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#EAE2E6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
  },
  payReqIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F7EEF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  payReqTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#1C1619',
  },
  payReqSub: {
    fontSize: 12,
    color: '#6E6368',
    marginTop: 1,
  },
  payReqCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F4F1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  payReqBody: {
    padding: 20,
  },
  payReqLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5C5055',
    marginBottom: 8,
  },
  payReqAmountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E4DCDF',
    backgroundColor: '#FAF9FA',
    paddingHorizontal: 14,
  },
  payReqAmountInput: {
    flex: 1,
    height: 54,
    fontSize: 26,
    fontWeight: '700',
    color: '#1C1619',
  },
  payReqCurrencyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#EFE9EC',
  },
  payReqCurrencyText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5C5055',
  },
  payReqBreakdown: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E8E0E3',
    backgroundColor: '#FAF9FA',
    padding: 14,
    gap: 8,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownLabel: {
    fontSize: 12,
    color: '#6E6368',
  },
  breakdownValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C1619',
  },
  breakdownValueMuted: {
    fontSize: 12,
    color: '#6E6368',
  },
  breakdownTotalRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E4DCDF',
    paddingTop: 8,
  },
  breakdownTotalLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1C1619',
  },
  breakdownTotalValue: {
    fontSize: 14,
    fontWeight: '800',
    color: C.roseButton,
  },
  breakdownDual: {
    fontSize: 10.5,
    color: '#7A6F74',
  },
  presetOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8E0E3',
    backgroundColor: '#FFFFFF',
  },
  presetOptionRowSelected: {
    borderColor: C.roseButton,
    backgroundColor: '#FCF6F8',
  },
  presetOptionText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#2B2226',
  },
  presetOptionTextSelected: {
    fontWeight: '600',
    color: '#1C1619',
  },
  presetRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#CFC5C9',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  presetRadioSelected: {
    borderColor: C.roseButton,
    backgroundColor: C.roseButton,
  },
  waitingCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E8E0E3',
    backgroundColor: '#FAF9FA',
    paddingVertical: 22,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 10,
  },
  waitingTrack: {
    width: 112,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#ECE4E8',
    overflow: 'hidden',
  },
  waitingBar: {
    width: 48,
    height: 3,
    borderRadius: 2,
    backgroundColor: C.roseButton,
  },
  waitingTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1619',
    marginTop: 2,
  },
  waitingSub: {
    fontSize: 12.5,
    color: '#6E6368',
    textAlign: 'center',
    lineHeight: 18,
  },
  payReqNoteInput: {
    minHeight: 72,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E4DCDF',
    backgroundColor: '#FAF9FA',
    padding: 12,
    color: '#1C1619',
    fontSize: 13.5,
    textAlignVertical: 'top',
  },
  bookingLinkPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E4DCDF',
    backgroundColor: '#FFFFFF',
  },
  bookingLinkPillActive: {
    borderColor: C.roseButton,
    backgroundColor: '#FCF6F8',
  },
  bookingLinkText: {
    fontSize: 11.5,
    color: '#5C5055',
    fontWeight: '600',
  },
  bookingLinkTextActive: {
    color: C.roseButton,
  },
  payReqNotice: {
    marginTop: 14,
    borderRadius: 12,
    backgroundColor: '#FAF9FA',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E8E0E3',
    padding: 12,
    flexDirection: 'row',
    gap: 8,
  },
  payReqNoticeText: {
    flex: 1,
    fontSize: 11.5,
    color: '#6E6368',
    lineHeight: 17,
  },
  payReqFooter: {
    marginTop: 18,
    flexDirection: 'row',
    gap: 10,
  },
  payReqCancelBtn: {
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E4DCDF',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  payReqCancelText: {
    color: '#3A3034',
    fontSize: 13.5,
    fontWeight: '600',
  },
  payReqSubmitBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: C.roseButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payReqSubmitText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },

  // Escrow Checkout Sheet
  checkoutSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  checkoutHeader: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#EAE2E6',
    paddingHorizontal: 20,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkoutTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#1C1619',
  },
  checkoutSub: {
    fontSize: 12,
    color: '#6E6368',
    marginTop: 1,
  },
  checkoutBody: {
    padding: 20,
  },
  checkoutSummary: {
    borderRadius: 14,
    backgroundColor: '#FAF9FA',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E8E0E3',
    padding: 16,
    gap: 4,
    marginBottom: 14,
  },
  checkoutDesc: {
    fontSize: 13,
    color: '#5C5055',
  },
  checkoutAmount: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1C1619',
  },
  checkoutDual: {
    fontSize: 12,
    color: '#6E6368',
  },
  methodLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C1619',
    marginBottom: 8,
  },
  methodGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  methodBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E4DCDF',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    gap: 6,
  },
  methodBtnActive: {
    borderColor: C.roseButton,
    backgroundColor: '#FCF6F8',
  },
  methodBtnText: {
    fontSize: 12,
    color: '#1C1619',
  },
  mpesaInput: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E4DCDF',
    backgroundColor: '#FAF9FA',
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#1C1619',
  },
  guaranteeBox: {
    marginTop: 14,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#A7F3D0',
    padding: 12,
    flexDirection: 'row',
    gap: 8,
  },
  guaranteeText: {
    flex: 1,
    fontSize: 12,
    color: '#065F46',
    lineHeight: 17,
  },
  checkoutFooter: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 10,
  },
  checkoutCancelBtn: {
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E4DCDF',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutCancelText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#3A3034',
  },
  checkoutSubmitBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: C.roseButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutSubmitText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  escrowReviewedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(110, 231, 183, 0.35)',
  },
  escrowReviewedBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#D1FAE5',
  },
  escrowLeaveReviewBtn: {
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  escrowLeaveReviewText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  reviewReleasedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    alignSelf: 'flex-start',
    backgroundColor: '#ECFDF5',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#A7F3D0',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 16,
  },
  reviewReleasedPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#065F46',
  },
  reviewStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 16,
  },
  reviewStarBtn: {
    padding: 4,
  },
  reviewRatingLabel: {
    marginLeft: 8,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#5B4552',
  },
  reviewCommentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewCharCount: {
    fontSize: 11,
    color: '#8D8187',
    marginBottom: 8,
  },
  reviewTextarea: {
    minHeight: 104,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2D8DC',
    backgroundColor: '#FCFAFB',
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
    color: '#25131F',
  },
  convRowSelected: {
    backgroundColor: '#FBF1F5',
  },
  chatMenuOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  chatMenuBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(28, 12, 22, 0.44)',
  },
  chatMenuSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    shadowColor: '#25131F',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 18,
  },
  chatMenuHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DED4D9',
    marginBottom: 14,
  },
  chatMenuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 14,
  },
  chatMenuHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  chatMenuTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#25131F',
  },
  chatMenuSub: {
    fontSize: 12.5,
    color: '#76616E',
    marginTop: 2,
  },
  chatMenuCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F6F1F3',
  },
  chatMenuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#EAE0E5',
    marginBottom: 8,
  },
  chatMenuActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 14,
  },
  chatMenuActionRowPressed: {
    backgroundColor: '#F8F2F5',
  },
  chatMenuIconNeutral: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FEF6E7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatMenuIconDanger: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FDECEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatMenuActionTextWrap: {
    flex: 1,
  },
  chatMenuActionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#25131F',
  },
  chatMenuActionSub: {
    fontSize: 12.5,
    color: '#76616E',
    marginTop: 2,
    lineHeight: 17,
  },
  chatMenuCancelBtn: {
    marginTop: 10,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F6F1F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatMenuCancelText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#351923',
  },
  chatConfirmBody: {
    paddingTop: 4,
    paddingBottom: 4,
    alignItems: 'center',
  },
  chatConfirmIconWrap: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  chatConfirmTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#25131F',
    textAlign: 'center',
  },
  chatConfirmDesc: {
    fontSize: 13.5,
    color: '#6C5864',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 16,
    paddingHorizontal: 6,
  },
  chatActionErrorBox: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F5C2CC',
    backgroundColor: '#FFF1F3',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  chatActionErrorText: {
    fontSize: 12.5,
    color: '#A61B36',
    lineHeight: 17,
    textAlign: 'center',
  },
  chatConfirmBtnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  chatConfirmSecondaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F6F1F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatConfirmSecondaryText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#351923',
  },
  chatConfirmPrimaryBtn: {
    flex: 1.4,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatConfirmPrimaryText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
