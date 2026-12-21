import { REEL_MAX_SECONDS } from '@doshomik/shared';
import { D, nowIso, persist, uuid, type UploadRow } from './db';
import { badRequest, conflict, forbidden, found } from './errors';
import type { Route } from './router';
import { hasReceived, processFile, UPLOAD_SCHEME } from './uploads';
import { meId, uploadView } from './views';

// Uploads: apps/api/src/modules/media and the media worker, without a server. The file stays on
// the visitor's device (uploads.ts); "processing" reads its size and length, then the post goes
// live or the avatar changes, as the worker would do.

const MB = 1024 * 1024;
const MIME_TYPES = { image: ['image/jpeg', 'image/png', 'image/webp'], video: ['video/mp4', 'video/quicktime', 'video/webm'] };
const KINDS_BY_PURPOSE: Record<string, ('image' | 'video')[]> = { post: ['image', 'video'], avatar: ['image'] };

const ownUpload = (id: string) => found(D.uploads[id], 'Media');
const ownView = (upload: UploadRow) => ({ ...uploadView(upload), purpose: upload.purpose, error: upload.error });
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The worker's part: a few seconds of processing, then the upload is ready (or rejected). */
async function processUpload(id: string) {
  const upload = D.uploads[id]!;
  const started = Date.now();
  try {
    const processed = await processFile(id, upload.kind);
    // Long enough to see the "processing" state, as on the real app.
    await wait(Math.max(0, 1800 - (Date.now() - started)));
    if (upload.kind === 'video' && upload.purpose === 'post' && (processed.duration_seconds ?? 0) > REEL_MAX_SECONDS) {
      Object.assign(upload, { status: 'failed', error: `Reels can be at most ${REEL_MAX_SECONDS} seconds long` });
    } else {
      Object.assign(upload, processed, { status: 'ready', error: null });
      publishWaitingPosts(upload);
    }
  } catch (error) {
    Object.assign(upload, { status: 'failed', error: error instanceof Error ? error.message : 'Processing failed' });
  }
  persist();
}

function publishWaitingPosts(upload: UploadRow) {
  if (upload.purpose === 'avatar') {
    D.me.avatar_url = upload.thumbnail_url ?? upload.url;
    D.profiles[meId()]!.avatar_url = D.me.avatar_url;
    return;
  }
  for (const post of D.posts.filter((p) => p.media_id === upload.id && p.status === 'processing' && !p.deleted)) {
    post.status = 'published';
    D.notifications.unshift({
      id: uuid(),
      type: 'post_ready',
      post_id: post.id,
      comment_id: null,
      paper_id: null,
      title: null,
      is_read: false,
      created_at: nowIso(),
      actor_id: meId(),
    });
  }
}

export const mediaRoutes: Route[] = [
  [
    'POST',
    '/media/uploads',
    ({ body }) => {
      const input = body as { kind: 'image' | 'video'; purpose: string; mime_type: string; size_bytes: number };
      const kinds = KINDS_BY_PURPOSE[input.purpose];
      if (!kinds) throw forbidden('Team content is uploaded from the admin tools', 'FORBIDDEN');
      if (!kinds.includes(input.kind)) throw badRequest(`A ${input.purpose} must be ${kinds.join(' or ')}`);
      if (!MIME_TYPES[input.kind]?.includes(input.mime_type)) {
        throw badRequest(`Allowed ${input.kind} types: ${MIME_TYPES[input.kind]?.join(', ')}`, 'UNSUPPORTED_MEDIA_TYPE');
      }
      const limit = input.kind === 'image' ? 15 * MB : 150 * MB;
      if (input.size_bytes > limit) throw badRequest(`File is larger than ${limit / MB} MB`, 'FILE_TOO_LARGE');

      const upload: UploadRow = {
        id: uuid(),
        kind: input.kind,
        purpose: input.purpose as UploadRow['purpose'],
        mime_type: input.mime_type,
        size_bytes: input.size_bytes,
        status: 'uploading',
        width: null,
        height: null,
        duration_seconds: null,
        url: null,
        thumbnail_url: null,
        full_url: null,
        error: null,
        created_at: nowIso(),
      };
      D.uploads[upload.id] = upload;
      return {
        media: { id: upload.id, status: upload.status },
        upload: {
          method: 'PUT',
          url: `${UPLOAD_SCHEME}${upload.id}`,
          headers: { 'content-type': input.mime_type },
          expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
        },
      };
    },
  ],
  [
    'POST',
    '/media/:id/complete',
    ({ params }) => {
      const upload = ownUpload(params.id!);
      if (upload.status !== 'uploading') throw conflict(`Upload is already ${upload.status}`, 'UPLOAD_NOT_PENDING');
      if (!hasReceived(upload.id)) throw conflict('Nothing was uploaded yet', 'UPLOAD_MISSING');
      upload.status = 'processing';
      void processUpload(upload.id);
      return ownView(upload);
    },
  ],
  ['GET', '/media/:id', ({ params }) => ownView(ownUpload(params.id!))],
];
