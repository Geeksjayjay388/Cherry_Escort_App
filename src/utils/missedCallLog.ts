import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { generateId } from './format';

interface RecordMissedCallOptions {
  conversationId: string;
  callId: string;
  mode: 'audio' | 'video';
  senderUid: string;
  callerName: string;
  isDeclinedByCallee?: boolean;
}

export async function recordMissedCallInChat({
  conversationId,
  callId,
  mode,
  senderUid,
  callerName,
  isDeclinedByCallee = false,
}: RecordMissedCallOptions): Promise<void> {
  if (!conversationId || !callId || !senderUid) return;

  try {
    const convRef = doc(db, 'conversations', conversationId);
    const convSnap = await getDoc(convRef);
    if (!convSnap.exists()) return;

    const convData = convSnap.data();
    if (convData.isBlocked === true) return;

    const clientId = String(convData.clientId || '');
    const providerOwnerUid = String(convData.providerOwnerUid || '');
    if (senderUid !== clientId && senderUid !== providerOwnerUid) return;

    const isSenderProvider = providerOwnerUid === senderUid;
    const recipientId = isSenderProvider ? clientId : providerOwnerUid;
    const recipientRole: 'client' | 'provider' = isSenderProvider ? 'client' : 'provider';

    const label = mode === 'video' ? 'Missed video call' : 'Missed voice call';
    const currentClientUnread = Number(convData.unreadByClient || 0);
    const currentProviderUnread = Number(convData.unreadByProvider || 0);

    const batch = writeBatch(db);
    // Deterministic document ID per call session prevents duplicate missed-call entries.
    batch.set(doc(db, 'conversations', conversationId, 'messages', `missed_${callId}`), {
      senderId: senderUid,
      senderRole: 'system',
      messageType: 'system',
      text: label,
      read: false,
      createdAt: serverTimestamp(),
    });

    batch.update(convRef, {
      lastMessageText: label,
      lastMessageSenderId: senderUid,
      unreadByClient: isSenderProvider ? currentClientUnread + 1 : currentClientUnread,
      unreadByProvider: isSenderProvider ? currentProviderUnread : currentProviderUnread + 1,
      updatedAt: serverTimestamp(),
    });

    if (recipientId && !isDeclinedByCallee) {
      const safeCaller = callerName.trim().slice(0, 60) || 'A Cherry member';
      batch.set(doc(db, 'notifications', generateId('ntf')), {
        senderId: senderUid,
        recipientId,
        recipientRole,
        type: 'message',
        title: label,
        body:
          mode === 'video'
            ? `${safeCaller} tried to video call you.`
            : `${safeCaller} tried to voice call you.`,
        read: false,
        relatedConversationId: conversationId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    console.error('Could not record missed call in chat.', err);
  }
}
