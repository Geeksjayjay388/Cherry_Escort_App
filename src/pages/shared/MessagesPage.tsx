import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Flag,
  MessageCircle,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { SafeImage } from '../../components/SafeImage';
import { formatRelativeTime } from '../../utils/format';

const QUICK_REPLIES_CLIENT = [
  'Thank you! Looking forward to our evening.',
  'Confirming the reservation is under my name.',
  'Please let me know what dress code you prefer.',
];

const QUICK_REPLIES_PROVIDER = [
  'Thank you for reaching out! I would be delighted.',
  'Confirming our meeting time at the main entrance.',
  'Please share any dress code or venue details.',
];

export function MessagesPage() {
  const {
    state,
    activeClient,
    activeProvider,
    activeConversationId,
    setActiveConversationId,
    sendMessage,
    markConversationRead,
    toggleBlockConversation,
    openReportModal,
    viewProviderProfile,
    navigateClient,
  } = useCherry();

  const isProvider = state.activeRole === 'provider';
  const [draft, setDraft] = useState('');
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(activeConversationId));
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const conversations = useMemo(() => {
    return state.conversations
      .filter((c) =>
        isProvider ? c.providerId === activeProvider.id : c.clientId === activeClient.id
      )
      .sort(
        (a, b) =>
          new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
      );
  }, [state.conversations, isProvider, activeProvider.id, activeClient.id]);

  const currentConv =
    conversations.find((c) => c.id === activeConversationId) ??
    conversations[0] ??
    null;

  const threadMessages = useMemo(() => {
    if (!currentConv) return [];
    return state.messages.filter((m) => m.conversationId === currentConv.id);
  }, [state.messages, currentConv]);

  useEffect(() => {
    if (currentConv) {
      const hasUnread = isProvider
        ? currentConv.unreadByProvider > 0
        : currentConv.unreadByClient > 0;
      if (hasUnread) {
        markConversationRead(currentConv.id);
      }
    }
  }, [currentConv, isProvider, markConversationRead]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages.length, currentConv?.id]);

  const handleSelectConv = (id: string) => {
    setActiveConversationId(id);
    setMobileShowChat(true);
    markConversationRead(id);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentConv || !draft.trim() || currentConv.isBlocked) return;
    sendMessage(currentConv.id, draft);
    setDraft('');
  };

  const quickReplies = isProvider ? QUICK_REPLIES_PROVIDER : QUICK_REPLIES_CLIENT;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#25131F]">
          Messages
        </h1>
        <p className="text-sm text-[#6B5362] mt-1">
          Private conversations synchronized across Client and Provider views in this browser.
        </p>
      </div>

      {conversations.length === 0 ? (
        <div className="bg-white border border-[#EFE0E7] rounded-2xl p-12 text-center space-y-3">
          <MessageCircle className="w-8 h-8 text-[#D91F55] mx-auto" />
          <p className="font-display text-2xl font-semibold text-[#25131F]">
            No conversations yet
          </p>
          <p className="text-sm text-[#6B5362] max-w-sm mx-auto">
            {isProvider
              ? 'Client messages and booking inquiry threads will appear here.'
              : 'Start a respectful message from any verified companion profile.'}
          </p>
          {!isProvider && (
            <button
              type="button"
              onClick={() => navigateClient('explore')}
              className="h-10 px-5 rounded-xl bg-[#F42E85] text-white text-xs font-semibold hover:bg-[#D91F55]"
            >
              Explore companions
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#EFE0E7] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-230px)] min-h-[480px] max-h-[720px]">
          {/* Conversation List */}
          <aside
            className={`md:col-span-4 border-r border-[#EFE0E7] flex flex-col overflow-hidden ${
              mobileShowChat ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="px-4 py-3 border-b border-[#EFE0E7] text-xs font-semibold text-[#6B5362]">
              Conversations ({conversations.length})
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#EFE0E7]">
              {conversations.map((conv) => {
                const selected = currentConv?.id === conv.id;
                const unread = isProvider ? conv.unreadByProvider : conv.unreadByClient;
                const counterpartyName = isProvider ? conv.clientName : conv.providerName;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConv(conv.id)}
                    className={`w-full p-4 text-left flex items-start gap-3 transition-colors ${
                      selected ? 'bg-[#FFF8FB]' : 'hover:bg-[#FFF8FB]/60'
                    }`}
                  >
                    {isProvider ? (
                      <div className="w-11 h-11 rounded-full bg-[#25131F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                        {conv.clientInitials}
                      </div>
                    ) : (
                      <SafeImage
                        src={conv.providerPhoto}
                        alt={conv.providerName}
                        fallbackName={conv.providerName}
                        className="w-11 h-11 rounded-full shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#25131F] truncate">
                          {counterpartyName}
                        </p>
                        <span className="text-[11px] text-[#6B5362] tabular-nums shrink-0">
                          {formatRelativeTime(conv.lastMessageAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <p className="text-xs text-[#6B5362] truncate">
                          {conv.isBlocked ? 'Blocked thread' : conv.lastMessageText}
                        </p>
                        {unread > 0 && (
                          <span className="min-w-[18px] h-4.5 px-1 rounded-full bg-[#F42E85] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0">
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

          {/* Active Chat Window */}
          <section
            className={`md:col-span-8 flex flex-col overflow-hidden ${
              mobileShowChat ? 'flex' : 'hidden md:flex'
            }`}
          >
            {currentConv && (
              <>
                {/* Chat header */}
                <div className="px-4 sm:px-5 py-3.5 border-b border-[#EFE0E7] flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileShowChat(false)}
                      className="md:hidden min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#6B5362] hover:bg-[#FCE7EF]/60"
                      aria-label="Back to conversations"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    {isProvider ? (
                      <div className="w-10 h-10 rounded-full bg-[#25131F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                        {currentConv.clientInitials}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => viewProviderProfile(currentConv.providerId)}
                        className="w-10 h-10 rounded-full overflow-hidden shrink-0"
                      >
                        <SafeImage
                          src={currentConv.providerPhoto}
                          alt={currentConv.providerName}
                          fallbackName={currentConv.providerName}
                          className="w-full h-full"
                        />
                      </button>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#25131F] truncate">
                        {isProvider ? currentConv.clientName : currentConv.providerName}
                      </p>
                      <p className="text-xs text-[#6B5362] truncate">
                        {isProvider
                          ? 'Verified adult client'
                          : `${currentConv.providerNeighborhood} · Private inquiry`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        openReportModal({
                          targetType: 'message',
                          targetId: currentConv.id,
                          targetName: `Conversation with ${
                            isProvider ? currentConv.clientName : currentConv.providerName
                          }`,
                        })
                      }
                      className="h-9 px-2.5 rounded-lg text-xs text-[#6B5362] hover:text-[#D91F55] hover:bg-rose-50 inline-flex items-center gap-1"
                      title="Report conversation"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Report</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBlockConversation(currentConv.id)}
                      className={`h-9 px-2.5 rounded-lg text-xs inline-flex items-center gap-1 ${
                        currentConv.isBlocked
                          ? 'bg-rose-50 text-[#D91F55] font-semibold'
                          : 'text-[#6B5362] hover:text-[#D91F55] hover:bg-rose-50'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">
                        {currentConv.isBlocked ? 'Unblock' : 'Block'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Safety reminder strip */}
                <div className="px-4 py-2 bg-[#FFF8FB] border-b border-[#EFE0E7] text-[11px] text-[#6B5362] flex items-center gap-2 shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#F42E85] shrink-0" />
                  <span className="truncate">
                    Keep arrangements on cherry for safety. Mutual respect is required at all times.
                  </span>
                </div>

                {/* Messages stream */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#FFFBFD]">
                  {threadMessages.length === 0 ? (
                    <p className="text-center text-xs text-[#6B5362] py-10">
                      Say hello to begin your private conversation.
                    </p>
                  ) : (
                    threadMessages.map((msg) => {
                      const isMine =
                        (isProvider && msg.senderRole === 'provider') ||
                        (!isProvider && msg.senderRole === 'client');
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                              isMine
                                ? 'bg-[#25131F] text-white rounded-br-sm'
                                : 'bg-white border border-[#EFE0E7] text-[#25131F] rounded-bl-sm'
                            }`}
                          >
                            {msg.bookingRef && (
                              <p
                                className={`text-[10px] font-mono mb-1 ${
                                  isMine ? 'text-[#FF8DB7]' : 'text-[#D91F55]'
                                }`}
                              >
                                Ref: {msg.bookingRef}
                              </p>
                            )}
                            <p>{msg.text}</p>
                          </div>
                          <span className="text-[10px] text-[#8A7280] mt-1 px-1 tabular-nums">
                            {formatRelativeTime(msg.timestamp)}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Composer */}
                {currentConv.isBlocked ? (
                  <div className="p-4 border-t border-[#EFE0E7] bg-rose-50/70 flex items-center justify-between gap-3 text-xs">
                    <span className="text-[#D91F55] font-medium">
                      This conversation is blocked. Messages cannot be sent.
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleBlockConversation(currentConv.id)}
                      className="h-8 px-3 rounded-lg bg-white border border-rose-200 text-[#D91F55] font-semibold"
                    >
                      Unblock
                    </button>
                  </div>
                ) : (
                  <div className="p-3 sm:p-4 border-t border-[#EFE0E7] bg-white space-y-2 shrink-0">
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      {quickReplies.map((qr) => (
                        <button
                          key={qr}
                          type="button"
                          onClick={() => setDraft(qr)}
                          className="text-[11px] px-2.5 py-1 rounded-lg border border-[#EFE0E7] text-[#6B5362] hover:border-[#F42E85] hover:text-[#25131F] whitespace-nowrap shrink-0"
                        >
                          {qr}
                        </button>
                      ))}
                    </div>
                    <form onSubmit={handleSend} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder="Write a courteous message..."
                        className="flex-1 h-11 px-4 rounded-xl border border-[#EFE0E7] bg-[#FFF8FB] focus:bg-white text-sm text-[#25131F] focus:border-[#F42E85] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!draft.trim()}
                        className="h-11 px-4 sm:px-5 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] disabled:opacity-45 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
                        aria-label="Send message"
                      >
                        <Send className="w-4 h-4" />
                        <span className="hidden sm:inline">Send</span>
                      </button>
                    </form>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
