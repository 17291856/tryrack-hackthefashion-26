import json, subprocess, sys, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
out = root / "public" / "voice"
out.mkdir(parents=True, exist_ok=True)
VOICE = "en-US-AndrewMultilingualNeural"

lines = {
  1: "Most of us wear only about twenty percent of our closet. And most try-on demos swap a single shirt, and burn credits on blurry photos.",
  2: "One click loads a sample closet: an AI-generated studio model and four garments. Before any credit is spent, every photo is checked right in the browser: resolution, framing, lighting, sharpness, background. And the person must be a consenting adult.",
  3: "Pick a full outfit, and TryRack dresses you from the inside out. Jeans first, then the sweater, then the suede jacket, each layer rendered by Clothsy AI on top of the last.",
  4: "In our live run, the layers took fifteen point six, eighteen point oh, and twenty-four point four seconds. Sixty point seven seconds for the whole look, and three out of three succeeded.",
  5: "Drag the before and after slider to check every layer. The result is always labeled as an AI preview.",
  6: "Every look is saved to an on-device Lookbook that outlives Clothsy's twenty-four hour links, with per-layer timings and a thumbs up or down accuracy rating. Shuffle picks your least-worn pieces, and Compare renders up to three in parallel.",
  7: "Under the hood, the API key stays on the server, uploads are cached for twenty-four hours, idempotency keys stop double charges, and an access code protects the credits. TryRack. Wear what you already own.",
}
only = [int(a) for a in sys.argv[1:]]
prev = json.loads((out / "meta.json").read_text(encoding="utf-8")) if (out / "meta.json").exists() else {}
meta = {int(k): v for k, v in prev.items()}
for k, text in lines.items():
    if only and k not in only:
        continue
    mp3 = out / f"s{k}.mp3"
    vtt = out / f"s{k}.vtt"
    import time
    for attempt in range(8):
        r = subprocess.run([sys.executable, "-m", "edge_tts", "--voice", VOICE, "--rate=+4%",
                            "--text", text, "--write-media", str(mp3), "--write-subtitles", str(vtt)], capture_output=True)
        if r.returncode == 0:
            break
        print("retry", k, attempt); time.sleep(10)
    else:
        raise SystemExit(f"TTS failed for {k}")
    d = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp3)],
                       capture_output=True, text=True, check=True).stdout.strip()
    meta[k] = {"text": text, "dur": float(d)}
    print(k, d, flush=True)
    (out / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
(out / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
