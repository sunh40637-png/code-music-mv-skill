#!/usr/bin/env python3
"""
Zero-dependency audio beat analyzer & 6-second chunk slicer for code-music-mv.
Requires: Python 3 stdlib + ffmpeg on PATH.

Usage:
  python3 scripts/analyze_audio.py --input assets/song.m4a --duration 120 --chunk 6 --out assets/timing
"""
import argparse
import math
import os
import struct
import subprocess
import wave


def run_ffmpeg(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def analyze_bpm_and_phase(wav_path, bpm_min=70, bpm_max=150):
    with wave.open(wav_path, "rb") as wf:
        sr = wf.getframerate()
        n = wf.getnframes()
        samples = struct.unpack(f"<{n}h", wf.readframes(n))

    hop = int(sr * 0.01)  # 10ms onset envelope
    env = []
    prev = 0.0
    for i in range(0, len(samples) - hop, hop):
        c = samples[i : i + hop]
        e = math.sqrt(sum(s * s for s in c) / len(c))
        env.append(max(0.0, e - prev))
        prev = e

    # Multi-harmonic comb autocorrelation at 0.1 BPM precision
    best_bpm, best_score = bpm_min, -1.0
    for bpm10 in range(int(bpm_min * 10), int(bpm_max * 10) + 1):
        bpm = bpm10 / 10.0
        period = 60.0 / bpm / 0.01
        score = 0.0
        for mult in (1, 2, 4):
            lag = round(period * mult)
            if lag < len(env):
                score += sum(env[i] * env[i + lag] for i in range(0, len(env) - lag, 2))
        if score > best_score:
            best_score = score
            best_bpm = bpm

    period_s = 60.0 / best_bpm
    total_s = len(samples) / sr
    best_off, best_off_score = 0.0, -1.0
    for ms in range(0, int(period_s * 1000), 10):
        off = ms / 1000.0
        s = 0.0
        t = off
        while t < total_s - 0.1:
            idx = int(t * 100)
            if 1 <= idx < len(env) - 1:
                s += env[idx - 1] + env[idx] * 2 + env[idx + 1]
            t += period_s
        if s > best_off_score:
            best_off_score = s
            best_off = off

    return best_bpm, period_s, best_off, total_s


def main():
    p = argparse.ArgumentParser(description="Measure exact BPM/phase and slice 6s WAV chunks.")
    p.add_argument("--input", required=True, help="Source audio file (.m4a, .mp3, .wav)")
    p.add_argument("--duration", type=float, default=120.0, help="Target duration in seconds")
    p.add_argument("--chunk", type=int, default=6, help="Chunk size in seconds (recommended: 6)")
    p.add_argument("--bpm-min", type=int, default=75, help="Minimum BPM search bound")
    p.add_argument("--bpm-max", type=int, default=145, help="Maximum BPM search bound")
    p.add_argument("--out", default="assets/timing", help="Output directory for WAV chunks")
    args = p.parse_args()

    os.makedirs(args.out, exist_ok=True)
    full_wav = os.path.join(args.out, "_analysis_mono.wav")
    run_ffmpeg([
        "ffmpeg", "-y", "-v", "error",
        "-i", args.input,
        "-t", str(args.duration),
        "-ac", "1", "-ar", "16000",
        full_wav,
    ])

    bpm, beat_sec, phase_off, total_s = analyze_bpm_and_phase(full_wav, args.bpm_min, args.bpm_max)
    print(f"DURATION:    {total_s:.2f}s")
    print(f"EXACT BPM:   {bpm:.1f}")
    print(f"BEAT_SEC:    {beat_sec:.4f}s")
    print(f"BEAT_OFFSET: {phase_off:.3f}s")

    chunks = []
    st = 0
    while st < int(math.ceil(total_s)):
        out_wav = os.path.join(args.out, f"t_{st:03d}.wav")
        run_ffmpeg([
            "ffmpeg", "-y", "-v", "error",
            "-i", args.input,
            "-ss", str(st),
            "-t", str(args.chunk),
            "-ac", "1", "-ar", "16000",
            out_wav,
        ])
        chunks.append(out_wav)
        st += args.chunk

    print(f"SLICED {len(chunks)} chunks ({args.chunk}s each) into {args.out}/")


if __name__ == "__main__":
    main()
