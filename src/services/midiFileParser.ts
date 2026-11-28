import {
  ALL_MELODY_KEYS,
  MelodyDefinition,
  MelodyDifficulty,
  MelodyEventDef,
  MelodyKeySignature,
  MelodyMeasureDef,
  MelodyRestDef,
  MelodyTimeSignature,
  MelodyTimedNoteDef,
  NoteDuration,
} from '../data/melodies';

export interface MidiRawNote {
  midi: number;
  startTick: number;
  endTick: number;
  velocity: number;
  trackIndex: number;
  channel: number;
}

export interface MidiTrackSummary {
  index: number;
  name: string;
  noteCount: number;
  minMidi: number;
  maxMidi: number;
  medianMidi: number;
}

export interface ParsedMidiData {
  fileName: string;
  format: number;
  ppq: number;
  bpm: number;
  timeSignature: MelodyTimeSignature;
  detectedKeySignature: MelodyKeySignature;
  keySource: 'meta' | 'estimated';
  tracks: MidiTrackSummary[];
  notes: MidiRawNote[];
}

export type MidiQuantizeGrid = '1/8' | '1/16';
export type MidiHandSplitMode = 'auto' | 'split-c4' | 'treble-only' | 'bass-only';

export interface MidiBuildOptions {
  title?: string;
  keySignature?: MelodyKeySignature;
  quantizeGrid: MidiQuantizeGrid;
  handSplitMode: MidiHandSplitMode;
  includedTrackIndices: number[];
  maxMeasures?: number;
}

export interface BuiltMidiResult {
  melody: MelodyDefinition;
  usedDurations: NoteDuration[];
  trimmedLeadingMeasures: number;
  truncatedMeasures: number;
}

const KEY_SIGNATURES_BY_SF: Record<number, MelodyKeySignature> = {
  [-7]: 'B Major',
  [-6]: 'Gb Major',
  [-5]: 'Db Major',
  [-4]: 'Ab Major',
  [-3]: 'Eb Major',
  [-2]: 'Bb Major',
  [-1]: 'F Major',
  [0]: 'C Major',
  [1]: 'G Major',
  [2]: 'D Major',
  [3]: 'A Major',
  [4]: 'E Major',
  [5]: 'B Major',
  [6]: 'F# Major',
  [7]: 'Db Major',
};

const SHARP_KEY_PITCHES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_KEY_PITCHES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const FLAT_KEYS = new Set<MelodyKeySignature>([
  'F Major',
  'Bb Major',
  'Eb Major',
  'Ab Major',
  'Db Major',
  'Gb Major',
]);

// Pitch classes (0..11) belonging to each major scale
const KEY_SCALE_PCS: Record<MelodyKeySignature, number[]> = {
  'C Major': [0, 2, 4, 5, 7, 9, 11],
  'G Major': [7, 9, 11, 0, 2, 4, 6],
  'D Major': [2, 4, 6, 7, 9, 11, 1],
  'A Major': [9, 11, 1, 2, 4, 6, 8],
  'E Major': [4, 6, 8, 9, 11, 1, 3],
  'B Major': [11, 1, 3, 4, 6, 8, 10],
  'F# Major': [6, 8, 10, 11, 1, 3, 5],
  'F Major': [5, 7, 9, 10, 0, 2, 4],
  'Bb Major': [10, 0, 2, 3, 5, 7, 9],
  'Eb Major': [3, 5, 7, 8, 10, 0, 2],
  'Ab Major': [8, 10, 0, 1, 3, 5, 7],
  'Db Major': [1, 3, 5, 6, 8, 10, 0],
  'Gb Major': [6, 8, 10, 11, 1, 3, 5],
};

function clampPianoRange(midi: number): number {
  let m = midi;
  while (m < 36) m += 12; // C2 minimum
  while (m > 96) m -= 12; // C7 maximum
  return m;
}

function midiToTokenForKey(midi: number, keySig: MelodyKeySignature): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const table = FLAT_KEYS.has(keySig) ? FLAT_KEY_PITCHES : SHARP_KEY_PITCHES;
  return `${table[pc]}${octave}`;
}

function estimateKeyFromNotes(notes: MidiRawNote[]): MelodyKeySignature {
  if (notes.length === 0) return 'C Major';
  const pcCounts = new Array<number>(12).fill(0);
  for (const n of notes) {
    pcCounts[((n.midi % 12) + 12) % 12] += 1;
  }
  const firstPc = ((notes[0].midi % 12) + 12) % 12;
  const lastPc = ((notes[notes.length - 1].midi % 12) + 12) % 12;

  let bestKey: MelodyKeySignature = 'C Major';
  let bestScore = -Infinity;

  for (const key of ALL_MELODY_KEYS) {
    const scale = KEY_SCALE_PCS[key];
    const scaleSet = new Set(scale);
    let score = 0;
    for (let pc = 0; pc < 12; pc++) {
      score += scaleSet.has(pc) ? pcCounts[pc] * 2 : -pcCounts[pc] * 3;
    }
    // Slight bonus if tonic matches final or opening pitch
    if (scale[0] === lastPc) score += 2.5;
    if (scale[0] === firstPc) score += 1.0;
    // Slight preference for simpler signatures on tie
    const sigComplexity = Math.abs(ALL_MELODY_KEYS.indexOf(key));
    score -= sigComplexity * 0.01;

    if (score > bestScore) {
      bestScore = score;
      bestKey = key;
    }
  }
  return bestKey;
}

function decodeAscii(bytes: Uint8Array, start: number, length: number): string {
  let out = '';
  const end = Math.min(bytes.length, start + length);
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function decodeTextBytes(bytes: Uint8Array, start: number, length: number): string {
  const slice = bytes.subarray(start, Math.min(bytes.length, start + length));
  try {
    return new TextDecoder('utf-8', { fatal: false }).decode(slice).replace(/\0/g, '').trim();
  } catch {
    return decodeAscii(bytes, start, length).replace(/\0/g, '').trim();
  }
}

export function parseMidiArrayBuffer(buffer: ArrayBuffer, fileName = 'Imported.mid'): ParsedMidiData {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  if (bytes.length < 14 || decodeAscii(bytes, 0, 4) !== 'MThd') {
    throw new Error('Wybrany plik nie jest prawidłowym plikiem MIDI (brak nagłówka MThd).');
  }

  const headerLen = view.getUint32(4, false);
  const format = view.getUint16(8, false);
  const numTracks = view.getUint16(10, false);
  const rawDivision = view.getUint16(12, false);

  let ppq = 480;
  if ((rawDivision & 0x8000) === 0) {
    ppq = Math.max(24, rawDivision);
  } else {
    const fpsByte = -((rawDivision >> 8) - 256);
    const tpf = rawDivision & 0xff;
    ppq = Math.max(24, Math.round(fpsByte * tpf * 0.5));
  }

  let cursor = 8 + headerLen;
  let bpm = 120;
  let timeSignature: MelodyTimeSignature = { numerator: 4, denominator: 4 };
  let metaKeySignature: MelodyKeySignature | null = null;

  const allNotes: MidiRawNote[] = [];
  const trackSummaries: MidiTrackSummary[] = [];

  for (let trackIdx = 0; trackIdx < numTracks && cursor + 8 <= bytes.length; trackIdx++) {
    const chunkId = decodeAscii(bytes, cursor, 4);
    const chunkLen = view.getUint32(cursor + 4, false);
    cursor += 8;
    const trackEnd = Math.min(bytes.length, cursor + chunkLen);

    if (chunkId !== 'MTrk') {
      cursor = trackEnd;
      continue;
    }

    let trackName = '';
    let tick = 0;
    let runningStatus = 0;
    const trackNotes: MidiRawNote[] = [];
    // Open notes keyed by `${channel}_${midi}`
    const openNotes = new Map<string, Array<{ startTick: number; velocity: number }>>();

    const readVlq = (): number => {
      let value = 0;
      let count = 0;
      while (cursor < trackEnd && count < 4) {
        const b = bytes[cursor++];
        value = (value << 7) | (b & 0x7f);
        count++;
        if ((b & 0x80) === 0) break;
      }
      return value;
    };

    const closeNote = (ch: number, midi: number, endTick: number) => {
      const k = `${ch}_${midi}`;
      const stack = openNotes.get(k);
      if (!stack || stack.length === 0) return;
      const open = stack.shift()!;
      const finalEnd = Math.max(open.startTick + Math.round(ppq * 0.1), endTick);
      const noteObj: MidiRawNote = {
        midi,
        startTick: open.startTick,
        endTick: finalEnd,
        velocity: open.velocity,
        trackIndex: trackIdx,
        channel: ch,
      };
      trackNotes.push(noteObj);
      allNotes.push(noteObj);
    };

    while (cursor < trackEnd) {
      const delta = readVlq();
      tick += delta;
      if (cursor >= trackEnd) break;

      let status = bytes[cursor];
      if (status < 0x80) {
        if (runningStatus === 0) {
          cursor++;
          continue;
        }
        status = runningStatus;
      } else {
        cursor++;
        if (status < 0xf0) {
          runningStatus = status;
        } else {
          runningStatus = 0;
        }
      }

      if (status === 0xff) {
        // Meta Event
        if (cursor >= trackEnd) break;
        const metaType = bytes[cursor++];
        const metaLen = readVlq();
        const dataStart = cursor;
        const dataEnd = Math.min(trackEnd, dataStart + metaLen);

        if (metaType === 0x03 && metaLen > 0 && !trackName) {
          trackName = decodeTextBytes(bytes, dataStart, metaLen);
        } else if (metaType === 0x51 && metaLen === 3 && dataStart + 3 <= trackEnd) {
          const usPerQuarter =
            (bytes[dataStart] << 16) | (bytes[dataStart + 1] << 8) | bytes[dataStart + 2];
          if (usPerQuarter > 0) {
            bpm = Math.max(30, Math.min(260, Math.round(60000000 / usPerQuarter)));
          }
        } else if (metaType === 0x58 && metaLen >= 2 && dataStart + 2 <= trackEnd) {
          const num = Math.max(1, Math.min(12, bytes[dataStart]));
          const denPow = Math.min(4, bytes[dataStart + 1]);
          const den = Math.pow(2, denPow);
          // Capture primary time signature once (first non-trivial or opening meter)
          if (tick === 0 || allNotes.length === 0) {
            timeSignature = { numerator: num, denominator: den };
          }
        } else if (metaType === 0x59 && metaLen >= 2 && dataStart + 2 <= trackEnd) {
          const rawSf = bytes[dataStart];
          const sf = rawSf > 127 ? rawSf - 256 : rawSf;
          if (!metaKeySignature && sf in KEY_SIGNATURES_BY_SF) {
            metaKeySignature = KEY_SIGNATURES_BY_SF[sf];
          }
        } else if (metaType === 0x2f) {
          cursor = trackEnd;
          break;
        }

        cursor = dataEnd;
      } else if (status === 0xf0 || status === 0xf7) {
        // SysEx
        const sysExLen = readVlq();
        cursor = Math.min(trackEnd, cursor + sysExLen);
      } else {
        const msgType = status & 0xf0;
        const channel = status & 0x0f;

        if (msgType === 0xc0 || msgType === 0xd0) {
          if (cursor < trackEnd) cursor += 1;
        } else {
          if (cursor + 1 >= trackEnd) {
            cursor = trackEnd;
            break;
          }
          const d1 = bytes[cursor++];
          const d2 = bytes[cursor++];

          // Skip GM Drum Channel (channel 10 -> index 9)
          if (channel !== 9) {
            if (msgType === 0x90) {
              if (d2 > 0) {
                const k = `${channel}_${d1}`;
                const stack = openNotes.get(k) || [];
                stack.push({ startTick: tick, velocity: d2 });
                openNotes.set(k, stack);
              } else {
                closeNote(channel, d1, tick);
              }
            } else if (msgType === 0x80) {
              closeNote(channel, d1, tick);
            }
          }
        }
      }
    }

    // Close any dangling notes at end of track
    for (const [k, stack] of openNotes.entries()) {
      const ch = parseInt(k.split('_')[0], 10);
      const midi = parseInt(k.split('_')[1], 10);
      for (const open of stack) {
        const noteObj: MidiRawNote = {
          midi,
          startTick: open.startTick,
          endTick: Math.max(open.startTick + Math.round(ppq * 0.5), tick),
          velocity: open.velocity,
          trackIndex: trackIdx,
          channel: ch,
        };
        trackNotes.push(noteObj);
        allNotes.push(noteObj);
      }
    }

    if (trackNotes.length > 0) {
      const sortedMidis = trackNotes.map(n => n.midi).sort((a, b) => a - b);
      trackSummaries.push({
        index: trackIdx,
        name: trackName || `Ścieżka ${trackIdx + 1}`,
        noteCount: trackNotes.length,
        minMidi: sortedMidis[0],
        maxMidi: sortedMidis[sortedMidis.length - 1],
        medianMidi: sortedMidis[Math.floor(sortedMidis.length / 2)],
      });
    }

    cursor = trackEnd;
  }

  if (allNotes.length === 0) {
    throw new Error('Plik MIDI nie zawiera żadnych nut fortepianowych/melodycznych (poza ewentualną perkusją).');
  }

  allNotes.sort((a, b) => a.startTick - b.startTick || a.midi - b.midi);

  const detectedKeySignature = metaKeySignature ?? estimateKeyFromNotes(allNotes);

  return {
    fileName,
    format,
    ppq,
    bpm,
    timeSignature,
    detectedKeySignature,
    keySource: metaKeySignature ? 'meta' : 'estimated',
    tracks: trackSummaries,
    notes: allNotes,
  };
}

interface DurationSpec {
  beats: number;
  duration: NoteDuration;
  dotted?: boolean;
}

const ALL_DURATION_SPECS: DurationSpec[] = [
  { beats: 4.0, duration: 'whole' },
  { beats: 3.0, duration: 'half', dotted: true },
  { beats: 2.0, duration: 'half' },
  { beats: 1.5, duration: 'quarter', dotted: true },
  { beats: 1.0, duration: 'quarter' },
  { beats: 0.75, duration: 'eighth', dotted: true },
  { beats: 0.5, duration: 'eighth' },
  { beats: 0.25, duration: 'sixteenth' },
];

function quantizeDurationSpec(
  rawBeats: number,
  maxBeatsAllowed: number,
  grid: MidiQuantizeGrid
): DurationSpec {
  const minBeats = grid === '1/16' ? 0.25 : 0.5;
  const pool = ALL_DURATION_SPECS.filter(
    s => s.beats >= minBeats - 1e-6 && s.beats <= maxBeatsAllowed + 1e-6
  );
  if (pool.length === 0) {
    return { beats: minBeats, duration: minBeats === 0.25 ? 'sixteenth' : 'eighth' };
  }
  const target = Math.max(minBeats, Math.min(maxBeatsAllowed, rawBeats));
  let best = pool[pool.length - 1];
  let bestDiff = Infinity;
  for (const spec of pool) {
    const diff = Math.abs(spec.beats - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = spec;
    }
  }
  return best;
}

function decomposeSilenceToRests(
  startBeat: number,
  endBeat: number,
  clef: 'treble' | 'bass',
  gridStep: number
): MelodyRestDef[] {
  const rests: MelodyRestDef[] = [];
  let pos = Math.round(startBeat / gridStep) * gridStep;
  const limit = Math.round(endBeat / gridStep) * gridStep;

  const baseRestSpecs: DurationSpec[] = [
    { beats: 2.0, duration: 'half' },
    { beats: 1.5, duration: 'quarter', dotted: true },
    { beats: 1.0, duration: 'quarter' },
    { beats: 0.75, duration: 'eighth', dotted: true },
    { beats: 0.5, duration: 'eighth' },
    { beats: 0.25, duration: 'sixteenth' },
  ];
  const restSpecs: DurationSpec[] = baseRestSpecs.filter(s => s.beats >= gridStep - 1e-6);

  let guard = 0;
  while (limit - pos >= gridStep - 1e-6 && guard < 16) {
    guard++;
    const rem = limit - pos;
    // Prefer beat-aligned rests (e.g. if off-beat at 0.5, emit an eighth rest first to land cleanly on beat 1)
    const isOnBeat = Math.abs(pos - Math.round(pos)) < 0.01;
    const isHalfMeasure = Math.abs(pos) < 0.01 || Math.abs(pos - 2) < 0.01;

    let chosen: DurationSpec | undefined;
    for (const spec of restSpecs) {
      if (spec.beats > rem + 1e-6) continue;
      if (spec.beats >= 2.0 && !isHalfMeasure) continue;
      if (spec.beats >= 1.0 && !isOnBeat) continue;
      if (spec.dotted && !isOnBeat) continue;
      chosen = spec;
      break;
    }
    if (!chosen) {
      chosen = restSpecs.find(s => s.beats <= rem + 1e-6) || {
        beats: gridStep,
        duration: gridStep <= 0.25 ? 'sixteenth' : 'eighth',
      };
    }

    rests.push({
      offsetBeats: Math.round(pos * 100) / 100,
      clef,
      duration: chosen.duration,
      dotted: chosen.dotted,
    });
    pos += chosen.beats;
  }

  return rests;
}

export function buildMelodyFromParsedMidi(
  parsed: ParsedMidiData,
  options: MidiBuildOptions
): BuiltMidiResult {
  const includedSet = new Set(options.includedTrackIndices);
  const activeNotes = parsed.notes.filter(n => includedSet.has(n.trackIndex));
  if (activeNotes.length === 0) {
    throw new Error('Nie wybrano żadnej ścieżki zawierającej nuty.');
  }

  const gridStep = options.quantizeGrid === '1/16' ? 0.25 : 0.5;
  const ts = parsed.timeSignature || { numerator: 4, denominator: 4 };
  const measureBeats = Math.max(1, (ts.numerator * 4) / ts.denominator);
  const maxMeasuresCap = options.maxMeasures ?? 120;

  // Determine track-to-clef map for 'auto' mode when multiple melodic tracks exist
  const trackClefMap = new Map<number, 'treble' | 'bass'>();
  if (options.handSplitMode === 'auto') {
    const activeTrackSummaries = parsed.tracks.filter(t => includedSet.has(t.index));
    if (activeTrackSummaries.length >= 2) {
      const sortedByMedian = [...activeTrackSummaries].sort((a, b) => b.medianMidi - a.medianMidi);
      const highestMedian = sortedByMedian[0].medianMidi;
      const lowestMedian = sortedByMedian[sortedByMedian.length - 1].medianMidi;
      if (highestMedian - lowestMedian >= 6) {
        const midpoint = (highestMedian + lowestMedian) / 2;
        for (const t of activeTrackSummaries) {
          trackClefMap.set(t.index, t.medianMidi >= Math.min(60, midpoint) ? 'treble' : 'bass');
        }
      }
    }
  }

  interface PlacedNote {
    measureIdx: number;
    offsetBeats: number;
    durationBeats: number;
    duration: NoteDuration;
    dotted?: boolean;
    clef: 'treble' | 'bass';
    midi: number;
    pitch: string;
  }

  const placed: PlacedNote[] = [];
  const usedDurationSet = new Set<NoteDuration>();

  for (const raw of activeNotes) {
    const startBeatsRaw = raw.startTick / parsed.ppq;
    const rawDurBeats = Math.max(gridStep, (raw.endTick - raw.startTick) / parsed.ppq);
    const quantStart = Math.max(0, Math.round(startBeatsRaw / gridStep) * gridStep);
    const measureIdx = Math.floor((quantStart + 1e-6) / measureBeats);
    const offsetBeats = Math.round((quantStart - measureIdx * measureBeats) / gridStep) * gridStep;

    const remainingInMeasure = Math.max(gridStep, measureBeats - offsetBeats);
    const durSpec = quantizeDurationSpec(rawDurBeats, remainingInMeasure, options.quantizeGrid);

    let clef: 'treble' | 'bass' = 'treble';
    if (options.handSplitMode === 'treble-only') {
      clef = 'treble';
    } else if (options.handSplitMode === 'bass-only') {
      clef = 'bass';
    } else if (options.handSplitMode === 'auto' && trackClefMap.has(raw.trackIndex)) {
      clef = trackClefMap.get(raw.trackIndex)!;
    } else {
      clef = raw.midi >= 60 ? 'treble' : 'bass';
    }

    const playableMidi = clampPianoRange(raw.midi);
    const pitch = midiToTokenForKey(playableMidi, options.keySignature);

    placed.push({
      measureIdx,
      offsetBeats,
      durationBeats: durSpec.beats,
      duration: durSpec.duration,
      dotted: durSpec.dotted,
      clef,
      midi: playableMidi,
      pitch,
    });
    usedDurationSet.add(durSpec.duration);
  }

  // Group into measures, trimming leading & trailing completely empty bars
  const maxRawMeasureIdx = Math.max(...placed.map(p => p.measureIdx));
  const minRawMeasureIdx = Math.min(...placed.map(p => p.measureIdx));

  const rawMeasures: MelodyMeasureDef[] = [];
  let maxNotesPerBeat = 1;
  let hasAccidentals = false;
  const sigScaleSet = new Set(KEY_SCALE_PCS[options.keySignature]);

  const effectiveEndIdx = Math.min(maxRawMeasureIdx, minRawMeasureIdx + maxMeasuresCap - 1);
  const truncatedMeasures = Math.max(0, maxRawMeasureIdx - effectiveEndIdx);

  for (let mIdx = minRawMeasureIdx; mIdx <= effectiveEndIdx; mIdx++) {
    const mNotes = placed.filter(p => p.measureIdx === mIdx);

    // Group by offsetBeats
    const offsetMap = new Map<number, PlacedNote[]>();
    for (const n of mNotes) {
      const key = Math.round(n.offsetBeats * 100) / 100;
      const list = offsetMap.get(key) || [];
      list.push(n);
      offsetMap.set(key, list);
    }

    const sortedOffsets = Array.from(offsetMap.keys()).sort((a, b) => a - b);
    const events: MelodyEventDef[] = [];
    const clefSpans: Record<'treble' | 'bass', Array<{ start: number; end: number }>> = {
      treble: [],
      bass: [],
    };

    for (const off of sortedOffsets) {
      const group = offsetMap.get(off)!;
      const trebleSeen = new Map<number, PlacedNote>();
      const bassSeen = new Map<number, PlacedNote>();

      for (const n of group) {
        if (!sigScaleSet.has(((n.midi % 12) + 12) % 12)) {
          hasAccidentals = true;
        }
        const targetMap = n.clef === 'treble' ? trebleSeen : bassSeen;
        const existing = targetMap.get(n.midi);
        if (!existing || n.durationBeats > existing.durationBeats) {
          targetMap.set(n.midi, n);
        }
      }

      // Limit simultaneous voices per clef to at most 4 (outermost + inner voices) for readable piano sight-reading
      const pickPlayableVoices = (map: Map<number, PlacedNote>): MelodyTimedNoteDef[] => {
        const sorted = Array.from(map.values()).sort((a, b) => a.midi - b.midi);
        const chosen =
          sorted.length <= 4
            ? sorted
            : [sorted[0], sorted[1], sorted[sorted.length - 2], sorted[sorted.length - 1]];
        return chosen.map(item => ({
          pitch: item.pitch,
          duration: item.duration,
          dotted: item.dotted,
        }));
      };

      const trebleTimed = pickPlayableVoices(trebleSeen);
      const bassTimed = pickPlayableVoices(bassSeen);
      const totalAtOffset = trebleTimed.length + bassTimed.length;
      if (totalAtOffset > maxNotesPerBeat) {
        maxNotesPerBeat = totalAtOffset;
      }

      for (const n of trebleSeen.values()) {
        clefSpans.treble.push({ start: off, end: Math.min(measureBeats, off + n.durationBeats) });
      }
      for (const n of bassSeen.values()) {
        clefSpans.bass.push({ start: off, end: Math.min(measureBeats, off + n.durationBeats) });
      }

      if (trebleTimed.length > 0 || bassTimed.length > 0) {
        events.push({
          offsetBeats: off,
          ...(trebleTimed.length > 0 ? { treble: trebleTimed } : {}),
          ...(bassTimed.length > 0 ? { bass: bassTimed } : {}),
        });
      }
    }

    // Compute genuine silent rests per clef (only where NO note is ringing on that clef)
    const rests: MelodyRestDef[] = [];
    (['treble', 'bass'] as const).forEach(clef => {
      const spans = clefSpans[clef].sort((a, b) => a.start - b.start);
      if (spans.length === 0) {
        rests.push({
          offsetBeats: 0,
          clef,
          duration: 'whole',
        });
        return;
      }
      // Merge overlapping spans
      const merged: Array<{ start: number; end: number }> = [];
      for (const s of spans) {
        if (merged.length === 0 || s.start > merged[merged.length - 1].end + 0.01) {
          merged.push({ ...s });
        } else {
          merged[merged.length - 1].end = Math.max(merged[merged.length - 1].end, s.end);
        }
      }

      let cursorBeat = 0;
      for (const span of merged) {
        if (span.start - cursorBeat >= gridStep - 0.01) {
          rests.push(...decomposeSilenceToRests(cursorBeat, span.start, clef, gridStep));
        }
        cursorBeat = Math.max(cursorBeat, span.end);
      }
      if (measureBeats - cursorBeat >= gridStep - 0.01) {
        rests.push(...decomposeSilenceToRests(cursorBeat, measureBeats, clef, gridStep));
      }
    });

    if (events.length > 0) {
      rawMeasures.push({ events, rests });
    }
  }

  // Trim any trailing empty measures
  while (
    rawMeasures.length > 1 &&
    (!rawMeasures[rawMeasures.length - 1].events || rawMeasures[rawMeasures.length - 1].events!.length === 0)
  ) {
    rawMeasures.pop();
  }

  const hasFastNotes = usedDurationSet.has('eighth') || usedDurationSet.has('sixteenth');
  let difficulty: MelodyDifficulty = 'Łatwa';
  if (maxNotesPerBeat >= 4 || (hasAccidentals && hasFastNotes && maxNotesPerBeat >= 2)) {
    difficulty = 'Zaawansowana';
  } else if (maxNotesPerBeat >= 2 || hasFastNotes || hasAccidentals) {
    difficulty = 'Średnia';
  }

  const cleanTitle = (options.title || '').trim() || parsed.fileName.replace(/\.(mid|midi)$/i, '') || 'Utwór MIDI';
  const effectiveKeySignature = options.keySignature || parsed.detectedKeySignature || 'C Major';

  const melody: MelodyDefinition = {
    id: `midi-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: cleanTitle,
    subtitle: `Import MIDI • ${ts.numerator}/${ts.denominator} • ~${parsed.bpm} BPM`,
    difficulty,
    keySignature: effectiveKeySignature,
    maxNotesPerBeat: Math.max(1, maxNotesPerBeat),
    usesAccidentals: hasAccidentals,
    timeSignature: ts,
    isImported: true,
    bpm: parsed.bpm,
    measures: rawMeasures,
  };

  return {
    melody,
    usedDurations: Array.from(usedDurationSet),
    trimmedLeadingMeasures: minRawMeasureIdx,
    truncatedMeasures,
  };
}
