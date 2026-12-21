import type { DhikrWordSegment } from './arabicWordSync';

export interface AnalyzedWordTiming {
  startSec: number;
  endSec: number;
}

const HOP_SEC = 0.005; // 5ms frame resolution
const WIN_SEC = 0.018; // 18ms RMS smoothing window

function computeEnvelope(
  channel: Float32Array,
  sampleRate: number,
  durationSec: number
): { rms: Float32Array; maxRms: number; noiseFloor: number } {
  const numFrames = Math.max(1, Math.ceil(durationSec / HOP_SEC));
  const rms = new Float32Array(numFrames);
  const halfWin = Math.max(1, Math.floor((WIN_SEC * sampleRate) / 2));
  const len = channel.length;

  // Compute prefix sum of squares for O(N) exact sliding RMS
  const sqPrefix = new Float64Array(len + 1);
  for (let i = 0; i < len; i += 1) {
    const s = channel[i];
    sqPrefix[i + 1] = sqPrefix[i] + s * s;
  }

  let maxRms = 0;
  for (let f = 0; f < numFrames; f += 1) {
    const center = Math.floor(f * HOP_SEC * sampleRate);
    const a = Math.max(0, center - halfWin);
    const b = Math.min(len, center + halfWin);
    const count = Math.max(1, b - a);
    const val = Math.sqrt((sqPrefix[b] - sqPrefix[a]) / count);
    rms[f] = val;
    if (val > maxRms) maxRms = val;
  }

  const sorted = Float32Array.from(rms).sort();
  const p15Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.15));
  const noiseFloor = sorted[p15Idx] || 0;

  return { rms, maxRms, noiseFloor };
}

function findValleyTime(
  rms: Float32Array,
  maxRms: number,
  targetSec: number,
  minSec: number,
  maxSec: number,
  durationSec: number
): number {
  const loSec = Math.max(0, Math.min(durationSec, minSec));
  const hiSec = Math.max(loSec, Math.min(durationSec, maxSec));
  const fStart = Math.max(0, Math.floor(loSec / HOP_SEC));
  const fEnd = Math.min(rms.length - 1, Math.ceil(hiSec / HOP_SEC));
  if (fEnd <= fStart) {
    return Math.max(loSec, Math.min(hiSec, targetSec));
  }

  const span = Math.max(0.02, hiSec - loSec);
  const penaltyScale = 0.12 * (maxRms || 0.01);
  let bestFrame = Math.round(Math.max(loSec, Math.min(hiSec, targetSec)) / HOP_SEC);
  bestFrame = Math.max(fStart, Math.min(fEnd, bestFrame));
  let bestScore = Infinity;

  for (let f = fStart; f <= fEnd; f += 1) {
    const t = f * HOP_SEC;
    const distNorm = (t - targetSec) / (span * 0.5);
    const score = rms[f] + penaltyScale * distNorm * distNorm;
    if (score < bestScore) {
      bestScore = score;
      bestFrame = f;
    }
  }

  return bestFrame * HOP_SEC;
}

function tightenOuterSilence(
  rms: Float32Array,
  speechThresh: number,
  startSec: number,
  endSec: number,
  durationSec: number
): { startSec: number; endSec: number } {
  const clampedStart = Math.max(0, startSec);
  const clampedEnd = Math.min(durationSec, Math.max(clampedStart + 0.04, endSec));
  const fStart = Math.max(0, Math.floor(clampedStart / HOP_SEC));
  const fEnd = Math.min(rms.length - 1, Math.ceil(clampedEnd / HOP_SEC));

  let firstActive = -1;
  let lastActive = -1;
  for (let f = fStart; f <= fEnd; f += 1) {
    if (rms[f] >= speechThresh) {
      if (firstActive === -1) firstActive = f;
      lastActive = f;
    }
  }

  if (firstActive === -1 || lastActive === -1) {
    return { startSec: clampedStart, endSec: clampedEnd };
  }

  // Keep a small pre-onset margin (14ms) for plosives/consonants and 22ms release tail
  const refinedStart = Math.max(clampedStart, firstActive * HOP_SEC - 0.014);
  const refinedEnd = Math.min(clampedEnd, lastActive * HOP_SEC + 0.022);
  if (refinedEnd - refinedStart < 0.06) {
    const center = (firstActive + lastActive) * 0.5 * HOP_SEC;
    return {
      startSec: Math.max(0, center - 0.035),
      endSec: Math.min(durationSec, center + 0.035),
    };
  }
  return { startSec: refinedStart, endSec: refinedEnd };
}

/**
 * Mixes decoded AudioBuffer into mono Float32Array and computes millisecond-exact
 * word boundaries for every written Arabic word token.
 */
export function analyzeAudioWordBoundaries(
  audioBuffer: AudioBuffer,
  segments: DhikrWordSegment[],
  clipStartSec = 0,
  clipEndSec = 0,
  mainTextRatio = 1
): AnalyzedWordTiming[] {
  const words = segments.filter((s) => s.isWord && s.wordIndex >= 0);
  if (words.length === 0 || !audioBuffer || audioBuffer.length === 0) {
    return [];
  }

  const durationSec = audioBuffer.duration;
  const ch0 = audioBuffer.getChannelData(0);
  let mono = ch0;
  if (audioBuffer.numberOfChannels > 1) {
    const ch1 = audioBuffer.getChannelData(1);
    const mixed = new Float32Array(ch0.length);
    for (let i = 0; i < ch0.length; i += 1) {
      mixed[i] = 0.5 * (ch0[i] + ch1[i]);
    }
    mono = mixed;
  }

  const { rms, maxRms, noiseFloor } = computeEnvelope(mono, audioBuffer.sampleRate, durationSec);
  const speechThresh = Math.max(noiseFloor * 2.5, maxRms * 0.042, 0.0022);

  const effectiveClipStart = Math.max(0, Math.min(durationSec - 0.05, clipStartSec));
  const rawClipEnd =
    clipEndSec > effectiveClipStart && clipEndSec <= durationSec
      ? clipEndSec
      : durationSec;

  const hasCalibrated = words.every(
    (w) => typeof w.startSec === 'number' && typeof w.endSec === 'number'
  );

  if (hasCalibrated) {
    const raw: AnalyzedWordTiming[] = words.map((w) => ({
      startSec: Math.max(effectiveClipStart, Math.min(rawClipEnd, w.startSec!)),
      endSec: Math.max(effectiveClipStart, Math.min(rawClipEnd, w.endSec!)),
    }));

    // Step 1: Repair any collapsed clusters (e.g. 40ms aligner slivers)
    let i = 0;
    while (i < raw.length) {
      if (raw[i].endSec - raw[i].startSec < 0.085) {
        let j = i;
        while (j + 1 < raw.length && raw[j + 1].endSec - raw[j + 1].startSec < 0.085) {
          j += 1;
        }
        const clusterStart = i > 0 ? Math.max(raw[i - 1].endSec, raw[i].startSec - 0.08) : raw[i].startSec;
        const clusterEnd =
          j + 1 < raw.length
            ? Math.min(raw[j + 1].startSec, raw[j].endSec + 0.08)
            : Math.min(rawClipEnd, raw[j].endSec + 0.08);
        if (clusterEnd - clusterStart >= 0.09 * (j - i + 1)) {
          let totalW = 0;
          for (let k = i; k <= j; k += 1) {
            totalW += Math.max(0.01, words[k].endRatio - words[k].startRatio);
          }
          let cursor = clusterStart;
          for (let k = i; k <= j; k += 1) {
            const share =
              (Math.max(0.01, words[k].endRatio - words[k].startRatio) / totalW) *
              (clusterEnd - clusterStart);
            raw[k].startSec = cursor;
            cursor += share;
            raw[k].endSec = cursor;
          }
        }
        i = j + 1;
      } else {
        i += 1;
      }
    }

    // Step 2: Refine phrase outer margins & split every touching boundary on local RMS energy valley
    const refined: AnalyzedWordTiming[] = raw.map((r) => ({ ...r }));

    for (let idx = 0; idx < refined.length; idx += 1) {
      const prev = idx > 0 ? refined[idx - 1] : null;
      const curr = refined[idx];

      // Determine if there is an explicit silence gap before this word
      const gapBefore = prev ? curr.startSec - prev.endSec : 1;
      if (gapBefore >= 0.14) {
        // Phrase onset: look up to 80ms before nominal start & tighten inside silence
        const probeStart = prev
          ? Math.max(prev.endSec + 0.03, curr.startSec - 0.08)
          : Math.max(effectiveClipStart, curr.startSec - 0.08);
        const tightened = tightenOuterSilence(
          rms,
          speechThresh,
          probeStart,
          curr.endSec,
          durationSec
        );
        curr.startSec = tightened.startSec;
      }

      if (idx + 1 < refined.length) {
        const next = refined[idx + 1];
        const gapAfter = next.startSec - curr.endSec;

        if (gapAfter < 0.14) {
          // Adjacent words: snap boundary strictly to deepest acoustic dip near midpoint
          const mid = 0.5 * (curr.endSec + next.startSec);
          const currSpan = Math.max(0.08, curr.endSec - curr.startSec);
          const nextSpan = Math.max(0.08, next.endSec - next.startSec);
          const radius = Math.min(0.11, currSpan * 0.36, nextSpan * 0.36);

          const cut = findValleyTime(
            rms,
            maxRms,
            mid,
            mid - radius,
            mid + radius,
            durationSec
          );
          const safeCut = Math.max(
            curr.startSec + 0.055,
            Math.min(next.endSec - 0.055, cut)
          );
          curr.endSec = Math.max(curr.startSec + 0.05, safeCut - 0.004);
          next.startSec = Math.min(next.endSec - 0.05, safeCut + 0.004);
        } else {
          // Phrase offset before breath pause: trim trailing silence without cutting consonant release
          const probeEnd = Math.min(next.startSec - 0.03, curr.endSec + 0.08);
          const tightened = tightenOuterSilence(
            rms,
            speechThresh,
            curr.startSec,
            probeEnd,
            durationSec
          );
          curr.endSec = tightened.endSec;
        }
      } else {
        // Last word of dhikr: allow generous slight acoustic tail search without trailing dead air
        const probeEnd = Math.min(rawClipEnd, curr.endSec + 0.12);
        const tightened = tightenOuterSilence(
          rms,
          speechThresh,
          curr.startSec,
          probeEnd,
          durationSec
        );
        curr.endSec = tightened.endSec;
      }
    }

    return refined;
  }

  // Uncalibrated track (e.g. AI TTS): VAD + voiced-time mapping + energy valley snapping
  const span = Math.max(0.15, Math.min(1, mainTextRatio));
  const spokenEnd = Math.min(
    rawClipEnd,
    effectiveClipStart + Math.max(0.1, (rawClipEnd - effectiveClipStart) * span)
  );
  const fBegin = Math.max(0, Math.floor(effectiveClipStart / HOP_SEC));
  const fFinish = Math.min(rms.length - 1, Math.ceil(spokenEnd / HOP_SEC));

  // Build smoothed voiced mask (bridge consonant closures < 75ms, ignore noise blips < 40ms)
  const rawActive = new Uint8Array(rms.length);
  for (let f = fBegin; f <= fFinish; f += 1) {
    if (rms[f] >= speechThresh) rawActive[f] = 1;
  }

  const maxGapFrames = Math.round(0.075 / HOP_SEC);
  let zeroRun = 0;
  let sawOne = false;
  for (let f = fBegin; f <= fFinish; f += 1) {
    if (rawActive[f] === 1) {
      if (sawOne && zeroRun > 0 && zeroRun <= maxGapFrames) {
        for (let k = f - zeroRun; k < f; k += 1) rawActive[k] = 1;
      }
      sawOne = true;
      zeroRun = 0;
    } else if (sawOne) {
      zeroRun += 1;
    }
  }

  // Collect voiced intervals
  const islands: Array<{ start: number; end: number }> = [];
  let inSeg = false;
  let segStart = 0;
  for (let f = fBegin; f <= fFinish; f += 1) {
    if (rawActive[f] === 1 && !inSeg) {
      inSeg = true;
      segStart = f * HOP_SEC;
    } else if (rawActive[f] === 0 && inSeg) {
      inSeg = false;
      const segEnd = f * HOP_SEC;
      if (segEnd - segStart >= 0.04) {
        islands.push({
          start: Math.max(effectiveClipStart, segStart - 0.015),
          end: Math.min(spokenEnd, segEnd + 0.022),
        });
      }
    }
  }
  if (inSeg) {
    const segEnd = fFinish * HOP_SEC;
    if (segEnd - segStart >= 0.04) {
      islands.push({
        start: Math.max(effectiveClipStart, segStart - 0.015),
        end: Math.min(spokenEnd, segEnd + 0.022),
      });
    }
  }

  if (islands.length === 0) {
    return words.map((w) => ({
      startSec: effectiveClipStart + w.startRatio * (spokenEnd - effectiveClipStart),
      endSec: effectiveClipStart + w.endRatio * (spokenEnd - effectiveClipStart),
    }));
  }

  // Merge islands whose padded bounds overlap
  const merged: Array<{ start: number; end: number }> = [islands[0]];
  for (let k = 1; k < islands.length; k += 1) {
    const top = merged[merged.length - 1];
    if (islands[k].start <= top.end + 0.04) {
      top.end = Math.max(top.end, islands[k].end);
    } else {
      merged.push(islands[k]);
    }
  }

  const totalVoicedSec = merged.reduce((acc, seg) => acc + (seg.end - seg.start), 0);
  if (totalVoicedSec <= 0.05) {
    return words.map((w) => ({
      startSec: effectiveClipStart + w.startRatio * (spokenEnd - effectiveClipStart),
      endSec: effectiveClipStart + w.endRatio * (spokenEnd - effectiveClipStart),
    }));
  }

  const voicedPosToSec = (ratio: number): number => {
    let targetVoiced = Math.max(0, Math.min(1, ratio)) * totalVoicedSec;
    for (const seg of merged) {
      const len = seg.end - seg.start;
      if (targetVoiced <= len) {
        return seg.start + targetVoiced;
      }
      targetVoiced -= len;
    }
    return merged[merged.length - 1].end;
  };

  const results: AnalyzedWordTiming[] = words.map((w) => ({
    startSec: voicedPosToSec(w.startRatio),
    endSec: voicedPosToSec(w.endRatio),
  }));

  // Snap internal adjacent cuts to local acoustic RMS valleys
  for (let idx = 0; idx < results.length - 1; idx += 1) {
    const curr = results[idx];
    const next = results[idx + 1];
    if (next.startSec - curr.endSec < 0.12) {
      const target = 0.5 * (curr.endSec + next.startSec);
      const currDur = Math.max(0.08, curr.endSec - curr.startSec);
      const nextDur = Math.max(0.08, next.endSec - next.startSec);
      const radius = Math.min(0.11, currDur * 0.38, nextDur * 0.38);
      const cut = findValleyTime(
        rms,
        maxRms,
        target,
        target - radius,
        target + radius,
        durationSec
      );
      const safeCut = Math.max(
        curr.startSec + 0.05,
        Math.min(next.endSec - 0.05, cut)
      );
      curr.endSec = Math.max(curr.startSec + 0.045, safeCut - 0.004);
      next.startSec = Math.min(next.endSec - 0.045, safeCut + 0.004);
    }
  }

  return results;
}
