import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Image,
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
import * as ImagePicker from 'expo-image-picker';
import {
  ArrowLeft,
  Ban,
  Camera,
  CheckCircle2,
  DollarSign,
  Phone,
  Send,
  ShieldCheck,
  Video,
} from 'lucide-react-native';
import { COLORS, RADII } from '../../theme/tokens';
import { EscrowPaymentMethod, Message } from '../../types';
import { loadChatMediaAttachmentUrl } from '../../lib/chatMedia';
import { useCherry } from '../../context/useCherry';
import { formatCurrency, formatMessageClock, formatRelativeTime } from '../../utils/format';
import { Avatar, PrimaryButton, StatusPill } from '../../components/CherryUI';

function ChatAttachmentPreview({ msg }: { msg: Message }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!msg.attachmentPath) return;
    let mounted = true;
    void loadChatMediaAttachmentUrl({
      conversationId: msg.conversationId,
      messageId: msg.id,
      attachmentPath: msg.attachmentPath,
    })
      .then((signed) => {
        if (mounted) setUrl(signed);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [msg.attachmentPath, msg.conversationId, msg.id]);

  if (!url) {
    return <Text style={{ fontSize: 12, color: COLORS.muted }}>Loading attachment...</Text>;
  }

  return (
    <Image
      source={{ uri: url }}
      style={{ width: 200, height: 160, borderRadius: RADII.md, marginBottom: 4 }}
      resizeMode="cover"
    />
  );
}

export function MessagesScreen() {
  const {
    firebaseUser,
    activeRole,
    conversations,
    activeConversationId,
    activeMessages,
    paymentRequests,
    currency,
    mobileChatOpen,
    openConversation,
    closeMobileChat,
    sendMessage,
    sendChatMedia,
    requestChatPayment,
    payEscrowPaymentRequest,
    declinePaymentRequest,
    releaseEscrowPayment,
    markConversationRead,
    toggleBlockConversation,
    startCallInvite,
    pushToast,
  } = useCherry();

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [escrowModalOpen, setEscrowModalOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('5000');
  const [payDesc, setPayDesc] = useState('Dinner companionship deposit');
  const [checkoutReqId, setCheckoutReqId] = useState<string | null>(null);
  const [checkoutMethod, setCheckoutMethod] = useState<EscrowPaymentMethod>('mpesa');

  const uid = firebaseUser?.uid ?? '';
  const activeConv = conversations.find((c) => c.id === activeConversationId) ?? null;

  useEffect(() => {
    if (mobileChatOpen && activeConversationId) {
      void markConversationRead(activeConversationId);
    }
  }, [mobileChatOpen, activeConversationId, activeMessages.length, markConversationRead]);

  const handleSend = async () => {
    if (!activeConv || !draft.trim() || sending) return;
    setSending(true);
    try {
      await sendMessage(activeConv.id, draft);
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  const handlePickImage = async () => {
    if (!activeConv) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      pushToast({ title: 'Photo permission needed', variant: 'warning' });
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    try {
      await sendChatMedia(
        activeConv.id,
        { uri: asset.uri, mimeType: asset.mimeType, fileName: asset.fileName },
        'image'
      );
    } catch (err: unknown) {
      pushToast({
        title: 'Media upload failed',
        description: err instanceof Error ? err.message : 'Try a smaller photo.',
        variant: 'error',
      });
    }
  };

  const handleCreateEscrow = async () => {
    if (!activeConv) return;
    const amountKes = Number(payAmount);
    if (!Number.isFinite(amountKes) || amountKes < 100 || !payDesc.trim()) {
      pushToast({ title: 'Enter amount (100+ KES) and description', variant: 'warning' });
      return;
    }
    await requestChatPayment({
      conversationId: activeConv.id,
      amountKes,
      description: payDesc,
    });
    setEscrowModalOpen(false);
  };

  if (mobileChatOpen && activeConv) {
    const isProvSide = activeConv.providerOwnerUid === uid && activeRole === 'provider';
    const otherName = isProvSide ? activeConv.clientName : activeConv.providerName;
    const otherPhoto = isProvSide ? activeConv.clientPhoto : activeConv.providerPhoto;

    return (
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: COLORS.bg }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={84}
      >
        {/* Chat Room Header */}
        <View style={styles.chatHeader}>
          <Pressable onPress={closeMobileChat} hitSlop={10}>
            <ArrowLeft size={20} color={COLORS.ink} />
          </Pressable>
          <Avatar uri={otherPhoto} name={otherName} size={38} />
          <View style={{ flex: 1 }}>
            <Text style={styles.chatName} numberOfLines={1}>
              {otherName}
            </Text>
            <Text style={styles.chatSub}>{activeConv.providerNeighborhood}</Text>
          </View>
          <Pressable
            onPress={() => void startCallInvite(activeConv.id, 'audio')}
            style={styles.iconCircle}
          >
            <Phone size={16} color={COLORS.cherryDark} />
          </Pressable>
          <Pressable
            onPress={() => void startCallInvite(activeConv.id, 'video')}
            style={styles.iconCircle}
          >
            <Video size={16} color={COLORS.cherryDark} />
          </Pressable>
          <Pressable onPress={() => void toggleBlockConversation(activeConv.id)} style={styles.iconCircle}>
            <Ban size={16} color={activeConv.isBlocked ? COLORS.rose : COLORS.muted} />
          </Pressable>
        </View>

        <FlatList
          data={activeMessages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          renderItem={({ item }) => {
            const mine = item.senderId === uid && item.senderRole !== 'system';
            const isSystem = item.senderRole === 'system';
            const pr = item.paymentRequestId
              ? paymentRequests.find((p) => p.id === item.paymentRequestId)
              : undefined;

            if (isSystem) {
              return (
                <View style={styles.sysBubble}>
                  <ShieldCheck size={14} color={COLORS.emerald} />
                  <Text style={styles.sysText}>{item.text}</Text>
                </View>
              );
            }

            if (item.messageType === 'payment_request' && pr) {
              return (
                <View style={styles.escrowCard}>
                  <View style={styles.escrowHeader}>
                    <ShieldCheck size={16} color={COLORS.cherry} />
                    <Text style={styles.escrowTitle}>Cherry Escrow Payment Request</Text>
                  </View>
                  <Text style={styles.escrowAmount}>{formatCurrency(pr.amountKes, currency)}</Text>
                  <Text style={styles.escrowDesc}>{pr.description}</Text>
                  <StatusPill label={`Status: ${pr.status.replace(/_/g, ' ')}`} />

                  {pr.status === 'requested' && pr.clientId === uid && (
                    <View style={styles.escrowActions}>
                      <Pressable
                        onPress={() => void declinePaymentRequest(pr.id)}
                        style={styles.declineBtn}
                      >
                        <Text style={styles.declineText}>Decline</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setCheckoutReqId(pr.id)}
                        style={styles.payBtn}
                      >
                        <Text style={styles.payBtnText}>Pay to Escrow</Text>
                      </Pressable>
                    </View>
                  )}

                  {pr.status === 'held_in_escrow' && pr.clientId === uid && (
                    <Pressable
                      onPress={() => void releaseEscrowPayment(pr.id)}
                      style={[styles.payBtn, { backgroundColor: COLORS.emerald, marginTop: 6 }]}
                    >
                      <CheckCircle2 size={14} color={COLORS.white} />
                      <Text style={styles.payBtnText}>Confirm Completion & Release Funds</Text>
                    </Pressable>
                  )}
                </View>
              );
            }

            return (
              <View style={[styles.msgRow, mine && styles.msgRowMine]}>
                <View style={[styles.msgBubble, mine ? styles.msgMine : styles.msgTheirs]}>
                  {item.messageType === 'image' && <ChatAttachmentPreview msg={item} />}
                  <Text style={[styles.msgText, mine && { color: COLORS.white }]}>{item.text}</Text>
                  <Text
                    style={[
                      styles.msgTime,
                      mine && { color: 'rgba(255,255,255,0.72)' },
                    ]}
                  >
                    {formatMessageClock(item.timestamp)}
                  </Text>
                </View>
              </View>
            );
          }}
        />

        {activeConv.isBlocked ? (
          <View style={styles.blockedBar}>
            <Text style={styles.blockedText}>This conversation is blocked.</Text>
          </View>
        ) : (
          <View style={styles.composer}>
            <Pressable onPress={() => void handlePickImage()} style={styles.composerIcon}>
              <Camera size={18} color={COLORS.cherryDark} />
            </Pressable>
            {isProvSide && (
              <Pressable onPress={() => setEscrowModalOpen(true)} style={styles.composerIcon}>
                <DollarSign size={18} color={COLORS.cherryDark} />
              </Pressable>
            )}
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Write a message..."
              placeholderTextColor={COLORS.mutedSoft}
              style={styles.composerInput}
            />
            <Pressable onPress={() => void handleSend()} style={styles.sendCircle}>
              <Send size={16} color={COLORS.white} />
            </Pressable>
          </View>
        )}

        {/* Provider Request Payment Modal */}
        <Modal visible={escrowModalOpen} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <Text style={styles.modalTitle}>Request Cherry Escrow Payment</Text>
              <Text style={styles.modalLabel}>Amount (KES)</Text>
              <TextInput
                value={payAmount}
                onChangeText={setPayAmount}
                keyboardType="number-pad"
                style={styles.modalInput}
              />
              <Text style={styles.modalLabel}>Description</Text>
              <TextInput
                value={payDesc}
                onChangeText={setPayDesc}
                style={styles.modalInput}
              />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable onPress={() => setEscrowModalOpen(false)} style={styles.cancelBtn}>
                  <Text style={{ color: COLORS.muted, fontWeight: '600' }}>Cancel</Text>
                </Pressable>
                <View style={{ flex: 1 }}>
                  <PrimaryButton title="Send Request" onPress={() => void handleCreateEscrow()} />
                </View>
              </View>
            </View>
          </View>
        </Modal>

        {/* Client Escrow Checkout Modal */}
        <Modal visible={Boolean(checkoutReqId)} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <Text style={styles.modalTitle}>Pay into Cherry Escrow</Text>
              <Text style={{ fontSize: 12, color: COLORS.muted }}>
                Funds are held safely until you confirm completion of your booking.
              </Text>
              {(['mpesa', 'card', 'wallet'] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setCheckoutMethod(m)}
                  style={[styles.methodRow, checkoutMethod === m && styles.methodActive]}
                >
                  <Text style={styles.methodTitle}>
                    {m === 'mpesa' ? 'M-Pesa Express' : m === 'card' ? 'Debit / Credit Card' : 'Cherry Wallet'}
                  </Text>
                </Pressable>
              ))}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable onPress={() => setCheckoutReqId(null)} style={styles.cancelBtn}>
                  <Text style={{ color: COLORS.muted, fontWeight: '600' }}>Cancel</Text>
                </Pressable>
                <View style={{ flex: 1 }}>
                  <PrimaryButton
                    title="Confirm Escrow Payment"
                    onPress={() => {
                      if (checkoutReqId) {
                        void payEscrowPaymentRequest(checkoutReqId, checkoutMethod);
                      }
                      setCheckoutReqId(null);
                    }}
                  />
                </View>
              </View>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    );
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.listContent}>
      <Text style={styles.listTitle}>Messages ({conversations.length})</Text>
      {conversations.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No conversations yet. Message a companion to start.</Text>
        </View>
      ) : (
        conversations.map((conv) => {
          const isProvSide = conv.providerOwnerUid === uid && activeRole === 'provider';
          const title = isProvSide ? conv.clientName : conv.providerName;
          const photo = isProvSide ? conv.clientPhoto : conv.providerPhoto;
          const unread = isProvSide ? conv.unreadByProvider : conv.unreadByClient;
          return (
            <Pressable
              key={conv.id}
              onPress={() => openConversation(conv.id)}
              style={styles.convRow}
            >
              <Avatar uri={photo} name={title} size={48} />
              <View style={{ flex: 1 }}>
                <View style={styles.convTop}>
                  <Text style={styles.convName} numberOfLines={1}>
                    {title}
                  </Text>
                  <Text style={styles.convTime}>{formatRelativeTime(conv.lastMessageAt)}</Text>
                </View>
                <Text style={styles.convPreview} numberOfLines={1}>
                  {conv.lastMessageText}
                </Text>
              </View>
              {unread > 0 && (
                <View style={styles.unreadBadge}>
                  <Text style={styles.unreadText}>{unread}</Text>
                </View>
              )}
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { padding: 16, gap: 10 },
  listTitle: { fontSize: 18, fontWeight: '800', color: COLORS.ink, marginBottom: 4 },
  emptyBox: {
    backgroundColor: COLORS.white,
    padding: 24,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  emptyText: { fontSize: 13, color: COLORS.muted, textAlign: 'center' },
  convRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.white,
    padding: 12,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  convTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  convName: { fontSize: 15, fontWeight: '700', color: COLORS.ink, flex: 1 },
  convTime: { fontSize: 11, color: COLORS.muted },
  convPreview: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.cherry,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadText: { fontSize: 11, fontWeight: '800', color: COLORS.white },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.white,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  chatName: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  chatSub: { fontSize: 11, color: COLORS.muted },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.cherrySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sysBubble: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.md,
    maxWidth: '90%',
  },
  sysText: { fontSize: 11, color: '#065F46', fontWeight: '600', flex: 1 },
  escrowCard: {
    alignSelf: 'center',
    width: '92%',
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 14,
    borderWidth: 1.5,
    borderColor: COLORS.cherryBorder,
    gap: 6,
  },
  escrowHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  escrowTitle: { fontSize: 12, fontWeight: '800', color: COLORS.cherryDark },
  escrowAmount: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  escrowDesc: { fontSize: 12, color: COLORS.muted },
  escrowActions: { flexDirection: 'row', gap: 8, marginTop: 6 },
  declineBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.md,
    backgroundColor: COLORS.roseSoft,
  },
  declineText: { fontSize: 12, fontWeight: '700', color: COLORS.rose },
  payBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.md,
    backgroundColor: COLORS.cherry,
  },
  payBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.white },
  msgRow: { flexDirection: 'row', justifyContent: 'flex-start' },
  msgRowMine: { justifyContent: 'flex-end' },
  msgBubble: { maxWidth: '80%', borderRadius: RADII.lg, paddingHorizontal: 13, paddingVertical: 9 },
  msgMine: { backgroundColor: COLORS.cherry },
  msgTheirs: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  msgText: { fontSize: 14, color: COLORS.ink, lineHeight: 19 },
  msgTime: { fontSize: 10, color: COLORS.muted, marginTop: 4, alignSelf: 'flex-end' },
  blockedBar: { backgroundColor: COLORS.roseSoft, padding: 14, alignItems: 'center' },
  blockedText: { fontSize: 12, fontWeight: '700', color: COLORS.rose },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  composerIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.cherrySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerInput: {
    flex: 1,
    height: 40,
    borderRadius: RADII.full,
    backgroundColor: COLORS.bgSoft,
    paddingHorizontal: 14,
    fontSize: 14,
    color: COLORS.ink,
  },
  sendCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.cherry,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(25,19,22,0.55)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    padding: 20,
    gap: 10,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: COLORS.ink },
  modalLabel: { fontSize: 12, fontWeight: '700', color: COLORS.ink },
  modalInput: {
    height: 44,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    paddingHorizontal: 12,
    fontSize: 14,
    color: COLORS.ink,
  },
  cancelBtn: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
  },
  methodRow: {
    padding: 13,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  methodActive: { borderColor: COLORS.cherry, backgroundColor: COLORS.cherrySoft },
  methodTitle: { fontSize: 14, fontWeight: '700', color: COLORS.ink },
});
