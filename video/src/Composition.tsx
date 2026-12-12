import React from "react";
import { AbsoluteFill, Composition, Sequence, interpolate, prefetch, staticFile, useCurrentFrame } from "remotion";
import { Audio } from "@remotion/media";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { ClosingScene, HookScene, LookbookScene, OutfitScene, PrecheckScene, RunScene, SliderScene, VD } from "./scenes";
import { ALL_SHOTS, FONT } from "./screen";
import cues from "./cues.json";
import meta from "../public/voice/meta.json";

const FPS = 30;
const T = 8; // transition frames
const TAIL = [16, 10, 4, 14, 8, 12, 54];
const SCENES = [HookScene, PrecheckScene, OutfitScene, RunScene, SliderScene, LookbookScene, ClosingScene];
const NAMES = ["Hook", "Precheck", "Outfit", "Run", "Slider", "Lookbook", "Closing"];
const DUR = (meta as Record<string, { dur: number }>);
const LEN = SCENES.map((_, i) => VD + Math.ceil(DUR[String(i + 1)].dur * FPS) + TAIL[i]);
const STARTS = LEN.map((_, i) => LEN.slice(0, i).reduce((a, b) => a + b, 0) - i * T);
export const TOTAL = LEN.reduce((a, b) => a + b, 0) - (LEN.length - 1) * T;

ALL_SHOTS.forEach((s) => prefetch(staticFile(`rec/${s}.jpg`)));

type Cue = { start: number; end: number; text: string };
const Subtitles: React.FC = () => {
  const frame = useCurrentFrame();
  let text: string | null = null;
  STARTS.forEach((s, i) => {
    for (const c of (cues as Record<string, Cue[]>)[String(i + 1)]) {
      const a = s + VD + Math.round(c.start * FPS);
      const b = s + VD + Math.round(c.end * FPS) + 4;
      if (frame >= a && frame < b) text = c.text;
    }
  });
  if (!text) return null;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 34 }}>
      <div
        style={{
          backgroundColor: "rgba(28,25,23,0.88)",
          color: "#ffffff",
          fontFamily: FONT,
          fontSize: 40,
          fontWeight: 600,
          padding: "10px 30px",
          borderRadius: 14,
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};

export const TryRackDemo: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#1c1917" }}>
    <Audio
      src={staticFile("music/pad.wav")}
      volume={(f) => interpolate(f, [0, 30, TOTAL - 60, TOTAL], [0, 0.05, 0.05, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
    />
    {STARTS.map((s, i) => (
      <Sequence key={i} from={s + VD} durationInFrames={LEN[i]}>
        <Audio src={staticFile(`voice/s${i + 1}.mp3`)} volume={1} />
      </Sequence>
    ))}
    <TransitionSeries>
      {SCENES.flatMap((Scene, i) => [
        ...(i > 0 ? [<TransitionSeries.Transition key={`t${i}`} presentation={fade()} timing={linearTiming({ durationInFrames: T })} />] : []),
        <TransitionSeries.Sequence key={`s${i}`} name={NAMES[i]} durationInFrames={LEN[i]}>
          <Scene />
        </TransitionSeries.Sequence>,
      ])}
    </TransitionSeries>
    <Subtitles />
  </AbsoluteFill>
);

export const TryRackComposition: React.FC = () => (
  <Composition id="TryRackDemo" component={TryRackDemo} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
);
