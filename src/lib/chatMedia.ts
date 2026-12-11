import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, chatMediaEndpoint, db } from './firebase';
import { isSupabaseConfigured, supabase } from './supabase';

const RAW_CHUNK_BYTES = 480 * 1024; // ~655 KB base64 (< 750 KB rule cap and < 1 MiB Firestore doc limit)
export const MAX_CHAT_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_CHAT_VIDEO_BYTES = 9_500_000; // <= 20 chunks

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_VIDEO_TYPES = new Set(['video/webm', 'video/mp4', 'video/quicktime']);

const attachmentUrlCache = new Map<string, Promise<string>>();

function normalizeMimeType(file: File): string {
  const raw = (file.type || '').split(';', 1)[0].trim().toLowerCase();
  if (raw) return raw;
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.mp4') || lowerName.endsWith('.m4v')) return 'video/mp4';
  if (lowerName.endsWith('.webm')) return 'video/webm';
  if (lowerName.endsWith('.mov')) return 'video/quicktime';
  return '';
}

function extensionForMime(contentType: string, mediaType: 'image' | 'video_note'): string {
  switch (contentType) {
    case 'image/webp':
      return 'webp';
    case 'image/png':
      return 'png';
    case 'image/jpeg':
      return 'jpg';
    case 'video/webm':
      return 'webm';
    case 'video/quicktime':
      return 'mov';
    case 'video/mp4':
      return 'mp4';
    default:
      return mediaType === 'image' ? 'jpg' : 'mp4';
  }
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const sliceSize = 0x8000;
  for (let i = 0; i < bytes.length; i += sliceSize) {
    const chunk = bytes.subarray(i, i + sliceSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToUint8(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function compressImageForChat(file: File): Promise<{ blob: Blob; contentType: string }> {
  const rawType = normalizeMimeType(file);
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    (ALLOWED_IMAGE_TYPES.has(rawType) && file.size <= 450 * 1024)
  ) {
    return {
      blob: file,
      contentType: ALLOWED_IMAGE_TYPES.has(rawType) ? rawType : 'image/jpeg',
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image.'));
      el.src = objectUrl;
    });

    const maxEdge = 1280;
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const exportCanvas = (type: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

    let outType = 'image/webp';
    let outBlob = await exportCanvas(outType, 0.82);
    if (!outBlob || !ALLOWED_IMAGE_TYPES.has(outBlob.type)) {
      outType = 'image/jpeg';
      outBlob = await exportCanvas(outType, 0.82);
    }
    if (outBlob && outBlob.size > 800 * 1024) {
      const smaller = await exportCanvas(outType, 0.65);
      if (smaller && smaller.size > 0) outBlob = smaller;
    }

    if (!outBlob || outBlob.size === 0) {
      if (ALLOWED_IMAGE_TYPES.has(rawType) && file.size <= MAX_CHAT_IMAGE_BYTES) {
        return { blob: file, contentType: rawType };
      }
      throw new Error('Could not prepare image for upload.');
    }

    return { blob: outBlob, contentType: outBlob.type || outType };
  } catch (err) {
    if (ALLOWED_IMAGE_TYPES.has(rawType) && file.size <= 4 * 1024 * 1024) {
      return { blob: file, contentType: rawType };
    }
    throw err instanceof Error ? err : new Error('Please choose a valid JPEG, PNG, or WebP photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadChatMediaAttachment(input: {
  conversationId: string;
  senderId: string;
  mediaId: string;
  file: File;
  mediaType: 'image' | 'video_note';
}): Promise<{ attachmentPath: string; contentType: string }> {
  const { conversationId, senderId, mediaId, file, mediaType } = input;
  const rawType = normalizeMimeType(file);

  let payloadBlob: Blob;
  let contentType: string;

  if (mediaType === 'image') {
    if (!rawType.startsWith('image/') && !ALLOWED_IMAGE_TYPES.has(rawType)) {
      throw new Error('Please choose a valid photo (JPEG, PNG, or WebP).');
    }
    if (file.size === 0 || file.size > MAX_CHAT_IMAGE_BYTES) {
      throw new Error('Choose an image smaller than 10 MB.');
    }
    const prepared = await compressImageForChat(file);
    payloadBlob = prepared.blob;
    contentType = prepared.contentType;
  } else {
    if (!ALLOWED_VIDEO_TYPES.has(rawType)) {
      throw new Error('Choose an MP4, WebM, or MOV video.');
    }
    if (file.size === 0 || file.size > MAX_CHAT_VIDEO_BYTES) {
      throw new Error('Keep videos under 9.5 MB so they send smoothly.');
    }
    payloadBlob = file;
    contentType = rawType;
  }

  if (isSupabaseConfigured && supabase) {
    if (payloadBlob.size === 0 || payloadBlob.size > MAX_CHAT_VIDEO_BYTES) {
      throw new Error('This media file exceeds the chat size limit (9.5 MB).');
    }
    const ext = extensionForMime(contentType, mediaType);
    const storagePath = `${conversationId}/${senderId}/${mediaId}.${ext}`;
    const { error } = await supabase.storage
      .from('chat-media')
      .upload(storagePath, payloadBlob, {
        contentType,
        upsert: true,
      });
    if (error) {
      throw new Error(error.message || 'Could not upload chat media to storage.');
    }
    return {
      attachmentPath: `sb://chat-media/${storagePath}`,
      contentType,
    };
  }

  const buffer = new Uint8Array(await payloadBlob.arrayBuffer());
  const chunkCount = Math.max(1, Math.ceil(buffer.byteLength / RAW_CHUNK_BYTES));
  if (chunkCount > 20 || buffer.byteLength === 0) {
    throw new Error('This media file exceeds the chat size limit (9.5 MB).');
  }

  const mediaRef = doc(db, 'conversations', conversationId, 'media', mediaId);
  await setDoc(mediaRef, {
    senderId,
    mediaType,
    contentType,
    chunkCount,
    byteSize: buffer.byteLength,
    createdAt: serverTimestamp(),
  });

  const BATCH_SIZE = 3;
  for (let start = 0; start < chunkCount; start += BATCH_SIZE) {
    const batch = writeBatch(db);
    const end = Math.min(chunkCount, start + BATCH_SIZE);
    for (let idx = start; idx < end; idx += 1) {
      const slice = buffer.subarray(idx * RAW_CHUNK_BYTES, (idx + 1) * RAW_CHUNK_BYTES);
      const chunkId = `chunk_${String(idx).padStart(3, '0')}`;
      batch.set(doc(db, 'conversations', conversationId, 'media', mediaId, 'chunks', chunkId), {
        senderId,
        index: idx,
        data: uint8ToBase64(slice),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }

  return {
    attachmentPath: `conversations/${conversationId}/media/${senderId}/${mediaId}`,
    contentType,
  };
}

function extractMediaId(attachmentPath?: string): string | null {
  if (!attachmentPath) return null;
  const parts = attachmentPath.split('/').filter(Boolean);
  if (parts.length === 5 && parts[0] === 'conversations' && parts[2] === 'media') {
    return parts[4] || null;
  }
  return null;
}

export function loadChatMediaAttachmentUrl(input: {
  conversationId: string;
  messageId: string;
  attachmentPath?: string;
  contentType: string;
}): Promise<string> {
  const cacheKey = `${input.conversationId}:${input.messageId}:${input.attachmentPath || ''}`;
  const existing = attachmentUrlCache.get(cacheKey);
  if (existing) return existing;

  const loader = (async () => {
    if (isSupabaseConfigured && supabase && input.attachmentPath) {
      const storagePath = input.attachmentPath.startsWith('sb://chat-media/')
        ? input.attachmentPath.slice('sb://chat-media/'.length)
        : input.attachmentPath;
      const { data, error } = await supabase.storage
        .from('chat-media')
        .createSignedUrl(storagePath, 3600);
      if (error || !data?.signedUrl) {
        throw new Error('Attachment could not be loaded.');
      }
      return data.signedUrl;
    }

    const mediaId = extractMediaId(input.attachmentPath);
    if (mediaId) {
      const mediaSnap = await getDoc(
        doc(db, 'conversations', input.conversationId, 'media', mediaId)
      );
      if (mediaSnap.exists()) {
        const mediaData = mediaSnap.data();
        const storedContentType =
          typeof mediaData.contentType === 'string' && mediaData.contentType
            ? mediaData.contentType
            : input.contentType;
        const chunksSnap = await getDocs(
          query(
            collection(db, 'conversations', input.conversationId, 'media', mediaId, 'chunks'),
            orderBy('index', 'asc')
          )
        );
        const parts: Uint8Array<ArrayBuffer>[] = [];
        chunksSnap.forEach((chunkDoc) => {
          const data = chunkDoc.data();
          if (typeof data.data === 'string' && data.data.length > 0) {
            parts.push(base64ToUint8(data.data));
          }
        });
        if (parts.length > 0) {
          const blob = new Blob(parts, { type: storedContentType });
          return URL.createObjectURL(blob);
        }
      }
    }

    const user = auth.currentUser;
    if (!user) throw new Error('Sign in to load this attachment.');
    const idToken = await user.getIdToken();
    const queryParams = new URLSearchParams({
      conversationId: input.conversationId,
      messageId: input.messageId,
    });
    const response = await fetch(`${chatMediaEndpoint}/download?${queryParams}`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const result: unknown = await response.json().catch(() => null);
    if (
      !response.ok ||
      typeof result !== 'object' ||
      result === null ||
      !('url' in result) ||
      typeof result.url !== 'string'
    ) {
      throw new Error('Attachment could not be loaded.');
    }
    return result.url;
  })().catch((err) => {
    attachmentUrlCache.delete(cacheKey);
    throw err;
  });

  attachmentUrlCache.set(cacheKey, loader);
  return loader;
}
