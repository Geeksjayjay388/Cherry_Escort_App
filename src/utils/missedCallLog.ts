import { supabase } from '../lib/supabase';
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
  if (!conversationId || !callId || !senderUid || !supabase) return;

  try {
    const { data: convData, error: convErr } = await supabase
      .from('conversations')
      .select('id, is_blocked, client_id, provider_owner_uid, unread_by_client, unread_by_provider')
      .eq('id', conversationId)
      .maybeSingle();

    if (convErr || !convData || convData.is_blocked === true) return;

    const clientId = String(convData.client_id || '');
    const providerOwnerUid = String(convData.provider_owner_uid || '');
    if (senderUid !== clientId && senderUid !== providerOwnerUid) return;

    const isSenderProvider = providerOwnerUid === senderUid;
    const recipientId = isSenderProvider ? clientId : providerOwnerUid;
    const recipientRole: 'client' | 'provider' = isSenderProvider ? 'client' : 'provider';

    const label = mode === 'video' ? 'Missed video call' : 'Missed voice call';
    const currentClientUnread = Number(convData.unread_by_client || 0);
    const currentProviderUnread = Number(convData.unread_by_provider || 0);
    const nowIso = new Date().toISOString();

    await supabase.from('messages').upsert(
      {
        id: `missed_${callId}`,
        conversation_id: conversationId,
        sender_id: senderUid,
        sender_role: 'system',
        message_type: 'system',
        text: label,
        read: false,
        created_at: nowIso,
      },
      { onConflict: 'id' }
    );

    await supabase
      .from('conversations')
      .update({
        last_message_text: label,
        last_message_sender_id: senderUid,
        unread_by_client: isSenderProvider ? currentClientUnread + 1 : currentClientUnread,
        unread_by_provider: isSenderProvider ? currentProviderUnread : currentProviderUnread + 1,
        updated_at: nowIso,
      })
      .eq('id', conversationId);

    if (recipientId && !isDeclinedByCallee) {
      const safeCaller = callerName.trim().slice(0, 60) || 'A Cherry member';
      await supabase.from('notifications').insert({
        id: generateId('ntf'),
        sender_id: senderUid,
        recipient_id: recipientId,
        recipient_role: recipientRole,
        type: 'message',
        title: label,
        body:
          mode === 'video'
            ? `${safeCaller} tried to video call you.`
            : `${safeCaller} tried to voice call you.`,
        read: false,
        related_conversation_id: conversationId,
        created_at: nowIso,
        updated_at: nowIso,
      });
    }
  } catch (err) {
    console.error('Could not record missed call in chat.', err);
  }
}
