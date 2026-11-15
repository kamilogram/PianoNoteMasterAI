export type MelodyDifficulty = 'Łatwa' | 'Średnia' | 'Zaawansowana';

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

export interface MelodyBeatDef {
  treble?: string[];
  bass?: string[];
}

export interface MelodyMeasureDef {
  beats: [MelodyBeatDef, MelodyBeatDef, MelodyBeatDef, MelodyBeatDef];
}

export interface MelodyDefinition {
  id: string;
  title: string;
  subtitle: string;
  difficulty: MelodyDifficulty;
  keySignature: MelodyKeySignature;
  maxNotesPerBeat: number;
  usesAccidentals: boolean;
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
    for (const beat of measure.beats) {
      for (const token of [...(beat.treble || []), ...(beat.bass || [])]) {
        const p = parseMelodyToken(token);
        const midi = getTokenMidi(p.letter, p.mod, p.octave);
        if (midi < minMidi) minMidi = midi;
        if (midi > maxMidi) maxMidi = midi;
      }
    }
  }

  const srcInfo = KEY_TONIC_INFO[melody.keySignature];
  const tgtInfo = KEY_TONIC_INFO[targetKey];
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

export function compileMelodyMeasure(
  melody: MelodyDefinition,
  measureIndex: number,
  targetKeySignature?: MelodyKeySignature
): CompiledMelodyNote[] {
  const measureDef = melody.measures[measureIndex];
  if (!measureDef) return [];

  const effectiveKey = targetKeySignature || melody.keySignature;
  const { semitoneShift, stepShift } = computeTranspositionParams(melody, effectiveKey);
  const sig = KEY_SIGNATURE_ACCIDENTALS[effectiveKey] || { sharps: [], flats: [] };
  const beatXs = [300, 500, 700, 900];
  const measureAccidentals = new Map<string, 'sharp' | 'flat' | 'natural'>();
  const compiled: CompiledMelodyNote[] = [];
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

  measureDef.beats.forEach((beat, beatIndex) => {
    const xPos = beatXs[beatIndex];
    const groups: Array<{ clef: 'treble' | 'bass'; tokens: string[] }> = [
      { clef: 'treble', tokens: beat.treble || [] },
      { clef: 'bass', tokens: beat.bass || [] },
    ];

    groups.forEach(({ clef, tokens }) => {
      const prelim = tokens.map((token) => {
        const parsed = parseMelodyToken(token);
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

        return { letter, octave, mod, targetMidi };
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

      prelim.forEach(({ letter, octave, mod, targetMidi }) => {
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
        });
      });
    });
  });

  return compiled;
}

export function countMelodyTotalNotes(melody: MelodyDefinition): number {
  return melody.measures.reduce((total, m) => {
    return (
      total +
      m.beats.reduce(
        (bTotal, b) => bTotal + (b.treble?.length || 0) + (b.bass?.length || 0),
        0
      )
    );
  }, 0);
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
];
