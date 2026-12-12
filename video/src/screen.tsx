// "Screen recording" engine: plays back real app captures (taken with ego-browser) with
// camera moves, an animated cursor, click ripples and highlight call-outs.
import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import manifest from "./rec-manifest.json";

export const FONT = 'Inter, "Segoe UI", system-ui, -apple-system, sans-serif';
export const MONO = '"Cascadia Code", Consolas, monospace';

// Capture space: CSS px of the recorded viewport (images are 2x).
export const CW = 1440;
export const CH = 810; // one viewport; shots sit at their scroll offset `sy` in page space
export const PAGE_H = 1411;
// The bottom 90px of the frame is kept for subtitles: framing uses the top VH px.
const VH = 990;
const CY0 = VH / 2;
const S0 = 1920 / CW; // zoom 1 = capture width fills the frame

type Pt = { x: number; y: number };
const CURSORS: Record<string, Pt | null> = Object.fromEntries(
  (manifest as { name: string; cursor: Pt | null; sy: number }[]).map((m) => [m.name, m.cursor]),
);
export const SY: Record<string, number> = Object.fromEntries(
  (manifest as { name: string; sy: number }[]).map((m) => [m.name, m.sy]),
);
/** Where the click that produced `shot` happened (on the previous frame). */
export const clickOf = (shot: string): Pt => {
  const c = CURSORS[shot];
  if (!c) throw new Error(`no cursor for ${shot}`);
  return c;
};

export type Rect = [number, number, number, number]; // x0,y0,x1,y1 in capture px
export type Cam = { cx: number; cy: number; z: number };

export const fit = (r: Rect, pad = 1.12, maxZ = 2.4): Cam => {
  const w = r[2] - r[0];
  const h = r[3] - r[1];
  const z = Math.max(1, Math.min(maxZ, 1920 / (w * S0 * pad), VH / (h * S0 * pad)));
  return clampCam({ cx: (r[0] + r[2]) / 2, cy: (r[1] + r[3]) / 2, z });
};
export const FULL: Cam = { cx: CW / 2, cy: 0, z: 1 };
export const at = (sy: number): Cam => ({ cx: CW / 2, cy: sy + CH / 2, z: 1 });

const clampCam = (c: Cam): Cam => {
  const hw = 960 / (S0 * c.z);
  const up = CY0 / (S0 * c.z);
  const down = (1080 - CY0) / (S0 * c.z);
  return {
    z: c.z,
    cx: Math.min(Math.max(c.cx, hw), CW - hw),
    cy: Math.max(Math.min(c.cy, PAGE_H - down), up),
  };
};

const ease = Easing.bezier(0.65, 0, 0.35, 1);

/** Keyframes: camera holds each key from its frame until the next key's `move` window. */
export type CamKey = { f: number; cam: Cam; dur?: number };
const camAt = (keys: CamKey[], frame: number): Cam => {
  let cur = clampCam(keys[0].cam);
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    const d = k.dur ?? 24;
    if (frame < k.f) break;
    const next = clampCam(k.cam);
    const t = ease(Math.min(1, (frame - k.f) / d));
    cur = {
      cx: cur.cx + (next.cx - cur.cx) * t,
      cy: cur.cy + (next.cy - cur.cy) * t,
      z: Math.exp(Math.log(cur.z) + (Math.log(next.z) - Math.log(cur.z)) * t),
    };
    if (t < 1) break;
  }
  return cur;
};

const toScreen = (p: Pt, c: Cam): Pt => ({
  x: (p.x - c.cx) * S0 * c.z + 960,
  y: (p.y - c.cy) * S0 * c.z + CY0,
});

export type ShotKey = { f: number; src: string; fade?: number };
export type CursorKey = { f: number; p: Pt; dur?: number; click?: boolean };
export type Callout = { from: number; to: number; rect: Rect; label?: string; color?: string; spot?: boolean; labelBelow?: boolean };

const Cursor: React.FC<{ keys: CursorKey[]; cam: Cam; frame: number }> = ({ keys, cam, frame }) => {
  if (!keys.length || frame < keys[0].f) return null;
  let p = keys[0].p;
  let lastClick = -999;
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    const d = k.dur ?? 18;
    if (frame < k.f - d) break;
    const t = ease(Math.min(1, (frame - (k.f - d)) / d));
    p = { x: p.x + (k.p.x - p.x) * t, y: p.y + (k.p.y - p.y) * t };
    if (k.click && frame >= k.f) lastClick = k.f;
    if (t < 1) break;
  }
  if (keys[0].click && frame >= keys[0].f) lastClick = Math.max(lastClick, keys[0].f);
  const s = toScreen(p, cam);
  const since = frame - lastClick;
  const press = since >= 0 && since < 8 ? 1 - 0.18 * Math.sin((since / 8) * Math.PI) : 1;
  const fadeIn = interpolate(frame, [keys[0].f, keys[0].f + 8], [0, 1], { extrapolateRight: "clamp" });
  return (
    <>
      {since >= 0 && since < 22 && (
        <div
          style={{
            position: "absolute",
            left: s.x,
            top: s.y,
            width: 0,
            height: 0,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: -(10 + since * 3),
              top: -(10 + since * 3),
              width: 2 * (10 + since * 3),
              height: 2 * (10 + since * 3),
              borderRadius: "50%",
              border: "5px solid rgba(180,83,9,0.85)",
              opacity: 1 - since / 22,
            }}
          />
        </div>
      )}
      <svg
        width={46}
        height={46}
        viewBox="0 0 24 24"
        style={{
          position: "absolute",
          left: s.x - 7,
          top: s.y - 4,
          transform: `scale(${press})`,
          transformOrigin: "7px 4px",
          opacity: fadeIn,
          filter: "drop-shadow(0 3px 6px rgba(0,0,0,0.35))",
        }}
      >
        <path d="M5 2 L5 20 L9.6 15.6 L12.6 22.2 L15.6 20.9 L12.7 14.4 L19 14.4 Z" fill="#0f172a" stroke="#ffffff" strokeWidth={1.6} strokeLinejoin="round" />
      </svg>
    </>
  );
};

const CalloutBox: React.FC<{ c: Callout; cam: Cam; frame: number }> = ({ c, cam, frame }) => {
  if (frame < c.from || frame > c.to) return null;
  const a = toScreen({ x: c.rect[0], y: c.rect[1] }, cam);
  const b = toScreen({ x: c.rect[2], y: c.rect[3] }, cam);
  const op = Math.min(
    interpolate(frame, [c.from, c.from + 8], [0, 1], { extrapolateRight: "clamp" }),
    interpolate(frame, [c.to - 8, c.to], [1, 0], { extrapolateLeft: "clamp" }),
  );
  const grow = interpolate(frame, [c.from, c.from + 10], [10, 0], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const color = c.color ?? "#b45309";
  const pad = 10;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: op }}>
      <div
        style={{
          position: "absolute",
          left: a.x - pad - grow,
          top: a.y - pad - grow,
          width: b.x - a.x + 2 * (pad + grow),
          height: b.y - a.y + 2 * (pad + grow),
          border: `5px solid ${color}`,
          borderRadius: 18,
          boxShadow: c.spot === false ? `0 0 24px ${color}66` : `0 0 0 4000px rgba(15,23,42,0.42), 0 0 28px ${color}88`,
        }}
      />
      {c.label && (
        <div
          style={{
            position: "absolute",
            left: Math.min(Math.max(24, a.x - pad), 1896 - c.label.length * 19 - 36),
            top: c.labelBelow || a.y - pad - 64 < 90 ? b.y + pad + 14 : a.y - pad - 64,
            backgroundColor: color,
            color: "white",
            fontFamily: FONT,
            fontWeight: 800,
            fontSize: 32,
            padding: "8px 18px",
            borderRadius: 12,
            whiteSpace: "nowrap",
            boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
          }}
        >
          {c.label}
        </div>
      )}
    </div>
  );
};

export const Screen: React.FC<{
  shots: ShotKey[];
  cam: CamKey[];
  cursor?: CursorKey[];
  callouts?: Callout[];
}> = ({ shots, cam, cursor = [], callouts = [] }) => {
  const frame = useCurrentFrame();
  const c = camAt(cam, frame);
  const visible = shots.filter((s) => s.f <= frame);
  const cur = visible[visible.length - 1] ?? shots[0];
  const prev = visible[visible.length - 2];
  const fadeLen = cur.fade ?? 6;
  const curOp = prev ? interpolate(frame, [cur.f, cur.f + fadeLen], [0, 1], { extrapolateRight: "clamp" }) : 1;
  const imgStyle = (op: number, sy: number): React.CSSProperties => ({
    position: "absolute",
    left: 0,
    top: sy,
    width: CW,
    height: CH,
    opacity: op,
  });
  return (
    <AbsoluteFill style={{ backgroundColor: "#f5f1ea", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: CW,
          height: PAGE_H,
          transformOrigin: "0 0",
          transform: `translate(${960 - c.cx * S0 * c.z}px, ${CY0 - c.cy * S0 * c.z}px) scale(${S0 * c.z})`,
        }}
      >
        {prev && curOp < 1 && <Img src={staticFile(`rec/${prev.src}.jpg`)} style={imgStyle(1, SY[prev.src] ?? 0)} />}
        <Img src={staticFile(`rec/${cur.src}.jpg`)} style={imgStyle(curOp, SY[cur.src] ?? 0)} />
      </div>
      {callouts.map((co, i) => (
        <CalloutBox key={i} c={co} cam={c} frame={frame} />
      ))}
      <Cursor keys={cursor} cam={c} frame={frame} />
    </AbsoluteFill>
  );
};

/** Preload every capture so cuts never flash. */
export const ALL_SHOTS = (manifest as { name: string }[]).map((m) => m.name);
