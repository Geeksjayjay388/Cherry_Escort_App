import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { loadChatMediaAttachmentUrl } from '../lib/chatMedia';

interface ChatAttachmentProps {
  conversationId: string;
  messageId: string;
  attachmentPath?: string;
  contentType: string;
  isMine: boolean;
}

export function ChatAttachment({
  conversationId,
  messageId,
  attachmentPath,
  contentType,
  isMine,
}: ChatAttachmentProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setUrl(null);
    setError(false);

    void loadChatMediaAttachmentUrl({
      conversationId,
      messageId,
      attachmentPath,
      contentType,
    })
      .then((resolvedUrl) => {
        if (active) setUrl(resolvedUrl);
      })
      .catch((loadError) => {
        console.error('Could not load private chat media.', loadError);
        if (active) setError(true);
      });

    return () => {
      active = false;
    };
  }, [conversationId, messageId, attachmentPath, contentType]);

  if (error) {
    return (
      <p className={`text-xs ${isMine ? 'text-white/80' : 'text-[#8A7280]'}`}>
        This attachment could not be loaded.
      </p>
    );
  }

  if (!url) {
    return (
      <div
        className={`w-52 h-36 rounded-xl animate-pulse ${
          isMine ? 'bg-white/15' : 'bg-[#F3E9EE]'
        }`}
        aria-label="Loading attachment"
      />
    );
  }

  return contentType.startsWith('video/') ? (
    <video
      src={url}
      controls
      playsInline
      preload="metadata"
      className="w-full max-w-[260px] sm:max-w-[300px] max-h-72 rounded-xl bg-black/90"
      aria-label="Video attachment"
    />
  ) : (
    <>
      <button
        type="button"
        onClick={() => setLightboxOpen(true)}
        className="block rounded-xl overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        aria-label="Open photo preview"
      >
        <img
          src={url}
          alt="Image attachment"
          className="w-full max-w-[250px] sm:max-w-[290px] max-h-72 rounded-xl object-cover"
        />
      </button>

      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Photo preview"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
            aria-label="Close photo preview"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={url}
            alt="Full size image attachment"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88dvh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </>
  );
}
