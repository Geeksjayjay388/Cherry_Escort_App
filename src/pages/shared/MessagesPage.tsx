import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCheck,
  Flag,
  Lock,
  MessageCircle,
  Search,
  Send,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { SafeImage } from '../../components/SafeImage';
import { formatMessageClock, formatRelativeTime } from '../../utils/format';

const QUICK_REPLIES_CLIENT = [
  'Hi! Are you free this evening in Westlands?',
  'Looking forward to meeting you at the lounge.',
  'Please let me know what dress code you prefer.',
];

const QUICK_REPLIES_PROVIDER = [
  'Hello! Thanks for reaching out on Cherry.',
  'I am available — let us confirm the venue and time.',
  'Please share the restaurant or hotel lobby details.',
];

export function MessagesPage() {
  const {
    firebaseUser,
    activeRole,
    activeProvider,
    conversations,
    activeMessages,
    activeConversationId,
    setActiveConversationId,
    sendMessage,
    markConversationRead,
    toggleBlockConversation,
    openReportModal,
    viewProviderProfile,
    navigateClient,
  } = useCherry();

  const uid = firebaseUser?.uid ?? '';
  const isProvider = activeRole === 'provider';
  const [draft, setDraft] = useState('');
  const [chatSearch, setChatSearch] = useState('');
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(activeConversationId));
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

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

  // Ensure activeConversationId is synced so CherryContext subscribes to messages
  useEffect(() => {
    if (!activeConversationId && scopedConversations[0]?.id) {
      setActiveConversationId(scopedConversations[0].id);
    }
  }, [activeConversationId, scopedConversations, setActiveConversationId]);

  useEffect(() => {
    if (currentConv) {
      const hasUnread = isProvider
        ? currentConv.unreadByProvider > 0
        : currentConv.unreadByClient > 0;
      if (hasUnread) {
        void markConversationRead(currentConv.id);
      }
    }
  }, [currentConv, isProvider, markConversationRead]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, currentConv?.id]);

  const handleSelectConv = (id: string) => {
    setActiveConversationId(id);
    setMobileShowChat(true);
    void markConversationRead(id);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentConv || !draft.trim() || currentConv.isBlocked) return;
    const textToSend = draft;
    setDraft('');
    await sendMessage(currentConv.id, textToSend);
  };

  const quickReplies = isProvider ? QUICK_REPLIES_PROVIDER : QUICK_REPLIES_CLIENT;

  return (
    <div className="space-y-3">
      {conversations.length === 0 ? (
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
              : 'Swipe right or open any Nairobi companion profile to start messaging.'}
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
        <div className="bg-white border border-[#EFE0E7] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-148px)] lg:h-[calc(100vh-140px)] min-h-[500px] shadow-xs">
          {/* Left Pane: WhatsApp-style Chat List */}
          <aside
            className={`md:col-span-4 border-r border-[#EFE0E7] flex flex-col overflow-hidden bg-white ${
              mobileShowChat ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="px-4 pt-3.5 pb-2.5 border-b border-[#EFE0E7] space-y-2.5">
              <div className="flex items-center justify-between">
                <h1 className="font-display text-xl font-semibold text-[#25131F]">Chats</h1>
                <span className="text-[11px] font-medium text-[#6B5362] tabular-nums">
                  {scopedConversations.length}
                </span>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8A7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={chatSearch}
                  onChange={(e) => setChatSearch(e.target.value)}
                  placeholder="Search or start a chat..."
                  className="w-full h-9 pl-9 pr-3 rounded-full bg-[#F7EEF3] text-xs text-[#25131F] placeholder:text-[#8A7280] focus:outline-none focus:ring-1 focus:ring-[#F42E85]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#F5EAEF]">
              {scopedConversations.map((conv) => {
                const selected = currentConv?.id === conv.id;
                const unread = isProvider ? conv.unreadByProvider : conv.unreadByClient;
                const counterpartyName = isProvider ? conv.clientName : conv.providerName;
                const lastSentByMe = conv.lastMessageSenderId === uid;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConv(conv.id)}
                    className={`w-full px-3.5 py-3 text-left flex items-center gap-3 transition-colors ${
                      selected ? 'bg-[#FCE7EF]/55' : 'hover:bg-[#FFF8FB]'
                    }`}
                  >
                    <div className="relative shrink-0">
                      {isProvider ? (
                        <div className="w-12 h-12 rounded-full bg-[#25131F] text-white text-sm font-semibold flex items-center justify-center">
                          {conv.clientInitials}
                        </div>
                      ) : (
                        <SafeImage
                          src={conv.providerPhoto}
                          alt={conv.providerName}
                          fallbackName={conv.providerName}
                          className="w-12 h-12 rounded-full"
                        />
                      )}
                      {!conv.isBlocked && (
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
                          {counterpartyName}
                        </p>
                        <span
                          className={`text-[11px] tabular-nums shrink-0 ${
                            unread > 0 ? 'font-semibold text-[#F42E85]' : 'text-[#8A7280]'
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
                          {lastSentByMe && !conv.isBlocked && (
                            <CheckCheck className="w-3.5 h-3.5 text-[#F42E85] shrink-0" />
                          )}
                          <span className="truncate">
                            {conv.isBlocked ? 'Blocked chat' : conv.lastMessageText}
                          </span>
                        </p>
                        {unread > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#F42E85] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0">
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

          {/* Right Pane: WhatsApp-style Conversation Canvas */}
          <section
            className={`md:col-span-8 flex flex-col overflow-hidden ${
              mobileShowChat ? 'flex' : 'hidden md:flex'
            }`}
          >
            {currentConv ? (
              <>
                {/* WhatsApp-style Top Bar */}
                <div className="px-3 sm:px-4 h-15 bg-white border-b border-[#EFE0E7] flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileShowChat(false)}
                      className="md:hidden min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full text-[#25131F] hover:bg-[#FCE7EF]/60"
                      aria-label="Back to chats"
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
                        className="w-10 h-10 rounded-full overflow-hidden shrink-0 ring-1 ring-[#EFE0E7]"
                      >
                        <SafeImage
                          src={currentConv.providerPhoto}
                          alt={currentConv.providerName}
                          fallbackName={currentConv.providerName}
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
                      <p className="text-sm font-semibold text-[#25131F] truncate">
                        {isProvider ? currentConv.clientName : currentConv.providerName}
                      </p>
                      <p className="text-[11px] text-emerald-700 font-medium truncate">
                        {currentConv.isBlocked
                          ? 'Blocked'
                          : isProvider
                          ? 'online · Nairobi member'
                          : `online · ${currentConv.providerNeighborhood}`}
                      </p>
                    </button>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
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
                      className="h-9 px-2.5 rounded-full text-xs text-[#6B5362] hover:text-[#D91F55] hover:bg-rose-50 inline-flex items-center gap-1"
                      title="Report chat"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Report</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleBlockConversation(currentConv.id)}
                      className={`h-9 px-2.5 rounded-full text-xs inline-flex items-center gap-1 ${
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

                {/* WhatsApp-style Wallpaper Message Stream */}
                <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 space-y-2 bg-[#F7EEF3] bg-[radial-gradient(#E6CFD9_1px,transparent_1px)] [background-size:18px_18px]">
                  <div className="flex justify-center mb-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/90 border border-[#EFE0E7] text-[11px] text-[#6B5362] shadow-2xs">
                      <Lock className="w-3 h-3 text-[#F42E85]" />
                      Messages stay private on Cherry for your safety
                    </span>
                  </div>

                  {activeMessages.length === 0 ? (
                    <p className="text-center text-xs text-[#6B5362] py-8">
                      Send a friendly message to start chatting.
                    </p>
                  ) : (
                    activeMessages.map((msg) => {
                      const isMine = msg.senderId === uid;
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`relative max-w-[82%] sm:max-w-[70%] px-3.5 py-2 text-[13.5px] leading-snug shadow-xs ${
                              isMine
                                ? 'bg-[#FCE7EF] text-[#25131F] border border-[#F8CCE0] rounded-2xl rounded-tr-xs'
                                : 'bg-white text-[#25131F] border border-[#EFE0E7] rounded-2xl rounded-tl-xs'
                            }`}
                          >
                            {msg.bookingRef && (
                              <p className="text-[10px] font-mono font-semibold text-[#D91F55] mb-1">
                                Booking {msg.bookingRef}
                              </p>
                            )}
                            <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                            <div className="flex items-center justify-end gap-1 mt-1 -mb-0.5 select-none">
                              <span className="text-[10px] text-[#7D6976] tabular-nums">
                                {formatMessageClock(msg.timestamp)}
                              </span>
                              {isMine &&
                                (msg.read ? (
                                  <CheckCheck className="w-3.5 h-3.5 text-[#F42E85]" />
                                ) : (
                                  <Check className="w-3.5 h-3.5 text-[#8A7280]" />
                                ))}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Floating Pill Composer */}
                {currentConv.isBlocked ? (
                  <div className="p-3.5 border-t border-[#EFE0E7] bg-rose-50/80 flex items-center justify-between gap-3 text-xs">
                    <span className="text-[#D91F55] font-medium">
                      This conversation is blocked. Messages cannot be sent.
                    </span>
                    <button
                      type="button"
                      onClick={() => void toggleBlockConversation(currentConv.id)}
                      className="h-8 px-3 rounded-full bg-white border border-rose-200 text-[#D91F55] font-semibold"
                    >
                      Unblock
                    </button>
                  </div>
                ) : (
                  <div className="px-3 sm:px-4 py-2.5 bg-[#F7EEF3] border-t border-[#EFE0E7] space-y-2 shrink-0">
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      {quickReplies.map((qr) => (
                        <button
                          key={qr}
                          type="button"
                          onClick={() => setDraft(qr)}
                          className="text-[11px] px-3 py-1 rounded-full bg-white/95 border border-[#EFE0E7] text-[#6B5362] hover:border-[#F42E85] hover:text-[#25131F] whitespace-nowrap shrink-0"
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
                        placeholder="Type a message"
                        className="flex-1 h-11 px-5 rounded-full bg-white border border-[#EFE0E7] text-sm text-[#25131F] placeholder:text-[#8A7280] focus:border-[#F42E85] focus:outline-none shadow-2xs"
                      />
                      <button
                        type="submit"
                        disabled={!draft.trim()}
                        className="w-11 h-11 rounded-full bg-[#F42E85] hover:bg-[#D91F55] disabled:opacity-45 text-white flex items-center justify-center transition-colors shadow-sm shrink-0"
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
    </div>
  );
}
