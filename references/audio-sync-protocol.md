# Audio Sync Protocol (±0.1s Precision)

## Why Long Clips Fail
Estimating Chinese lyric timestamps by ear inside 30-second or full-song clips routinely produces **1.5s–5.0s cumulative drift** — especially across choruses where a vocal line sustains longer than expected or resumes earlier after a short breath.

## Mandatory 3-Step Sync Procedure

### Step 1: Trim Target Cut & Measure Exact BPM / Phase
Run the bundled script (Python 3 stdlib only, zero pip packages):

```bash
python3 scripts/analyze_audio.py \
  --input assets/song.m4a \
  --duration 120 \
  --chunk 6 \
  --out assets/timing
```

This outputs:
1. **`EXACT BPM`** (0.1 BPM resolution via multi-harmonic onset-envelope autocorrelation)
2. **`BEAT_SEC`** (`60 / BPM`) and **`BEAT_OFFSET`** (phase alignment to real drum/guitar hits)
3. **6-second mono WAV slices** (`t_000.wav`, `t_006.wav`, `t_012.wav`, ...)

### Step 2: Build a Beat-Synced Pulse Helper in Canvas JS
Drive subtle pops, stamp slams, character bounces, and title pulses directly from measured phase:

```js
const BPM = 97.8;          // from analyze_audio.py
const BEAT_SEC = 60 / BPM;
const BEAT_OFFSET = 0.130; // from analyze_audio.py

function beatPulse(t, sharpness = 5.5) {
  const raw = (t - BEAT_OFFSET) / BEAT_SEC;
  const frac = raw - Math.floor(raw);
  return Math.exp(-frac * sharpness); // 1.0 on hit -> decays smoothly to 0
}
```

### Step 3: Listen to Every 6-Second Chunk Sequentially
Because each chunk starts at a known exact second (`$st`) and lasts only `6.0s`, listening to chunks via `read_file` (or inspecting with a speech aligner) pins down every vocal line to **±0.1s**:
- Record `{ start, end }` for the line AND `{ t0, t1 }` for each sub-phrase (`segments`) so karaoke highlight sweeps track the singer word-for-word.
- Place scene transitions (`PaperSwipe`, `SubwayDoors`, `BattleShutter`, `CameraFlash`) **strictly inside inter-line breath pauses** (typically 0.3s–0.9s). Never let a wipe cover the climax of a vocal phrase.
- Always trim the final muxed audio with a gentle fade-out (`afade=t=out:st=<end-1.2>:d=1.2`) right after the final sustained note so the next unrendered section never bleeds in.
