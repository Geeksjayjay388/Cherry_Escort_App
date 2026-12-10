import React, { useEffect, useState } from 'react';
import { auth, chatMediaEndpoint } from '../lib/firebase';

interface ChatAttachmentProps {
  conversationId: string;
  messageId: string;
  contentType: string;
  isMine: boolean;
}

export function ChatAttachment({
  conversationId,
  messageId,
  contentType,
  isMine,
}: ChatAttachmentProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setUrl(null);
    setError(false);

    void (async () => {
      try {
        const user = auth.currentUser;
        if (!user) throw new Error('Sign in to load this attachment.');
        const idToken = await user.getIdToken();
        const query = new URLSearchParams({ conversationId, messageId });
        const response = await fetch(`${chatMediaEndpoint}/download?${query}`, {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        const result: unknown = await response.json();
        if (
          !response.ok ||
          typeof result !== 'object' ||
          result === null ||
          !('url' in result) ||
          typeof result.url !== 'string'
        ) {
          const errorMessage =
            typeof result === 'object' &&
            result !== null &&
            'error' in result &&
            typeof result.error === 'string'
              ? result.error
              : 'Attachment could not be loaded.';
          throw new Error(errorMessage);
        }
        if (active) setUrl(result.url);
      } catch (loadError) {
        console.error('Could not load private chat media.', loadError);
        if (active) setError(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [conversationId, messageId]);

  if (error) {
    return (
      <p className={`text-xs ${isMine ? 'text-[#6B5362]' : 'text-[#8A7280]'}`}>
        This attachment could not be loaded.
      </p>
    );
  }

  if (!url) {
    return <div className="w-48 h-32 rounded-xl bg-[#F7EEF3] animate-pulse" aria-label="Loading attachment" />;
  }

  return contentType.startsWith('video/') ? (
    <video
      src={url}
      controls
      playsInline
      preload="metadata"
      className="max-w-full max-h-80 rounded-xl"
      aria-label="Video note"
    />
  ) : (
    <a href={url} target="_blank" rel="noreferrer" className="block">
      <img
        src={url}
        alt="Image attachment"
        className="max-w-full max-h-80 rounded-xl object-contain"
      />
    </a>
  );
}
