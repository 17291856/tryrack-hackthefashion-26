import React from "react";
import { AbsoluteFill, Easing, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT, MONO, Screen, at, clickOf, fit, type Rect } from "./screen";

/** voice time (s) -> scene frame. Narration starts VD frames into each scene. */
export const VD = 10;
const v = (t: number) => Math.round(VD + t * 30);

export const SERIF = 'Georgia, "Times New Roman", serif';
const C = {
  ink: "#1c1917",
  paper: "#f5f1ea",
  amber: "#b45309",
  amberL: "#f59e0b",
  green: "#047857",
  greenL: "#34d399",
  rose: "#be123c",
  roseL: "#fb7185",
  stone: "#a8a29e",
};

const Warm: React.FC = () => (
  <AbsoluteFill
    style={{
      backgroundColor: C.ink,
      backgroundImage: "radial-gradient(rgba(214,211,209,0.10) 1.6px, transparent 1.6px)",
      backgroundSize: "32px 32px",
    }}
  />
);

export const Chapter: React.FC<{ n: string; title: string }> = ({ n, title }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 4, fps, config: { damping: 20 } });
  return (
    <div
      style={{
        position: "absolute",
        left: 36,
        top: 30,
        display: "flex",
        alignItems: "center",
        gap: 14,
        backgroundColor: "rgba(28,25,23,0.92)",
        color: "white",
        borderRadius: 14,
        padding: "12px 22px 12px 14px",
        fontFamily: FONT,
        fontSize: 28,
        fontWeight: 700,
        boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
        transform: `translateX(${(1 - s) * -40}px)`,
        opacity: s,
      }}
    >
      <span style={{ backgroundColor: C.amber, borderRadius: 9, padding: "2px 12px", fontFamily: MONO }}>{n}</span>
      {title}
    </div>
  );
};

const Tag: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div
    style={{
      position: "absolute",
      right: 36,
      top: 34,
      backgroundColor: "rgba(28,25,23,0.82)",
      color: "#e7e5e4",
      fontFamily: FONT,
      fontSize: 22,
      fontWeight: 600,
      borderRadius: 10,
      padding: "8px 16px",
      ...style,
    }}
  >
    {children}
  </div>
);

const SAMPLES = ["blue-denim-jeans", "sage-knit-sweater", "striped-oxford-shirt", "tan-suede-jacket"];

/* ---------------- 1. Hook ---------------- */
export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (f: number) => spring({ frame: frame - f, fps, config: { damping: 18 } });
  const l1 = sp(v(0.1));
  const l2 = sp(v(3.2));
  const l3 = sp(v(6.1));
  const dim = interpolate(frame, [v(1.2), v(2.6)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const tiles = Array.from({ length: 10 }, (_, i) => SAMPLES[i % 4]);
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      <Warm />
      <div style={{ position: "absolute", left: 120, top: 200, width: 980 }}>
        <div style={{ opacity: l1, transform: `translateY(${(1 - l1) * 30}px)`, fontFamily: SERIF, fontSize: 80, color: "#fafaf9", lineHeight: 1.08 }}>
          You wear about <span style={{ color: C.amberL }}>20%</span> of your closet.
        </div>
        <div style={{ opacity: l2, transform: `translateY(${(1 - l2) * 30}px)`, marginTop: 56, display: "flex", flexDirection: "column", gap: 18 }}>
          {["Most try-on demos swap a single shirt", "…and burn credits on blurry photos"].map((t, i) => {
            const s = sp(v(3.2 + i * 2.9));
            return (
              <div key={t} style={{ opacity: s, display: "flex", alignItems: "center", gap: 18, fontSize: 44, fontWeight: 600, color: "#d6d3d1" }}>
                <span style={{ color: C.roseL, fontSize: 46, fontWeight: 900 }}>✕</span>
                {t}
              </div>
            );
          })}
        </div>
      </div>
      {/* closet wall: 2 of 10 pieces stay lit */}
      <div style={{ position: "absolute", right: 110, top: 150, width: 640, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
        {tiles.slice(0, 8).map((s, i) => {
          const lit = i === 1 || i === 6;
          const a = sp(4 + i * 3);
          return (
            <div
              key={i}
              style={{
                aspectRatio: "3 / 4",
                borderRadius: 12,
                overflow: "hidden",
                border: `3px solid ${lit && dim > 0.5 ? C.amberL : "rgba(255,255,255,0.08)"}`,
                opacity: a * (lit ? 1 : 1 - 0.72 * dim),
                filter: lit ? "none" : `grayscale(${dim})`,
                transform: `scale(${0.92 + 0.08 * a})`,
              }}
            >
              <Img src={staticFile(`samples/${s}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", right: 110, top: 820, width: 640, textAlign: "center", fontSize: 26, color: C.stone, opacity: dim }}>
        the rest just hangs there
      </div>
      <div
        style={{
          position: "absolute",
          left: 120,
          top: 760,
          opacity: l3,
          transform: `translateY(${(1 - l3) * 24}px)`,
          display: "flex",
          alignItems: "center",
          gap: 24,
        }}
      >
        <div style={{ backgroundColor: C.paper, color: C.ink, borderRadius: 14, padding: "8px 26px", fontFamily: SERIF, fontSize: 60 }}>TryRack</div>
        <div style={{ fontSize: 40, fontWeight: 600, color: "#fcd34d" }}>see your closet on you.</div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- 2. Sample closet + photo pre-check ---------------- */
const LOAD: Rect = [986, 99, 1121, 124];
const CLOSET: Rect = [160, 90, 1280, 690];
const PREP: Rect = [168, 200, 492, 805];
const CHECKS: Rect = [180, 524, 486, 666];
const CONSENT: Rect = [178, 700, 486, 748];
const GARMENT: Rect = [520, 222, 1272, 452];
const GCHECKS: Rect = [676, 268, 1124, 402];

export const PrecheckScene: React.FC = () => {
  const cut1 = v(6.3); // photo panel
  const cut2 = v(11.6); // garment check
  const cut3 = v(15.1); // consent
  return (
    <AbsoluteFill>
      <Sequence durationInFrames={cut1}>
        <Screen
          shots={[
            { f: 0, src: "a01" },
            { f: v(1.1), src: "a03", fade: 8 },
          ]}
          cam={[
            { f: 0, cam: fit([700, 20, 1300, 300]) },
            { f: v(1.5), cam: fit(CLOSET), dur: 30 },
          ]}
          cursor={[
            { f: 0, p: { x: 900, y: 240 } },
            { f: v(1.0), p: clickOf("a03"), dur: 20, click: true },
            { f: v(2.6), p: { x: 1240, y: 560 }, dur: 24 },
          ]}
          callouts={[
            { from: v(0.1), to: v(1.4), rect: LOAD, label: "One click", spot: false },
            { from: v(2.8), to: cut1, rect: [520, 222, 1119, 451], label: "AI-generated studio samples" },
          ]}
        />
      </Sequence>
      <Sequence from={cut1} durationInFrames={cut2 - cut1}>
        <Screen
          shots={[{ f: 0, src: "a04" }]}
          cam={[
            { f: 0, cam: fit(PREP, 1.08) },
          ]}
          callouts={[{ from: v(0.2), to: cut2 - cut1, rect: CHECKS, label: "Checked in-browser · 0 credits", color: C.green }]}
        />
      </Sequence>
      <Sequence from={cut2} durationInFrames={cut3 - cut2}>
        <Screen
          shots={[{ f: 0, src: "a07" }]}
          cam={[{ f: 0, cam: fit(GARMENT, 1.1) }]}
          callouts={[{ from: 4, to: cut3 - cut2, rect: GCHECKS, label: "Garments too: background, contrast…", color: C.green }]}
        />
      </Sequence>
      <Sequence from={cut3}>
        <Screen
          shots={[
            { f: 0, src: "a04" },
            { f: 26, src: "a05", fade: 3 },
          ]}
          cam={[{ f: 0, cam: fit(PREP, 1.08) }]}
          cursor={[
            { f: 0, p: { x: 420, y: 600 } },
            { f: 26, p: clickOf("a05"), dur: 18, click: true },
          ]}
          callouts={[{ from: 30, to: 999, rect: CONSENT, label: "Adult + consent required" }]}
        />
      </Sequence>
      <Chapter n="1" title="Photo pre-check before any credit" />
    </AbsoluteFill>
  );
};

/* ---------------- 3. Layered outfit ---------------- */
const ORDER: Rect = [538, 600, 812, 622];
const TRYBTN: Rect = [540, 639, 722, 679];

export const OutfitScene: React.FC = () => (
  <AbsoluteFill>
    <Screen
      shots={[
        { f: 0, src: "b01" },
        { f: v(4.0), src: "b02", fade: 3 },
        { f: v(5.2), src: "b03", fade: 3 },
        { f: v(6.4), src: "b04", fade: 3 },
        { f: v(8.6), src: "b05", fade: 3 },
      ]}
      cam={[
        { f: 0, cam: fit([160, 90, 1280, 700]) },
        { f: v(2.6), cam: fit([505, 160, 1285, 700]), dur: 30 },
      ]}
      cursor={[
        { f: 0, p: { x: 1180, y: 520 } },
        { f: v(4.0), p: clickOf("b02"), dur: 20, click: true },
        { f: v(5.2), p: clickOf("b03"), dur: 16, click: true },
        { f: v(6.4), p: clickOf("b04"), dur: 18, click: true },
        { f: v(8.6), p: clickOf("b05"), dur: 22 },
      ]}
      callouts={[
        { from: v(4.1), to: v(4.9), rect: [520, 222, 661, 451], label: "1 · Bottom", spot: false },
        { from: v(5.3), to: v(6.1), rect: [673, 222, 814, 451], label: "2 · Top", spot: false },
        { from: v(6.5), to: v(7.4), rect: [978, 222, 1119, 451], label: "3 · Outerwear", spot: false },
        { from: v(7.5), to: v(8.6), rect: ORDER, label: "Inside out: Bottom → Top → Outerwear", labelBelow: true },
        { from: v(8.8), to: 999, rect: TRYBTN, label: "Each layer renders on the last result", labelBelow: true },
      ]}
    />
    <Chapter n="2" title="Layered full outfit" />
  </AbsoluteFill>
);

/* ---------------- 4. The real 3-layer run ---------------- */
const LAYERS = [
  { img: "blue-denim-jeans", name: "Indigo jeans", s: 15.6 },
  { img: "sage-knit-sweater", name: "Sage knit sweater", s: 18.0 },
  { img: "tan-suede-jacket", name: "Tan suede jacket", s: 24.4 },
];

export const RunScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (f: number) => spring({ frame: frame - f, fps, config: { damping: 18 } });
  const starts = [v(1.9), v(3.0), v(4.0)];
  const total = interpolate(frame, [v(5.6), v(6.6)], [0, 60.7], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const tot = sp(v(5.6));
  const ok = sp(v(9.3));
  const res = sp(v(6.6));
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      <Warm />
      <div style={{ position: "absolute", left: 110, top: 96, color: "#e7e5e4", fontSize: 30, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", opacity: sp(2) }}>
        Live run · Clothsy AI try-on API · Dec 12, 2026
      </div>
      <div style={{ position: "absolute", left: 110, top: 170, display: "flex", alignItems: "flex-start", gap: 26 }}>
        <div style={{ textAlign: "center", opacity: sp(6) }}>
          <div style={{ width: 210, height: 280, borderRadius: 16, overflow: "hidden", border: "3px solid #57534e" }}>
            <Img src={staticFile("real/person.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
          <div style={{ color: C.stone, fontSize: 24, marginTop: 12, fontWeight: 600 }}>Your photo</div>
        </div>
        {LAYERS.map((l, i) => {
          const a = sp(starts[i]);
          const w = interpolate(frame, [starts[i], starts[i] + 26], [0, l.s / 24.4], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <React.Fragment key={l.img}>
              <div style={{ color: C.amberL, fontSize: 54, fontWeight: 900, marginTop: 100, opacity: a }}>+</div>
              <div style={{ opacity: a, transform: `translateY(${(1 - a) * 24}px)`, width: 210 }}>
                <div style={{ width: 210, height: 280, borderRadius: 16, overflow: "hidden", border: `3px solid ${C.amberL}`, position: "relative" }}>
                  <Img src={staticFile(`samples/${l.img}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  <div style={{ position: "absolute", left: 10, top: 10, backgroundColor: C.amber, color: "white", fontSize: 20, fontWeight: 800, borderRadius: 8, padding: "2px 10px" }}>Layer {i + 1}</div>
                </div>
                <div style={{ color: "#e7e5e4", fontSize: 24, marginTop: 12, fontWeight: 600 }}>{l.name}</div>
                <div style={{ marginTop: 10, height: 12, borderRadius: 6, backgroundColor: "#44403c", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${w * 100}%`, backgroundColor: C.amberL }} />
                </div>
                <div style={{ color: "#fcd34d", fontFamily: MONO, fontSize: 38, fontWeight: 700, marginTop: 8 }}>{l.s.toFixed(1)}s</div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
      {/* totals */}
      <div style={{ position: "absolute", left: 110, top: 640, opacity: tot, transform: `translateY(${(1 - tot) * 20}px)` }}>
        <div style={{ color: C.stone, fontSize: 28, fontWeight: 600 }}>15.6 s + 18.0 s + 24.4 s</div>
        <div style={{ fontFamily: SERIF, color: "#fafaf9", fontSize: 120, lineHeight: 1.05 }}>
          {total.toFixed(1)}s <span style={{ fontSize: 48, color: "#d6d3d1" }}>for the whole look</span>
        </div>
      </div>
      <div style={{ position: "absolute", left: 110, top: 846, display: "flex", gap: 18, opacity: ok, transform: `translateY(${(1 - ok) * 20}px)` }}>
        {["3/3 succeeded", "19.3 s avg per layer"].map((t) => (
          <div key={t} style={{ backgroundColor: "#064e3b", border: `2px solid ${C.greenL}`, color: "#d1fae5", fontSize: 30, fontWeight: 700, borderRadius: 12, padding: "8px 20px" }}>
            {t}
          </div>
        ))}
      </div>
      {/* the actual Clothsy result */}
      <div style={{ position: "absolute", right: 110, top: 150, opacity: res, transform: `scale(${0.94 + 0.06 * res})` }}>
        <div style={{ width: 486, height: 648, borderRadius: 20, overflow: "hidden", border: `4px solid ${C.paper}`, position: "relative", boxShadow: "0 30px 60px rgba(0,0,0,0.5)" }}>
          <Img src={staticFile("real/look.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          <div style={{ position: "absolute", right: 12, bottom: 12, backgroundColor: "rgba(0,0,0,0.65)", color: "white", fontSize: 22, fontWeight: 600, borderRadius: 8, padding: "4px 12px" }}>AI preview</div>
        </div>
        <div style={{ color: C.stone, fontSize: 24, marginTop: 14, textAlign: "center", fontWeight: 600 }}>Actual Clothsy output, layer 3 of 3</div>
      </div>
      <Chapter n="2" title="Layered full outfit" />
    </AbsoluteFill>
  );
};

/* ---------------- 5. Before / After slider ---------------- */
const SLIDES = ["s01", "s02", "s03", "s04", "s05", "s06", "s07", "s08", "s09", "s10", "s11", "s12", "s13", "s14", "s15", "s16"];
const CARD: Rect = [516, 764, 764, 1176];
const AIBADGE: Rect = [681, 1043, 745, 1066];
const SL0 = v(0.7);
const SLSTEP = 5;

export const SliderScene: React.FC = () => (
  <AbsoluteFill>
    <Screen
      shots={[
        { f: 0, src: "b05" },
        { f: 6, src: "k01", fade: 3 },
        { f: 9, src: "k02", fade: 3 },
        { f: 12, src: "k03", fade: 3 },
        { f: 15, src: "k04", fade: 3 },
        { f: 18, src: "k05", fade: 3 },
        ...SLIDES.map((s, i) => ({ f: SL0 + i * SLSTEP, src: s, fade: 2 })),
      ]}
      cam={[
        { f: 0, cam: at(0) },
        { f: 4, cam: at(600), dur: 18 },
        { f: 18, cam: fit(CARD, 1.05), dur: 16 },
      ]}
      cursor={[
        { f: 10, p: { x: 900, y: 1000 } },
        ...SLIDES.map((s, i) => ({ f: SL0 + i * SLSTEP, p: clickOf(s), dur: i === 0 ? 14 : SLSTEP })),
        { f: v(4.2), p: { x: 712, y: 1100 }, dur: 16 },
      ]}
      callouts={[
        { from: v(0.6), to: v(3.6), rect: [529, 776, 751, 1073], label: "Drag: before ↔ after", spot: false },
        { from: v(3.9), to: 999, rect: AIBADGE, label: "Always labeled", color: C.green },
      ]}
    />
    <Tag>Real Clothsy result · saved in this browser</Tag>
    <Chapter n="3" title="Check the result" />
  </AbsoluteFill>
);

/* ---------------- 6. Lookbook, Shuffle, Compare ---------------- */
const TIMING: Rect = [529, 1138, 751, 1170];
const RATE: Rect = [529, 1178, 751, 1210];

export const LookbookScene: React.FC = () => {
  const cut = v(9.0);
  const sh = v(9.2) - cut;
  return (
    <AbsoluteFill>
      <Sequence durationInFrames={cut}>
        <Screen
          shots={[
            { f: 0, src: "s16" },
            { f: v(7.2), src: "b07", fade: 3 },
          ]}
          cam={[{ f: 0, cam: fit(CARD, 1.05) }]}
          cursor={[
            { f: 0, p: { x: 712, y: 1100 } },
            { f: v(7.2), p: clickOf("b07"), dur: 22, click: true },
          ]}
          callouts={[
            { from: v(0.2), to: v(5.0), rect: [520, 767, 760, 1219], label: "Lookbook · IndexedDB, on device", spot: false },
            { from: v(5.1), to: v(6.9), rect: TIMING, label: "Per-layer timings" },
            { from: v(7.1), to: cut, rect: RATE, label: "Accurate? 👍 / 👎", color: C.green },
          ]}
        />
      </Sequence>
      <Sequence from={cut}>
        <Screen
          shots={[
            { f: 0, src: "c01" },
            { f: sh, src: "c02", fade: 3 },
            { f: v(2.8), src: "c03", fade: 3 },
            { f: v(3.6), src: "c04", fade: 3 },
            { f: v(4.2), src: "c05", fade: 3 },
            { f: v(4.8), src: "c06", fade: 3 },
            { f: v(5.6), src: "c07", fade: 3 },
          ]}
          cam={[
            { f: 0, cam: fit([505, 160, 1285, 700]) },
          ]}
          cursor={[
            { f: 0, p: { x: 1180, y: 420 } },
            { f: sh, p: clickOf("c02"), dur: 18, click: true },
            { f: v(2.8), p: clickOf("c03"), dur: 18, click: true },
            { f: v(3.6), p: clickOf("c04"), dur: 16, click: true },
            { f: v(4.2), p: clickOf("c05"), dur: 12, click: true },
            { f: v(4.8), p: clickOf("c06"), dur: 12, click: true },
            { f: v(5.6), p: clickOf("c07"), dur: 16 },
          ]}
          callouts={[
            { from: sh + 6, to: v(2.6), rect: [826, 222, 966, 451], label: "Least worn: 0×" },
            { from: v(2.9), to: v(3.5), rect: [974, 511, 1252, 543], label: "Compare up to 3", spot: false, labelBelow: true },
            { from: v(5.0), to: 999, rect: [673, 222, 1119, 451], label: "3 pieces, rendered in parallel" },
          ]}
        />
      </Sequence>
      <Chapter n="4" title="Lookbook · Shuffle · Compare" />
    </AbsoluteFill>
  );
};

/* ---------------- 7. Closing ---------------- */
const ARCH = [
  { t: 0.2, k: "Server-only API key", d: "CLOTHSY_API_KEY never reaches the browser" },
  { t: 3.4, k: "img_* reuse, 24 h", d: "Uploaded IDs cached in IndexedDB, no re-upload" },
  { t: 5.6, k: "Idempotency-Key", d: "Retries never double-charge a credit" },
  { t: 8.2, k: "ACCESS_CODE + rate caps", d: "Hourly per-IP and daily caps protect the quota" },
];

export const ClosingScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (f: number) => spring({ frame: frame - f, fps, config: { damping: 18 } });
  const brand = sp(v(10.9));
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      <Warm />
      <div style={{ position: "absolute", left: 110, top: 92, color: C.stone, fontSize: 28, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase" }}>Under the hood</div>
      <div style={{ position: "absolute", left: 110, top: 150, width: 1060, display: "flex", flexDirection: "column", gap: 20 }}>
        {ARCH.map((a) => {
          const s = sp(v(a.t));
          return (
            <div
              key={a.k}
              style={{
                opacity: s,
                transform: `translateX(${(1 - s) * -30}px)`,
                display: "flex",
                alignItems: "center",
                gap: 22,
                backgroundColor: "rgba(255,255,255,0.05)",
                border: "2px solid rgba(255,255,255,0.10)",
                borderRadius: 16,
                padding: "16px 24px",
              }}
            >
              <span style={{ color: C.greenL, fontSize: 36, fontWeight: 900 }}>✓</span>
              <div>
                <div style={{ color: "#fafaf9", fontSize: 34, fontWeight: 700, fontFamily: a.k.includes("_") || a.k.includes("-K") ? MONO : FONT }}>{a.k}</div>
                <div style={{ color: "#d6d3d1", fontSize: 26, marginTop: 2 }}>{a.d}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 110, top: 735, opacity: brand, transform: `translateY(${(1 - brand) * 20}px)` }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
          <span style={{ fontFamily: SERIF, fontSize: 84, color: "#fafaf9" }}>TryRack</span>
          <span style={{ fontSize: 38, color: "#fcd34d", fontWeight: 600 }}>Wear what you already own.</span>
        </div>
        <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8, fontFamily: MONO, fontSize: 28, color: "#e7e5e4" }}>
          <div>
            ▸ tryrack-hackthefashion-26.vercel.app <span style={{ color: C.ink, backgroundColor: "#fcd34d", borderRadius: 8, padding: "1px 12px", marginLeft: 10, fontWeight: 700 }}>Access code: HACKFASHION26</span>
          </div>
          <div>▸ github.com/17291856/tryrack-hackthefashion-26</div>
        </div>
      </div>
      <div style={{ position: "absolute", right: 110, top: 150, opacity: sp(6) }}>
        <div style={{ width: 486, height: 648, borderRadius: 20, overflow: "hidden", border: `4px solid ${C.paper}`, position: "relative", boxShadow: "0 30px 60px rgba(0,0,0,0.5)" }}>
          <Img src={staticFile("real/look.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          <div style={{ position: "absolute", right: 12, bottom: 12, backgroundColor: "rgba(0,0,0,0.65)", color: "white", fontSize: 22, fontWeight: 600, borderRadius: 8, padding: "4px 12px" }}>AI preview</div>
        </div>
        <div style={{ color: C.stone, fontSize: 20, marginTop: 12, width: 486, textAlign: "center" }}>
          Sample model &amp; garments are AI-generated studio images.
          <br />
          Built for HackTheFashion Global&apos;26 · Styling &amp; Wardrobe
        </div>
      </div>
    </AbsoluteFill>
  );
};
