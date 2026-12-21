import { Image, Platform } from 'react-native';
import { UPLOADS_IDB } from './keys';

// The visitor's own photos and videos (new posts, a new avatar). There is no storage server: on the
// web the file stays in the browser (IndexedDB, so it survives a reload) and is shown through an
// object URL; on a device the picked file's own URI is used.
//
// The demo database stores `demo-blob:<upload id>:<variant>` instead of a URL, since object URLs
// die with the page; every response swaps them for live object URLs (resolveBlobs).

export const UPLOAD_SCHEME = 'demo-upload:';
const BLOB_SCHEME = 'demo-blob:';
const isWeb = Platform.OS === 'web';

export const blobRef = (uploadId: string, variant: 'file' | 'poster') => `${BLOB_SCHEME}${uploadId}:${variant}`;

/** blob reference → object URL, for this page's lifetime. */
const objectUrls = new Map<string, string>();
/** Files received for uploads not yet processed: the blob (web) or the file's URI (device). */
const received = new Map<string, { blob?: Blob; uri: string }>();

// ---------- IndexedDB (web) ----------

const IDB_NAME = UPLOADS_IDB;
const IDB_STORE = 'files';

function openIdb(): Promise<IDBDatabase | null> {
  if (!isWeb || typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(IDB_STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null); // private mode and the like: uploads last until reload
  });
}

async function idbPut(key: string, blob: Blob): Promise<void> {
  const idb = await openIdb();
  if (!idb) return;
  await new Promise<void>((resolve) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  idb.close();
}

async function idbGetAll(): Promise<Map<string, Blob>> {
  const idb = await openIdb();
  const blobs = new Map<string, Blob>();
  if (!idb) return blobs;
  await new Promise<void>((resolve) => {
    const tx = idb.transaction(IDB_STORE, 'readonly');
    const cursor = tx.objectStore(IDB_STORE).openCursor();
    cursor.onsuccess = () => {
      const at = cursor.result;
      if (!at) return resolve();
      blobs.set(String(at.key), at.value as Blob);
      at.continue();
    };
    cursor.onerror = () => resolve();
  });
  idb.close();
  return blobs;
}

/** Recreates object URLs for the uploads saved in earlier visits. */
export async function restoreUploads(db: { uploads: Record<string, unknown> }): Promise<void> {
  if (!isWeb || Object.keys(db.uploads).length === 0) return;
  const blobs = await idbGetAll();
  for (const [key, blob] of blobs) objectUrls.set(key, URL.createObjectURL(blob));
}

/** Every `demo-blob:` reference in a response, as a live URL (null when the file is gone). */
export function resolveBlobs<T>(value: T): T {
  if (typeof value === 'string') return (value.startsWith(BLOB_SCHEME) ? (objectUrls.get(value) ?? null) : value) as T;
  if (Array.isArray(value)) return value.map(resolveBlobs) as T;
  if (value && typeof value === 'object') {
    const copy: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) copy[key] = resolveBlobs(entry);
    return copy as T;
  }
  return value;
}

// ---------- Receiving a file (lib/upload's PUT) ----------

interface PickedFile {
  uri: string;
  mimeType: string;
  size: number;
  file?: Blob;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The upload's PUT: keeps the file and reports progress at a believable pace (about a second for
 * a photo, up to three for a long video), since nothing really travels.
 */
export async function receiveFile(slotUrl: string, file: PickedFile, onProgress: (fraction: number) => void): Promise<void> {
  const id = slotUrl.slice(UPLOAD_SCHEME.length);
  const blob = isWeb ? (file.file ?? (await (await fetch(file.uri)).blob())) : undefined;
  const duration = Math.min(3000, 700 + file.size / 20_000);
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    await wait(duration / steps);
    onProgress(i / steps);
  }
  received.set(id, { blob, uri: file.uri });
}

export const hasReceived = (uploadId: string) => received.has(uploadId);

export interface Processed {
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  url: string;
  thumbnail_url: string | null;
  full_url: string | null;
}

/** "Processing": reads the file's size (and a video's length and first frame) and stores it. */
export async function processFile(uploadId: string, kind: 'image' | 'video'): Promise<Processed> {
  const file = received.get(uploadId);
  if (!file) throw new Error('Nothing was uploaded yet');
  received.delete(uploadId);

  if (!isWeb || !file.blob) {
    const size = kind === 'image' ? await imageSizeNative(file.uri) : { width: 1080, height: 1920 };
    return { ...size, duration_seconds: null, url: file.uri, thumbnail_url: kind === 'image' ? file.uri : null, full_url: kind === 'image' ? file.uri : null };
  }

  const fileRef = blobRef(uploadId, 'file');
  objectUrls.set(fileRef, URL.createObjectURL(file.blob));
  void idbPut(fileRef, file.blob);
  if (kind === 'image') {
    const size = await imageSize(objectUrls.get(fileRef)!);
    return { ...size, duration_seconds: null, url: fileRef, thumbnail_url: fileRef, full_url: fileRef };
  }
  const video = await videoInfo(objectUrls.get(fileRef)!);
  let poster: string | null = null;
  if (video.poster) {
    poster = blobRef(uploadId, 'poster');
    objectUrls.set(poster, URL.createObjectURL(video.poster));
    void idbPut(poster, video.poster);
  }
  return { width: video.width, height: video.height, duration_seconds: video.seconds, url: fileRef, thumbnail_url: poster, full_url: null };
}

function imageSizeNative(uri: string): Promise<{ width: number | null; height: number | null }> {
  return new Promise((resolve) => Image.getSize(uri, (width, height) => resolve({ width, height }), () => resolve({ width: null, height: null })));
}

function imageSize(url: string): Promise<{ width: number | null; height: number | null }> {
  return new Promise((resolve) => {
    const image = new window.Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => resolve({ width: null, height: null });
    image.src = url;
  });
}

/** A video's size and length, and a poster frame from its first half second. */
function videoInfo(url: string): Promise<{ width: number | null; height: number | null; seconds: number | null; poster: Blob | null }> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    let settled = false;
    const done = (poster: Blob | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        width: video.videoWidth || null,
        height: video.videoHeight || null,
        seconds: Number.isFinite(video.duration) ? Math.round(video.duration) : null,
        poster,
      });
      video.removeAttribute('src');
      video.load();
    };
    const timer = setTimeout(() => done(null), 8000);
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(0.5, (video.duration || 1) / 2);
    };
    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d')?.drawImage(video, 0, 0);
        canvas.toBlob((blob) => done(blob), 'image/jpeg', 0.85);
      } catch {
        done(null);
      }
    };
    video.onerror = () => done(null);
    video.src = url;
  });
}
