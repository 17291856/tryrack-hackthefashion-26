// Local-first storage. Photos never leave the device except to the try-on API.
// Full-size JPEGs live in IndexedDB so expired upload ids (24 h) can be renewed
// silently, and saved looks survive after Clothsy's 24 h result links expire.
import { get, set, del } from "idb-keyval";
import { upload, type Ref } from "./api";

export type Slot = "top" | "bottom" | "dress" | "outer";
export const SLOT_ORDER: Record<Slot, number> = { dress: 0, bottom: 1, top: 2, outer: 3 };
export const SLOT_LABEL: Record<Slot, string> = { top: "Top", bottom: "Bottom", dress: "Dress / one-piece", outer: "Outerwear" };

export interface Asset {
  key: string; // IndexedDB key of the full JPEG
  thumb: string;
  imageId?: string;
  expiresAt?: string;
}
export interface Garment extends Asset {
  title: string;
  slot: Slot;
  wears: number;
  addedAt: number;
}
export interface Look {
  id: string;
  key: string; // IndexedDB key of the result image
  thumb: string;
  garmentKeys: string[];
  titles: string[];
  totalMs: number;
  steps: { title: string; ms: number }[];
  createdAt: number;
  rating?: 1 | -1;
}

export interface Meta {
  person?: Asset;
  closet: Garment[];
  looks: Look[];
  stats: { tryons: number; ok: number; failed: number; uploads: number; reused: number; msTotal: number };
}

const META_KEY = "tryrack-meta-v1";
export const emptyMeta = (): Meta => ({
  closet: [],
  looks: [],
  stats: { tryons: 0, ok: 0, failed: 0, uploads: 0, reused: 0, msTotal: 0 },
});

export async function loadMeta(): Promise<Meta> {
  return { ...emptyMeta(), ...((await get(META_KEY)) ?? {}) };
}
export async function saveMeta(m: Meta) {
  await set(META_KEY, m);
}
export async function putBlob(key: string, blob: Blob) {
  await set("blob:" + key, blob);
}
export async function getBlob(key: string): Promise<Blob | undefined> {
  return get("blob:" + key);
}
export async function delBlob(key: string) {
  await del("blob:" + key);
}

/** Returns a usable reference, re-uploading if the id is missing or about to expire. */
export async function ensureRef(asset: Asset, stats: Meta["stats"]): Promise<Ref> {
  const fresh = asset.imageId && asset.expiresAt && Date.parse(asset.expiresAt) - Date.now() > 10 * 60_000;
  if (fresh) {
    stats.reused++;
    return { imageId: asset.imageId! };
  }
  const blob = await getBlob(asset.key);
  if (!blob) throw new Error("Photo is missing from this device. Please add it again.");
  const r = await upload(blob);
  stats.uploads++;
  asset.imageId = r.id;
  asset.expiresAt = r.expiresAt;
  return { imageId: r.id };
}

/** Download a finished result so the look outlives the 24 h result link. */
export async function fetchResult(resultUrl: string): Promise<Blob> {
  if (resultUrl.startsWith("data:")) return (await fetch(resultUrl)).blob();
  const res = await fetch(`/api/result?url=${encodeURIComponent(resultUrl)}`);
  if (!res.ok) throw new Error("Could not download the result");
  return res.blob();
}

export async function blobThumb(blob: Blob, max = 480): Promise<string> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}
