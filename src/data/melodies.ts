import { KEYBOARD_COLLECTION } from './keyboardCollection';
import { EXTRA_MELODIES } from './melodiesExtra';
import { POLISH_CAROLS } from './polishCarols';

export type MelodyDifficulty = 'Łatwa' | 'Średnia' | 'Zaawansowana' | 'Kolędy';

export type MelodyKeySignature =
  | 'C Major'
  | 'G Major'
  | 'D Major'
  | 'A Major'
  | 'E Major'
  | 'B Major'
  | 'F# Major'
  | 'F Major'
  | 'Bb Major'
  | 'Eb Major'
  | 'Ab Major'
  | 'Db Major'
  | 'Gb Major';

export const ALL_MELODY_KEYS: MelodyKeySignature[] = [
  'C Major',
  'G Major',
  'D Major',
  'A Major',
  'E Major',
  'B Major',
  'F# Major',
  'F Major',
  'Bb Major',
  'Eb Major',
  'Ab Major',
  'Db Major',
  'Gb Major',
];

export type NoteDuration = 'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth';

export interface MelodyBeatDef {
  treble?: string[];
  bass?: string[];
}

export interface MelodyTimedNoteDef {
  pitch: string;
  duration: NoteDuration;
  dotted?: boolean;
}

export interface MelodyEventDef {
  /** Offset in quarter-note beats from start of measure (e.g. 0, 0.5, 1, 1.5, 2...) */
  offsetBeats: number;
  treble?: MelodyTimedNoteDef[];
  bass?: MelodyTimedNoteDef[];
}

export interface MelodyRestDef {
  offsetBeats: number;
  clef: 'treble' | 'bass';
  duration: NoteDuration;
  dotted?: boolean;
}

export interface MelodyMeasureDef {
  beats?: [MelodyBeatDef, MelodyBeatDef, MelodyBeatDef, MelodyBeatDef];
  events?: MelodyEventDef[];
  rests?: MelodyRestDef[];
}

export interface MelodyTimeSignature {
  numerator: number;
  denominator: number;
}

export interface MelodyDefinition {
  id: string;
  title: string;
  subtitle: string;
  difficulty: MelodyDifficulty;
  keySignature: MelodyKeySignature;
  maxNotesPerBeat: number;
  usesAccidentals: boolean;
  timeSignature?: MelodyTimeSignature;
  isImported?: boolean;
  bpm?: number;
  measures: MelodyMeasureDef[];
}

export interface CompiledMelodyNote {
  id: number;
  displayPitch: string;
  actualPitch: string;
  x: number;
  beatIndex: number;
  clef: 'treble' | 'bass';
  isMissed?: boolean;
  isHit?: boolean;
  accidental?: '♯' | '♭' | '♮' | null;
  duration?: NoteDuration;
  dotted?: boolean;
  offsetBeats?: number;
}

export interface CompiledMelodyRest {
  id: number;
  x: number;
  clef: 'treble' | 'bass';
  duration: NoteDuration;
  dotted?: boolean;
}

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

const KEY_SIGNATURE_ACCIDENTALS: Record<string, { sharps: string[]; flats: string[] }> = {
  'C Major': { sharps: [], flats: [] },
  'G Major': { sharps: ['F'], flats: [] },
  'D Major': { sharps: ['F', 'C'], flats: [] },
  'A Major': { sharps: ['F', 'C', 'G'], flats: [] },
  'E Major': { sharps: ['F', 'C', 'G', 'D'], flats: [] },
  'B Major': { sharps: ['F', 'C', 'G', 'D', 'A'], flats: [] },
  'F# Major': { sharps: ['F', 'C', 'G', 'D', 'A', 'E'], flats: [] },
  'F Major': { sharps: [], flats: ['B'] },
  'Bb Major': { sharps: [], flats: ['B', 'E'] },
  'Eb Major': { sharps: [], flats: ['B', 'E', 'A'] },
  'Ab Major': { sharps: [], flats: ['B', 'E', 'A', 'D'] },
  'Db Major': { sharps: [], flats: ['B', 'E', 'A', 'D', 'G'] },
  'Gb Major': { sharps: [], flats: ['B', 'E', 'A', 'D', 'G', 'C'] },
};

const KEY_TONIC_INFO: Record<
  MelodyKeySignature,
  { letter: string; mod: 'sharp' | 'flat' | 'natural'; semitone: number }
> = {
  'C Major': { letter: 'C', mod: 'natural', semitone: 0 },
  'G Major': { letter: 'G', mod: 'natural', semitone: 7 },
  'D Major': { letter: 'D', mod: 'natural', semitone: 2 },
  'A Major': { letter: 'A', mod: 'natural', semitone: 9 },
  'E Major': { letter: 'E', mod: 'natural', semitone: 4 },
  'B Major': { letter: 'B', mod: 'natural', semitone: 11 },
  'F# Major': { letter: 'F', mod: 'sharp', semitone: 6 },
  'F Major': { letter: 'F', mod: 'natural', semitone: 5 },
  'Bb Major': { letter: 'B', mod: 'flat', semitone: 10 },
  'Eb Major': { letter: 'E', mod: 'flat', semitone: 3 },
  'Ab Major': { letter: 'A', mod: 'flat', semitone: 8 },
  'Db Major': { letter: 'D', mod: 'flat', semitone: 1 },
  'Gb Major': { letter: 'G', mod: 'flat', semitone: 6 },
};

const CHROMATIC_SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NATURAL_SEMITONES: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

function parseMelodyToken(token: string): {
  letter: string;
  mod: 'sharp' | 'flat' | 'natural';
  octave: number;
} {
  const match = token.trim().match(/^([A-G])([#bn♯♭♮]?)(-?\d+)$/);
  if (!match) {
    return { letter: 'C', mod: 'natural', octave: 4 };
  }
  const letter = match[1];
  const sym = match[2];
  const octave = parseInt(match[3], 10);

  let mod: 'sharp' | 'flat' | 'natural' = 'natural';
  if (sym === '#' || sym === '♯') mod = 'sharp';
  else if (sym === 'b' || sym === '♭') mod = 'flat';

  return { letter, mod, octave };
}

function getTokenMidi(letter: string, mod: 'sharp' | 'flat' | 'natural', octave: number): number {
  const baseSemitone = NATURAL_SEMITONES[letter] ?? 0;
  const offset = mod === 'sharp' ? 1 : mod === 'flat' ? -1 : 0;
  return (octave + 1) * 12 + baseSemitone + offset;
}

function midiToCanonicalActualPitch(midi: number): string {
  const noteName = CHROMATIC_SHARPS[((midi % 12) + 12) % 12];
  const actualOctave = Math.floor(midi / 12) - 1;
  return `${noteName}${actualOctave}`;
}

function computeTranspositionParams(
  melody: MelodyDefinition,
  targetKey: MelodyKeySignature
): { semitoneShift: number; stepShift: number } {
  if (targetKey === melody.keySignature) {
    return { semitoneShift: 0, stepShift: 0 };
  }

  let minMidi = 127;
  let maxMidi = 0;
  for (const measure of melody.measures) {
    if (measure.events && measure.events.length > 0) {
      for (const ev of measure.events) {
        for (const item of [...(ev.treble || []), ...(ev.bass || [])]) {
          const p = parseMelodyToken(item.pitch);
          const midi = getTokenMidi(p.letter, p.mod, p.octave);
          if (midi < minMidi) minMidi = midi;
          if (midi > maxMidi) maxMidi = midi;
        }
      }
    } else if (measure.beats) {
      for (const beat of measure.beats) {
        for (const token of [...(beat.treble || []), ...(beat.bass || [])]) {
          const p = parseMelodyToken(token);
          const midi = getTokenMidi(p.letter, p.mod, p.octave);
          if (midi < minMidi) minMidi = midi;
          if (midi > maxMidi) maxMidi = midi;
        }
      }
    }
  }

  const srcInfo = KEY_TONIC_INFO[melody.keySignature] || KEY_TONIC_INFO['C Major'];
  const tgtInfo = KEY_TONIC_INFO[targetKey] || KEY_TONIC_INFO['C Major'];
  const rawDiff = (((tgtInfo.semitone - srcInfo.semitone) % 12) + 12) % 12;

  const candidates = Array.from(
    new Set([rawDiff - 12, rawDiff, rawDiff + 12, rawDiff - 24])
  );

  // Prefer shifts keeping notes inside C2..C7 (36..96), then inside C2..C6 (36..84), then smallest interval shift
  candidates.sort((a, b) => {
    const aInKeyboard = minMidi + a >= 36 && maxMidi + a <= 96 ? 0 : 1;
    const bInKeyboard = minMidi + b >= 36 && maxMidi + b <= 96 ? 0 : 1;
    if (aInKeyboard !== bInKeyboard) return aInKeyboard - bInKeyboard;

    const aInCompact = minMidi + a >= 36 && maxMidi + a <= 84 ? 0 : 1;
    const bInCompact = minMidi + b >= 36 && maxMidi + b <= 84 ? 0 : 1;
    if (aInCompact !== bInCompact) return aInCompact - bInCompact;

    return Math.abs(a) - Math.abs(b);
  });

  const semitoneShift = candidates[0] ?? 0;

  const srcTonicMidi = 60 + srcInfo.semitone;
  const srcTonicAbsStep = 4 * 7 + LETTERS.indexOf(srcInfo.letter);
  const tgtTonicMidi = srcTonicMidi + semitoneShift;
  const tgtNaturalSemitone = NATURAL_SEMITONES[tgtInfo.letter];
  const tgtModVal = tgtInfo.mod === 'sharp' ? 1 : tgtInfo.mod === 'flat' ? -1 : 0;
  const tgtOctave = Math.round((tgtTonicMidi - tgtNaturalSemitone - tgtModVal) / 12) - 1;
  const tgtTonicAbsStep = tgtOctave * 7 + LETTERS.indexOf(tgtInfo.letter);

  return {
    semitoneShift,
    stepShift: tgtTonicAbsStep - srcTonicAbsStep,
  };
}

export function getMelodyEffectiveUsesAccidentals(
  melody: MelodyDefinition,
  targetKey?: MelodyKeySignature
): boolean {
  const effectiveKey = targetKey || melody.keySignature;
  if (effectiveKey === melody.keySignature) return melody.usesAccidentals;
  if (melody.usesAccidentals) return true;
  for (let i = 0; i < melody.measures.length; i++) {
    const notes = compileMelodyMeasure(melody, i, effectiveKey);
    if (notes.some((n) => n.accidental !== null && n.accidental !== undefined)) {
      return true;
    }
  }
  return false;
}

export function compileMelodyMeasureWithRests(
  melody: MelodyDefinition,
  measureIndex: number,
  targetKeySignature?: MelodyKeySignature
): {
  notes: CompiledMelodyNote[];
  rests: CompiledMelodyRest[];
  hasExplicitRests: boolean;
} {
  const measureDef = melody.measures[measureIndex];
  if (!measureDef) return { notes: [], rests: [], hasExplicitRests: false };

  const effectiveKey = targetKeySignature || melody.keySignature;
  const { semitoneShift, stepShift } = computeTranspositionParams(melody, effectiveKey);
  const sig = KEY_SIGNATURE_ACCIDENTALS[effectiveKey] || { sharps: [], flats: [] };
  const measureAccidentals = new Map<string, 'sharp' | 'flat' | 'natural'>();
  const compiled: CompiledMelodyNote[] = [];
  const compiledRests: CompiledMelodyRest[] = [];
  const baseId = Date.now() + measureIndex * 100;
  let noteSeq = 0;

  const ENHARMONIC_OPTIONS: Array<Array<{ letter: string; mod: 'sharp' | 'flat' | 'natural'; octDelta: number }>> = [
    [{ letter: 'C', mod: 'natural', octDelta: 0 }], // 0: C
    [{ letter: 'C', mod: 'sharp', octDelta: 0 }, { letter: 'D', mod: 'flat', octDelta: 0 }], // 1: C#/Db
    [{ letter: 'D', mod: 'natural', octDelta: 0 }], // 2: D
    [{ letter: 'D', mod: 'sharp', octDelta: 0 }, { letter: 'E', mod: 'flat', octDelta: 0 }], // 3: D#/Eb
    [{ letter: 'E', mod: 'natural', octDelta: 0 }], // 4: E
    [{ letter: 'F', mod: 'natural', octDelta: 0 }], // 5: F
    [{ letter: 'F', mod: 'sharp', octDelta: 0 }, { letter: 'G', mod: 'flat', octDelta: 0 }], // 6: F#/Gb
    [{ letter: 'G', mod: 'natural', octDelta: 0 }], // 7: G
    [{ letter: 'G', mod: 'sharp', octDelta: 0 }, { letter: 'A', mod: 'flat', octDelta: 0 }], // 8: G#/Ab
    [{ letter: 'A', mod: 'natural', octDelta: 0 }], // 9: A
    [{ letter: 'A', mod: 'sharp', octDelta: 0 }, { letter: 'B', mod: 'flat', octDelta: 0 }], // 10: A#/Bb
    [{ letter: 'B', mod: 'natural', octDelta: 0 }], // 11: B
  ];

  // Normalize measure into unified timed events
  const ts = melody.timeSignature || { numerator: 4, denominator: 4 };
  const measureBeats = Math.max(1, (ts.numerator * 4) / ts.denominator);
  const isEventMeasure = Boolean(measureDef.events);

  interface NormalizedSlot {
    offsetBeats: number;
    xPos: number;
    treble: MelodyTimedNoteDef[];
    bass: MelodyTimedNoteDef[];
  }

  let slots: NormalizedSlot[] = [];

  if (measureDef.events) {
    const sortedEvents = [...measureDef.events]
      .filter(ev => (ev.treble && ev.treble.length > 0) || (ev.bass && ev.bass.length > 0))
      .sort((a, b) => a.offsetBeats - b.offsetBeats);

    // Reserve left area for clef + key signature + optional time signature + first accidental clearance
    const sigCount = sig.sharps.length + sig.flats.length;
    const sigEndX = 100 + sigCount * 24 + (melody.timeSignature ? 46 : 16);
    const startX = Math.max(melody.timeSignature ? 305 : 285, sigEndX + 48);
    const endX = 930;
    const usableSpan = endX - startX;

    // Initial proportional X based on beat position inside measure
    const rawXs = sortedEvents.map(ev =>
      startX + (Math.max(0, Math.min(measureBeats - 0.125, ev.offsetBeats)) / measureBeats) * usableSpan
    );

    // Enforce minimum horizontal clearance between sequential attack columns so dense 1/8 & 1/16 passages never collide
    const minGap = sortedEvents.length > 1
      ? Math.min(44, Math.floor((endX - startX) / Math.max(1, sortedEvents.length - 1)) - 2)
      : 44;

    for (let i = 1; i < rawXs.length; i++) {
      if (rawXs[i] - rawXs[i - 1] < minGap) {
        rawXs[i] = rawXs[i - 1] + minGap;
      }
    }
    // Compress smoothly back into [startX, endX] if pushed past endX
    if (rawXs.length > 1 && rawXs[rawXs.length - 1] > endX) {
      const overflow = rawXs[rawXs.length - 1] - endX;
      const firstX = rawXs[0];
      const currentSpan = Math.max(1, rawXs[rawXs.length - 1] - firstX);
      const targetSpan = Math.max(1, (endX - firstX));
      for (let i = 0; i < rawXs.length; i++) {
        rawXs[i] = firstX + ((rawXs[i] - firstX) / currentSpan) * targetSpan;
      }
      void overflow;
    }

    slots = sortedEvents.map((ev, idx) => ({
      offsetBeats: ev.offsetBeats,
      xPos: Math.round(rawXs[idx]),
      treble: ev.treble || [],
      bass: ev.bass || [],
    }));

    // Map rests onto the same beat -> X coordinate mapping (interpolated against slots or linear grid)
    if (measureDef.rests && measureDef.rests.length > 0) {
      const mapOffsetToX = (offset: number): number => {
        if (slots.length === 0) {
          return Math.round(startX + (offset / measureBeats) * usableSpan);
        }
        // Check exact or nearest bracketing event offsets
        for (let i = 0; i < slots.length; i++) {
          if (Math.abs(slots[i].offsetBeats - offset) < 0.01) {
            return slots[i].xPos;
          }
        }
        let prevIdx = -1;
        let nextIdx = -1;
        for (let i = 0; i < slots.length; i++) {
          if (slots[i].offsetBeats < offset) prevIdx = i;
          if (slots[i].offsetBeats > offset && nextIdx === -1) nextIdx = i;
        }
        if (prevIdx !== -1 && nextIdx !== -1) {
          const t = (offset - slots[prevIdx].offsetBeats) / Math.max(0.01, slots[nextIdx].offsetBeats - slots[prevIdx].offsetBeats);
          return Math.round(slots[prevIdx].xPos + t * (slots[nextIdx].xPos - slots[prevIdx].xPos));
        }
        if (prevIdx !== -1) {
          const prevOff = slots[prevIdx].offsetBeats;
          const prevX = slots[prevIdx].xPos;
          const remBeats = Math.max(0.25, measureBeats - prevOff);
          const t = (offset - prevOff) / remBeats;
          return Math.round(prevX + t * (endX - prevX));
        }
        if (nextIdx !== -1) {
          const nextOff = slots[nextIdx].offsetBeats;
          const nextX = slots[nextIdx].xPos;
          const t = offset / Math.max(0.25, nextOff);
          return Math.round(startX + t * (nextX - startX));
        }
        return Math.round(startX + (offset / measureBeats) * usableSpan);
      };

      measureDef.rests.forEach((r, rIdx) => {
        const rx = r.duration === 'whole' ? 580 : mapOffsetToX(r.offsetBeats);
        compiledRests.push({
          id: baseId + 9000 + rIdx,
          x: rx,
          clef: r.clef,
          duration: r.duration,
          dotted: r.dotted,
        });
      });
    }
  } else if (measureDef.beats) {
    const beatXs = [300, 500, 700, 900];
    slots = measureDef.beats.map((b, beatIndex) => ({
      offsetBeats: beatIndex,
      xPos: beatXs[beatIndex] ?? 300 + beatIndex * 200,
      treble: (b.treble || []).map(p => ({ pitch: p, duration: 'quarter' as NoteDuration })),
      bass: (b.bass || []).map(p => ({ pitch: p, duration: 'quarter' as NoteDuration })),
    }));
  }

  slots.forEach((slot, beatIndex) => {
    const xPos = slot.xPos;
    const groups: Array<{ clef: 'treble' | 'bass'; notes: MelodyTimedNoteDef[] }> = [
      { clef: 'treble', notes: slot.treble },
      { clef: 'bass', notes: slot.bass },
    ];

    groups.forEach(({ clef, notes: timedNotes }) => {
      const prelim = timedNotes.map((timed) => {
        const parsed = parseMelodyToken(timed.pitch);
        const srcMidi = getTokenMidi(parsed.letter, parsed.mod, parsed.octave);
        const targetMidi = srcMidi + semitoneShift;

        let letter = parsed.letter;
        let octave = parsed.octave;
        let mod = parsed.mod;

        if (semitoneShift !== 0 || stepShift !== 0) {
          let step = parsed.octave * 7 + LETTERS.indexOf(parsed.letter) + stepShift;
          const calc = (s: number) => {
            const l = LETTERS[((s % 7) + 7) % 7];
            const oct = Math.floor(s / 7);
            const natMidi = (oct + 1) * 12 + NATURAL_SEMITONES[l];
            return { l, oct, offset: targetMidi - natMidi };
          };
          let res = calc(step);
          while (res.offset > 1) {
            step += 1;
            res = calc(step);
          }
          while (res.offset < -1) {
            step -= 1;
            res = calc(step);
          }
          letter = res.l;
          octave = res.oct;
          mod = res.offset === 1 ? 'sharp' : res.offset === -1 ? 'flat' : 'natural';
        }

        return {
          letter,
          octave,
          mod,
          targetMidi,
          duration: timed.duration,
          dotted: timed.dotted,
        };
      });

      // If transposition caused an enharmonic visual second (adjacent diatonic steps in the same chord),
      // pick standard enharmonic spellings (e.g. Bb instead of A#, F# instead of Gb) that separate the noteheads
      if (semitoneShift !== 0 && prelim.length > 1) {
        const getDia = (item: { letter: string; octave: number }) =>
          item.octave * 7 + LETTERS.indexOf(item.letter);
        const hasCollision = (arr: typeof prelim) => {
          const steps = arr.map(getDia).sort((a, b) => a - b);
          for (let i = 1; i < steps.length; i++) {
            if (steps[i] - steps[i - 1] <= 1) return true;
          }
          return false;
        };

        if (hasCollision(prelim)) {
          const preferSharp = sig.sharps.length > 0;
          const optionLists = prelim.map((item) => {
            const pc = ((item.targetMidi % 12) + 12) % 12;
            const baseOct = Math.floor(item.targetMidi / 12) - 1;
            const alts = ENHARMONIC_OPTIONS[pc].map((o) => ({
              letter: o.letter,
              octave: baseOct + o.octDelta,
              mod: o.mod,
              targetMidi: item.targetMidi,
              duration: item.duration,
              dotted: item.dotted,
            }));
            // Keep original spelling first, then key-consistent alternatives
            const sortedAlts = [
              item,
              ...alts
                .filter((a) => !(a.letter === item.letter && a.mod === item.mod && a.octave === item.octave))
                .sort((a, b) => {
                  const aScore = (preferSharp && a.mod === 'sharp') || (!preferSharp && a.mod === 'flat') ? 0 : 1;
                  const bScore = (preferSharp && b.mod === 'sharp') || (!preferSharp && b.mod === 'flat') ? 0 : 1;
                  return aScore - bScore;
                }),
            ];
            return sortedAlts;
          });

          const solve = (idx: number, chosen: typeof prelim): typeof prelim | null => {
            if (idx === optionLists.length) {
              return hasCollision(chosen) ? null : chosen;
            }
            for (const cand of optionLists[idx]) {
              const res = solve(idx + 1, [...chosen, cand]);
              if (res) return res;
            }
            return null;
          };

          const resolved = solve(0, []);
          if (resolved) {
            for (let i = 0; i < prelim.length; i++) {
              prelim[i] = resolved[i];
            }
          }
        }
      }

      prelim.forEach(({ letter, octave, mod, targetMidi, duration, dotted }) => {
        const displayPitch = `${letter}${octave}`;
        const actualPitch = midiToCanonicalActualPitch(targetMidi);

        const sigState: 'sharp' | 'flat' | 'natural' = sig.sharps.includes(letter)
          ? 'sharp'
          : sig.flats.includes(letter)
          ? 'flat'
          : 'natural';

        const accKey = `${clef}_${displayPitch}`;
        const currentMod = measureAccidentals.has(accKey)
          ? measureAccidentals.get(accKey)!
          : sigState;

        let accidental: '♯' | '♭' | '♮' | null = null;
        if (mod !== currentMod) {
          if (mod === 'sharp') accidental = '♯';
          else if (mod === 'flat') accidental = '♭';
          else accidental = '♮';
          measureAccidentals.set(accKey, mod);
        }

        noteSeq += 1;
        compiled.push({
          id: baseId + beatIndex * 20 + noteSeq * 0.01,
          displayPitch,
          actualPitch,
          x: xPos,
          beatIndex,
          clef,
          accidental,
          duration,
          dotted,
          offsetBeats: slot.offsetBeats,
        });
      });
    });
  });

  return {
    notes: compiled,
    rests: compiledRests,
    hasExplicitRests: isEventMeasure,
  };
}

export function compileMelodyMeasure(
  melody: MelodyDefinition,
  measureIndex: number,
  targetKeySignature?: MelodyKeySignature
): CompiledMelodyNote[] {
  return compileMelodyMeasureWithRests(melody, measureIndex, targetKeySignature).notes;
}

export function countMelodyTotalNotes(melody: MelodyDefinition): number {
  return melody.measures.reduce((total, m) => {
    if (m.events) {
      return (
        total +
        m.events.reduce(
          (eTotal, ev) => eTotal + (ev.treble?.length || 0) + (ev.bass?.length || 0),
          0
        )
      );
    }
    if (m.beats) {
      return (
        total +
        m.beats.reduce(
          (bTotal, b) => bTotal + (b.treble?.length || 0) + (b.bass?.length || 0),
          0
        )
      );
    }
    return total;
  }, 0);
}

interface ComposedVoiceEntry {
  offset: number;
  pitches: string[];
  duration: NoteDuration;
  dotted?: boolean;
}

interface ComposedRestEntry {
  offset: number;
  duration: NoteDuration;
  dotted?: boolean;
}

const mn = (
  offset: number,
  pitchOrPitches: string | string[],
  duration: NoteDuration = 'quarter',
  dotted = false
): ComposedVoiceEntry => ({
  offset,
  pitches: Array.isArray(pitchOrPitches) ? pitchOrPitches : [pitchOrPitches],
  duration,
  ...(dotted ? { dotted: true } : {}),
});

const mr = (
  offset: number,
  duration: NoteDuration = 'quarter',
  dotted = false
): ComposedRestEntry => ({
  offset,
  duration,
  ...(dotted ? { dotted: true } : {}),
});

function composeMeasure(
  treble: ComposedVoiceEntry[],
  bass: ComposedVoiceEntry[],
  trebleRests: ComposedRestEntry[] = [],
  bassRests: ComposedRestEntry[] = []
): MelodyMeasureDef {
  const byOffset = new Map<number, MelodyEventDef>();
  const getOrCreate = (offsetBeats: number): MelodyEventDef => {
    const key = Math.round(offsetBeats * 1000) / 1000;
    let ev = byOffset.get(key);
    if (!ev) {
      ev = { offsetBeats: key };
      byOffset.set(key, ev);
    }
    return ev;
  };

  for (const item of treble) {
    const ev = getOrCreate(item.offset);
    const timed = item.pitches.map<MelodyTimedNoteDef>((pitch) =>
      item.dotted
        ? { pitch, duration: item.duration, dotted: true }
        : { pitch, duration: item.duration }
    );
    ev.treble = ev.treble ? [...ev.treble, ...timed] : timed;
  }

  for (const item of bass) {
    const ev = getOrCreate(item.offset);
    const timed = item.pitches.map<MelodyTimedNoteDef>((pitch) =>
      item.dotted
        ? { pitch, duration: item.duration, dotted: true }
        : { pitch, duration: item.duration }
    );
    ev.bass = ev.bass ? [...ev.bass, ...timed] : timed;
  }

  const events = Array.from(byOffset.values()).sort((a, b) => a.offsetBeats - b.offsetBeats);
  const rests: MelodyRestDef[] = [
    ...trebleRests.map((r) => ({
      offsetBeats: r.offset,
      clef: 'treble' as const,
      duration: r.duration,
      ...(r.dotted ? { dotted: true } : {}),
    })),
    ...bassRests.map((r) => ({
      offsetBeats: r.offset,
      clef: 'bass' as const,
      duration: r.duration,
      ...(r.dotted ? { dotted: true } : {}),
    })),
  ];

  return rests.length > 0 ? { events, rests } : { events };
}

export const MELODIES: MelodyDefinition[] = [
  {
    id: 'oda-do-radosci',
    title: 'Oda do Radości',
    subtitle: 'L. van Beethoven • Klasyczny temat z prostym basem',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    maxNotesPerBeat: 2,
    usesAccidentals: false,
    measures: [
      {
        beats: [
          { treble: ['E4'], bass: ['C3'] },
          { treble: ['E4'] },
          { treble: ['F4'] },
          { treble: ['G4'], bass: ['G2'] },
        ],
      },
      {
        beats: [
          { treble: ['G4'], bass: ['C3'] },
          { treble: ['F4'] },
          { treble: ['E4'] },
          { treble: ['D4'], bass: ['G2'] },
        ],
      },
      {
        beats: [
          { treble: ['C4'], bass: ['C3'] },
          { treble: ['C4'] },
          { treble: ['D4'] },
          { treble: ['E4'], bass: ['C3'] },
        ],
      },
      {
        beats: [
          { treble: ['E4'], bass: ['G2'] },
          { treble: ['D4'] },
          { treble: ['D4'], bass: ['G3'] },
          { bass: ['G2'] },
        ],
      },
      {
        beats: [
          { treble: ['E4'], bass: ['C3'] },
          { treble: ['E4'] },
          { treble: ['F4'] },
          { treble: ['G4'], bass: ['G2'] },
        ],
      },
      {
        beats: [
          { treble: ['G4'], bass: ['C3'] },
          { treble: ['F4'] },
          { treble: ['E4'] },
          { treble: ['D4'], bass: ['G2'] },
        ],
      },
      {
        beats: [
          { treble: ['C4'], bass: ['C3'] },
          { treble: ['C4'] },
          { treble: ['D4'] },
          { treble: ['E4'], bass: ['G2'] },
        ],
      },
      {
        beats: [
          { treble: ['D4'], bass: ['G2'] },
          { treble: ['C4'] },
          { treble: ['C4'], bass: ['C3', 'G3'] },
          { treble: ['C4'], bass: ['C3'] },
        ],
      },
    ],
  },
  {
    id: 'dla-elizy',
    title: 'Dla Elizy (Motyw)',
    subtitle: 'L. van Beethoven • Chromatyka (D♯, G♯) i arpeggia basowe',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    maxNotesPerBeat: 3,
    usesAccidentals: true,
    measures: [
      {
        beats: [
          { treble: ['E5'], bass: ['A2'] },
          { treble: ['D#5'] },
          { treble: ['E5'] },
          { treble: ['D#5'] },
        ],
      },
      {
        beats: [
          { treble: ['E5'], bass: ['E3'] },
          { treble: ['B4'] },
          { treble: ['D5'] },
          { treble: ['C5'] },
        ],
      },
      {
        beats: [
          { treble: ['A4'], bass: ['A2', 'E3'] },
          { treble: ['C4'] },
          { treble: ['E4'] },
          { treble: ['A4'] },
        ],
      },
      {
        beats: [
          { treble: ['B4'], bass: ['E2', 'E3'] },
          { treble: ['E4'] },
          { treble: ['G#4'] },
          { treble: ['B4'] },
        ],
      },
      {
        beats: [
          { treble: ['C5'], bass: ['A2', 'E3'] },
          { treble: ['E4'] },
          { treble: ['E5'] },
          { treble: ['D#5'] },
        ],
      },
      {
        beats: [
          { treble: ['E5'], bass: ['E3'] },
          { treble: ['B4'] },
          { treble: ['D5'] },
          { treble: ['C5'] },
        ],
      },
      {
        beats: [
          { treble: ['A4'], bass: ['A2', 'E3'] },
          { treble: ['C4'] },
          { treble: ['E4'] },
          { treble: ['A4'] },
        ],
      },
      {
        beats: [
          { treble: ['B4'], bass: ['E2'] },
          { treble: ['C5'] },
          { treble: ['B4'], bass: ['E3'] },
          { treble: ['A4'], bass: ['A2', 'E3'] },
        ],
      },
    ],
  },
  {
    id: 'gwiazdeczka',
    title: 'Świeć, gwiazdeczko',
    subtitle: 'Tradycyjna melodia • Nauka tonacji F-dur (B♭)',
    difficulty: 'Łatwa',
    keySignature: 'F Major',
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      {
        beats: [
          { treble: ['F4'], bass: ['F3'] },
          { treble: ['F4'] },
          { treble: ['C5'], bass: ['C3'] },
          { treble: ['C5'] },
        ],
      },
      {
        beats: [
          { treble: ['D5'], bass: ['Bb2'] },
          { treble: ['D5'] },
          { treble: ['C5'], bass: ['F3'] },
          { bass: ['A3'] },
        ],
      },
      {
        beats: [
          { treble: ['Bb4'], bass: ['Bb2'] },
          { treble: ['Bb4'] },
          { treble: ['A4'], bass: ['F3'] },
          { treble: ['A4'] },
        ],
      },
      {
        beats: [
          { treble: ['G4'], bass: ['C3'] },
          { treble: ['G4'] },
          { treble: ['F4'], bass: ['F3'] },
          { bass: ['C3'] },
        ],
      },
      {
        beats: [
          { treble: ['C5'], bass: ['F3'] },
          { treble: ['C5'] },
          { treble: ['Bb4'], bass: ['G3'] },
          { treble: ['Bb4'] },
        ],
      },
      {
        beats: [
          { treble: ['A4'], bass: ['C3'] },
          { treble: ['A4'] },
          { treble: ['G4'], bass: ['C3', 'G3'] },
          { treble: ['F4'], bass: ['F2', 'F3'] },
        ],
      },
    ],
  },
  {
    id: 'wesoly-taniec',
    title: 'Wesoły Taniec G-dur',
    subtitle: 'Etiuda pięciopalcowa • Czytanie krzyżyka przykluczowego F♯',
    difficulty: 'Łatwa',
    keySignature: 'G Major',
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      {
        beats: [
          { treble: ['G4'], bass: ['G2'] },
          { treble: ['A4'] },
          { treble: ['B4'], bass: ['D3'] },
          { treble: ['D5'] },
        ],
      },
      {
        beats: [
          { treble: ['C5'], bass: ['C3'] },
          { treble: ['B4'] },
          { treble: ['A4'], bass: ['D3'] },
          { treble: ['F#4'] },
        ],
      },
      {
        beats: [
          { treble: ['G4'], bass: ['G2'] },
          { treble: ['B4'] },
          { treble: ['D5'], bass: ['G3'] },
          { treble: ['B4'] },
        ],
      },
      {
        beats: [
          { treble: ['A4'], bass: ['D3'] },
          { treble: ['G4'] },
          { treble: ['F#4'], bass: ['D3'] },
          { treble: ['D4'] },
        ],
      },
      {
        beats: [
          { treble: ['G4'], bass: ['G2', 'D3'] },
          { treble: ['A4'] },
          { treble: ['B4'] },
          { treble: ['C5'], bass: ['C3'] },
        ],
      },
      {
        beats: [
          { treble: ['D5'], bass: ['D3'] },
          { treble: ['F#4'] },
          { treble: ['G4'], bass: ['G2', 'D3'] },
          { treble: ['G4', 'B4'], bass: ['G3'] },
        ],
      },
    ],
  },
  {
    id: 'poranna-rosa',
    title: 'Poranna Rosa',
    subtitle: 'Kompozycja własna • Spokojne arpeggia i śpiewna melodia',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      {
        beats: [
          { treble: ['E5'], bass: ['C3'] },
          { bass: ['G3'] },
          { treble: ['G5'], bass: ['C4'] },
          { treble: ['E5'], bass: ['G3'] },
        ],
      },
      {
        beats: [
          { treble: ['C5'], bass: ['A2'] },
          { bass: ['E3'] },
          { treble: ['E5'], bass: ['A3'] },
          { treble: ['C5'], bass: ['E3'] },
        ],
      },
      {
        beats: [
          { treble: ['A4'], bass: ['F2'] },
          { bass: ['C3'] },
          { treble: ['C5'], bass: ['F3'] },
          { treble: ['D5'], bass: ['C3'] },
        ],
      },
      {
        beats: [
          { treble: ['B4'], bass: ['G2'] },
          { treble: ['D5'], bass: ['D3'] },
          { treble: ['D5'], bass: ['G3'] },
          { treble: ['B4'], bass: ['D3'] },
        ],
      },
      {
        beats: [
          { treble: ['E5'], bass: ['C3'] },
          { treble: ['G5'], bass: ['G3'] },
          { treble: ['A5'], bass: ['C4'] },
          { treble: ['G5'], bass: ['G3'] },
        ],
      },
      {
        beats: [
          { treble: ['F5'], bass: ['F2'] },
          { treble: ['E5'], bass: ['C3'] },
          { treble: ['D5'], bass: ['A3'] },
          { treble: ['C5'], bass: ['F3'] },
        ],
      },
      {
        beats: [
          { treble: ['D5'], bass: ['G2'] },
          { treble: ['F5'], bass: ['D3'] },
          { treble: ['E5'], bass: ['G3'] },
          { treble: ['D5'], bass: ['B3'] },
        ],
      },
      {
        beats: [
          { treble: ['C5'], bass: ['C3', 'G3'] },
          { treble: ['E5'] },
          { treble: ['G5'] },
          { treble: ['C5', 'E5'], bass: ['C3', 'C4'] },
        ],
      },
    ],
  },
  {
    id: 'kanon-d-dur',
    title: 'Kanon w D-dur',
    subtitle: 'J. Pachelbel • Słynna progresja harmoniczna w D-dur (F♯, C♯)',
    difficulty: 'Średnia',
    keySignature: 'D Major',
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      {
        beats: [
          { treble: ['F#5'], bass: ['D3'] },
          { treble: ['D5'], bass: ['A3'] },
          { treble: ['F#5'], bass: ['D4'] },
          { treble: ['A5'] },
        ],
      },
      {
        beats: [
          { treble: ['E5'], bass: ['A2'] },
          { treble: ['C#5'], bass: ['E3'] },
          { treble: ['E5'], bass: ['A3'] },
          { treble: ['A5'] },
        ],
      },
      {
        beats: [
          { treble: ['D5'], bass: ['B2'] },
          { treble: ['B4'], bass: ['F#3'] },
          { treble: ['D5'], bass: ['B3'] },
          { treble: ['F#5'] },
        ],
      },
      {
        beats: [
          { treble: ['C#5'], bass: ['F#2'] },
          { treble: ['A4'], bass: ['C#3'] },
          { treble: ['C#5'], bass: ['F#3'] },
          { treble: ['F#5'] },
        ],
      },
      {
        beats: [
          { treble: ['B4'], bass: ['G2'] },
          { treble: ['D5'], bass: ['D3'] },
          { treble: ['G5'], bass: ['G3'] },
          { treble: ['B5'] },
        ],
      },
      {
        beats: [
          { treble: ['A5'], bass: ['D3'] },
          { treble: ['F#5'], bass: ['A3'] },
          { treble: ['D5'], bass: ['D4'] },
          { treble: ['F#5'] },
        ],
      },
      {
        beats: [
          { treble: ['B4', 'D5'], bass: ['G2', 'G3'] },
          { treble: ['G5'] },
          { treble: ['B4', 'E5'] },
          { treble: ['G5'] },
        ],
      },
      {
        beats: [
          { treble: ['C#5', 'E5'], bass: ['A2', 'A3'] },
          { treble: ['A5'] },
          { treble: ['D5', 'F#5'], bass: ['D3', 'A3'] },
          { treble: ['D5', 'A5'], bass: ['D3'] },
        ],
      },
    ],
  },
  {
    id: 'menuet-g-dur',
    title: 'Menuet w stylu Bacha',
    subtitle: 'Styl barokowy • Polifoniczne prowadzenie obu rąk',
    difficulty: 'Średnia',
    keySignature: 'G Major',
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      {
        beats: [
          { treble: ['D5'], bass: ['G3', 'B3'] },
          { treble: ['G4'] },
          { treble: ['A4'] },
          { treble: ['B4'] },
        ],
      },
      {
        beats: [
          { treble: ['C5'], bass: ['A3'] },
          { treble: ['D5'] },
          { treble: ['G4'], bass: ['B3'] },
          { treble: ['G4'], bass: ['G3'] },
        ],
      },
      {
        beats: [
          { treble: ['E5'], bass: ['C4'] },
          { treble: ['C5'] },
          { treble: ['D5'] },
          { treble: ['E5'] },
        ],
      },
      {
        beats: [
          { treble: ['F#5'], bass: ['D4'] },
          { treble: ['G5'] },
          { treble: ['G4'], bass: ['B3'] },
          { treble: ['G4'], bass: ['G3'] },
        ],
      },
      {
        beats: [
          { treble: ['C5'], bass: ['C4'] },
          { treble: ['D5'] },
          { treble: ['C5'], bass: ['A3'] },
          { treble: ['B4'] },
        ],
      },
      {
        beats: [
          { treble: ['A4'], bass: ['D4'] },
          { treble: ['B4'] },
          { treble: ['A4'], bass: ['C4'] },
          { treble: ['G4'], bass: ['B3'] },
        ],
      },
      {
        beats: [
          { treble: ['F#4'], bass: ['A3'] },
          { treble: ['G4'], bass: ['B3'] },
          { treble: ['A4'], bass: ['C4'] },
          { treble: ['B4'], bass: ['D4'] },
        ],
      },
      {
        beats: [
          { treble: ['A4'], bass: ['D3', 'A3'] },
          { treble: ['F#4'], bass: ['D3'] },
          { treble: ['G4', 'B4'], bass: ['G2', 'G3'] },
          { treble: ['G4', 'D5'], bass: ['G2'] },
        ],
      },
    ],
  },
  {
    id: 'ksiezycowy-walc',
    title: 'Księżycowy Walc',
    subtitle: 'Kompozycja własna • Tercje w prawej ręce i dwudźwięki w basie',
    difficulty: 'Średnia',
    keySignature: 'F Major',
    maxNotesPerBeat: 5,
    usesAccidentals: false,
    measures: [
      {
        beats: [
          { treble: ['A4', 'C5'], bass: ['F2'] },
          { treble: ['F5'], bass: ['C3', 'A3'] },
          { treble: ['E5'], bass: ['C3', 'A3'] },
          { treble: ['D5'] },
        ],
      },
      {
        beats: [
          { treble: ['Bb4', 'D5'], bass: ['Bb2'] },
          { treble: ['F5'], bass: ['F3', 'D4'] },
          { treble: ['D5'] },
          { treble: ['C5'], bass: ['F3'] },
        ],
      },
      {
        beats: [
          { treble: ['G4', 'Bb4'], bass: ['G2'] },
          { treble: ['D5'], bass: ['D3', 'Bb3'] },
          { treble: ['C5'] },
          { treble: ['Bb4'], bass: ['G3'] },
        ],
      },
      {
        beats: [
          { treble: ['A4', 'C5'], bass: ['C3'] },
          { treble: ['G4'], bass: ['G3', 'Bb3'] },
          { treble: ['C5'], bass: ['E3'] },
          { treble: ['A4'], bass: ['F3'] },
        ],
      },
      {
        beats: [
          { treble: ['A4', 'F5'], bass: ['D3'] },
          { treble: ['E5'], bass: ['A3'] },
          { treble: ['D5'], bass: ['F3'] },
          { treble: ['C5'], bass: ['A3'] },
        ],
      },
      {
        beats: [
          { treble: ['Bb4', 'D5'], bass: ['G2'] },
          { treble: ['C5'], bass: ['D3', 'Bb3'] },
          { treble: ['Bb4'] },
          { treble: ['A4'], bass: ['G3'] },
        ],
      },
      {
        beats: [
          { treble: ['G4', 'Bb4'], bass: ['C3'] },
          { treble: ['C5'], bass: ['G3', 'Bb3'] },
          { treble: ['E4', 'Bb4'], bass: ['C3'] },
          { treble: ['G4'] },
        ],
      },
      {
        beats: [
          { treble: ['F4', 'A4'], bass: ['F2', 'C3'] },
          { treble: ['C5'] },
          { treble: ['F5'], bass: ['A3'] },
          { treble: ['F4', 'A4', 'C5'], bass: ['F2', 'F3'] },
        ],
      },
    ],
  },
  {
    id: 'jesienna-zaduma',
    title: 'Jesienna Zaduma',
    subtitle: 'Kompozycja własna • Nastrojowy moll ze znakami przygodnymi',
    difficulty: 'Średnia',
    keySignature: 'C Major',
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      {
        beats: [
          { treble: ['E4', 'A4'], bass: ['A2'] },
          { treble: ['C5'], bass: ['E3'] },
          { treble: ['B4'], bass: ['A3'] },
          { treble: ['A4'], bass: ['E3'] },
        ],
      },
      {
        beats: [
          { treble: ['F4', 'D5'], bass: ['D3'] },
          { treble: ['E5'], bass: ['A3'] },
          { treble: ['D5'], bass: ['F3'] },
          { treble: ['C5'], bass: ['A3'] },
        ],
      },
      {
        beats: [
          { treble: ['E4', 'B4'], bass: ['E2'] },
          { treble: ['G#4', 'D5'], bass: ['E3'] },
          { treble: ['C5'], bass: ['G#3'] },
          { treble: ['B4'], bass: ['E3'] },
        ],
      },
      {
        beats: [
          { treble: ['A4', 'C5'], bass: ['A2'] },
          { treble: ['E5'], bass: ['E3'] },
          { treble: ['A4'], bass: ['A3'] },
          { treble: ['G#4'], bass: ['E3'] },
        ],
      },
      {
        beats: [
          { treble: ['A4', 'C5'], bass: ['A2'] },
          { treble: ['D5'], bass: ['E3'] },
          { treble: ['E5'], bass: ['A3'] },
          { treble: ['F#5'], bass: ['D3'] },
        ],
      },
      {
        beats: [
          { treble: ['G5'], bass: ['G2'] },
          { treble: ['F5'], bass: ['D3'] },
          { treble: ['E5'], bass: ['C3'] },
          { treble: ['D5'], bass: ['G3'] },
        ],
      },
      {
        beats: [
          { treble: ['C5'], bass: ['F2'] },
          { treble: ['Bb4'], bass: ['D3'] },
          { treble: ['A4'], bass: ['E3'] },
          { treble: ['G#4'], bass: ['E2'] },
        ],
      },
      {
        beats: [
          { treble: ['A4', 'C5'], bass: ['A2', 'E3'] },
          { treble: ['E5'] },
          { treble: ['A5'] },
          { treble: ['A4', 'C5', 'E5'], bass: ['A2', 'A3'] },
        ],
      },
    ],
  },
  {
    id: 'wiosenny-bieg',
    title: 'Wiosenny Bieg',
    subtitle: 'Etiuda w B♭-dur • Płynne przebiegi w tonacji z 2 bemolami',
    difficulty: 'Średnia',
    keySignature: 'Bb Major',
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      {
        beats: [
          { treble: ['Bb4'], bass: ['Bb2'] },
          { treble: ['C5'] },
          { treble: ['D5'], bass: ['F3'] },
          { treble: ['Eb5'] },
        ],
      },
      {
        beats: [
          { treble: ['F5'], bass: ['Bb2'] },
          { treble: ['D5'], bass: ['F3'] },
          { treble: ['Bb4'], bass: ['Bb3'] },
          { treble: ['F4'] },
        ],
      },
      {
        beats: [
          { treble: ['G4'], bass: ['Eb3'] },
          { treble: ['Bb4'] },
          { treble: ['Eb5'], bass: ['G3'] },
          { treble: ['G5'] },
        ],
      },
      {
        beats: [
          { treble: ['F5'], bass: ['Bb2'] },
          { treble: ['D5'], bass: ['F3'] },
          { treble: ['C5'], bass: ['F2'] },
          { treble: ['A4'], bass: ['C3'] },
        ],
      },
      {
        beats: [
          { treble: ['Bb4', 'D5'], bass: ['Bb2', 'F3'] },
          { treble: ['C5', 'Eb5'] },
          { treble: ['D5', 'F5'], bass: ['G2', 'D3'] },
          { treble: ['Eb5', 'G5'] },
        ],
      },
      {
        beats: [
          { treble: ['F5'], bass: ['F2', 'C3'] },
          { treble: ['A4', 'Eb5'], bass: ['F3'] },
          { treble: ['Bb4', 'D5'], bass: ['Bb2', 'F3'] },
          { treble: ['Bb4', 'F5'], bass: ['Bb2', 'Bb3'] },
        ],
      },
    ],
  },
  {
    id: 'preludium-c-dur',
    title: 'Preludium C-dur',
    subtitle: 'Styl klasyczny • Rozbudowane trójdźwięki i kadencja aż do C6',
    difficulty: 'Zaawansowana',
    keySignature: 'C Major',
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      {
        beats: [
          { treble: ['G4', 'C5', 'E5'], bass: ['C3'] },
          { treble: ['C5', 'E5'], bass: ['E3'] },
          { treble: ['G4', 'E5'], bass: ['G3'] },
          { treble: ['C5', 'G5'], bass: ['C4'] },
        ],
      },
      {
        beats: [
          { treble: ['A4', 'D5', 'F5'], bass: ['C3'] },
          { treble: ['D5', 'F5'], bass: ['D3'] },
          { treble: ['A4', 'F5'], bass: ['A3'] },
          { treble: ['D5', 'A5'], bass: ['F3'] },
        ],
      },
      {
        beats: [
          { treble: ['G4', 'D5', 'F5'], bass: ['B2'] },
          { treble: ['D5', 'F5'], bass: ['D3'] },
          { treble: ['B4', 'F5'], bass: ['G3'] },
          { treble: ['D5', 'G5'], bass: ['B3'] },
        ],
      },
      {
        beats: [
          { treble: ['G4', 'C5', 'E5'], bass: ['C3', 'G3'] },
          { treble: ['E5', 'G5'] },
          { treble: ['C5', 'E5'], bass: ['E3'] },
          { treble: ['G4', 'C5'], bass: ['C3'] },
        ],
      },
      {
        beats: [
          { treble: ['A4', 'C5', 'E5'], bass: ['A2', 'E3'] },
          { treble: ['C5', 'A5'] },
          { treble: ['E5', 'G5'], bass: ['C3'] },
          { treble: ['C5', 'E5'], bass: ['A3'] },
        ],
      },
      {
        beats: [
          { treble: ['A4', 'C5', 'F#5'], bass: ['D3', 'A3'] },
          { treble: ['C5', 'F#5'] },
          { treble: ['A4', 'D5'], bass: ['F#3'] },
          { treble: ['C5', 'A5'], bass: ['D3'] },
        ],
      },
      {
        beats: [
          { treble: ['B4', 'D5', 'G5'], bass: ['G2', 'D3'] },
          { treble: ['B4', 'F5'], bass: ['G3'] },
          { treble: ['G4', 'D5', 'F5'], bass: ['B2'] },
          { treble: ['B4', 'D5'], bass: ['G2'] },
        ],
      },
      {
        beats: [
          { treble: ['G4', 'C5', 'E5'], bass: ['C2', 'G2', 'C3'] },
          { treble: ['E5', 'G5'] },
          { treble: ['C5', 'E5', 'C6'], bass: ['C3', 'G3'] },
          { treble: ['E4', 'G4', 'C5'], bass: ['C2', 'C3'] },
        ],
      },
    ],
  },
  {
    id: 'nokturn-eb',
    title: 'Nokturn o Północy',
    subtitle: 'Styl romantyczny • Tonacja E♭-dur (3 bemole) i kasowniki',
    difficulty: 'Zaawansowana',
    keySignature: 'Eb Major',
    maxNotesPerBeat: 6,
    usesAccidentals: true,
    measures: [
      {
        beats: [
          { treble: ['G4', 'Bb4'], bass: ['Eb2', 'Bb2'] },
          { treble: ['Eb5'], bass: ['G3'] },
          { treble: ['G5'], bass: ['Bb3'] },
          { treble: ['F5'], bass: ['G3'] },
        ],
      },
      {
        beats: [
          { treble: ['Eb5'], bass: ['C3', 'G3'] },
          { treble: ['C5'], bass: ['Eb4'] },
          { treble: ['G4', 'Eb5'], bass: ['C4'] },
          { treble: ['D5'], bass: ['G3'] },
        ],
      },
      {
        beats: [
          { treble: ['Ab4', 'C5'], bass: ['Ab2', 'Eb3'] },
          { treble: ['Eb5'], bass: ['C4'] },
          { treble: ['Ab5'], bass: ['Eb4'] },
          { treble: ['G5'], bass: ['C4'] },
        ],
      },
      {
        beats: [
          { treble: ['F4', 'Bb4', 'D5'], bass: ['Bb2', 'F3'] },
          { treble: ['Eb5'], bass: ['Ab3'] },
          { treble: ['D5'], bass: ['Bb3'] },
          { treble: ['C5'], bass: ['F3'] },
        ],
      },
      {
        beats: [
          { treble: ['G4', 'Bb4', 'Eb5'], bass: ['Eb2', 'Bb2'] },
          { treble: ['G5'], bass: ['G3'] },
          { treble: ['F5'], bass: ['Bb3'] },
          { treble: ['E5'], bass: ['G3'] },
        ],
      },
      {
        beats: [
          { treble: ['F5'], bass: ['F2', 'C3'] },
          { treble: ['Ab5'], bass: ['Ab3'] },
          { treble: ['G5'], bass: ['C4'] },
          { treble: ['F5'], bass: ['Ab3'] },
        ],
      },
      {
        beats: [
          { treble: ['Eb5'], bass: ['Bb2', 'F3'] },
          { treble: ['D5'], bass: ['Ab3'] },
          { treble: ['B4', 'D5'], bass: ['D3'] },
          { treble: ['Ab4', 'F5'], bass: ['Bb2'] },
        ],
      },
      {
        beats: [
          { treble: ['G4', 'Bb4', 'Eb5'], bass: ['Eb2', 'Bb2', 'Eb3'] },
          { treble: ['G5'] },
          { treble: ['Bb5'] },
          { treble: ['G4', 'Eb5'], bass: ['Eb2', 'Bb2'] },
        ],
      },
    ],
  },
  {
    id: 'taniec-karpacki',
    title: 'Taniec Karpacki',
    subtitle: 'Kompozycja własna • Dynamiczne kwinty w A-dur (F♯, C♯, G♯)',
    difficulty: 'Zaawansowana',
    keySignature: 'A Major',
    maxNotesPerBeat: 6,
    usesAccidentals: false,
    measures: [
      {
        beats: [
          { treble: ['A4', 'C#5'], bass: ['A2', 'E3'] },
          { treble: ['E5'] },
          { treble: ['A4', 'D5'], bass: ['A2', 'E3'] },
          { treble: ['C#5'] },
        ],
      },
      {
        beats: [
          { treble: ['B4', 'D5'], bass: ['E2', 'B2'] },
          { treble: ['G#4', 'B4'] },
          { treble: ['A4', 'C#5'], bass: ['A2', 'E3'] },
          { treble: ['E4'] },
        ],
      },
      {
        beats: [
          { treble: ['A4', 'E5'], bass: ['A2', 'E3'] },
          { treble: ['F#5'] },
          { treble: ['E5'], bass: ['C#3', 'A3'] },
          { treble: ['C#5'] },
        ],
      },
      {
        beats: [
          { treble: ['B4', 'D5'], bass: ['E2', 'B2'] },
          { treble: ['G#4', 'D5'], bass: ['E3'] },
          { treble: ['A4', 'C#5'], bass: ['A2', 'E3'] },
          { treble: ['E4'] },
        ],
      },
      {
        beats: [
          { treble: ['D5', 'F#5'], bass: ['D3', 'A3'] },
          { treble: ['A5'] },
          { treble: ['F#5'], bass: ['D3', 'A3'] },
          { treble: ['D5'] },
        ],
      },
      {
        beats: [
          { treble: ['C#5', 'E5'], bass: ['A2', 'E3'] },
          { treble: ['A5'] },
          { treble: ['E5'], bass: ['A2', 'E3'] },
          { treble: ['C#5'] },
        ],
      },
      {
        beats: [
          { treble: ['B4', 'D5'], bass: ['B2', 'F#3'] },
          { treble: ['D5', 'F#5'] },
          { treble: ['B4', 'E5'], bass: ['E2', 'B2'] },
          { treble: ['G#4', 'D5'], bass: ['E3'] },
        ],
      },
      {
        beats: [
          { treble: ['A4', 'C#5', 'E5'], bass: ['A2', 'E3', 'A3'] },
          { treble: ['E5', 'A5'] },
          { treble: ['C#5', 'E5'], bass: ['E3'] },
          { treble: ['A4', 'C#5', 'A5'], bass: ['A2', 'E3'] },
        ],
      },
    ],
  },
  {
    id: 'boogie-blues',
    title: 'Etiuda Boogie-Blues',
    subtitle: 'Kompozycja własna • Kroczący bas (od C2) i akordy bluesowe',
    difficulty: 'Zaawansowana',
    keySignature: 'C Major',
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      {
        beats: [
          { treble: ['E4', 'G4', 'Bb4'], bass: ['C2'] },
          { bass: ['E2'] },
          { treble: ['Eb5'], bass: ['G2'] },
          { treble: ['C5', 'E5'], bass: ['A2'] },
        ],
      },
      {
        beats: [
          { treble: ['Bb4'], bass: ['Bb2'] },
          { treble: ['G4'], bass: ['A2'] },
          { treble: ['E4', 'G4'], bass: ['G2'] },
          { treble: ['C4', 'E4'], bass: ['E2'] },
        ],
      },
      {
        beats: [
          { treble: ['A4', 'C5', 'Eb5'], bass: ['F2'] },
          { bass: ['A2'] },
          { treble: ['F#5'], bass: ['C3'] },
          { treble: ['G5'], bass: ['D3'] },
        ],
      },
      {
        beats: [
          { treble: ['E5', 'Bb5'], bass: ['C2'] },
          { treble: ['G4', 'Eb5'], bass: ['E2'] },
          { treble: ['C5', 'E5'], bass: ['G2'] },
          { bass: ['A2'] },
        ],
      },
      {
        beats: [
          { treble: ['B4', 'D5', 'F5'], bass: ['G2'] },
          { treble: ['G5'], bass: ['B2'] },
          { treble: ['F#5'], bass: ['D3'] },
          { treble: ['F5'], bass: ['F3'] },
        ],
      },
      {
        beats: [
          { treble: ['A4', 'C5', 'Eb5'], bass: ['F2'] },
          { treble: ['F5'], bass: ['A2'] },
          { treble: ['Eb5'], bass: ['C3'] },
          { treble: ['C5'], bass: ['A2'] },
        ],
      },
      {
        beats: [
          { treble: ['E4', 'G4', 'Bb4'], bass: ['C3'] },
          { treble: ['Eb5'], bass: ['E3'] },
          { treble: ['G4', 'C5', 'E5'], bass: ['G3'] },
          { treble: ['Bb4', 'G5'], bass: ['G2'] },
        ],
      },
      {
        beats: [
          { treble: ['E4', 'G4', 'C5'], bass: ['C2', 'G2'] },
          { treble: ['Eb5'] },
          { treble: ['E5', 'G5'] },
          { treble: ['C5', 'E5', 'Bb5'], bass: ['C2', 'C3'] },
        ],
      },
    ],
  },
  {
    id: 'kolysanka-gwiazd',
    title: 'Kołysanka Pod Gwiazdami',
    subtitle: 'Kompozycja własna • Całe nuty, półnuty i ćwierćnuty w spokojnym metrum 4/4',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 72,
    maxNotesPerBeat: 2,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'C5', 'half')],
        [mn(0, 'C3', 'whole')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half'), mn(2, 'A4', 'quarter'), mn(3, 'G4', 'quarter')],
        [mn(0, 'G3', 'half'), mn(2, 'F3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'D4', 'half')],
        [mn(0, 'A3', 'half'), mn(2, 'G3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'half'), mn(2, 'G4', 'quarter')],
        [mn(0, 'C3', 'half')],
        [mr(3, 'quarter')],
        [mr(2, 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'B4', 'half')],
        [mn(0, 'F3', 'whole')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'F4', 'quarter'), mn(3, 'D4', 'quarter')],
        [mn(0, 'E3', 'half'), mn(2, 'G3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'half'), mn(2, 'F4', 'quarter'), mn(3, 'D4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C4', 'whole')],
        [mn(0, 'C3', 'whole')]
      ),
    ],
  },
  {
    id: 'zegar-dziadka',
    title: 'Zegar Dziadka',
    subtitle: 'Kompozycja własna • Rytmiczne metrum 2/4 z ósemkami i pauzami w G-dur',
    difficulty: 'Łatwa',
    keySignature: 'G Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 88,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'F#4', 'eighth'), mn(1, 'D4', 'quarter')],
        [mn(0, 'D3', 'quarter')],
        [],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'C5', 'eighth')],
        [mn(0, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'B2', 'eighth'), mn(1.5, 'G2', 'eighth')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'B2', 'quarter'), mn(1, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'A4', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, 'D2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half')],
        [mn(0, ['G2', 'G3'], 'half')]
      ),
    ],
  },
  {
    id: 'lodka-na-jeziorze',
    title: 'Łódka na Jeziorze',
    subtitle: 'Kompozycja własna • Spokojny walc 3/4 z półnutami z kropką w F-dur',
    difficulty: 'Łatwa',
    keySignature: 'F Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 80,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'C5', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, 'C3', 'quarter'), mn(2, 'A3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half', true)],
        [mn(0, 'Bb2', 'quarter'), mn(1, 'F3', 'quarter'), mn(2, 'Bb3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'A4', 'eighth'), mn(2, 'G4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'E3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half')],
        [mn(0, 'F3', 'quarter'), mn(1, 'C3', 'quarter'), mn(2, 'F2', 'quarter')],
        [mr(2, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'half'), mn(2, 'D5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter'), mn(2, 'Bb3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'G4', 'eighth'), mn(2.5, 'F4', 'eighth')],
        [mn(0, 'C3', 'half'), mn(2, 'G3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'E4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'C2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'half', true)],
        [mn(0, ['F2', 'C3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'deszczowe-krople',
    title: 'Deszczowe Krople',
    subtitle: 'Kompozycja własna • Pierwsze grupy ósemkowe z belkami i półnuty',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 84,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'E5', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'G3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'eighth'), mn(0.5, 'E5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'B4', 'half')],
        [mn(0, 'D3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'E5', 'eighth'), mn(2, 'F5', 'quarter')],
        [mn(0, 'A2', 'whole')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'quarter'), mn(2, 'D5', 'half')],
        [mn(0, 'F2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G5', 'eighth'), mn(0.5, 'F5', 'eighth'), mn(1, 'E5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'C5', 'quarter'), mn(3, 'E5', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'quarter'), mn(1, 'E5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'E5', 'half')],
        [mn(0, 'D3', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'G4', 'quarter'), mn(3, 'B4', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'G3', 'quarter'), mn(3, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'C5'], 'whole')],
        [mn(0, ['C3', 'G3'], 'whole')]
      ),
    ],
  },
  {
    id: 'marsz-zabawek',
    title: 'Marsz Drewnianych Zabawek',
    subtitle: 'Kompozycja własna • Rytm punktowany i ósemki w metrum 2/4 (D-dur)',
    difficulty: 'Łatwa',
    keySignature: 'D Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 96,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'A4', 'quarter', true), mn(1.5, 'F#4', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter', true), mn(1.5, 'D5', 'eighth')],
        [mn(0, 'F#2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'quarter')],
        [mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'A3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter', true), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'B2', 'quarter'), mn(1, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'F#4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'eighth'), mn(0.5, 'F#4', 'eighth'), mn(1, 'G4', 'eighth'), mn(1.5, 'E4', 'eighth')],
        [mn(0, 'A2', 'quarter'), mn(1, 'A3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['D4', 'F#4'], 'half')],
        [mn(0, ['D2', 'D3'], 'half')]
      ),
    ],
  },
  {
    id: 'gondoliera-wenecka',
    title: 'Gondoliera Wenecka',
    subtitle: 'Kompozycja własna • Kołyszące metrum 6/8 z trójkami ósemkowymi w G-dur',
    difficulty: 'Średnia',
    keySignature: 'G Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 76,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'G5', 'quarter'), mn(2.5, 'D5', 'eighth')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'B4', 'quarter', true)],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'G2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'D5', 'quarter'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'D3', 'quarter', true), mn(1.5, 'F#3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter', true), mn(1.5, 'G4', 'quarter')],
        [mn(0, 'G2', 'half', true)],
        [mr(2.5, 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'E5', 'eighth'), mn(1, 'F#5', 'eighth'), mn(1.5, 'G5', 'quarter'), mn(2.5, 'D5', 'eighth')],
        [mn(0, 'B2', 'quarter', true), mn(1.5, 'G3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'B4', 'quarter'), mn(2.5, 'G4', 'eighth')],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'B2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'A4', 'eighth'), mn(2, 'G4', 'eighth'), mn(2.5, 'F#4', 'eighth')],
        [mn(0, 'A2', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['B4', 'G5'], 'half', true)],
        [mn(0, ['G2', 'G3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'sonatina-poranna',
    title: 'Sonatina Poranna',
    subtitle: 'Kompozycja własna • Bas Albertiego (ósemki) i figury szesnastkowe',
    difficulty: 'Średnia',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 104,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'E5', 'half'), mn(2, 'G5', 'quarter'), mn(3, 'F5', 'eighth'), mn(3.5, 'E5', 'eighth')],
        [
          mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'G3', 'eighth'),
          mn(2, 'C3', 'eighth'), mn(2.5, 'G3', 'eighth'), mn(3, 'E3', 'eighth'), mn(3.5, 'G3', 'eighth'),
        ]
      ),
      composeMeasure(
        [
          mn(0, 'D5', 'quarter', true), mn(1.5, 'E5', 'eighth'),
          mn(2, 'F5', 'sixteenth'), mn(2.25, 'E5', 'sixteenth'), mn(2.5, 'D5', 'sixteenth'), mn(2.75, 'C5', 'sixteenth'),
          mn(3, 'B4', 'quarter'),
        ],
        [
          mn(0, 'G2', 'eighth'), mn(0.5, 'D3', 'eighth'), mn(1, 'B2', 'eighth'), mn(1.5, 'D3', 'eighth'),
          mn(2, 'G2', 'eighth'), mn(2.5, 'D3', 'eighth'), mn(3, 'B2', 'eighth'), mn(3.5, 'D3', 'eighth'),
        ]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'E5', 'eighth'), mn(2, 'A4', 'half')],
        [
          mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'C3', 'eighth'), mn(1.5, 'E3', 'eighth'),
          mn(2, 'F2', 'eighth'), mn(2.5, 'C3', 'eighth'), mn(3, 'A2', 'eighth'), mn(3.5, 'C3', 'eighth'),
        ]
      ),
      composeMeasure(
        [
          mn(0, 'G4', 'sixteenth'), mn(0.25, 'A4', 'sixteenth'), mn(0.5, 'B4', 'sixteenth'), mn(0.75, 'C5', 'sixteenth'),
          mn(1, 'D5', 'quarter'), mn(2, 'G4', 'half'),
        ],
        [mn(0, 'G2', 'half'), mn(2, 'B2', 'quarter')],
        [],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'half'), mn(2, 'D5', 'eighth'), mn(2.5, 'E5', 'eighth'), mn(3, 'F5', 'eighth'), mn(3.5, 'G5', 'eighth')],
        [
          mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'G3', 'eighth'),
          mn(2, 'A2', 'eighth'), mn(2.5, 'E3', 'eighth'), mn(3, 'C3', 'eighth'), mn(3.5, 'E3', 'eighth'),
        ]
      ),
      composeMeasure(
        [
          mn(0, 'A5', 'quarter', true), mn(1.5, 'G5', 'eighth'),
          mn(2, 'F5', 'eighth'), mn(2.5, 'E5', 'eighth'), mn(3, 'D5', 'eighth'), mn(3.5, 'C5', 'eighth'),
        ],
        [
          mn(0, 'F2', 'eighth'), mn(0.5, 'C3', 'eighth'), mn(1, 'A2', 'eighth'), mn(1.5, 'C3', 'eighth'),
          mn(2, 'D3', 'eighth'), mn(2.5, 'A3', 'eighth'), mn(3, 'F3', 'eighth'), mn(3.5, 'A3', 'eighth'),
        ]
      ),
      composeMeasure(
        [
          mn(0, 'B4', 'quarter'),
          mn(1, 'C5', 'sixteenth'), mn(1.25, 'D5', 'sixteenth'), mn(1.5, 'E5', 'sixteenth'), mn(1.75, 'F5', 'sixteenth'),
          mn(2, 'E5', 'quarter'), mn(3, 'D5', 'quarter'),
        ],
        [
          mn(0, 'G2', 'eighth'), mn(0.5, 'D3', 'eighth'), mn(1, 'B2', 'eighth'), mn(1.5, 'D3', 'eighth'),
          mn(2, 'G2', 'quarter'), mn(3, 'G3', 'quarter'),
        ]
      ),
      composeMeasure(
        [mn(0, ['E4', 'C5'], 'whole')],
        [mn(0, ['C3', 'G3'], 'whole')]
      ),
    ],
  },
  {
    id: 'taniec-swietlikow',
    title: 'Taniec Świetlików',
    subtitle: 'Kompozycja własna • Rytmy punktowane i akompaniament walcowy w B♭-dur',
    difficulty: 'Średnia',
    keySignature: 'Bb Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 100,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'F4', 'quarter', true), mn(1.5, 'Bb4', 'eighth'), mn(2, 'C5', 'eighth'), mn(2.5, 'D5', 'eighth')],
        [mn(0, 'Bb2', 'quarter'), mn(1, ['F3', 'D4'], 'quarter'), mn(2, ['F3', 'D4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'Bb4', 'quarter')],
        [mn(0, 'Eb3', 'quarter'), mn(1, ['G3', 'Bb3'], 'quarter'), mn(2, ['G3', 'Bb3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'Eb5', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'A4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'A3'], 'quarter'), mn(2, ['C3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'half')],
        [mn(0, 'Bb2', 'quarter'), mn(1, 'F3', 'quarter')],
        [mr(2, 'quarter')],
        [mr(2, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter', true), mn(1.5, 'F5', 'eighth'), mn(2, 'Eb5', 'eighth'), mn(2.5, 'D5', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'Bb3'], 'quarter'), mn(2, ['D3', 'Bb3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'Eb5', 'eighth'), mn(2.5, 'C5', 'eighth')],
        [mn(0, 'Eb3', 'quarter'), mn(1, ['G3', 'Bb3'], 'quarter'), mn(2, ['C3', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'Bb4', 'eighth'), mn(2, 'A4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, 'C3', 'quarter'), mn(2, 'F3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['D4', 'Bb4'], 'half', true)],
        [mn(0, ['Bb2', 'F3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'ballada-nadmorska',
    title: 'Ballada Nadmorska',
    subtitle: 'Kompozycja własna • Szerokie akordy, kropki i ozdobniki szesnastkowe w E♭-dur',
    difficulty: 'Średnia',
    keySignature: 'Eb Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 74,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'half'), mn(2, 'Bb4', 'quarter', true), mn(3.5, 'Eb5', 'eighth')],
        [mn(0, ['Eb2', 'Bb2'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'Bb4', 'eighth'), mn(2, 'Ab4', 'half')],
        [mn(0, ['C3', 'G3'], 'half'), mn(2, ['Ab2', 'Eb3'], 'half')]
      ),
      composeMeasure(
        [
          mn(0, 'G4', 'quarter'), mn(1, 'Ab4', 'eighth'), mn(1.5, 'Bb4', 'eighth'),
          mn(2, 'C5', 'quarter'), mn(3, 'Bb4', 'sixteenth'), mn(3.25, 'Ab4', 'sixteenth'), mn(3.5, 'G4', 'eighth'),
        ],
        [mn(0, ['Eb3', 'Bb3'], 'half'), mn(2, ['Ab2', 'Eb3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'half')],
        [mn(0, ['Bb2', 'F3'], 'half'), mn(2, 'Bb2', 'quarter')],
        [mr(2, 'half')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'quarter', true), mn(1.5, 'F5', 'eighth'), mn(2, 'G5', 'quarter'), mn(3, 'F5', 'eighth'), mn(3.5, 'Eb5', 'eighth')],
        [mn(0, ['Eb2', 'Bb2'], 'half'), mn(2, ['G2', 'D3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'B4', 'eighth'), mn(2, 'C5', 'quarter'), mn(3, 'Ab4', 'quarter')],
        [mn(0, ['Ab2', 'Eb3'], 'half'), mn(2, ['G2', 'D3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'Ab4', 'eighth'), mn(1, 'Bb4', 'quarter'), mn(2, 'F4', 'quarter'), mn(3, 'G4', 'eighth'), mn(3.5, 'F4', 'eighth')],
        [mn(0, ['Bb2', 'F3'], 'half'), mn(2, ['Bb2', 'Ab3'], 'half')]
      ),
      composeMeasure(
        [mn(0, ['G4', 'Eb5'], 'whole')],
        [mn(0, ['Eb2', 'Bb2', 'Eb3'], 'whole')]
      ),
    ],
  },
  {
    id: 'polonez-dworski',
    title: 'Polonez Dworski',
    subtitle: 'Kompozycja własna • Rytm poloneza (ósemka i dwie szesnastki) w A-dur',
    difficulty: 'Średnia',
    keySignature: 'A Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 92,
    maxNotesPerBeat: 6,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'sixteenth'), mn(0.75, 'C#5', 'sixteenth'), mn(1, 'E5', 'eighth'), mn(1.5, 'C#5', 'eighth'), mn(2, 'A4', 'quarter')],
        [mn(0, ['A2', 'E3'], 'quarter'), mn(1, ['A3', 'C#4'], 'quarter'), mn(2, ['A3', 'C#4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C#5', 'sixteenth'), mn(0.75, 'D5', 'sixteenth'), mn(1, 'F#5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'B4', 'quarter')],
        [mn(0, ['D3', 'A3'], 'quarter'), mn(1, ['F#3', 'D4'], 'quarter'), mn(2, ['D3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G#4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'B4', 'quarter'), mn(2, 'E5', 'eighth'), mn(2.5, 'D5', 'eighth')],
        [mn(0, ['E2', 'B2'], 'quarter'), mn(1, ['E3', 'G#3'], 'quarter'), mn(2, ['E3', 'B3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'half')],
        [mn(0, ['A2', 'E3'], 'quarter'), mn(1, 'A3', 'quarter'), mn(2, 'E3', 'quarter')],
        [mr(2, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D#5', 'sixteenth'), mn(0.75, 'E5', 'sixteenth'), mn(1, 'F#5', 'eighth'), mn(1.5, 'E5', 'eighth'), mn(2, 'C#5', 'quarter')],
        [mn(0, ['A2', 'E3'], 'quarter'), mn(1, ['C#3', 'A3'], 'quarter'), mn(2, ['A2', 'E3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C#5', 'sixteenth'), mn(0.75, 'D5', 'sixteenth'), mn(1, 'E5', 'eighth'), mn(1.5, 'C#5', 'eighth'), mn(2, 'B4', 'quarter')],
        [mn(0, ['B2', 'F#3'], 'quarter'), mn(1, ['D3', 'B3'], 'quarter'), mn(2, ['E3', 'G#3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'E5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'C#5', 'eighth'), mn(2.5, 'B4', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, 'E3', 'quarter'), mn(2, 'E2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['A4', 'C#5', 'E5'], 'half')],
        [mn(0, ['A2', 'E3', 'A3'], 'half')],
        [mr(2, 'quarter')],
        [mr(2, 'quarter')]
      ),
    ],
  },
  {
    id: 'etiuda-kaskada',
    title: 'Etiuda Kaskada',
    subtitle: 'Kompozycja własna • Pasaże szesnastkowe prawej ręki w D-dur',
    difficulty: 'Zaawansowana',
    keySignature: 'D Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 112,
    maxNotesPerBeat: 5,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [
          mn(0, 'F#5', 'sixteenth'), mn(0.25, 'E5', 'sixteenth'), mn(0.5, 'D5', 'sixteenth'), mn(0.75, 'E5', 'sixteenth'),
          mn(1, 'F#5', 'sixteenth'), mn(1.25, 'A5', 'sixteenth'), mn(1.5, 'G5', 'sixteenth'), mn(1.75, 'F#5', 'sixteenth'),
          mn(2, 'E5', 'half'),
        ],
        [mn(0, ['D3', 'A3'], 'half'), mn(2, ['A2', 'E3'], 'half')]
      ),
      composeMeasure(
        [
          mn(0, 'E5', 'sixteenth'), mn(0.25, 'D5', 'sixteenth'), mn(0.5, 'C#5', 'sixteenth'), mn(0.75, 'D5', 'sixteenth'),
          mn(1, 'E5', 'sixteenth'), mn(1.25, 'G5', 'sixteenth'), mn(1.5, 'F#5', 'sixteenth'), mn(1.75, 'E5', 'sixteenth'),
          mn(2, 'D5', 'half'),
        ],
        [mn(0, ['A2', 'G3'], 'half'), mn(2, ['D3', 'F#3'], 'half')]
      ),
      composeMeasure(
        [
          mn(0, 'B4', 'eighth'), mn(0.5, 'D5', 'eighth'),
          mn(1, 'G5', 'sixteenth'), mn(1.25, 'F#5', 'sixteenth'), mn(1.5, 'E5', 'sixteenth'), mn(1.75, 'D5', 'sixteenth'),
          mn(2, 'C#5', 'quarter'), mn(3, 'E5', 'quarter'),
        ],
        [mn(0, ['G2', 'D3'], 'half'), mn(2, ['A2', 'E3'], 'half')]
      ),
      composeMeasure(
        [
          mn(0, 'D5', 'sixteenth'), mn(0.25, 'E5', 'sixteenth'), mn(0.5, 'F#5', 'sixteenth'), mn(0.75, 'G5', 'sixteenth'),
          mn(1, 'A5', 'quarter'), mn(2, 'D5', 'half'),
        ],
        [mn(0, 'D3', 'quarter'), mn(1, 'A2', 'eighth'), mn(1.5, 'F#2', 'eighth'), mn(2, 'D2', 'half')]
      ),
      composeMeasure(
        [
          mn(0, 'A5', 'sixteenth'), mn(0.25, 'G5', 'sixteenth'), mn(0.5, 'F#5', 'sixteenth'), mn(0.75, 'E5', 'sixteenth'),
          mn(1, 'D5', 'eighth'), mn(1.5, 'F#5', 'eighth'),
          mn(2, 'G5', 'sixteenth'), mn(2.25, 'F#5', 'sixteenth'), mn(2.5, 'E5', 'sixteenth'), mn(2.75, 'D5', 'sixteenth'),
          mn(3, 'C#5', 'quarter'),
        ],
        [mn(0, ['F#2', 'D3'], 'half'), mn(2, ['G2', 'E3'], 'half')]
      ),
      composeMeasure(
        [
          mn(0, 'B4', 'eighth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'E5', 'eighth'),
          mn(2, 'F#5', 'sixteenth'), mn(2.25, 'G5', 'sixteenth'), mn(2.5, 'A5', 'sixteenth'), mn(2.75, 'F#5', 'sixteenth'),
          mn(3, 'E5', 'quarter'),
        ],
        [mn(0, ['G2', 'D3'], 'half'), mn(2, ['A2', 'E3'], 'half')]
      ),
      composeMeasure(
        [
          mn(0, 'G5', 'sixteenth'), mn(0.25, 'F#5', 'sixteenth'), mn(0.5, 'E5', 'sixteenth'), mn(0.75, 'D5', 'sixteenth'),
          mn(1, 'C#5', 'eighth'), mn(1.5, 'E5', 'eighth'),
          mn(2, 'A4', 'eighth'), mn(2.5, 'C#5', 'eighth'), mn(3, 'E5', 'quarter'),
        ],
        [mn(0, ['E2', 'B2'], 'quarter'), mn(1, ['A2', 'G3'], 'quarter'), mn(2, ['A2', 'E3'], 'half')]
      ),
      composeMeasure(
        [mn(0, ['F#5', 'A5'], 'quarter', true), mn(1.5, ['E5', 'G5'], 'eighth'), mn(2, ['D5', 'F#5'], 'half')],
        [mn(0, ['D2', 'A2', 'D3'], 'half'), mn(2, ['D2', 'A2'], 'half')]
      ),
    ],
  },
  {
    id: 'preludium-barokowe',
    title: 'Preludium Barokowe',
    subtitle: 'Kompozycja własna • Polifonia w stylu a-moll z szesnastkami i znakami G♯, F♯',
    difficulty: 'Zaawansowana',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 98,
    maxNotesPerBeat: 6,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [
          mn(0, 'A4', 'sixteenth'), mn(0.25, 'C5', 'sixteenth'), mn(0.5, 'E5', 'sixteenth'), mn(0.75, 'A5', 'sixteenth'),
          mn(1, 'E5', 'quarter'), mn(2, 'C5', 'eighth'), mn(2.5, 'E5', 'eighth'), mn(3, 'A4', 'quarter'),
        ],
        [mn(0, ['A2', 'E3'], 'half'), mn(2, ['A2', 'C3'], 'half')]
      ),
      composeMeasure(
        [
          mn(0, 'F4', 'sixteenth'), mn(0.25, 'A4', 'sixteenth'), mn(0.5, 'D5', 'sixteenth'), mn(0.75, 'F5', 'sixteenth'),
          mn(1, 'D5', 'quarter'), mn(2, 'B4', 'eighth'), mn(2.5, 'D5', 'eighth'), mn(3, 'G#4', 'quarter'),
        ],
        [mn(0, ['D3', 'A3'], 'half'), mn(2, ['E2', 'E3'], 'half')]
      ),
      composeMeasure(
        [
          mn(0, 'A4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'E5', 'eighth'), mn(1.5, 'G5', 'eighth'),
          mn(2, 'F5', 'sixteenth'), mn(2.25, 'E5', 'sixteenth'), mn(2.5, 'D5', 'sixteenth'), mn(2.75, 'C5', 'sixteenth'),
          mn(3, 'B4', 'quarter'),
        ],
        [mn(0, 'A2', 'quarter'), mn(1, 'G2', 'quarter'), mn(2, ['D3', 'F3'], 'half')]
      ),
      composeMeasure(
        [
          mn(0, 'C5', 'sixteenth'), mn(0.25, 'B4', 'sixteenth'), mn(0.5, 'A4', 'sixteenth'), mn(0.75, 'G#4', 'sixteenth'),
          mn(1, 'A4', 'quarter'), mn(2, 'E4', 'half'),
        ],
        [mn(0, 'E2', 'quarter'), mn(1, 'E3', 'eighth'), mn(1.5, 'D3', 'eighth'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [
          mn(0, 'G4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'E5', 'eighth'), mn(1.5, 'G5', 'eighth'),
          mn(2, 'F5', 'quarter'), mn(3, 'E5', 'eighth'), mn(3.5, 'D5', 'eighth'),
        ],
        [mn(0, ['C3', 'G3'], 'half'), mn(2, ['D3', 'A3'], 'half')]
      ),
      composeMeasure(
        [
          mn(0, 'E5', 'sixteenth'), mn(0.25, 'D5', 'sixteenth'), mn(0.5, 'C5', 'sixteenth'), mn(0.75, 'B4', 'sixteenth'),
          mn(1, 'A4', 'quarter'), mn(2, 'F#4', 'eighth'), mn(2.5, 'A4', 'eighth'), mn(3, 'C5', 'quarter'),
        ],
        [mn(0, ['A2', 'E3'], 'half'), mn(2, ['D2', 'D3'], 'half')]
      ),
      composeMeasure(
        [
          mn(0, 'B4', 'eighth'), mn(0.5, 'E5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'eighth'),
          mn(2, 'B4', 'eighth'), mn(2.5, 'A4', 'eighth'), mn(3, 'G#4', 'quarter'),
        ],
        [mn(0, ['E2', 'B2'], 'half'), mn(2, ['E2', 'E3'], 'quarter'), mn(3, ['E2', 'B2'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['A4', 'C5', 'E5'], 'whole')],
        [mn(0, ['A2', 'E3', 'A3'], 'whole')]
      ),
    ],
  },
  {
    id: 'tarantella-sycylijska',
    title: 'Tarantella Sycylijska',
    subtitle: 'Kompozycja własna • Żywiołowe 6/8 z akordami i chromatycznymi wtrąceniami',
    difficulty: 'Zaawansowana',
    keySignature: 'F Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 126,
    maxNotesPerBeat: 6,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'E5', 'eighth'), mn(1, 'F5', 'eighth'), mn(1.5, 'A5', 'eighth'), mn(2, 'G5', 'eighth'), mn(2.5, 'F5', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F3', 'A3'], 'eighth'), mn(1.5, 'A2', 'quarter'), mn(2.5, ['F3', 'A3'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'F5', 'eighth'), mn(1, 'G5', 'eighth'), mn(1.5, 'E5', 'eighth'), mn(2, 'C#5', 'eighth'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'G3'], 'eighth'), mn(1.5, 'A2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'F5', 'eighth'), mn(1, 'A5', 'eighth'), mn(1.5, 'G5', 'eighth'), mn(2, 'F5', 'eighth'), mn(2.5, 'E5', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F3', 'A3'], 'eighth'), mn(1.5, 'Bb2', 'quarter'), mn(2.5, ['D3', 'G3'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'A4', 'quarter', true)],
        [mn(0, 'D3', 'quarter', true), mn(1.5, 'A2', 'eighth'), mn(2, 'F2', 'eighth'), mn(2.5, 'D2', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'F5', 'eighth'), mn(2, 'Eb5', 'eighth'), mn(2.5, 'D5', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'Bb3'], 'eighth'), mn(1.5, 'Bb2', 'quarter'), mn(2.5, ['G3', 'Bb3'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'Eb5', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'A4', 'eighth'), mn(2.5, 'F4', 'eighth')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'A3'], 'eighth'), mn(1.5, 'F2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'C#5', 'eighth'), mn(2, 'E5', 'eighth'), mn(2.5, 'G5', 'eighth')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'A2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['D4', 'F4', 'D5'], 'half', true)],
        [mn(0, ['D2', 'A2', 'D3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'ragtime-kawiarniany',
    title: 'Ragtime Kawiarniany',
    subtitle: 'Kompozycja własna • Synkopy, ósemki i szesnastki w metrum 2/4 (B♭-dur)',
    difficulty: 'Zaawansowana',
    keySignature: 'Bb Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 102,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'F5', 'eighth'), mn(1, 'E5', 'eighth'), mn(1.5, 'F5', 'eighth')],
        [mn(0, 'Bb2', 'eighth'), mn(0.5, ['F3', 'D4'], 'eighth'), mn(1, 'F2', 'eighth'), mn(1.5, ['F3', 'D4'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'sixteenth'), mn(0.25, 'Db5', 'sixteenth'), mn(0.5, 'C5', 'sixteenth'), mn(0.75, 'B4', 'sixteenth'), mn(1, 'C5', 'quarter')],
        [mn(0, 'C3', 'eighth'), mn(0.5, ['G3', 'Eb4'], 'eighth'), mn(1, 'F2', 'eighth'), mn(1.5, ['A3', 'Eb4'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'eighth'), mn(0.5, 'G5', 'eighth'), mn(1, 'F#5', 'eighth'), mn(1.5, 'G5', 'eighth')],
        [mn(0, 'Eb2', 'eighth'), mn(0.5, ['Bb3', 'G4'], 'eighth'), mn(1, 'Bb2', 'eighth'), mn(1.5, ['Bb3', 'G4'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'quarter'), mn(1.5, 'Bb4', 'eighth')],
        [mn(0, 'Bb2', 'eighth'), mn(0.5, ['F3', 'D4'], 'eighth'), mn(1, 'Bb2', 'quarter')],
        [mr(1, 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'Bb4', 'sixteenth'), mn(0.75, 'D5', 'sixteenth'), mn(1, 'C5', 'eighth'), mn(1.5, 'E5', 'eighth')],
        [mn(0, 'G2', 'eighth'), mn(0.5, ['D3', 'Bb3'], 'eighth'), mn(1, 'C3', 'eighth'), mn(1.5, ['G3', 'Bb3'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'sixteenth'), mn(1.25, 'Bb4', 'sixteenth'), mn(1.5, 'A4', 'eighth')],
        [mn(0, 'F2', 'eighth'), mn(0.5, ['C3', 'A3'], 'eighth'), mn(1, 'F2', 'eighth'), mn(1.5, ['Eb3', 'A3'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'F5', 'eighth'), mn(1.5, 'Ab5', 'eighth')],
        [mn(0, 'Bb2', 'eighth'), mn(0.5, ['F3', 'D4'], 'eighth'), mn(1, 'D3', 'eighth'), mn(1.5, ['F3', 'Bb3'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, ['G4', 'Eb5'], 'quarter'), mn(1, ['F4', 'Bb4', 'D5'], 'quarter')],
        [mn(0, 'Eb3', 'eighth'), mn(0.5, 'F3', 'eighth'), mn(1, ['Bb2', 'Bb3'], 'quarter')]
      ),
    ],
  },
  {
    id: 'poranek-na-lace',
    title: 'Poranek na Łące',
    subtitle: 'Kompozycja własna • Całe nuty w basie, półnuty i pary ósemek w C-dur',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 80,
    maxNotesPerBeat: 2,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'A4', 'eighth'), mn(2.5, 'G4', 'eighth'), mn(3, 'E4', 'quarter')],
        [mn(0, 'C3', 'whole')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'half'), mn(2, 'D4', 'quarter'), mn(3, 'G4', 'quarter')],
        [mn(0, 'F3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'eighth'), mn(0.5, 'F4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'C5', 'half')],
        [mn(0, 'C3', 'whole')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half'), mn(2, 'G4', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'G3', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'G4', 'eighth'), mn(1.5, 'F4', 'eighth'), mn(2, 'E4', 'half')],
        [mn(0, 'F3', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'F4', 'quarter'), mn(3, 'D4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'half'), mn(2, 'F4', 'eighth'), mn(2.5, 'E4', 'eighth'), mn(3, 'D4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C4', 'whole')],
        [mn(0, 'C3', 'whole')]
      ),
    ],
  },
  {
    id: 'walc-motyla',
    title: 'Walc Motyla',
    subtitle: 'Kompozycja własna • Lekki walc 3/4 z półnutami z kropką i ósemkami w G-dur',
    difficulty: 'Łatwa',
    keySignature: 'G Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 96,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'B4', 'half'), mn(2, 'D5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['B3', 'D4'], 'quarter'), mn(2, ['B3', 'D4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'A4', 'half')],
        [mn(0, 'D3', 'quarter'), mn(1, ['A3', 'C4'], 'quarter'), mn(2, ['A3', 'C4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'B4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F#3', 'C4'], 'quarter'), mn(2, ['F#3', 'C4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half', true)],
        [mn(0, 'G2', 'quarter'), mn(1, ['B3', 'D4'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'E5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'B4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['B3', 'D4'], 'quarter'), mn(2, ['B3', 'D4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'half'), mn(2, 'A4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'quarter'), mn(2, ['E3', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'F#4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'A3', 'quarter'), mn(2, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half', true)],
        [mn(0, ['G2', 'D3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'pochod-mrowek',
    title: 'Pochód Mrówek',
    subtitle: 'Kompozycja własna • Żwawe metrum 2/4 z ósemkami i pauzami w F-dur',
    difficulty: 'Łatwa',
    keySignature: 'F Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 92,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, 'C3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'C3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'F4', 'eighth'), mn(1.5, 'E4', 'eighth')],
        [mn(0, 'F2', 'quarter'), mn(1, 'C3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, 'C3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'F4', 'eighth')],
        [mn(0, 'F2', 'quarter'), mn(1, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'Bb4', 'quarter')],
        [mn(0, 'Bb2', 'quarter'), mn(1, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, 'C2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'half')],
        [mn(0, ['F2', 'C3'], 'half')]
      ),
    ],
  },
  {
    id: 'drzemka-kociaka',
    title: 'Drzemka Kociaka',
    subtitle: 'Kompozycja własna • Dialog obu rąk, pauzy i półnuty w nastroju a-moll',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 78,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'C5', 'half')],
        [mn(0, 'A2', 'half', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'G4', 'half')],
        [mn(0, 'G2', 'half')],
        [],
        [mr(2, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'E4', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'C3', 'quarter')],
        [mr(2, 'quarter')]
      ),
      composeMeasure(
        [mn(1, 'E4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'E2', 'half', true)],
        [mr(0, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'E4', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, 'E3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'A4', 'half')],
        [mn(0, 'D3', 'half'), mn(2, 'F3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'D4', 'quarter')],
        [mn(0, 'E3', 'half'), mn(2, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half', true)],
        [mn(0, ['A2', 'E3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'dzwony-opactwa',
    title: 'Dzwony Opactwa',
    subtitle: 'Kompozycja własna • Uroczyste całe nuty, kwinty w basie i półnuty w D-dur',
    difficulty: 'Łatwa',
    keySignature: 'D Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 76,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'F#4', 'half'), mn(2, 'A4', 'half')],
        [mn(0, ['D3', 'A3'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'F#4', 'quarter'), mn(2, 'E4', 'half')],
        [mn(0, ['G2', 'D3'], 'half'), mn(2, ['A2', 'E3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'half'), mn(2, 'F#4', 'quarter'), mn(3, 'A4', 'quarter')],
        [mn(0, ['D3', 'A3'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half', true)],
        [mn(0, ['G2', 'D3'], 'half', true)],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'F#4', 'half')],
        [mn(0, ['F#2', 'D3'], 'half'), mn(2, ['D3', 'A3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'half'), mn(2, 'G4', 'quarter'), mn(3, 'F#4', 'quarter')],
        [mn(0, ['A2', 'E3'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'F#4', 'quarter'), mn(2, 'E4', 'half')],
        [mn(0, ['G2', 'B2'], 'half'), mn(2, ['A2', 'E3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'whole')],
        [mn(0, ['D2', 'A2'], 'whole')]
      ),
    ],
  },
  {
    id: 'szklany-strumyk',
    title: 'Szklany Strumyk',
    subtitle: 'Kompozycja własna • Płynne ósemkowe fale i półnutowe zatrzymania w G-dur',
    difficulty: 'Łatwa',
    keySignature: 'G Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 88,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'D5', 'half')],
        [mn(0, 'G2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'eighth'), mn(2, 'F#4', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'D5', 'eighth'), mn(2.5, 'E5', 'eighth'), mn(3, 'D5', 'quarter')],
        [mn(0, 'G2', 'whole')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half'), mn(2, 'A4', 'half')],
        [mn(0, 'E3', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'B4', 'quarter'), mn(2, 'C5', 'eighth'), mn(2.5, 'D5', 'eighth'), mn(3, 'E5', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half'), mn(2, 'C5', 'eighth'), mn(2.5, 'B4', 'eighth'), mn(3, 'A4', 'quarter')],
        [mn(0, 'G3', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'A4', 'half')],
        [mn(0, 'E3', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'whole')],
        [mn(0, ['G2', 'D3'], 'whole')]
      ),
    ],
  },
  {
    id: 'taniec-pajaca',
    title: 'Taniec Pajaca',
    subtitle: 'Kompozycja własna • Wesołe skoki 2/4 i czytanie B♭ oraz E♭',
    difficulty: 'Łatwa',
    keySignature: 'Bb Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 98,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'Bb4', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'F5', 'eighth')],
        [mn(0, 'Bb2', 'quarter'), mn(1, 'F3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'quarter')],
        [mn(0, 'Eb3', 'quarter'), mn(1, 'F3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'Bb4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, 'C3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, 'C3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'Bb2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'F2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'half')],
        [mn(0, ['Bb2', 'F3'], 'half')]
      ),
    ],
  },
  {
    id: 'pastoralny-flet',
    title: 'Pastoralny Flet',
    subtitle: 'Kompozycja własna • Łagodne 6/8 z ćwierćnutami z kropką w F-dur',
    difficulty: 'Łatwa',
    keySignature: 'F Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 82,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'A4', 'quarter', true), mn(1.5, 'G4', 'quarter'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'C3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'quarter', true)],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'C3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'C5', 'quarter', true)],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'A2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half', true)],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'C2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter', true), mn(1.5, 'D5', 'eighth'), mn(2, 'C5', 'eighth'), mn(2.5, 'Bb4', 'eighth')],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'Bb2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'F4', 'eighth'), mn(1.5, 'G4', 'quarter', true)],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'G2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'quarter'), mn(2.5, 'E4', 'eighth')],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'C3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'F4', 'half', true)],
        [mn(0, ['F2', 'C3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'jesienny-lisc',
    title: 'Jesienny Liść',
    subtitle: 'Kompozycja własna • Spokojny walc z rytmem punktowanym (ćwierćnuta z kropką i ósemka)',
    difficulty: 'Łatwa',
    keySignature: 'D Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 80,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'B4', 'quarter', true), mn(1.5, 'C#5', 'eighth'), mn(2, 'D5', 'quarter')],
        [mn(0, 'B2', 'half', true)]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'half'), mn(2, 'A4', 'quarter')],
        [mn(0, 'F#2', 'half'), mn(2, 'C#3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter', true), mn(1.5, 'A4', 'eighth'), mn(2, 'B4', 'quarter')],
        [mn(0, 'G2', 'half', true)]
      ),
      composeMeasure(
        [mn(0, 'F#4', 'half', true)],
        [mn(0, 'D3', 'half')],
        [],
        [mr(2, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'F#4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'E2', 'half', true)]
      ),
      composeMeasure(
        [mn(0, 'F#4', 'quarter', true), mn(1.5, 'E4', 'eighth'), mn(2, 'D4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'B2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'half'), mn(2, 'C#4', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half', true)],
        [mn(0, ['B2', 'F#3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'harmonia-o-swicie',
    title: 'Harmonia o Świcie',
    subtitle: 'Kompozycja własna • Spokojny chorał z półnutami z kropką i pauzami w C-dur',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 74,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, ['E4', 'G4'], 'half'), mn(2, ['F4', 'A4'], 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'F3', 'half')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'G4'], 'half', true)],
        [mn(0, 'C3', 'half')],
        [mr(3, 'quarter')],
        [mr(2, 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'F4', 'half')],
        [mn(0, 'G2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, ['C4', 'E4'], 'half')],
        [mn(0, 'C3', 'half')],
        [mr(2, 'half')],
        [mr(2, 'half')]
      ),
      composeMeasure(
        [mn(0, ['G4', 'B4'], 'half'), mn(2, ['A4', 'C5'], 'half')],
        [mn(0, 'G3', 'half'), mn(2, 'A3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'G4', 'half')],
        [mn(0, 'F3', 'half'), mn(2, 'E3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'half'), mn(2, 'D4', 'quarter'), mn(3, 'E4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['C4', 'E4'], 'whole')],
        [mn(0, 'C3', 'whole')]
      ),
    ],
  },
  {
    id: 'skoki-zrebaka',
    title: 'Skoki Źrebaka',
    subtitle: 'Kompozycja własna • Rytmiczny galop 6/8 (ćwierćnuta + ósemka) w G-dur',
    difficulty: 'Łatwa',
    keySignature: 'G Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 94,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'B4', 'quarter'), mn(2.5, 'D5', 'eighth')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'B4', 'eighth'), mn(1.5, 'A4', 'quarter', true)],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'G4', 'eighth'), mn(1.5, 'A4', 'quarter'), mn(2.5, 'F#4', 'eighth')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half', true)],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'G3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'E5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'quarter'), mn(2.5, 'G4', 'eighth')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'B2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'A4', 'quarter', true)],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'quarter'), mn(2.5, 'F#4', 'eighth')],
        [mn(0, 'E3', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half', true)],
        [mn(0, ['G2', 'D3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'chinskie-latarnie',
    title: 'Chińskie Latarnie',
    subtitle: 'Kompozycja własna • Melodia pentatoniczna z otwartymi kwintami i ósemkami',
    difficulty: 'Łatwa',
    keySignature: 'F Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 84,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'A4', 'half')],
        [mn(0, ['F2', 'C3'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'C5', 'half')],
        [mn(0, ['C3', 'G3'], 'half'), mn(2, ['F2', 'C3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'A4', 'quarter'), mn(2, 'G4', 'half')],
        [mn(0, ['D3', 'A3'], 'half'), mn(2, ['C3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'half')],
        [mn(0, ['F2', 'C3'], 'half')],
        [mr(2, 'half')],
        [mr(2, 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'D5', 'quarter'), mn(3, 'F5', 'quarter')],
        [mn(0, ['F2', 'C3'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'eighth'), mn(2, 'A4', 'half')],
        [mn(0, ['D3', 'A3'], 'half'), mn(2, ['F2', 'C3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half'), mn(2, 'A4', 'eighth'), mn(2.5, 'G4', 'eighth'), mn(3, 'F4', 'quarter')],
        [mn(0, ['C3', 'G3'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'whole')],
        [mn(0, ['F2', 'C3'], 'whole')]
      ),
    ],
  },
  {
    id: 'mlyn-nad-rzeka',
    title: 'Młyn nad Rzeką',
    subtitle: 'Kompozycja własna • Równe ósemki wędrujące między prawą a lewą ręką',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 88,
    maxNotesPerBeat: 2,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'E4', 'eighth'), mn(1, 'G4', 'eighth'), mn(1.5, 'E4', 'eighth')],
        [mn(0, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'eighth'), mn(0.5, 'F4', 'eighth'), mn(1, 'G4', 'eighth'), mn(1.5, 'F4', 'eighth')],
        [mn(0, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'G4', 'quarter')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'G3', 'eighth'), mn(1.5, 'E3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'half')],
        [mn(0, 'G2', 'eighth'), mn(0.5, 'B2', 'eighth'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'G4', 'eighth'), mn(1.5, 'F4', 'eighth')],
        [mn(0, 'F3', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'C5', 'quarter')],
        [mn(0, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'F4', 'quarter')],
        [mn(0, 'G2', 'eighth'), mn(0.5, 'B2', 'eighth'), mn(1, 'D3', 'eighth'), mn(1.5, 'G2', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'half')],
        [mn(0, 'C3', 'half')]
      ),
    ],
  },
  {
    id: 'menuet-dla-zosi',
    title: 'Menuet dla Zosi',
    subtitle: 'Kompozycja własna • Elegancki menuet klasyczny z ósemkami w B♭-dur',
    difficulty: 'Łatwa',
    keySignature: 'Bb Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 90,
    maxNotesPerBeat: 2,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'Bb4', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'Eb5', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, 'G3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half'), mn(2, 'C5', 'quarter')],
        [mn(0, 'F3', 'half'), mn(2, 'A3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'Bb4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'Bb3', 'half'), mn(2, 'Eb3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'half')],
        [mn(0, 'F3', 'half')],
        [mr(2, 'quarter')],
        [mr(2, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'Bb4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'G3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'F4', 'quarter')],
        [mn(0, 'F3', 'half'), mn(2, 'F2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'Bb4', 'quarter'), mn(2, 'C5', 'quarter')],
        [mn(0, 'Eb3', 'quarter'), mn(1, 'D3', 'quarter'), mn(2, 'F3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'half', true)],
        [mn(0, 'Bb2', 'half', true)]
      ),
    ],
  },
  {
    id: 'melodia-wspomnien',
    title: 'Melodia Wspomnień',
    subtitle: 'Kompozycja własna • Nastrojowe a-moll z dźwiękiem G♯, kropkami i półnutami',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 76,
    maxNotesPerBeat: 3,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'A4', 'quarter', true), mn(2.5, 'B4', 'eighth'), mn(3, 'C5', 'quarter')],
        [mn(0, ['A2', 'E3'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half'), mn(2, 'G#4', 'half')],
        [mn(0, ['E2', 'E3'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'E5', 'half')],
        [mn(0, ['A2', 'E3'], 'half'), mn(2, ['C3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half', true)],
        [mn(0, ['D3', 'A3'], 'half', true)],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter', true), mn(1.5, 'B4', 'eighth'), mn(2, 'A4', 'half')],
        [mn(0, ['F2', 'C3'], 'half'), mn(2, ['A2', 'E3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'D4', 'half')],
        [mn(0, ['D3', 'A3'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'half'), mn(2, 'G#4', 'quarter'), mn(3, 'B4', 'quarter')],
        [mn(0, ['E2', 'B2'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'whole')],
        [mn(0, ['A2', 'E3'], 'whole')]
      ),
    ],
  },
  {
    id: 'walc-paryski',
    title: 'Walc Paryski',
    subtitle: 'Kompozycja własna • Francuski walc musette z chromatycznymi ozdobnikami (D♯, C♯)',
    difficulty: 'Średnia',
    keySignature: 'G Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 104,
    maxNotesPerBeat: 4,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'B4', 'quarter', true), mn(1.5, 'E5', 'eighth'), mn(2, 'G5', 'quarter')],
        [mn(0, 'E2', 'quarter'), mn(1, ['G3', 'B3'], 'quarter'), mn(2, ['G3', 'B3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F#5', 'eighth'), mn(0.5, 'G5', 'eighth'), mn(1, 'F#5', 'quarter'), mn(2, 'D#5', 'quarter')],
        [mn(0, 'B2', 'quarter'), mn(1, ['F#3', 'B3'], 'quarter'), mn(2, ['F#3', 'B3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'B4', 'eighth'), mn(2, 'A4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'A3'], 'quarter'), mn(2, ['E3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half')],
        [mn(0, 'B2', 'quarter'), mn(1, ['F#3', 'A3'], 'quarter'), mn(2, 'B2', 'quarter')],
        [mr(2, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'B4', 'eighth'), mn(2, 'C#5', 'quarter')],
        [mn(0, 'E3', 'quarter'), mn(1, ['G3', 'B3'], 'quarter'), mn(2, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter', true), mn(1.5, 'C5', 'eighth'), mn(2, 'B4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F#3', 'A3'], 'quarter'), mn(2, ['G3', 'B3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'F#4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'B2', 'quarter'), mn(2, ['F#3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['G4', 'E5'], 'half', true)],
        [mn(0, ['E2', 'B2'], 'half', true)]
      ),
    ],
  },
  {
    id: 'sloneczna-bossa',
    title: 'Słoneczna Bossa',
    subtitle: 'Kompozycja własna • Synkopowany rytm bossa novy z kropkami w F-dur',
    difficulty: 'Średnia',
    keySignature: 'F Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 96,
    maxNotesPerBeat: 5,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, ['A4', 'C5'], 'quarter'), mn(1, 'D5', 'quarter', true), mn(2.5, 'C5', 'eighth'), mn(3, 'A4', 'quarter')],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'C3', 'eighth'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['G4', 'Bb4'], 'quarter', true), mn(1.5, 'A4', 'eighth'), mn(2, 'G4', 'half')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'D3', 'eighth'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'A4', 'quarter'), mn(2, ['G4', 'Bb4'], 'quarter', true), mn(3.5, 'A4', 'eighth')],
        [mn(0, 'D3', 'quarter', true), mn(1.5, 'A2', 'eighth'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, ['F4', 'A4'], 'half', true)],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'C3', 'eighth'), mn(2, 'F2', 'half')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['Bb4', 'D5'], 'quarter'), mn(1, 'F5', 'quarter', true), mn(2.5, 'D5', 'eighth'), mn(3, 'C5', 'quarter')],
        [mn(0, 'Bb2', 'quarter', true), mn(1.5, 'F3', 'eighth'), mn(2, 'Bb2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['A4', 'C5'], 'quarter', true), mn(1.5, 'Bb4', 'eighth'), mn(2, 'A4', 'quarter'), mn(3, 'G4', 'quarter')],
        [mn(0, 'A2', 'quarter', true), mn(1.5, 'E3', 'eighth'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'Bb4', 'quarter'), mn(2, 'A4', 'quarter'), mn(3, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'D3', 'eighth'), mn(2, 'C3', 'quarter'), mn(3, 'C2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['F4', 'A4', 'C5'], 'whole')],
        [mn(0, ['F2', 'C3'], 'whole')]
      ),
    ],
  },
  {
    id: 'zbojnicki-taniec',
    title: 'Zbójnicki Taniec',
    subtitle: 'Kompozycja własna • Góralskie metrum 2/4 z szesnastkami i podhalańskim G♯',
    difficulty: 'Średnia',
    keySignature: 'D Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 108,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'F#5', 'sixteenth'), mn(0.75, 'G#5', 'sixteenth'), mn(1, 'A5', 'eighth'), mn(1.5, 'F#5', 'eighth')],
        [mn(0, ['D2', 'A2'], 'quarter'), mn(1, ['D3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G#5', 'eighth'), mn(0.5, 'F#5', 'eighth'), mn(1, 'E5', 'quarter')],
        [mn(0, ['E3', 'B3'], 'quarter'), mn(1, ['A2', 'E3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'E5', 'sixteenth'), mn(0.75, 'F#5', 'sixteenth'), mn(1, 'G#5', 'eighth'), mn(1.5, 'E5', 'eighth')],
        [mn(0, ['D2', 'A2'], 'quarter'), mn(1, ['A2', 'E3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter')],
        [mn(0, ['D2', 'A2'], 'quarter'), mn(1, 'D3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'sixteenth'), mn(0.25, 'B4', 'sixteenth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'F#5', 'eighth')],
        [mn(0, ['A2', 'E3'], 'quarter'), mn(1, ['D3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G#5', 'eighth'), mn(0.5, 'A5', 'sixteenth'), mn(0.75, 'G#5', 'sixteenth'), mn(1, 'F#5', 'eighth'), mn(1.5, 'E5', 'eighth')],
        [mn(0, ['E3', 'B3'], 'quarter'), mn(1, ['A2', 'E3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F#5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'E5', 'eighth'), mn(1.5, 'C#5', 'eighth')],
        [mn(0, ['D3', 'A3'], 'quarter'), mn(1, ['A2', 'E3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['D4', 'A4', 'D5'], 'half')],
        [mn(0, ['D2', 'A2'], 'half')]
      ),
    ],
  },
  {
    id: 'barkarola-ksiezycowa',
    title: 'Barkarola Księżycowa',
    subtitle: 'Kompozycja własna • Płynące 6/8 w E♭-dur z rozłożonym akompaniamentem',
    difficulty: 'Średnia',
    keySignature: 'Eb Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 78,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'quarter', true), mn(1.5, 'Bb4', 'quarter'), mn(2.5, 'Eb5', 'eighth')],
        [mn(0, 'Eb2', 'eighth'), mn(0.5, 'Bb2', 'eighth'), mn(1, 'G3', 'eighth'), mn(1.5, 'Eb2', 'eighth'), mn(2, 'Bb2', 'eighth'), mn(2.5, 'G3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'Bb4', 'quarter', true)],
        [mn(0, 'Ab2', 'eighth'), mn(0.5, 'Eb3', 'eighth'), mn(1, 'C4', 'eighth'), mn(1.5, 'Eb2', 'eighth'), mn(2, 'Bb2', 'eighth'), mn(2.5, 'G3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'Bb4', 'eighth'), mn(2.5, 'Ab4', 'eighth')],
        [mn(0, 'F2', 'eighth'), mn(0.5, 'C3', 'eighth'), mn(1, 'Eb3', 'eighth'), mn(1.5, 'Bb2', 'eighth'), mn(2, 'F3', 'eighth'), mn(2.5, 'D4', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half', true)],
        [mn(0, 'Eb2', 'eighth'), mn(0.5, 'Bb2', 'eighth'), mn(1, 'G3', 'eighth'), mn(1.5, 'Eb3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'quarter'), mn(2.5, 'Bb4', 'eighth')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'Eb4', 'eighth'), mn(1.5, 'Ab2', 'eighth'), mn(2, 'Eb3', 'eighth'), mn(2.5, 'C4', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'quarter', true), mn(1.5, 'Ab4', 'quarter'), mn(2.5, 'G4', 'eighth')],
        [mn(0, 'Bb2', 'eighth'), mn(0.5, 'F3', 'eighth'), mn(1, 'D4', 'eighth'), mn(1.5, 'Bb2', 'eighth'), mn(2, 'F3', 'eighth'), mn(2.5, 'B3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'Ab4', 'eighth'), mn(1.5, 'G4', 'quarter'), mn(2.5, 'F4', 'eighth')],
        [mn(0, 'Bb2', 'quarter', true), mn(1.5, 'Bb2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['G4', 'Eb5'], 'half', true)],
        [mn(0, ['Eb2', 'Bb2', 'Eb3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'scherzo-wiatru',
    title: 'Scherzo Wiatru',
    subtitle: 'Kompozycja własna • Lekkie przebiegi szesnastkowe w metrum 2/4 (A-dur)',
    difficulty: 'Średnia',
    keySignature: 'A Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 110,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'C#5', 'sixteenth'), mn(0.25, 'D5', 'sixteenth'), mn(0.5, 'E5', 'sixteenth'), mn(0.75, 'C#5', 'sixteenth'), mn(1, 'A4', 'eighth'), mn(1.5, 'E5', 'eighth')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'C#4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'sixteenth'), mn(0.25, 'C#5', 'sixteenth'), mn(0.5, 'B4', 'sixteenth'), mn(0.75, 'A4', 'sixteenth'), mn(1, 'G#4', 'quarter')],
        [mn(0, 'E2', 'quarter'), mn(1, ['B2', 'G#3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C#5', 'eighth'), mn(1.5, 'D5', 'eighth')],
        [mn(0, 'A2', 'eighth'), mn(1, 'E3', 'eighth')],
        [],
        [mr(0.5, 'eighth'), mr(1.5, 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter')],
        [mn(0, ['A2', 'E3'], 'quarter'), mn(1, 'A3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F#5', 'sixteenth'), mn(0.25, 'E5', 'sixteenth'), mn(0.5, 'D5', 'sixteenth'), mn(0.75, 'C#5', 'sixteenth'), mn(1, 'B4', 'eighth'), mn(1.5, 'D5', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F#3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'sixteenth'), mn(0.25, 'D5', 'sixteenth'), mn(0.5, 'E5', 'sixteenth'), mn(0.75, 'C#5', 'sixteenth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'G#4', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, 'E2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['A4', 'C#5'], 'half')],
        [mn(0, ['A2', 'E3'], 'half')]
      ),
    ],
  },
  {
    id: 'nokturn-bursztynowy',
    title: 'Nokturn Bursztynowy',
    subtitle: 'Kompozycja własna • Śpiewny nokturn a-moll z ozdobnikami i kropkami',
    difficulty: 'Średnia',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 72,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'E5', 'half'), mn(2, 'D5', 'eighth'), mn(2.5, 'C5', 'eighth'), mn(3, 'B4', 'quarter')],
        [mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'A3', 'eighth'), mn(1.5, 'C4', 'eighth'), mn(2, 'E2', 'eighth'), mn(2.5, 'B2', 'eighth'), mn(3, 'G#3', 'eighth'), mn(3.5, 'B3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter', true), mn(1.5, 'B4', 'sixteenth'), mn(1.75, 'A4', 'sixteenth'), mn(2, 'G#4', 'half')],
        [mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'A3', 'quarter'), mn(2, 'E2', 'eighth'), mn(2.5, 'B2', 'eighth'), mn(3, 'E3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'E5', 'eighth'), mn(2, 'F5', 'quarter', true), mn(3.5, 'E5', 'eighth')],
        [mn(0, 'A2', 'half'), mn(2, 'D3', 'eighth'), mn(2.5, 'A3', 'eighth'), mn(3, 'D4', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'half', true)],
        [mn(0, 'E2', 'eighth'), mn(0.5, 'B2', 'eighth'), mn(1, 'E3', 'half')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G5', 'quarter'), mn(1, 'F5', 'eighth'), mn(1.5, 'E5', 'eighth'), mn(2, 'D5', 'quarter', true), mn(3.5, 'C5', 'eighth')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'C5', 'sixteenth'), mn(1.25, 'B4', 'sixteenth'), mn(1.5, 'A4', 'eighth'), mn(2, 'F#4', 'half')],
        [mn(0, 'D3', 'half'), mn(2, 'D2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G#4', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'E5', 'quarter'), mn(3, 'B4', 'quarter')],
        [mn(0, ['E2', 'B2'], 'half'), mn(2, ['E2', 'G#3'], 'half')]
      ),
      composeMeasure(
        [mn(0, ['A4', 'C5', 'E5'], 'whole')],
        [mn(0, ['A2', 'E3'], 'whole')]
      ),
    ],
  },
  {
    id: 'mazur-zloty',
    title: 'Mazur Złoty',
    subtitle: 'Kompozycja własna • Rytm mazura (ósemka z kropką + szesnastka) w F-dur',
    difficulty: 'Średnia',
    keySignature: 'F Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 112,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'C5', 'eighth', true), mn(0.75, 'D5', 'sixteenth'), mn(1, 'C5', 'quarter'), mn(2, 'A4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'A3'], 'quarter'), mn(2, ['C3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'eighth', true), mn(0.75, 'C5', 'sixteenth'), mn(1, 'Bb4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'Bb3'], 'quarter'), mn(2, ['C3', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C5', 'quarter'), mn(2, 'F5', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'A3'], 'quarter'), mn(2, 'F3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'half')],
        [mn(0, 'C3', 'quarter'), mn(1, ['G3', 'Bb3'], 'quarter')],
        [mr(2, 'quarter')],
        [mr(2, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth', true), mn(0.75, 'E5', 'sixteenth'), mn(1, 'F5', 'quarter'), mn(2, 'D5', 'quarter')],
        [mn(0, 'Bb2', 'quarter'), mn(1, ['F3', 'D4'], 'quarter'), mn(2, ['Bb2', 'F3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth', true), mn(0.75, 'D5', 'sixteenth'), mn(1, 'C5', 'quarter'), mn(2, 'A4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'A3'], 'quarter'), mn(2, ['A2', 'F3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'Bb4', 'quarter'), mn(2, 'E4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'C3', 'quarter'), mn(2, 'C2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['F4', 'A4', 'F5'], 'half', true)],
        [mn(0, ['F2', 'C3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'marsz-rycerzy',
    title: 'Marsz Rycerzy',
    subtitle: 'Kompozycja własna • Fanfary punktowane (ósemka z kropką + szesnastka) w B♭-dur',
    difficulty: 'Średnia',
    keySignature: 'Bb Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 100,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'Bb4', 'quarter'), mn(1, 'Bb4', 'eighth', true), mn(1.75, 'C5', 'sixteenth'), mn(2, 'D5', 'half')],
        [mn(0, ['Bb2', 'F3'], 'half'), mn(2, ['Bb2', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'quarter'), mn(1, 'D5', 'eighth', true), mn(1.75, 'C5', 'sixteenth'), mn(2, 'Bb4', 'half')],
        [mn(0, ['Eb3', 'Bb3'], 'half'), mn(2, ['Bb2', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'D5', 'quarter'), mn(2, 'E4', 'eighth'), mn(2.5, 'G4', 'eighth'), mn(3, 'C5', 'quarter')],
        [mn(0, ['C3', 'G3'], 'half'), mn(2, ['C3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, ['A4', 'F5'], 'half', true)],
        [mn(0, ['F2', 'C3', 'F3'], 'half')],
        [mr(3, 'quarter')],
        [mr(2, 'half')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'eighth', true), mn(0.75, 'Eb5', 'sixteenth'), mn(1, 'D5', 'quarter'), mn(2, 'Bb4', 'quarter'), mn(3, 'D5', 'quarter')],
        [mn(0, ['Bb2', 'F3'], 'half'), mn(2, ['G2', 'D3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'A4', 'quarter'), mn(3, 'F4', 'quarter')],
        [mn(0, ['Eb3', 'Bb3'], 'half'), mn(2, ['F2', 'C3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'D5', 'quarter'), mn(2, 'C5', 'eighth', true), mn(2.75, 'Bb4', 'sixteenth'), mn(3, 'A4', 'quarter')],
        [mn(0, ['Eb2', 'Bb2'], 'half'), mn(2, ['F2', 'C3'], 'half')]
      ),
      composeMeasure(
        [mn(0, ['D4', 'F4', 'Bb4'], 'whole')],
        [mn(0, ['Bb2', 'F3'], 'whole')]
      ),
    ],
  },
  {
    id: 'piosenka-wiosenna',
    title: 'Piosenka Wiosenna',
    subtitle: 'Kompozycja własna • Śpiewna pieśń bez słów w 6/8 (D-dur)',
    difficulty: 'Średnia',
    keySignature: 'D Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 90,
    maxNotesPerBeat: 5,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'F#4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'F#5', 'quarter'), mn(2.5, 'E5', 'eighth')],
        [mn(0, 'D3', 'eighth'), mn(0.5, ['F#3', 'A3'], 'quarter'), mn(1.5, 'D3', 'eighth'), mn(2, ['F#3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter', true), mn(1.5, 'B4', 'quarter'), mn(2.5, 'G4', 'eighth')],
        [mn(0, 'G2', 'eighth'), mn(0.5, ['D3', 'G3'], 'quarter'), mn(1.5, 'G2', 'eighth'), mn(2, ['D3', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C#5', 'eighth'), mn(1.5, 'D5', 'quarter'), mn(2.5, 'F#4', 'eighth')],
        [mn(0, 'A2', 'eighth'), mn(0.5, ['E3', 'G3'], 'quarter'), mn(1.5, 'D3', 'eighth'), mn(2, ['F#3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'half', true)],
        [mn(0, 'A2', 'quarter', true), mn(1.5, ['E3', 'A3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'F#5', 'eighth'), mn(2, 'E5', 'eighth'), mn(2.5, 'D5', 'eighth')],
        [mn(0, 'D3', 'quarter', true), mn(1.5, ['F#3', 'A3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter', true), mn(1.5, 'G5', 'quarter'), mn(2.5, 'F#5', 'eighth')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, ['D3', 'B3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C#5', 'eighth'), mn(1.5, 'B4', 'quarter'), mn(2.5, 'C#5', 'eighth')],
        [mn(0, 'A2', 'quarter', true), mn(1.5, ['E3', 'G3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['F#4', 'D5'], 'half', true)],
        [mn(0, ['D2', 'A2', 'D3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'kanon-wieczorny',
    title: 'Kanon Wieczorny',
    subtitle: 'Kompozycja własna • Niezależne głosy polifoniczne w G-dur z ozdobnikami',
    difficulty: 'Średnia',
    keySignature: 'G Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 84,
    maxNotesPerBeat: 3,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'D5', 'half'), mn(2, 'B4', 'quarter'), mn(3, 'G4', 'quarter')],
        [mn(2, 'D3', 'half')],
        [],
        [mr(0, 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'B4', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'D5', 'half')],
        [mn(0, 'B2', 'quarter'), mn(1, 'G2', 'quarter'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter', true), mn(1.5, 'D5', 'eighth'), mn(2, 'C5', 'eighth'), mn(2.5, 'B4', 'eighth'), mn(3, 'A4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'A2', 'quarter'), mn(3, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half'), mn(2, 'G4', 'half')],
        [mn(0, 'G2', 'quarter'), mn(1, 'A2', 'eighth'), mn(1.5, 'B2', 'eighth'), mn(2, 'C3', 'quarter'), mn(3, 'B2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'D5', 'sixteenth'), mn(1.25, 'C5', 'sixteenth'), mn(1.5, 'B4', 'eighth'), mn(2, 'A4', 'half')],
        [mn(0, 'A2', 'half'), mn(2, 'D3', 'quarter'), mn(3, 'C#3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'G4', 'quarter'), mn(3, 'A4', 'quarter')],
        [mn(0, 'B2', 'half'), mn(2, 'E3', 'quarter'), mn(3, 'C3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half'), mn(2, 'A4', 'quarter', true), mn(3.5, 'G4', 'eighth')],
        [mn(0, 'D3', 'half'), mn(2, 'D2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['G4', 'B4'], 'whole')],
        [mn(0, 'G2', 'whole')]
      ),
    ],
  },
  {
    id: 'etiuda-iskierki',
    title: 'Etiuda Iskierki',
    subtitle: 'Kompozycja własna • Zwinne grupy szesnastkowe i ósemki w 2/4 (C-dur)',
    difficulty: 'Średnia',
    keySignature: 'C Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 104,
    maxNotesPerBeat: 4,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'C5', 'sixteenth'), mn(0.25, 'D5', 'sixteenth'), mn(0.5, 'E5', 'sixteenth'), mn(0.75, 'F5', 'sixteenth'), mn(1, 'G5', 'eighth'), mn(1.5, 'E5', 'eighth')],
        [mn(0, 'C3', 'eighth'), mn(1, ['E3', 'G3'], 'eighth')],
        [],
        [mr(0.5, 'eighth'), mr(1.5, 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'sixteenth'), mn(0.25, 'E5', 'sixteenth'), mn(0.5, 'D5', 'sixteenth'), mn(0.75, 'C5', 'sixteenth'), mn(1, 'B4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'F3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'sixteenth'), mn(0.25, 'D5', 'sixteenth'), mn(0.5, 'E5', 'sixteenth'), mn(0.75, 'F#5', 'sixteenth'), mn(1, 'G5', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['B2', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'C2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'sixteenth'), mn(0.25, 'Bb4', 'sixteenth'), mn(0.5, 'C5', 'sixteenth'), mn(0.75, 'D5', 'sixteenth'), mn(1, 'C5', 'eighth'), mn(1.5, 'A4', 'eighth')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'sixteenth'), mn(0.25, 'A4', 'sixteenth'), mn(0.5, 'B4', 'sixteenth'), mn(0.75, 'C5', 'sixteenth'), mn(1, 'D5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['B2', 'F3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'sixteenth'), mn(0.75, 'C5', 'sixteenth'), mn(1, 'B4', 'eighth'), mn(1.5, 'D5', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'G3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'C5'], 'half')],
        [mn(0, ['C2', 'C3'], 'half')]
      ),
    ],
  },
  {
    id: 'tango-nad-wisla',
    title: 'Tango nad Wisłą',
    subtitle: 'Kompozycja własna • Rytm tanga w basie i wyraziste znaki przygodne (h-moll)',
    difficulty: 'Średnia',
    keySignature: 'D Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 94,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'F#4', 'quarter'), mn(1, 'B4', 'quarter', true), mn(2.5, 'C#5', 'eighth'), mn(3, 'D5', 'quarter')],
        [mn(0, 'B2', 'quarter', true), mn(1.5, 'F#3', 'eighth'), mn(2, 'B2', 'quarter'), mn(3, 'F#3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'half'), mn(2, 'A#4', 'quarter'), mn(3, 'F#4', 'quarter')],
        [mn(0, 'F#2', 'quarter', true), mn(1.5, 'C#3', 'eighth'), mn(2, 'F#2', 'quarter'), mn(3, 'C#3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'D5', 'quarter'), mn(2, 'E5', 'quarter', true), mn(3.5, 'D5', 'eighth')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'D3', 'eighth'), mn(2, 'E2', 'quarter'), mn(3, 'B2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'half')],
        [mn(0, 'F#2', 'quarter', true), mn(1.5, 'C#3', 'eighth'), mn(2, 'F#2', 'half')],
        [mr(2, 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter', true), mn(1.5, 'E5', 'eighth'), mn(2, 'F#5', 'quarter'), mn(3, 'D5', 'quarter')],
        [mn(0, 'B2', 'quarter', true), mn(1.5, 'F#3', 'eighth'), mn(2, 'B2', 'quarter'), mn(3, 'F#3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G5', 'eighth'), mn(0.5, 'F#5', 'eighth'), mn(1, 'E5', 'quarter'), mn(2, 'D5', 'quarter'), mn(3, 'C#5', 'quarter')],
        [mn(0, 'E2', 'quarter', true), mn(1.5, 'B2', 'eighth'), mn(2, 'G2', 'quarter'), mn(3, 'E2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'A#4', 'quarter'), mn(2, 'B4', 'eighth'), mn(2.5, 'C#5', 'eighth'), mn(3, 'A#4', 'quarter')],
        [mn(0, 'F#2', 'quarter', true), mn(1.5, 'C#3', 'eighth'), mn(2, 'F#2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'D5', 'F#5'], 'whole')],
        [mn(0, ['B2', 'F#3'], 'whole')]
      ),
    ],
  },
  {
    id: 'kolysanka-alpejska',
    title: 'Kołysanka Alpejska',
    subtitle: 'Kompozycja własna • Ciepłe tercje w 3/4 i falujący bas w E♭-dur',
    difficulty: 'Średnia',
    keySignature: 'Eb Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 82,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, ['G4', 'Bb4'], 'quarter', true), mn(1.5, ['Ab4', 'C5'], 'eighth'), mn(2, ['G4', 'Bb4'], 'quarter')],
        [mn(0, 'Eb2', 'eighth'), mn(0.5, 'Bb2', 'eighth'), mn(1, 'G3', 'eighth'), mn(1.5, 'Bb2', 'eighth'), mn(2, 'Eb3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['F4', 'Ab4'], 'half'), mn(2, ['Eb4', 'G4'], 'quarter')],
        [mn(0, 'Bb2', 'eighth'), mn(0.5, 'F3', 'eighth'), mn(1, 'D4', 'quarter'), mn(2, 'Eb3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['Ab4', 'C5'], 'quarter'), mn(1, ['Bb4', 'Eb5'], 'quarter'), mn(2, ['Ab4', 'C5'], 'quarter')],
        [mn(0, 'Ab2', 'eighth'), mn(0.5, 'Eb3', 'eighth'), mn(1, 'C4', 'half')]
      ),
      composeMeasure(
        [mn(0, ['G4', 'Bb4'], 'half', true)],
        [mn(0, 'Eb2', 'eighth'), mn(0.5, 'Bb2', 'eighth'), mn(1, 'G3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'Bb4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'G3', 'quarter'), mn(2, 'Eb3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter', true), mn(1.5, 'Bb4', 'eighth'), mn(2, 'Ab4', 'quarter')],
        [mn(0, 'Ab2', 'quarter'), mn(1, 'Eb3', 'quarter'), mn(2, 'F2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'Ab4', 'eighth'), mn(1, 'Bb4', 'quarter'), mn(2, 'F4', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, ['Bb2', 'D3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['G4', 'Eb5'], 'half', true)],
        [mn(0, ['Eb2', 'Bb2'], 'half', true)]
      ),
    ],
  },
  {
    id: 'fantazja-celtycka',
    title: 'Fantazja Celtycka',
    subtitle: 'Kompozycja własna • Ballada 6/8 z otwartymi kwintami w E-dur (4 krzyżyki)',
    difficulty: 'Średnia',
    keySignature: 'E Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 96,
    maxNotesPerBeat: 6,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'B4', 'quarter', true), mn(1.5, 'C#5', 'eighth'), mn(2, 'B4', 'eighth'), mn(2.5, 'G#4', 'eighth')],
        [mn(0, ['E2', 'B2'], 'quarter', true), mn(1.5, ['E3', 'B3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'F#4', 'quarter'), mn(1, 'G#4', 'eighth'), mn(1.5, 'E4', 'quarter', true)],
        [mn(0, ['B2', 'F#3'], 'quarter', true), mn(1.5, ['E2', 'B2'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C#5', 'eighth'), mn(1.5, 'E5', 'quarter'), mn(2.5, 'C#5', 'eighth')],
        [mn(0, ['A2', 'E3'], 'quarter', true), mn(1.5, ['A2', 'E3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half', true)],
        [mn(0, ['E2', 'B2'], 'quarter', true), mn(1.5, ['B2', 'F#3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'D#5', 'eighth'), mn(1.5, 'C#5', 'quarter'), mn(2.5, 'B4', 'eighth')],
        [mn(0, ['C#3', 'G#3'], 'quarter', true), mn(1.5, ['A2', 'E3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'G#4', 'eighth'), mn(1, 'F#4', 'eighth'), mn(1.5, 'G#4', 'quarter', true)],
        [mn(0, ['F#2', 'C#3'], 'quarter', true), mn(1.5, ['E2', 'B2'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'F#4', 'eighth'), mn(0.5, 'G#4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'B4', 'quarter'), mn(2.5, 'D#4', 'eighth')],
        [mn(0, ['B2', 'F#3'], 'quarter', true), mn(1.5, ['B2', 'F#3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['E4', 'B4', 'E5'], 'half', true)],
        [mn(0, ['E2', 'B2', 'E3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'walc-sniezny',
    title: 'Walc Śnieżny',
    subtitle: 'Kompozycja własna • Krystaliczny walc 3/4 w As-dur (4 bemole) z ozdobnikiem',
    difficulty: 'Średnia',
    keySignature: 'Ab Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 92,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'C5', 'half'), mn(2, 'Eb5', 'quarter')],
        [mn(0, 'Ab2', 'quarter'), mn(1, ['Eb3', 'C4'], 'quarter'), mn(2, ['Eb3', 'C4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Db5', 'eighth'), mn(0.5, 'C5', 'sixteenth'), mn(0.75, 'Bb4', 'sixteenth'), mn(1, 'Ab4', 'half')],
        [mn(0, 'Db3', 'quarter'), mn(1, ['F3', 'Ab3'], 'quarter'), mn(2, ['Eb3', 'C4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'quarter', true), mn(1.5, 'C5', 'eighth'), mn(2, 'Db5', 'quarter')],
        [mn(0, 'Eb2', 'quarter'), mn(1, ['Bb2', 'G3'], 'quarter'), mn(2, ['Bb2', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'half')],
        [mn(0, 'Ab2', 'quarter'), mn(1, ['Eb3', 'Ab3'], 'quarter')],
        [mr(2, 'quarter')],
        [mr(2, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'quarter'), mn(1, 'Eb5', 'eighth'), mn(1.5, 'Db5', 'eighth'), mn(2, 'C5', 'quarter')],
        [mn(0, 'Db3', 'quarter'), mn(1, ['Ab3', 'F4'], 'quarter'), mn(2, ['C3', 'Ab3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'quarter'), mn(1, 'G4', 'eighth'), mn(1.5, 'A4', 'eighth'), mn(2, 'Bb4', 'quarter')],
        [mn(0, 'Eb3', 'quarter'), mn(1, ['G3', 'Db4'], 'quarter'), mn(2, ['Eb3', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'Db5', 'eighth'), mn(1, 'Eb5', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'Ab2', 'quarter'), mn(1, 'Eb3', 'quarter'), mn(2, 'Eb2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['Ab4', 'C5', 'Ab5'], 'half', true)],
        [mn(0, ['Ab2', 'Eb3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'wesola-polka',
    title: 'Wesoła Polka',
    subtitle: 'Kompozycja własna • Skoczna polka 2/4 z ósemkami i pauzami w G-dur',
    difficulty: 'Łatwa',
    keySignature: 'G Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 102,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['B3', 'D4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C5', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F#3', 'C4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'A4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['B2', 'D3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'F#4', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, 'D2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half')],
        [mn(0, ['G2', 'D3'], 'half')]
      ),
    ],
  },
  {
    id: 'lesna-kolysanka',
    title: 'Leśna Kołysanka',
    subtitle: 'Kompozycja własna • Spokojne 3/4 wprowadzające czytanie trzech bemoli (E♭-dur)',
    difficulty: 'Łatwa',
    keySignature: 'Eb Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 76,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'half'), mn(2, 'Bb4', 'quarter')],
        [mn(0, 'Eb3', 'half', true)]
      ),
      composeMeasure(
        [mn(0, 'Ab4', 'quarter'), mn(1, 'G4', 'eighth'), mn(1.5, 'F4', 'eighth'), mn(2, 'Eb4', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'half'), mn(2, 'G4', 'quarter')],
        [mn(0, 'Ab2', 'half'), mn(2, 'Eb3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'half', true)],
        [mn(0, 'Eb3', 'half')],
        [],
        [mr(2, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'Ab4', 'eighth'), mn(2, 'G4', 'quarter')],
        [mn(0, 'Ab2', 'half'), mn(2, 'Eb3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'half'), mn(2, 'Eb4', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'F4', 'quarter')],
        [mn(0, 'Ab2', 'half'), mn(2, 'Bb2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Eb4', 'half', true)],
        [mn(0, ['Eb2', 'Bb2'], 'half', true)]
      ),
    ],
  },
  {
    id: 'marsz-malego-krola',
    title: 'Marsz Małego Króla',
    subtitle: 'Kompozycja własna • Prosty marsz 4/4 z całymi nutami, półnutami i ósemkami w A-dur',
    difficulty: 'Łatwa',
    keySignature: 'A Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 88,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'C#5', 'quarter'), mn(3, 'E5', 'quarter')],
        [mn(0, ['A2', 'E3'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'B4', 'quarter'), mn(2, 'A4', 'half')],
        [mn(0, 'D3', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'C#5', 'quarter'), mn(2, 'D5', 'eighth'), mn(2.5, 'E5', 'eighth'), mn(3, 'C#5', 'quarter')],
        [mn(0, 'E2', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half', true)],
        [mn(0, ['E2', 'B2'], 'half')],
        [mr(3, 'quarter')],
        [mr(2, 'half')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'quarter'), mn(1, 'E5', 'quarter'), mn(2, 'F#5', 'half')],
        [mn(0, 'A2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C#5', 'quarter'), mn(2, 'B4', 'half')],
        [mn(0, 'A2', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'C#5', 'quarter'), mn(3, 'G#4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'whole')],
        [mn(0, ['A2', 'E3'], 'whole')]
      ),
    ],
  },
  {
    id: 'etiuda-falujaca',
    title: 'Etiuda Falująca',
    subtitle: 'Kompozycja własna • Arpeggia ósemkowe w lewej ręce i śpiewna melodia w D-dur',
    difficulty: 'Średnia',
    keySignature: 'D Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 96,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'F#5', 'half'), mn(2, 'E5', 'quarter', true), mn(3.5, 'D5', 'eighth')],
        [mn(0, 'D3', 'eighth'), mn(0.5, 'A3', 'eighth'), mn(1, 'D4', 'eighth'), mn(1.5, 'A3', 'eighth'), mn(2, 'D3', 'eighth'), mn(2.5, 'A3', 'eighth'), mn(3, 'D4', 'eighth'), mn(3.5, 'A3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'eighth'), mn(2, 'A4', 'half')],
        [mn(0, 'G2', 'eighth'), mn(0.5, 'D3', 'eighth'), mn(1, 'G3', 'eighth'), mn(1.5, 'D3', 'eighth'), mn(2, 'D3', 'eighth'), mn(2.5, 'A3', 'eighth'), mn(3, 'F#3', 'eighth'), mn(3.5, 'A3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'sixteenth'), mn(1.25, 'B4', 'sixteenth'), mn(1.5, 'A4', 'eighth'), mn(2, 'F#4', 'quarter'), mn(3, 'A4', 'quarter')],
        [mn(0, 'E2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'half', true)],
        [mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'A3', 'half')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter', true), mn(1.5, 'B4', 'eighth'), mn(2, 'C#5', 'quarter'), mn(3, 'D5', 'quarter')],
        [mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'A3', 'eighth'), mn(1.5, 'E3', 'eighth'), mn(2, 'A2', 'eighth'), mn(2.5, 'E3', 'eighth'), mn(3, 'G3', 'eighth'), mn(3.5, 'E3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'F#5', 'eighth'), mn(1.5, 'G5', 'eighth'), mn(2, 'F#5', 'half')],
        [mn(0, 'D3', 'half'), mn(2, 'B2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C#5', 'eighth'), mn(1.5, 'B4', 'eighth'), mn(2, 'A4', 'quarter'), mn(3, 'C#5', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['F#4', 'D5'], 'whole')],
        [mn(0, ['D2', 'A2'], 'whole')]
      ),
    ],
  },
  {
    id: 'romans-o-zmierzchu',
    title: 'Romans o Zmierzchu',
    subtitle: 'Kompozycja własna • Romantyczne 6/8 w g-moll z dźwiękami F♯ i C♯',
    difficulty: 'Średnia',
    keySignature: 'Bb Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 76,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'D5', 'quarter', true), mn(1.5, 'Bb4', 'quarter'), mn(2.5, 'G4', 'eighth')],
        [mn(0, 'G2', 'eighth'), mn(0.5, 'D3', 'eighth'), mn(1, 'Bb3', 'eighth'), mn(1.5, 'G2', 'eighth'), mn(2, 'D3', 'eighth'), mn(2.5, 'Bb3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'F#4', 'quarter', true)],
        [mn(0, 'D3', 'eighth'), mn(0.5, 'A3', 'eighth'), mn(1, 'C4', 'eighth'), mn(1.5, 'D2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'C5', 'quarter'), mn(2.5, 'D5', 'eighth')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'Eb3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half', true)],
        [mn(0, ['D3', 'F#3'], 'quarter', true), mn(1.5, 'D2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'quarter', true), mn(1.5, 'D5', 'quarter'), mn(2.5, 'C#5', 'eighth')],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'A2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'G4', 'quarter', true)],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'Bb2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'quarter'), mn(2.5, 'F#4', 'eighth')],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['G4', 'Bb4', 'D5'], 'half', true)],
        [mn(0, ['G2', 'D3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'ragtime-junior',
    title: 'Ragtime Junior',
    subtitle: 'Kompozycja własna • Przystępne synkopy i chwyty jazzowe w 2/4 (C-dur)',
    difficulty: 'Średnia',
    keySignature: 'C Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 98,
    maxNotesPerBeat: 4,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'E4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'Eb5', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'sixteenth'), mn(0.25, 'C5', 'sixteenth'), mn(0.5, 'B4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'F3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'G2', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F#4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'C5', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F#3', 'C4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'B3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'eighth'), mn(0.5, 'E5', 'sixteenth'), mn(0.75, 'C5', 'sixteenth'), mn(1, 'A4', 'eighth'), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'C5'], 'half')],
        [mn(0, ['C2', 'C3'], 'half')]
      ),
    ],
  },
  ...EXTRA_MELODIES,
  ...POLISH_CAROLS,
  ...KEYBOARD_COLLECTION,
];

