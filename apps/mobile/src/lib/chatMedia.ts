import { isSupabaseConfigured, supabase } from './supabase';

export const MAX_CHAT_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_CHAT_VIDEO_BYTES = 9_500_000;

const attachmentUrlCache = new Map<string, Promise<string>>();

export interface MobileMediaAsset {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  base64?: string | null;
}

function inferMimeType(asset: MobileMediaAsset, mediaType: 'image' | 'video_note'): string {
  if (asset.mimeType && asset.mimeType.includes('/')) {
    return asset.mimeType.toLowerCase();
  }
  const source = (asset.fileName || asset.uri || '').toLowerCase();
  if (source.endsWith('.png')) return 'image/png';
  if (source.endsWith('.webp')) return 'image/webp';
  if (source.endsWith('.mov')) return 'video/quicktime';
  if (source.endsWith('.mp4') || source.endsWith('.m4v')) return 'video/mp4';
  return mediaType === 'image' ? 'image/jpeg' : 'video/mp4';
}

function extensionForMime(contentType: string, mediaType: 'image' | 'video_note'): string {
  switch (contentType) {
    case 'image/webp':
      return 'webp';
    case 'image/png':
      return 'png';
    case 'image/jpeg':
      return 'jpg';
    case 'video/quicktime':
      return 'mov';
    case 'video/mp4':
      return 'mp4';
    default:
      return mediaType === 'image' ? 'jpg' : 'mp4';
  }
}

export async function uploadMobileImageToBucket(input: {
  bucket: 'provider-photos' | 'chat-media';
  storagePath: string;
  asset: MobileMediaAsset;
  defaultMime?: string;
}): Promise<{ publicUrl?: string; storagePath: string; contentType: string }> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.');
  }
  const contentType = inferMimeType(input.asset, 'image') || input.defaultMime || 'image/jpeg';
  const response = await fetch(input.asset.uri);
  const arrayBuffer = await response.arrayBuffer();

  if (!arrayBuffer || arrayBuffer.byteLength === 0) {
    throw new Error('Selected file appears empty.');
  }

  const { error } = await supabase.storage
    .from(input.bucket)
    .upload(input.storagePath, arrayBuffer, {
      contentType,
      upsert: true,
    });

  if (error) {
    throw new Error(error.message || 'Upload failed.');
  }

  if (input.bucket === 'provider-photos') {
    const { data } = supabase.storage.from('provider-photos').getPublicUrl(input.storagePath);
    return { publicUrl: data.publicUrl, storagePath: input.storagePath, contentType };
  }

  return { storagePath: input.storagePath, contentType };
}

export async function uploadChatMediaAttachment(input: {
  conversationId: string;
  senderId: string;
  mediaId: string;
  asset: MobileMediaAsset;
  mediaType: 'image' | 'video_note';
}): Promise<{ attachmentPath: string; contentType: string }> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }

  const contentType = inferMimeType(input.asset, input.mediaType);
  const ext = extensionForMime(contentType, input.mediaType);
  const storagePath = `${input.conversationId}/${input.senderId}/${input.mediaId}.${ext}`;

  const response = await fetch(input.asset.uri);
  const arrayBuffer = await response.arrayBuffer();
  const maxBytes = input.mediaType === 'image' ? MAX_CHAT_IMAGE_BYTES : MAX_CHAT_VIDEO_BYTES;
  if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > maxBytes) {
    throw new Error(
      input.mediaType === 'image'
        ? 'Choose an image smaller than 10 MB.'
        : 'Keep videos under 9.5 MB.'
    );
  }

  const { error } = await supabase.storage.from('chat-media').upload(storagePath, arrayBuffer, {
    contentType,
    upsert: true,
  });

  if (error) {
    throw new Error(error.message || 'Could not upload media.');
  }

  return {
    attachmentPath: `sb://chat-media/${storagePath}`,
    contentType,
  };
}

export function loadChatMediaAttachmentUrl(input: {
  conversationId: string;
  messageId: string;
  attachmentPath?: string;
}): Promise<string> {
  const cacheKey = `${input.conversationId}:${input.messageId}:${input.attachmentPath || ''}`;
  const existing = attachmentUrlCache.get(cacheKey);
  if (existing) return existing;

  const loader = (async () => {
    if (!isSupabaseConfigured || !supabase || !input.attachmentPath) {
      throw new Error('Attachment unavailable.');
    }
    const storagePath = input.attachmentPath.startsWith('sb://chat-media/')
      ? input.attachmentPath.slice('sb://chat-media/'.length)
      : input.attachmentPath;
    const { data, error } = await supabase.storage
      .from('chat-media')
      .createSignedUrl(storagePath, 3600);
    if (error || !data?.signedUrl) {
      throw new Error('Could not load chat attachment.');
    }
    return data.signedUrl;
  })().catch((err) => {
    attachmentUrlCache.delete(cacheKey);
    throw err;
  });

  attachmentUrlCache.set(cacheKey, loader);
  return loader;
}
