import { randomUUID } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import type { DocumentData } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { logger } from 'firebase-functions';
import { onRequest } from 'firebase-functions/v2/https';

const app = initializeApp({ storageBucket: 'utility-broker-vg33w.firebasestorage.app' });
const database = getFirestore(app, 'ai-studio-cherrypremiumcom-3df08125-8189-4419-a9b5-e8b0b74f4e04');
const auth = getAuth(app);
const bucket = getStorage(app).bucket();

const imageContentTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const videoContentTypes = new Set(['video/webm', 'video/mp4']);
const maxImageBytes = 10 * 1024 * 1024;
const maxVideoBytes = 25 * 1024 * 1024;
const maxUploadsPerHour = 20;
const maxBytesPerHour = 200 * 1024 * 1024;

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

function isValidId(value: string): boolean {
  return /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

function getQueryString(url: URL, key: string): string {
  const value = url.searchParams.get(key);
  if (typeof value !== 'string' || value.length === 0) {
    throw new HttpError(400, `Missing ${key}.`);
  }
  return value;
}

async function requireVerifiedUser(authorization: string | undefined): Promise<DecodedIdToken> {
  const tokenMatch = authorization?.match(/^Bearer (.+)$/i);
  if (!tokenMatch) throw new HttpError(401, 'Sign in to use chat media.');

  let decoded: DecodedIdToken;
  try {
    decoded = await auth.verifyIdToken(tokenMatch[1], true);
  } catch (error) {
    logger.warn('Chat media request used an invalid or revoked token.', error);
    throw new HttpError(401, 'Your session has expired. Sign in again.');
  }
  if (decoded.email_verified !== true) {
    throw new HttpError(403, 'Verify your email before sharing chat media.');
  }
  return decoded;
}

async function requireConversation(
  conversationId: string,
  uid: string,
  allowBlocked = false
): Promise<DocumentData> {
  if (!isValidId(conversationId)) throw new HttpError(400, 'Invalid conversation.');
  const snapshot = await database.doc(`conversations/${conversationId}`).get();
  if (!snapshot.exists) throw new HttpError(404, 'Conversation not found.');

  const conversation = snapshot.data();
  if (
    !conversation ||
    (conversation.clientId !== uid && conversation.providerOwnerUid !== uid)
  ) {
    throw new HttpError(403, 'You are not a participant in this conversation.');
  }
  if (!allowBlocked && conversation.isBlocked === true) {
    throw new HttpError(403, 'This conversation is blocked.');
  }
  return conversation;
}

function normalizeContentType(value: string): string {
  return value.split(';', 1)[0].trim().toLowerCase();
}

function isExpectedFileSignature(bytes: Buffer, contentType: string): boolean {
  if (contentType === 'image/jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (contentType === 'image/png') {
    return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (contentType === 'image/webp') {
    return bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  }
  if (contentType === 'video/webm') {
    return bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  }
  if (contentType === 'video/mp4') {
    return bytes.length >= 12 && bytes.toString('ascii', 4, 8) === 'ftyp';
  }
  return false;
}

async function applyUploadLimit(uid: string, byteCount: number): Promise<void> {
  const now = Date.now();
  const windowStart = Math.floor(now / 3_600_000) * 3_600_000;
  const limitRef = database.doc(`chatMediaRateLimits/${uid}`);
  await database.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(limitRef);
    const data = snapshot.data();
    const sameWindow = data?.windowStart?.toMillis?.() === windowStart;
    const uploadCount = sameWindow ? Number(data?.uploadCount || 0) : 0;
    const uploadedBytes = sameWindow ? Number(data?.uploadedBytes || 0) : 0;

    if (uploadCount >= maxUploadsPerHour || uploadedBytes + byteCount > maxBytesPerHour) {
      throw new HttpError(429, 'Chat media sharing is temporarily rate-limited. Try again later.');
    }

    transaction.set(limitRef, {
      windowStart: new Date(windowStart),
      uploadCount: uploadCount + 1,
      uploadedBytes: uploadedBytes + byteCount,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}

function assertUploadPath(path: string, conversationId: string, uid: string): void {
  const prefix = `conversations/${conversationId}/media/${uid}/`;
  if (!path.startsWith(prefix) || !isValidId(path.slice(prefix.length))) {
    throw new HttpError(400, 'Invalid media path.');
  }
}

export const chatMedia = onRequest(
  {
    region: 'us-central1',
    memory: '512MiB',
    timeoutSeconds: 60,
    concurrency: 5,
    maxInstances: 10,
    cors: true,
  },
  async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const requestUrl = new URL(req.url, 'https://chat-media.local');
      const user = await requireVerifiedUser(req.header('authorization'));

      if (req.method === 'POST' && req.path === '/upload') {
        const conversationId = getQueryString(requestUrl, 'conversationId');
        const mediaType = getQueryString(requestUrl, 'mediaType');
        const conversation = await requireConversation(conversationId, user.uid);
        const contentType = normalizeContentType(req.header('content-type') || '');
        const bytes = req.rawBody;
        const isImage = mediaType === 'image' && imageContentTypes.has(contentType);
        const isVideo = mediaType === 'video_note' && videoContentTypes.has(contentType);
        const maxBytes = isImage ? maxImageBytes : isVideo ? maxVideoBytes : 0;

        if (maxBytes === 0 || bytes.length === 0 || bytes.length > maxBytes) {
          throw new HttpError(400, 'Unsupported or oversized chat media.');
        }
        if (!isExpectedFileSignature(bytes, contentType)) {
          throw new HttpError(400, 'The selected file does not match its media type.');
        }
        if (conversation.isBlocked === true) {
          throw new HttpError(403, 'This conversation is blocked.');
        }

        await applyUploadLimit(user.uid, bytes.length);
        const objectPath = `conversations/${conversationId}/media/${user.uid}/${randomUUID()}`;
        await bucket.file(objectPath).save(bytes, {
          resumable: false,
          metadata: {
            contentType,
            cacheControl: 'private, no-store, max-age=0',
          },
        });
        res.status(201).json({ path: objectPath, contentType });
        return;
      }

      if (req.method === 'DELETE' && req.path === '/upload') {
        const conversationId = getQueryString(requestUrl, 'conversationId');
        const objectPath = getQueryString(requestUrl, 'path');
        await requireConversation(conversationId, user.uid, true);
        assertUploadPath(objectPath, conversationId, user.uid);
        await bucket.file(objectPath).delete({ ignoreNotFound: true });
        res.status(204).end();
        return;
      }

      if (req.method === 'GET' && req.path === '/download') {
        const conversationId = getQueryString(requestUrl, 'conversationId');
        const messageId = getQueryString(requestUrl, 'messageId');
        if (!isValidId(messageId)) throw new HttpError(400, 'Invalid message.');
        await requireConversation(conversationId, user.uid, true);

        const messageSnapshot = await database
          .doc(`conversations/${conversationId}/messages/${messageId}`)
          .get();
        if (!messageSnapshot.exists) throw new HttpError(404, 'Attachment not found.');
        const message = messageSnapshot.data();
        const objectPath = message?.attachmentPath;
        if (
          typeof objectPath !== 'string' ||
          typeof message?.senderId !== 'string' ||
          !isValidId(message.senderId) ||
          !objectPath.startsWith(`conversations/${conversationId}/media/${message.senderId}/`) ||
          !isValidId(objectPath.split('/').at(-1) || '')
        ) {
          throw new HttpError(404, 'Attachment not found.');
        }

        const mediaFile = bucket.file(objectPath);
        const [exists] = await mediaFile.exists();
        if (!exists) throw new HttpError(404, 'Attachment not found.');
        const [metadata] = await mediaFile.getMetadata();
        const contentType = normalizeContentType(metadata.contentType || '');
        const storedContentType = normalizeContentType(
          typeof message.attachmentContentType === 'string' ? message.attachmentContentType : ''
        );
        const messageIsImage = message.messageType === 'image' && imageContentTypes.has(contentType);
        const messageIsVideo = message.messageType === 'video_note' && videoContentTypes.has(contentType);
        if ((!messageIsImage && !messageIsVideo) || storedContentType !== contentType) {
          throw new HttpError(404, 'Attachment not found.');
        }

        const [url] = await mediaFile.getSignedUrl({
          action: 'read',
          expires: Date.now() + 2 * 60_000,
          responseDisposition: 'inline',
        });
        res.status(200).json({ url, contentType });
        return;
      }

      res.status(404).json({ error: 'Chat media endpoint not found.' });
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      logger.error('Chat media request failed.', error);
      res.status(500).json({ error: 'Chat media could not be processed. Please try again.' });
    }
  }
);
