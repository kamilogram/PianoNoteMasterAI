import type {
  MelodyDefinition,
  MelodyEventDef,
  MelodyMeasureDef,
  MelodyRestDef,
  MelodyTimedNoteDef,
  NoteDuration,
} from './melodies';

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

export const EXTRA_MELODIES: MelodyDefinition[] = [
  // ======================== 22 NOWE MELODIE ŁATWE ========================
  {
    id: 'piesn-o-swicie',
    title: 'Pieśń o Świcie',
    subtitle: 'Kompozycja własna • Spokojna melodia w C-dur z półnutami, ósemkami i kwintami w basie',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 78,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'E4', 'half'), mn(2, 'G4', 'quarter'), mn(3, 'A4', 'eighth'), mn(3.5, 'G4', 'eighth')],
        [mn(0, ['C3', 'G3'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'D4', 'half')],
        [mn(0, 'F2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C4', 'quarter'), mn(1, 'D4', 'quarter'), mn(2, 'E4', 'eighth'), mn(2.5, 'F4', 'eighth'), mn(3, 'G4', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'half', true)],
        [mn(0, 'G2', 'half'), mn(2, 'B2', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'G4', 'eighth'), mn(2.5, 'F4', 'eighth'), mn(3, 'E4', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'F4', 'quarter'), mn(3, 'D4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'C5', 'quarter'), mn(2, 'B4', 'quarter'), mn(3, 'D4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'half'), mn(2, 'C4', 'half')],
        [mn(0, ['C3', 'G3'], 'half'), mn(2, 'E2', 'half')]
      ),
      // Część B — łagodne wzniesienie w górny rejestr
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'B4', 'quarter'), mn(3, 'C5', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'E3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half'), mn(2, 'C5', 'eighth'), mn(2.5, 'B4', 'eighth'), mn(3, 'A4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter', true), mn(1.5, 'F4', 'eighth'), mn(2, 'E4', 'quarter'), mn(3, 'G4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'F4', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'G2', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      // Powrót tematu A i zakończenie
      composeMeasure(
        [mn(0, 'E4', 'half'), mn(2, 'G4', 'quarter'), mn(3, 'A4', 'eighth'), mn(3.5, 'G4', 'eighth')],
        [mn(0, 'C3', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'D4', 'eighth'), mn(2.5, 'E4', 'eighth'), mn(3, 'F4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'C5', 'quarter'), mn(2, 'B4', 'quarter'), mn(3, 'A4', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'C5'], 'whole')],
        [mn(0, ['C2', 'C3'], 'whole')]
      ),
    ],
  },
  {
    id: 'stary-zamek',
    title: 'Stary Zamek',
    subtitle: 'Kompozycja własna • Nastrojowy walc w a-moll z dźwiękiem G♯ i długimi frazami',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 82,
    maxNotesPerBeat: 4,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'C5', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'A3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'G#4', 'eighth'), mn(2, 'A4', 'quarter')],
        [mn(0, 'E2', 'quarter'), mn(1, ['E3', 'B3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'half'), mn(2, 'E5', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, 'E3', 'quarter'), mn(2, 'C4', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half', true)],
        [mn(0, 'D3', 'half'), mn(2, 'F3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'A4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'A3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G#4', 'half'), mn(2, 'B4', 'quarter')],
        [mn(0, 'E2', 'quarter'), mn(1, ['B2', 'E3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C5', 'quarter'), mn(2, 'B4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'E2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'E4', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'A3'], 'half')]
      ),
      // Część B — jaśniejszy epizod w C-dur
      composeMeasure(
        [mn(0, 'E5', 'half'), mn(2, 'D5', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['G3', 'E4'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'B3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'C5', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'A3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'G#4', 'quarter'), mn(2, 'E4', 'quarter')],
        [mn(0, 'E2', 'half'), mn(2, 'E2', 'quarter')]
      ),
      // Powrót do nastroju a-moll
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'C5', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'A3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'B4', 'eighth'), mn(2, 'A4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F3', 'A3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'G#4', 'quarter'), mn(2, 'B4', 'quarter')],
        [mn(0, 'E2', 'quarter'), mn(1, ['B2', 'E3'], 'half')]
      ),
      composeMeasure(
        [mn(0, ['C4', 'A4'], 'half', true)],
        [mn(0, ['A2', 'E3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'skakanka-w-parku',
    title: 'Skakanka w Parku',
    subtitle: 'Kompozycja własna • Wesołe metrum 2/4 z ósemkami i wyraźnymi pauzami w G-dur',
    difficulty: 'Łatwa',
    keySignature: 'G Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 96,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'D5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F#4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, 'F#3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter')],
        [mn(0, 'G3', 'quarter'), mn(1, 'D3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'G3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'B4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'F#4', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      // Część B — wesołe skoki w górę
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'G5', 'eighth'), mn(1, 'F#5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'E3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'B2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'A2', 'quarter')],
        [mr(1, 'quarter')]
      ),
      // Powrót skocznego tematu A
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'D5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'G3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'F#4', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, 'D2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'G5'], 'half')],
        [mn(0, 'G2', 'half')]
      ),
    ],
  },
  {
    id: 'spokojna-rzeka',
    title: 'Spokojna Rzeka',
    subtitle: 'Kompozycja własna • Płynna kantylena w F-dur z ósemkami i półnutami',
    difficulty: 'Łatwa',
    keySignature: 'F Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 76,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'G4', 'eighth'), mn(2.5, 'A4', 'eighth'), mn(3, 'Bb4', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'half', true), mn(3, 'A4', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'eighth'), mn(2, 'F4', 'half')],
        [mn(0, 'Bb2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'quarter')],
        [mr(2, 'half')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'A4', 'eighth'), mn(2.5, 'Bb4', 'eighth'), mn(3, 'C5', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half'), mn(2, 'C5', 'quarter'), mn(3, 'Bb4', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter', true), mn(1.5, 'G4', 'eighth'), mn(2, 'G4', 'quarter'), mn(3, 'E4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'C2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'half', true)],
        [mn(0, 'F2', 'half'), mn(2, 'C3', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      // Część B — nurt rzeki z falującymi ósemkami
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'E5', 'eighth'), mn(2, 'F5', 'half')],
        [mn(0, 'F2', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'D5', 'quarter'), mn(2, 'C5', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'Bb4', 'quarter'), mn(2, 'A4', 'eighth'), mn(2.5, 'Bb4', 'eighth'), mn(3, 'C5', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half'), mn(2, 'A4', 'quarter'), mn(3, 'Bb4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'E3', 'half')]
      ),
      // Powrót spokojnego tematu A
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'G4', 'eighth'), mn(2.5, 'A4', 'eighth'), mn(3, 'Bb4', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'D5', 'quarter'), mn(2, 'C5', 'eighth'), mn(2.5, 'Bb4', 'eighth'), mn(3, 'A4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'Bb2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter', true), mn(1.5, 'F4', 'eighth'), mn(2, 'G4', 'quarter'), mn(3, 'E4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'C2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['A4', 'F5'], 'whole')],
        [mn(0, ['F2', 'C3'], 'whole')]
      ),
    ],
  },
  {
    id: 'zlota-jesien',
    title: 'Złota Jesień',
    subtitle: 'Kompozycja własna • Refleksyjny walc w D-dur z rytmem punktowanym',
    difficulty: 'Łatwa',
    keySignature: 'D Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 84,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'F#4', 'quarter', true), mn(1.5, 'G4', 'eighth'), mn(2, 'A4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['A3', 'D4'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half'), mn(2, 'A4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'F#4', 'quarter'), mn(2, 'E4', 'quarter')],
        [mn(0, 'E2', 'quarter'), mn(1, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F#4', 'half', true)],
        [mn(0, 'D2', 'quarter'), mn(1, 'A2', 'quarter'), mn(2, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter', true), mn(1.5, 'B4', 'eighth'), mn(2, 'C#5', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'A3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half'), mn(2, 'B4', 'quarter')],
        [mn(0, 'B2', 'quarter'), mn(1, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'F#4', 'quarter'), mn(2, 'E4', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'half'), mn(2, 'F#4', 'quarter')],
        [mn(0, 'D2', 'quarter'), mn(1, 'A2', 'half')]
      ),
      // Część B — cieplejszy walc w wyższym rejestrze
      composeMeasure(
        [mn(0, 'F#5', 'half'), mn(2, 'E5', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['A3', 'F#4'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter', true), mn(1.5, 'C#5', 'eighth'), mn(2, 'B4', 'quarter')],
        [mn(0, 'B2', 'quarter'), mn(1, ['F#3', 'D4'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'D5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'B3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'half')],
        [mn(0, 'A2', 'quarter'), mn(1, 'E3', 'quarter')],
        [mr(2, 'quarter')],
        [mr(2, 'quarter')]
      ),
      // Repryza i zamknięcie
      composeMeasure(
        [mn(0, 'F#4', 'quarter', true), mn(1.5, 'G4', 'eighth'), mn(2, 'A4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['A3', 'D4'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half'), mn(2, 'D5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'eighth'), mn(2, 'E4', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['F#4', 'D5'], 'half', true)],
        [mn(0, ['D2', 'A2'], 'half', true)]
      ),
    ],
  },
  {
    id: 'kolysanka-misiow',
    title: 'Kołysanka Misiów',
    subtitle: 'Kompozycja własna • Ciepłe 6/8 w B♭-dur z kołyszącym basem',
    difficulty: 'Łatwa',
    keySignature: 'Bb Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 72,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'Bb4', 'quarter', true)],
        [mn(0, 'Bb2', 'quarter', true), mn(1.5, 'F3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'quarter', true)],
        [mn(0, 'Eb3', 'quarter', true), mn(1.5, 'C3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'A4', 'quarter'), mn(2.5, 'G4', 'eighth')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'F4', 'half', true)],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'C3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'Bb4', 'quarter'), mn(2.5, 'C5', 'eighth')],
        [mn(0, 'Eb2', 'quarter', true), mn(1.5, 'C3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter', true), mn(1.5, 'F5', 'quarter', true)],
        [mn(0, 'Bb2', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'A4', 'quarter'), mn(2.5, 'C5', 'eighth')],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'F3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'half', true)],
        [mn(0, 'Bb2', 'quarter', true), mn(1.5, 'F3', 'quarter', true)]
      ),
      // Część B — delikatne kołysanie w dół i w górę
      composeMeasure(
        [mn(0, 'F5', 'quarter'), mn(1, 'Eb5', 'eighth'), mn(1.5, 'D5', 'quarter'), mn(2.5, 'Bb4', 'eighth')],
        [mn(0, 'Bb2', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter', true), mn(1.5, 'Eb5', 'quarter', true)],
        [mn(0, 'Eb3', 'quarter', true), mn(1.5, 'G3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'C5', 'quarter'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'F2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'quarter', true), mn(1.5, 'F4', 'quarter')],
        [mn(0, 'Bb2', 'quarter', true), mn(1.5, 'F3', 'quarter')],
        [mr(2.5, 'eighth')],
        [mr(2.5, 'eighth')]
      ),
      // Repryza kołysanki
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'Bb4', 'quarter', true)],
        [mn(0, 'Bb2', 'quarter', true), mn(1.5, 'F3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'Eb5', 'quarter'), mn(2.5, 'D5', 'eighth')],
        [mn(0, 'Eb2', 'quarter', true), mn(1.5, 'G2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'F4', 'quarter'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'C3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['D4', 'Bb4'], 'half', true)],
        [mn(0, ['Bb2', 'F3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'dzwoneczki-zimowe',
    title: 'Dzwoneczki Zimowe',
    subtitle: 'Kompozycja własna • Dźwięczne motywy dzwonków i ósemek w G-dur',
    difficulty: 'Łatwa',
    keySignature: 'G Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 92,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'B4', 'half')],
        [mn(0, 'G2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'B4', 'half')],
        [mn(0, 'G2', 'half'), mn(2, 'B2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'D5', 'quarter'), mn(2, 'G4', 'quarter', true), mn(3.5, 'A4', 'eighth')],
        [mn(0, 'G2', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half', true)],
        [mn(0, 'G2', 'half'), mn(2, 'D3', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'C5', 'eighth'), mn(2.5, 'C5', 'eighth'), mn(3, 'C5', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'E3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'B4', 'quarter'), mn(3, 'B4', 'eighth'), mn(3.5, 'B4', 'eighth')],
        [mn(0, 'G2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'D5', 'quarter'), mn(2, 'C5', 'quarter'), mn(3, 'A4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'D2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half', true)],
        [mn(0, 'G2', 'half'), mn(2, 'B2', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      // Część B — sanna i wesołe dzwonki
      composeMeasure(
        [mn(0, 'D4', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'A4', 'quarter'), mn(3, 'G4', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'half'), mn(2, 'D4', 'eighth'), mn(2.5, 'E4', 'eighth'), mn(3, 'F#4', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'D2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'B4', 'quarter'), mn(3, 'A4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half'), mn(2, 'E5', 'eighth'), mn(2.5, 'D5', 'eighth'), mn(3, 'C5', 'quarter')],
        [mn(0, 'B2', 'half'), mn(2, 'A2', 'half')]
      ),
      // Powrót dzwonkowego refrenu
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'B4', 'half')],
        [mn(0, 'G2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'C5', 'eighth'), mn(2.5, 'B4', 'eighth'), mn(3, 'A4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'D5', 'quarter'), mn(2, 'C5', 'eighth'), mn(2.5, 'B4', 'eighth'), mn(3, 'A4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'D2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'G5'], 'whole')],
        [mn(0, ['G2', 'D3'], 'whole')]
      ),
    ],
  },
  {
    id: 'podroz-pociagiem',
    title: 'Podróż Pociągiem',
    subtitle: 'Kompozycja własna • Rytmiczne ósemki w basie i krótkie motywy 2/4 w C-dur',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 100,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'E4', 'quarter')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'C3', 'eighth'), mn(1.5, 'G3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'E4', 'quarter')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'C3', 'eighth'), mn(1.5, 'G3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'F2', 'eighth'), mn(0.5, 'C3', 'eighth'), mn(1, 'F2', 'eighth'), mn(1.5, 'C3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half')],
        [mn(0, 'C3', 'quarter'), mn(1, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'B4', 'quarter')],
        [mn(0, 'G2', 'eighth'), mn(0.5, 'D3', 'eighth'), mn(1, 'G2', 'eighth'), mn(1.5, 'D3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'F2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'E4', 'eighth'), mn(1, 'D4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C4', 'half')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'E3', 'quarter')]
      ),
      // Część B — most nad rzeką i przyspieszenie motywu
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C5', 'quarter')],
        [mn(0, 'F2', 'eighth'), mn(0.5, 'C3', 'eighth'), mn(1, 'F2', 'eighth'), mn(1.5, 'C3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'B4', 'quarter')],
        [mn(0, 'G2', 'eighth'), mn(0.5, 'D3', 'eighth'), mn(1, 'G2', 'eighth'), mn(1.5, 'D3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'E5', 'quarter')],
        [mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'A2', 'eighth'), mn(1.5, 'E3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      // Powrót na stację końcową
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'E4', 'quarter')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'C3', 'eighth'), mn(1.5, 'G3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'F2', 'eighth'), mn(0.5, 'C3', 'eighth'), mn(1, 'F2', 'eighth'), mn(1.5, 'C3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'E4', 'eighth'), mn(1, 'D4', 'eighth'), mn(1.5, 'B3', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'C5'], 'half')],
        [mn(0, 'C3', 'half')]
      ),
    ],
  },
  {
    id: 'ogrod-rozany',
    title: 'Ogród Różany',
    subtitle: 'Kompozycja własna • Spokojny walc w E♭-dur uczący czytania trzech bemoli',
    difficulty: 'Łatwa',
    keySignature: 'Eb Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 80,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'half'), mn(2, 'Bb4', 'quarter')],
        [mn(0, 'Eb3', 'quarter'), mn(1, ['Bb3', 'Eb4'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'Ab4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'F4', 'quarter')],
        [mn(0, 'Bb2', 'quarter'), mn(1, ['F3', 'Bb3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half'), mn(2, 'Eb4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'G3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'half', true)],
        [mn(0, 'Bb2', 'half'), mn(2, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'Ab4', 'eighth'), mn(1, 'Bb4', 'quarter'), mn(2, 'Eb5', 'quarter')],
        [mn(0, 'Eb3', 'quarter'), mn(1, 'Bb3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'Bb4', 'quarter')],
        [mn(0, 'Ab2', 'quarter'), mn(1, 'Eb3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'F4', 'quarter'), mn(2, 'D4', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, 'Bb2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['G4', 'Eb5'], 'half', true)],
        [mn(0, ['Eb2', 'Bb2'], 'half', true)]
      ),
    ],
  },
  {
    id: 'poranna-kawa',
    title: 'Poranna Kawa',
    subtitle: 'Kompozycja własna • Spokojna ballada w F-dur z dwudźwiękami i pauzami',
    difficulty: 'Łatwa',
    keySignature: 'F Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 84,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'F4', 'half')],
        [mn(0, 'F2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'Bb4', 'quarter'), mn(2, 'G4', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'Bb4', 'quarter'), mn(2, 'C5', 'half')],
        [mn(0, 'D3', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half', true)],
        [mn(0, 'G2', 'half'), mn(2, 'C3', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'Bb4', 'quarter'), mn(3, 'A4', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'F4', 'quarter'), mn(2, 'E4', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'C2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'A4', 'quarter'), mn(2, 'G4', 'quarter'), mn(3, 'E4', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, ['F4', 'A4'], 'whole')],
        [mn(0, ['F2', 'C3'], 'whole')]
      ),
    ],
  },
  {
    id: 'wiosenna-polana',
    title: 'Wiosenna Polana',
    subtitle: 'Kompozycja własna • Pogodny temat w A-dur (3 krzyżyki) z ósemkami',
    difficulty: 'Łatwa',
    keySignature: 'A Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 86,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'C#5', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'A4', 'half')],
        [mn(0, 'A2', 'half'), mn(2, 'E3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'B4', 'quarter'), mn(2, 'E5', 'half')],
        [mn(0, 'D3', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'quarter'), mn(1, 'D5', 'quarter'), mn(2, 'E5', 'quarter'), mn(3, 'C#5', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'F#2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half', true)],
        [mn(0, 'E2', 'half'), mn(2, 'B2', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C#5', 'quarter'), mn(2, 'D5', 'half')],
        [mn(0, 'A2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'B4', 'half')],
        [mn(0, 'E3', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'A4', 'quarter'), mn(2, 'G#4', 'quarter'), mn(3, 'B4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['C#4', 'A4'], 'whole')],
        [mn(0, ['A2', 'E3'], 'whole')]
      ),
    ],
  },
  {
    id: 'taniec-krasnali',
    title: 'Taniec Krasnali',
    subtitle: 'Kompozycja własna • Lekki taniec 2/4 w D-dur z szybkimi parami ósemek',
    difficulty: 'Łatwa',
    keySignature: 'D Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 98,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'F#5', 'eighth'), mn(1, 'A5', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G5', 'eighth'), mn(0.5, 'E5', 'eighth'), mn(1, 'F#5', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C#5', 'eighth'), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'A2', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'B2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'F#4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'E4', 'eighth'), mn(1, 'C#5', 'eighth'), mn(1.5, 'A4', 'eighth')],
        [mn(0, 'E2', 'quarter'), mn(1, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['F#4', 'D5'], 'half')],
        [mn(0, 'D2', 'half')]
      ),
    ],
  },
  {
    id: 'nocne-niebo',
    title: 'Nocne Niebo',
    subtitle: 'Kompozycja własna • Rozmarzone 6/8 w a-moll z rozłożonym akompaniamentem',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 74,
    maxNotesPerBeat: 4,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'E5', 'quarter', true), mn(1.5, 'C5', 'quarter'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'A3', 'eighth'), mn(1.5, 'A2', 'eighth'), mn(2, 'E3', 'eighth'), mn(2.5, 'A3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'D5', 'quarter', true)],
        [mn(0, 'D3', 'eighth'), mn(0.5, 'A3', 'eighth'), mn(1, 'D4', 'eighth'), mn(1.5, 'F2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'B4', 'eighth'), mn(1.5, 'A4', 'quarter'), mn(2.5, 'G#4', 'eighth')],
        [mn(0, 'E2', 'quarter', true), mn(1.5, 'B2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half', true)],
        [mn(0, 'A2', 'quarter', true), mn(1.5, 'E3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'G4', 'eighth'), mn(1.5, 'A4', 'quarter', true)],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'C3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'B4', 'quarter', true)],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'G#4', 'quarter'), mn(2.5, 'B4', 'eighth')],
        [mn(0, 'D3', 'quarter', true), mn(1.5, 'E2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['C4', 'A4'], 'half', true)],
        [mn(0, ['A2', 'E3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'harfa-krolewska',
    title: 'Harfa Królewska',
    subtitle: 'Kompozycja własna • Rozłożone akordy 3/4 przechodzące między rękami w G-dur',
    difficulty: 'Łatwa',
    keySignature: 'G Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 86,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(1.5, 'B4', 'eighth'), mn(2, 'D5', 'quarter')],
        [mn(0, 'G2', 'eighth'), mn(0.5, 'D3', 'eighth'), mn(1, 'G3', 'eighth'), mn(1.5, 'D3', 'quarter', true)],
        [mr(0, 'quarter'), mr(1, 'eighth')]
      ),
      composeMeasure(
        [mn(1.5, 'C5', 'eighth'), mn(2, 'E5', 'quarter')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'C3', 'quarter', true)],
        [mr(0, 'quarter'), mr(1, 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half'), mn(2, 'B4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half', true)],
        [mn(0, 'D3', 'quarter'), mn(1, 'F#3', 'quarter'), mn(2, 'A3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'D5', 'quarter'), mn(2, 'G5', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'B2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'D5', 'quarter'), mn(2, 'C5', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'eighth'), mn(2, 'F#4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'D2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'G5'], 'half', true)],
        [mn(0, ['G2', 'D3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'zegarek-kieszonkowy',
    title: 'Zegarek Kieszonkowy',
    subtitle: 'Kompozycja własna • Precyzyjny rytm ósemkowy 2/4 w B♭-dur',
    difficulty: 'Łatwa',
    keySignature: 'Bb Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 94,
    maxNotesPerBeat: 3,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'Bb4', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'F5', 'eighth'), mn(1.5, 'D5', 'eighth')],
        [mn(0, 'Bb2', 'quarter'), mn(1, 'F2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'Bb2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'G4', 'eighth')],
        [mn(0, 'F2', 'quarter'), mn(1, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, 'C3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'Eb5', 'eighth'), mn(1.5, 'D5', 'eighth')],
        [mn(0, 'Eb2', 'quarter'), mn(1, 'Eb3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, 'C3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'A4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'F2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['D4', 'Bb4'], 'half')],
        [mn(0, 'Bb2', 'half')]
      ),
    ],
  },
  {
    id: 'zachod-nad-baltykiem',
    title: 'Zachód nad Bałtykiem',
    subtitle: 'Kompozycja własna • Szerokie akordy i śpiewna melodia 4/4 w E♭-dur',
    difficulty: 'Łatwa',
    keySignature: 'Eb Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 76,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'Bb4', 'half'), mn(2, 'G4', 'quarter'), mn(3, 'Ab4', 'quarter')],
        [mn(0, ['Eb2', 'Bb2'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'half', true), mn(3, 'Eb5', 'quarter')],
        [mn(0, 'Eb2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'Bb4', 'quarter'), mn(2, 'Ab4', 'half')],
        [mn(0, 'Ab2', 'half'), mn(2, 'Eb3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'whole')],
        [mn(0, ['Eb2', 'Bb2'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'Ab4', 'quarter'), mn(2, 'Bb4', 'quarter'), mn(3, 'C5', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'Bb2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'half'), mn(2, 'G4', 'half')],
        [mn(0, 'G2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'Eb4', 'quarter'), mn(2, 'D4', 'half')],
        [mn(0, 'Ab2', 'half'), mn(2, 'Bb2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['G4', 'Eb5'], 'whole')],
        [mn(0, ['Eb2', 'Bb2'], 'whole')]
      ),
    ],
  },
  {
    id: 'marsz-harcerzy',
    title: 'Marsz Harcerzy',
    subtitle: 'Kompozycja własna • Wyrazisty marsz w F-dur z rytmem punktowanym',
    difficulty: 'Łatwa',
    keySignature: 'F Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 96,
    maxNotesPerBeat: 5,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'F4', 'quarter', true), mn(1.5, 'G4', 'eighth'), mn(2, 'A4', 'quarter'), mn(3, 'C5', 'quarter')],
        [mn(0, ['F2', 'C3'], 'half'), mn(2, ['F2', 'C3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'G4', 'half')],
        [mn(0, 'Bb2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter', true), mn(1.5, 'Bb4', 'eighth'), mn(2, 'C5', 'quarter'), mn(3, 'F5', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'half', true)],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'Bb4', 'eighth'), mn(2, 'A4', 'quarter'), mn(3, 'G4', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'F4', 'quarter'), mn(2, 'G4', 'half')],
        [mn(0, 'D3', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter', true), mn(1.5, 'Bb4', 'eighth'), mn(2, 'A4', 'quarter'), mn(3, 'G4', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, ['F4', 'A4', 'F5'], 'whole')],
        [mn(0, ['F2', 'C3'], 'whole')]
      ),
    ],
  },
  {
    id: 'melodia-gorska',
    title: 'Melodia Górska',
    subtitle: 'Kompozycja własna • Śpiewne 3/4 z otwartymi kwintami w A-dur',
    difficulty: 'Łatwa',
    keySignature: 'A Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 84,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'E5', 'half'), mn(2, 'C#5', 'quarter')],
        [mn(0, ['A2', 'E3'], 'half', true)]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C#5', 'quarter'), mn(2, 'B4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'E3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C#5', 'quarter'), mn(2, 'E5', 'quarter')],
        [mn(0, ['A2', 'E3'], 'half', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half', true)],
        [mn(0, ['E2', 'B2'], 'half', true)]
      ),
      composeMeasure(
        [mn(0, 'F#5', 'quarter', true), mn(1.5, 'E5', 'eighth'), mn(2, 'D5', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'A3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'B4', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'E2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'G#4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'A4'], 'half', true)],
        [mn(0, ['A2', 'E3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'tajemniczy-las',
    title: 'Tajemniczy Las',
    subtitle: 'Kompozycja własna • Baśniowa melodia w e-moll z dźwiękiem D♯ i pauzami',
    difficulty: 'Łatwa',
    keySignature: 'G Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 78,
    maxNotesPerBeat: 4,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'E4', 'half'), mn(2, 'G4', 'quarter'), mn(3, 'B4', 'quarter')],
        [mn(0, 'E2', 'whole')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'F#4', 'quarter'), mn(2, 'E4', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'B2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D#4', 'quarter'), mn(1, 'F#4', 'quarter'), mn(2, 'B4', 'half')],
        [mn(0, 'B2', 'whole')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half', true)],
        [mn(0, 'E2', 'half'), mn(2, 'B2', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'D5', 'quarter'), mn(2, 'C5', 'quarter'), mn(3, 'B4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'G4', 'eighth'), mn(2.5, 'F#4', 'eighth'), mn(3, 'E4', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F#4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'D#4', 'half')],
        [mn(0, 'B2', 'whole')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'B4'], 'whole')],
        [mn(0, ['E2', 'B2'], 'whole')]
      ),
    ],
  },
  {
    id: 'karuzela-w-miescie',
    title: 'Karuzela w Mieście',
    subtitle: 'Kompozycja własna • Wirujące metrum 6/8 w C-dur dla lekkich palców',
    difficulty: 'Łatwa',
    keySignature: 'C Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 88,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'E5', 'eighth'), mn(1.5, 'D5', 'quarter'), mn(2.5, 'B4', 'eighth')],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'G2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'quarter', true)],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'C3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'B4', 'quarter'), mn(2.5, 'C5', 'eighth')],
        [mn(0, 'D3', 'quarter', true), mn(1.5, 'G2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half', true)],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'B4', 'quarter'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'A2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'E4', 'eighth'), mn(1.5, 'F4', 'quarter', true)],
        [mn(0, 'E2', 'quarter', true), mn(1.5, 'F2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'C5', 'quarter'), mn(2.5, 'D5', 'eighth')],
        [mn(0, 'D3', 'quarter', true), mn(1.5, 'G2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['E4', 'C5'], 'half', true)],
        [mn(0, ['C2', 'C3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'list-w-butelce',
    title: 'List w Butelce',
    subtitle: 'Kompozycja własna • Przystępne wprowadzenie do E-dur (4 krzyżyki) w 4/4',
    difficulty: 'Łatwa',
    keySignature: 'E Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 80,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'G#4', 'half'), mn(2, 'A4', 'quarter'), mn(3, 'B4', 'quarter')],
        [mn(0, 'E2', 'half'), mn(2, 'B2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'quarter'), mn(1, 'B4', 'quarter'), mn(2, 'G#4', 'half')],
        [mn(0, 'A2', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F#4', 'eighth'), mn(0.5, 'G#4', 'eighth'), mn(1, 'A4', 'quarter'), mn(2, 'G#4', 'quarter'), mn(3, 'F#4', 'quarter')],
        [mn(0, 'B2', 'half'), mn(2, 'B2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'half', true)],
        [mn(0, 'E2', 'half'), mn(2, 'B2', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'C#5', 'quarter'), mn(2, 'D#5', 'quarter'), mn(3, 'E5', 'quarter')],
        [mn(0, 'G#2', 'half'), mn(2, 'C#3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D#5', 'half'), mn(2, 'B4', 'half')],
        [mn(0, 'F#2', 'half'), mn(2, 'B2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'G#4', 'quarter'), mn(2, 'F#4', 'quarter'), mn(3, 'D#4', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'B2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['G#4', 'E5'], 'whole')],
        [mn(0, ['E2', 'B2'], 'whole')]
      ),
    ],
  },
  {
    id: 'urodzinowy-toast',
    title: 'Urodzinowy Toast',
    subtitle: 'Kompozycja własna • Świąteczny walc w F-dur z trójdźwiękami na zakończenie',
    difficulty: 'Łatwa',
    keySignature: 'F Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 90,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'C4', 'eighth'), mn(1, 'D4', 'quarter'), mn(2, 'C4', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'C3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'E4', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'C2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'C4', 'eighth'), mn(1, 'D4', 'quarter'), mn(2, 'C4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'E2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'F4', 'half')],
        [mn(0, 'F2', 'half'), mn(2, 'C3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'C4', 'eighth'), mn(1, 'C5', 'quarter'), mn(2, 'A4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, ['A2', 'C3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'D4', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'A4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'Bb2', 'quarter'), mn(1, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, ['A4', 'F5'], 'half', true)],
        [mn(0, ['F2', 'C3'], 'half', true)]
      ),
    ],
  },

  // ======================== 22 NOWE MELODIE ŚREDNIE ========================
  {
    id: 'walc-wiedenski',
    title: 'Walc Wiedeński',
    subtitle: 'Kompozycja własna • Elegancki walc 3/4 w D-dur z chromatyką i akordowym basem',
    difficulty: 'Średnia',
    keySignature: 'D Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 112,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'F#5', 'half')],
        [mn(0, 'D2', 'quarter'), mn(1, ['A2', 'F#3'], 'quarter'), mn(2, ['A2', 'F#3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C#5', 'quarter'), mn(2, 'B4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['B2', 'G3'], 'quarter'), mn(2, ['B2', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G#4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'E5', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'C#4'], 'quarter'), mn(2, ['E3', 'C#4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half'), mn(2, 'A4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['A3', 'F#4'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'D5', 'quarter'), mn(2, 'G5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'B3'], 'quarter'), mn(2, ['D3', 'B3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F#5', 'quarter'), mn(1, 'E5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'C#5', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'A3'], 'quarter'), mn(2, ['E3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'A#4', 'eighth'), mn(1, 'B4', 'quarter'), mn(2, 'C#5', 'quarter')],
        [mn(0, 'E2', 'quarter'), mn(1, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half'), mn(2, 'F#5', 'quarter')],
        [mn(0, 'D2', 'quarter'), mn(1, ['A2', 'F#3'], 'quarter'), mn(2, ['A2', 'F#3'], 'quarter')]
      ),
      // Część B — wirujący walc w A-dur i h-moll
      composeMeasure(
        [mn(0, 'G5', 'half'), mn(2, 'F#5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'B3'], 'quarter'), mn(2, ['D3', 'B3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'D#5', 'eighth'), mn(1.5, 'E5', 'eighth'), mn(2, 'A5', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'C#4'], 'quarter'), mn(2, ['E3', 'C#4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F#5', 'quarter'), mn(1, 'D5', 'quarter'), mn(2, 'B4', 'quarter')],
        [mn(0, 'B2', 'quarter'), mn(1, ['F#3', 'D4'], 'quarter'), mn(2, ['F#3', 'D4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'half')],
        [mn(0, 'A2', 'quarter'), mn(1, 'E3', 'quarter')],
        [mr(2, 'quarter')],
        [mr(2, 'quarter')]
      ),
      // Powrót głównego walca z uroczystym finałem
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'F#5', 'half')],
        [mn(0, 'D2', 'quarter'), mn(1, ['A2', 'F#3'], 'quarter'), mn(2, ['A2', 'F#3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C#5', 'quarter'), mn(2, 'G5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['B2', 'G3'], 'quarter'), mn(2, ['B2', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F#5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'eighth'), mn(2, 'C#5', 'quarter')],
        [mn(0, 'E2', 'quarter'), mn(1, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['F#4', 'D5'], 'half', true)],
        [mn(0, ['D2', 'A2', 'D3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'etiuda-perlowa',
    title: 'Etiuda Perłowa',
    subtitle: 'Kompozycja własna • Klasyczne figuracje szesnastkowe i śpiewne akordy w C-dur',
    difficulty: 'Średnia',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 96,
    maxNotesPerBeat: 5,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'E5', 'sixteenth'), mn(0.25, 'D5', 'sixteenth'), mn(0.5, 'C5', 'sixteenth'), mn(0.75, 'D5', 'sixteenth'), mn(1, 'E5', 'quarter'), mn(2, 'G5', 'half')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'G3', 'eighth'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'sixteenth'), mn(0.25, 'E5', 'sixteenth'), mn(0.5, 'D5', 'sixteenth'), mn(0.75, 'C5', 'sixteenth'), mn(1, 'B4', 'quarter'), mn(2, 'D5', 'half')],
        [mn(0, 'G2', 'eighth'), mn(0.5, 'D3', 'eighth'), mn(1, 'G3', 'eighth'), mn(1.5, 'D3', 'eighth'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'A4', 'quarter'), mn(2, 'D5', 'eighth'), mn(2.5, 'C5', 'eighth'), mn(3, 'B4', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half', true)],
        [mn(0, 'G2', 'eighth'), mn(0.5, 'D3', 'eighth'), mn(1, 'G3', 'half')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'sixteenth'), mn(0.25, 'D5', 'sixteenth'), mn(0.5, 'E5', 'sixteenth'), mn(0.75, 'F5', 'sixteenth'), mn(1, 'G5', 'quarter'), mn(2, 'E5', 'quarter'), mn(3, 'C5', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'E3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'quarter'), mn(1, 'D5', 'sixteenth'), mn(1.25, 'C5', 'sixteenth'), mn(1.5, 'B4', 'eighth'), mn(2, 'C5', 'half')],
        [mn(0, 'F2', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'E5', 'eighth'), mn(1, 'F5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'B4', 'quarter'), mn(3, 'D5', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'half'), mn(2, 'E5', 'quarter'), mn(3, 'C5', 'quarter')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'G3', 'eighth'), mn(2, 'C3', 'half')]
      ),
      // Część B — kontrastowe figuracje w a-moll i d-moll
      composeMeasure(
        [mn(0, 'A5', 'sixteenth'), mn(0.25, 'G5', 'sixteenth'), mn(0.5, 'F5', 'sixteenth'), mn(0.75, 'E5', 'sixteenth'), mn(1, 'D5', 'quarter'), mn(2, 'F5', 'half')],
        [mn(0, 'F2', 'eighth'), mn(0.5, 'C3', 'eighth'), mn(1, 'A2', 'eighth'), mn(1.5, 'C3', 'eighth'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G5', 'sixteenth'), mn(0.25, 'F5', 'sixteenth'), mn(0.5, 'E5', 'sixteenth'), mn(0.75, 'D5', 'sixteenth'), mn(1, 'C5', 'quarter'), mn(2, 'E5', 'half')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'G3', 'eighth'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'F5', 'eighth'), mn(1, 'A5', 'quarter'), mn(2, 'G5', 'eighth'), mn(2.5, 'F5', 'eighth'), mn(3, 'E5', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half', true)],
        [mn(0, 'G2', 'eighth'), mn(0.5, 'B2', 'eighth'), mn(1, 'D3', 'half')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      // Repryza perłowego tematu A
      composeMeasure(
        [mn(0, 'E5', 'sixteenth'), mn(0.25, 'D5', 'sixteenth'), mn(0.5, 'C5', 'sixteenth'), mn(0.75, 'D5', 'sixteenth'), mn(1, 'E5', 'quarter'), mn(2, 'G5', 'half')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'G3', 'eighth'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'sixteenth'), mn(0.25, 'E5', 'sixteenth'), mn(0.5, 'D5', 'sixteenth'), mn(0.75, 'C5', 'sixteenth'), mn(1, 'A4', 'quarter'), mn(2, 'D5', 'quarter'), mn(3, 'C5', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'sixteenth'), mn(1.25, 'E5', 'sixteenth'), mn(1.5, 'F5', 'eighth'), mn(2, 'G5', 'quarter'), mn(3, 'B4', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'G4', 'C5'], 'whole')],
        [mn(0, ['C2', 'C3'], 'whole')]
      ),
    ],
  },
  {
    id: 'melancholia-jesienna',
    title: 'Melancholia Jesienna',
    subtitle: 'Kompozycja własna • Nastrojowa ballada d-moll z dźwiękiem C♯ i rozłożonym basem',
    difficulty: 'Średnia',
    keySignature: 'F Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 78,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'Bb4', 'quarter', true), mn(3.5, 'A4', 'eighth')],
        [mn(0, 'D2', 'eighth'), mn(0.5, 'A2', 'eighth'), mn(1, 'D3', 'eighth'), mn(1.5, 'F3', 'eighth'), mn(2, 'D2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'F4', 'eighth'), mn(1.5, 'E4', 'eighth'), mn(2, 'F4', 'half')],
        [mn(0, 'G2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'G4', 'sixteenth'), mn(1.25, 'F4', 'sixteenth'), mn(1.5, 'E4', 'eighth'), mn(2, 'C#4', 'quarter'), mn(3, 'E4', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'half', true)],
        [mn(0, 'D2', 'eighth'), mn(0.5, 'A2', 'eighth'), mn(1, 'D3', 'half')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'Bb4', 'eighth'), mn(2, 'A4', 'half')],
        [mn(0, 'Bb2', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'Bb4', 'quarter'), mn(3, 'G4', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'E4', 'eighth'), mn(1.5, 'D4', 'eighth'), mn(2, 'E4', 'quarter'), mn(3, 'C#4', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'half'), mn(2, 'F4', 'quarter'), mn(3, 'A4', 'quarter')],
        [mn(0, 'D2', 'eighth'), mn(0.5, 'A2', 'eighth'), mn(1, 'D3', 'quarter'), mn(2, 'D2', 'half')]
      ),
      // Część B — dramatyczne wzniesienie w B♭-dur i g-moll
      composeMeasure(
        [mn(0, 'F5', 'half'), mn(2, 'E5', 'eighth'), mn(2.5, 'D5', 'eighth'), mn(3, 'C5', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'quarter', true), mn(1.5, 'A4', 'eighth'), mn(2, 'G4', 'half')],
        [mn(0, 'G2', 'eighth'), mn(0.5, 'D3', 'eighth'), mn(1, 'G3', 'quarter'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'Bb4', 'quarter'), mn(2, 'C5', 'eighth'), mn(2.5, 'Bb4', 'eighth'), mn(3, 'A4', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half'), mn(2, 'E4', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'E2', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      // Powrót jesiennej ballady d-moll
      composeMeasure(
        [mn(0, 'A4', 'half'), mn(2, 'Bb4', 'quarter', true), mn(3.5, 'A4', 'eighth')],
        [mn(0, 'D2', 'eighth'), mn(0.5, 'A2', 'eighth'), mn(1, 'D3', 'eighth'), mn(1.5, 'F3', 'eighth'), mn(2, 'D2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'F4', 'quarter'), mn(2, 'E4', 'eighth'), mn(2.5, 'F4', 'eighth'), mn(3, 'G4', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'Bb2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'E4', 'sixteenth'), mn(1.25, 'D4', 'sixteenth'), mn(1.5, 'E4', 'eighth'), mn(2, 'E4', 'quarter'), mn(3, 'C#4', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['F4', 'A4', 'D5'], 'whole')],
        [mn(0, ['D2', 'A2'], 'whole')]
      ),
    ],
  },
  {
    id: 'taniec-w-deszczu',
    title: 'Taniec w Deszczu',
    subtitle: 'Kompozycja własna • Żwawe 2/4 w G-dur z figurami punktowanymi (ósemka z kropką + szesnastka)',
    difficulty: 'Średnia',
    keySignature: 'G Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 104,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'D5', 'eighth', true), mn(0.75, 'E5', 'sixteenth'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'B3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth', true), mn(0.75, 'D5', 'sixteenth'), mn(1, 'C5', 'eighth'), mn(1.5, 'A4', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'sixteenth'), mn(0.25, 'C5', 'sixteenth'), mn(0.5, 'D5', 'eighth'), mn(1, 'G4', 'eighth'), mn(1.5, 'A4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F#4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'A2', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth', true), mn(0.75, 'A4', 'sixteenth'), mn(1, 'B4', 'eighth'), mn(1.5, 'D5', 'eighth')],
        [mn(0, 'E2', 'quarter'), mn(1, ['B2', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'F#4', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'sixteenth'), mn(0.25, 'A4', 'sixteenth'), mn(0.5, 'B4', 'sixteenth'), mn(0.75, 'C5', 'sixteenth'), mn(1, 'D5', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'D2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      // Część B — krople deszczu w wysokim rejestrze
      composeMeasure(
        [mn(0, 'G5', 'eighth', true), mn(0.75, 'F#5', 'sixteenth'), mn(1, 'E5', 'eighth'), mn(1.5, 'C5', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F#5', 'eighth', true), mn(0.75, 'E5', 'sixteenth'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, ['B2', 'D3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'sixteenth'), mn(0.25, 'D5', 'sixteenth'), mn(0.5, 'C5', 'sixteenth'), mn(0.75, 'B4', 'sixteenth'), mn(1, 'A4', 'eighth'), mn(1.5, 'C5', 'eighth')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'C4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'A2', 'quarter')],
        [mr(1, 'quarter')]
      ),
      // Powrót tematu tańca
      composeMeasure(
        [mn(0, 'D5', 'eighth', true), mn(0.75, 'E5', 'sixteenth'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'B3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth', true), mn(0.75, 'D5', 'sixteenth'), mn(1, 'E5', 'eighth'), mn(1.5, 'C5', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'sixteenth'), mn(0.25, 'C5', 'sixteenth'), mn(0.5, 'D5', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'F#4', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, 'D2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'G5'], 'half')],
        [mn(0, ['G2', 'D3'], 'half')]
      ),
    ],
  },
  {
    id: 'barkarola-adriatycka',
    title: 'Barkarola Adriatycka',
    subtitle: 'Kompozycja własna • Kołyszące tercje w E-dur (6/8) z falującym akompaniamentem',
    difficulty: 'Średnia',
    keySignature: 'E Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 82,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, ['G#4', 'B4'], 'quarter', true), mn(1.5, ['A4', 'C#5'], 'quarter'), mn(2.5, ['G#4', 'B4'], 'eighth')],
        [mn(0, 'E2', 'eighth'), mn(0.5, 'B2', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'E2', 'eighth'), mn(2, 'B2', 'eighth'), mn(2.5, 'E3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, ['F#4', 'A4'], 'quarter'), mn(1, ['G#4', 'B4'], 'eighth'), mn(1.5, ['E4', 'G#4'], 'quarter', true)],
        [mn(0, 'B2', 'eighth'), mn(0.5, 'F#3', 'eighth'), mn(1, 'A3', 'eighth'), mn(1.5, 'E2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'D#5', 'eighth'), mn(1.5, 'E5', 'quarter'), mn(2.5, 'C#5', 'eighth')],
        [mn(0, 'G#2', 'quarter', true), mn(1.5, 'A2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'half', true)],
        [mn(0, 'E2', 'quarter', true), mn(1.5, 'B2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['A4', 'C#5'], 'quarter', true), mn(1.5, ['G#4', 'B4'], 'quarter'), mn(2.5, ['F#4', 'A4'], 'eighth')],
        [mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'A3', 'eighth'), mn(1.5, 'E2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['G#4', 'B4'], 'quarter'), mn(1, 'E4', 'eighth'), mn(1.5, ['F#4', 'A4'], 'quarter', true)],
        [mn(0, 'C#3', 'quarter', true), mn(1.5, 'F#2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G#4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'A4', 'quarter'), mn(2.5, 'F#4', 'eighth')],
        [mn(0, 'B2', 'quarter', true), mn(1.5, 'B2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['G#4', 'B4'], 'half', true)],
        [mn(0, 'E2', 'eighth'), mn(0.5, 'B2', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'E2', 'quarter', true)]
      ),
      // Część B — łódź wypływa na szerokie wody
      composeMeasure(
        [mn(0, ['B4', 'D#5'], 'quarter', true), mn(1.5, ['C#5', 'E5'], 'quarter'), mn(2.5, ['B4', 'D#5'], 'eighth')],
        [mn(0, 'G#2', 'eighth'), mn(0.5, 'D#3', 'eighth'), mn(1, 'G#3', 'eighth'), mn(1.5, 'C#3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['A4', 'C#5'], 'quarter'), mn(1, ['G#4', 'B4'], 'eighth'), mn(1.5, ['F#4', 'A4'], 'quarter', true)],
        [mn(0, 'F#2', 'eighth'), mn(0.5, 'C#3', 'eighth'), mn(1, 'F#3', 'eighth'), mn(1.5, 'B2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D#5', 'eighth'), mn(1, 'C#5', 'eighth'), mn(1.5, 'B4', 'quarter'), mn(2.5, 'G#4', 'eighth')],
        [mn(0, 'A2', 'quarter', true), mn(1.5, 'E2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'F#4', 'half', true)],
        [mn(0, 'B2', 'quarter', true), mn(1.5, 'F#2', 'quarter')],
        [],
        [mr(2.5, 'eighth')]
      ),
      // Repryza tercji barkaroli
      composeMeasure(
        [mn(0, ['G#4', 'B4'], 'quarter', true), mn(1.5, ['A4', 'C#5'], 'quarter'), mn(2.5, ['G#4', 'B4'], 'eighth')],
        [mn(0, 'E2', 'eighth'), mn(0.5, 'B2', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'E2', 'eighth'), mn(2, 'B2', 'eighth'), mn(2.5, 'E3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'D#5'], 'quarter'), mn(1, ['C#5', 'E5'], 'eighth'), mn(1.5, ['B4', 'D#5'], 'quarter', true)],
        [mn(0, 'A2', 'quarter', true), mn(1.5, 'G#2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['A4', 'C#5'], 'quarter'), mn(1, ['G#4', 'B4'], 'eighth'), mn(1.5, ['F#4', 'A4'], 'quarter'), mn(2.5, 'F#4', 'eighth')],
        [mn(0, 'F#2', 'quarter', true), mn(1.5, 'B2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['G#4', 'E5'], 'half', true)],
        [mn(0, ['E2', 'B2'], 'half', true)]
      ),
    ],
  },
  {
    id: 'swing-pod-latarnia',
    title: 'Swing pod Latarnią',
    subtitle: 'Kompozycja własna • Jazzowy walking bass, blue notes i chwyty w B♭-dur',
    difficulty: 'Średnia',
    keySignature: 'Bb Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 102,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'Db5', 'quarter'), mn(2, 'D5', 'quarter'), mn(3, 'Bb4', 'quarter')],
        [mn(0, 'Bb2', 'quarter'), mn(1, 'D3', 'quarter'), mn(2, 'F3', 'quarter'), mn(3, 'G3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'Eb5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'C5', 'half')],
        [mn(0, 'C3', 'quarter'), mn(1, 'E3', 'quarter'), mn(2, 'F3', 'quarter'), mn(3, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'E5', 'quarter'), mn(2, 'Eb5', 'quarter'), mn(3, 'C5', 'quarter')],
        [mn(0, 'Eb3', 'quarter'), mn(1, 'G3', 'quarter'), mn(2, 'C3', 'quarter'), mn(3, 'F3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['F4', 'Bb4', 'D5'], 'half')],
        [mn(0, 'Bb2', 'quarter'), mn(1, 'F2', 'quarter'), mn(2, 'Bb2', 'half')],
        [mr(2, 'half')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'eighth'), mn(0.5, 'Db5', 'eighth'), mn(1, 'F5', 'quarter'), mn(2, 'Eb5', 'eighth'), mn(2.5, 'D5', 'eighth'), mn(3, 'C5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'Bb2', 'quarter'), mn(2, 'C3', 'quarter'), mn(3, 'F3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'eighth'), mn(2, 'F4', 'half')],
        [mn(0, 'D3', 'quarter'), mn(1, 'G2', 'quarter'), mn(2, 'C3', 'quarter'), mn(3, 'F2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'Db5', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'Bb4', 'eighth'), mn(2, ['F4', 'A4'], 'quarter'), mn(3, ['Eb4', 'C5'], 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['D4', 'G4', 'Bb4'], 'whole')],
        [mn(0, ['Bb2', 'F3'], 'whole')]
      ),
    ],
  },
  {
    id: 'polonez-szlachecki',
    title: 'Polonez Szlachecki',
    subtitle: 'Kompozycja własna • Uroczysty rytm poloneza w A-dur z szesnastkami i akordami',
    difficulty: 'Średnia',
    keySignature: 'A Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 88,
    maxNotesPerBeat: 5,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, ['A4', 'C#5'], 'eighth'), mn(0.5, 'B4', 'sixteenth'), mn(0.75, 'C#5', 'sixteenth'), mn(1, 'E5', 'quarter'), mn(2, 'A4', 'quarter')],
        [mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'A3', 'quarter'), mn(2, ['E3', 'C#4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C#5', 'sixteenth'), mn(0.75, 'B4', 'sixteenth'), mn(1, 'C#5', 'quarter'), mn(2, 'A4', 'quarter')],
        [mn(0, 'D3', 'eighth'), mn(0.5, 'A3', 'eighth'), mn(1, 'A2', 'quarter'), mn(2, ['E3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'E5', 'eighth'), mn(2, 'F#5', 'quarter')],
        [mn(0, 'E2', 'quarter'), mn(1, 'B2', 'quarter'), mn(2, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'half')],
        [mn(0, 'E3', 'eighth'), mn(0.5, 'B3', 'eighth'), mn(1, 'E2', 'half')],
        [mr(2, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'eighth'), mn(0.5, 'D5', 'sixteenth'), mn(0.75, 'E5', 'sixteenth'), mn(1, 'F#5', 'quarter'), mn(2, 'D5', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, 'D3', 'quarter'), mn(2, ['A3', 'D4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C#5', 'quarter'), mn(2, 'B4', 'quarter')],
        [mn(0, 'E2', 'quarter'), mn(1, 'A2', 'quarter'), mn(2, 'E2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'sixteenth'), mn(0.75, 'C#5', 'sixteenth'), mn(1, 'B4', 'quarter'), mn(2, 'G#4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'E3', 'half')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'A4'], 'half'), mn(2, 'E4', 'quarter')],
        [mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'A2', 'half')]
      ),
      // Trio — szlachecki epizod w D-dur
      composeMeasure(
        [mn(0, 'F#5', 'eighth'), mn(0.5, 'E5', 'sixteenth'), mn(0.75, 'D5', 'sixteenth'), mn(1, 'A4', 'quarter'), mn(2, 'D5', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['A3', 'F#4'], 'quarter'), mn(2, ['A3', 'F#4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C#5', 'quarter'), mn(2, 'E5', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'C#4'], 'quarter'), mn(2, ['E3', 'C#4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C#5', 'sixteenth'), mn(0.75, 'B4', 'sixteenth'), mn(1, 'F#4', 'quarter'), mn(2, 'B4', 'quarter')],
        [mn(0, 'B2', 'quarter'), mn(1, ['F#3', 'D4'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'half')],
        [mn(0, 'E2', 'eighth'), mn(0.5, 'B2', 'eighth'), mn(1, 'E3', 'quarter')],
        [mr(2, 'quarter')],
        [mr(2, 'quarter')]
      ),
      // Powrót uroczystego poloneza
      composeMeasure(
        [mn(0, ['A4', 'C#5'], 'eighth'), mn(0.5, 'B4', 'sixteenth'), mn(0.75, 'C#5', 'sixteenth'), mn(1, 'E5', 'quarter'), mn(2, 'A5', 'quarter')],
        [mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'A3', 'quarter'), mn(2, ['E3', 'C#4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F#5', 'eighth'), mn(0.5, 'E5', 'sixteenth'), mn(0.75, 'D5', 'sixteenth'), mn(1, 'C#5', 'quarter'), mn(2, 'B4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'A2', 'quarter'), mn(2, 'F#2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'sixteenth'), mn(0.75, 'C#5', 'sixteenth'), mn(1, 'D5', 'quarter'), mn(2, 'G#4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'E3', 'half')]
      ),
      composeMeasure(
        [mn(0, ['C#4', 'E4', 'A4'], 'half', true)],
        [mn(0, ['A2', 'E3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'preludium-poranne',
    title: 'Preludium Poranne',
    subtitle: 'Kompozycja własna • Płynne arpeggia ósemkowe w E♭-dur przez oba klucze',
    difficulty: 'Średnia',
    keySignature: 'Eb Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 84,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'Eb5', 'eighth'), mn(1.5, 'Bb4', 'eighth'), mn(2, 'G4', 'half')],
        [mn(0, 'Eb2', 'half'), mn(2, 'Bb2', 'eighth'), mn(2.5, 'Eb3', 'eighth'), mn(3, 'G3', 'eighth'), mn(3.5, 'Eb3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'Ab4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'Eb5', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'Ab4', 'half')],
        [mn(0, 'Ab2', 'half'), mn(2, 'Eb3', 'eighth'), mn(2.5, 'Ab3', 'eighth'), mn(3, 'C4', 'eighth'), mn(3.5, 'Ab3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'Bb4', 'eighth'), mn(2, 'F5', 'quarter'), mn(3, 'D5', 'quarter')],
        [mn(0, 'Bb2', 'half'), mn(2, 'F3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'half', true)],
        [mn(0, 'Eb2', 'eighth'), mn(0.5, 'Bb2', 'eighth'), mn(1, 'Eb3', 'half')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'Ab4', 'eighth'), mn(2, 'G4', 'eighth'), mn(2.5, 'Ab4', 'eighth'), mn(3, 'Bb4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'Eb3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'Ab4', 'quarter'), mn(1, 'G4', 'eighth'), mn(1.5, 'F4', 'eighth'), mn(2, 'G4', 'half')],
        [mn(0, 'F2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'Ab4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'F4', 'eighth'), mn(1.5, 'Eb4', 'eighth'), mn(2, 'D4', 'quarter'), mn(3, 'F4', 'quarter')],
        [mn(0, 'Ab2', 'half'), mn(2, 'Bb2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['G4', 'Eb5'], 'whole')],
        [mn(0, ['Eb2', 'Bb2'], 'whole')]
      ),
    ],
  },
  {
    id: 'tarantela-mala',
    title: 'Tarantela Mała',
    subtitle: 'Kompozycja własna • Dynamiczne 6/8 w a-moll z dźwiękiem G♯ i skocznym basem',
    difficulty: 'Średnia',
    keySignature: 'C Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 116,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'E5', 'eighth'), mn(2.5, 'C5', 'eighth')],
        [mn(0, 'A2', 'quarter', true), mn(1.5, ['E3', 'A3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'A4', 'eighth'), mn(2, 'G#4', 'eighth'), mn(2.5, 'E4', 'eighth')],
        [mn(0, 'D3', 'quarter', true), mn(1.5, 'E2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'E5', 'eighth'), mn(1.5, 'F5', 'quarter'), mn(2.5, 'E5', 'eighth')],
        [mn(0, 'A2', 'quarter', true), mn(1.5, 'F2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'B4', 'eighth'), mn(1.5, 'E5', 'quarter')],
        [mn(0, 'D3', 'quarter', true), mn(1.5, 'E2', 'quarter', true)],
        [mr(2.5, 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'B4', 'eighth'), mn(2, 'C5', 'eighth'), mn(2.5, 'D5', 'eighth')],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'G2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'A4', 'eighth'), mn(1.5, 'G#4', 'quarter'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'E2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'B4', 'eighth'), mn(2.5, 'G#4', 'eighth')],
        [mn(0, 'D3', 'quarter', true), mn(1.5, 'E2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['C4', 'E4', 'A4'], 'half', true)],
        [mn(0, ['A2', 'E3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'kujawiak-nad-notecia',
    title: 'Kujawiak nad Notecią',
    subtitle: 'Kompozycja własna • Śpiewny taniec polski 3/4 w d-moll z dźwiękiem C♯',
    difficulty: 'Średnia',
    keySignature: 'F Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 86,
    maxNotesPerBeat: 4,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'A4', 'quarter', true), mn(1.5, 'Bb4', 'eighth'), mn(2, 'A4', 'quarter')],
        [mn(0, 'D2', 'quarter'), mn(1, ['A2', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'F4', 'eighth'), mn(1, 'E4', 'quarter'), mn(2, 'F4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'Bb3'], 'quarter'), mn(2, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'eighth'), mn(2, 'F4', 'eighth'), mn(2.5, 'E4', 'eighth')],
        [mn(0, 'Bb2', 'quarter'), mn(1, 'G2', 'quarter'), mn(2, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C#4', 'half'), mn(2, 'E4', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'A3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'eighth'), mn(0.5, 'F4', 'eighth'), mn(1, 'A4', 'quarter'), mn(2, 'D5', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F3', 'A3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter', true), mn(1.5, 'Bb4', 'eighth'), mn(2, 'A4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'F4', 'eighth'), mn(1, 'E4', 'quarter'), mn(2, 'C#4', 'quarter')],
        [mn(0, 'Bb2', 'quarter'), mn(1, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['F4', 'D5'], 'half', true)],
        [mn(0, ['D2', 'A2'], 'half', true)]
      ),
    ],
  },
  {
    id: 'bossa-nova-o-zachodzie',
    title: 'Bossa Nova o Zachodzie',
    subtitle: 'Kompozycja własna • Synkopowany puls brazylijski i barwne septymy w G-dur',
    difficulty: 'Średnia',
    keySignature: 'G Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 98,
    maxNotesPerBeat: 4,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'B4', 'eighth'), mn(1.5, 'D5', 'quarter'), mn(2.5, 'F#5', 'eighth'), mn(3, 'D5', 'quarter')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, ['F#3', 'B3'], 'quarter'), mn(2.5, 'D3', 'quarter'), mn(3.5, 'D3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'A4', 'quarter'), mn(2.5, 'Bb4', 'eighth'), mn(3, 'A4', 'quarter')],
        [mn(0, 'A2', 'quarter', true), mn(1.5, ['G3', 'C4'], 'quarter'), mn(2.5, 'D3', 'quarter'), mn(3.5, 'D3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'quarter'), mn(2, 'A4', 'quarter'), mn(3, 'F#4', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'D5', 'F#5'], 'half', true)],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'D3', 'quarter', true)],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'quarter'), mn(2.5, 'B4', 'eighth'), mn(3, 'G4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'B2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'Eb5', 'quarter'), mn(2.5, 'D5', 'eighth'), mn(3, 'C5', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'A4', 'quarter'), mn(3, 'F#4', 'quarter')],
        [mn(0, 'E2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'D5'], 'half', true)],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'D3', 'quarter', true)],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      // Część B — most harmoniczny z synkopami
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'E5', 'eighth'), mn(1.5, 'G5', 'quarter'), mn(2.5, 'F#5', 'eighth'), mn(3, 'E5', 'quarter')],
        [mn(0, 'C3', 'quarter', true), mn(1.5, ['E3', 'B3'], 'quarter'), mn(2.5, 'G2', 'quarter'), mn(3.5, 'G2', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'F#5', 'eighth'), mn(1.5, 'E5', 'quarter'), mn(2.5, 'D5', 'eighth'), mn(3, 'B4', 'quarter')],
        [mn(0, 'B2', 'quarter', true), mn(1.5, ['D3', 'A3'], 'quarter'), mn(2.5, 'F#2', 'quarter'), mn(3.5, 'F#2', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'A4', 'quarter'), mn(2, 'G4', 'eighth'), mn(2.5, 'A4', 'eighth'), mn(3, 'Bb4', 'quarter')],
        [mn(0, 'A2', 'half'), mn(2, 'Eb3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half', true)],
        [mn(0, 'D3', 'quarter', true), mn(1.5, 'A2', 'quarter', true)],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      // Powrót do słonecznej bossa novy
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'B4', 'eighth'), mn(1.5, 'D5', 'quarter'), mn(2.5, 'F#5', 'eighth'), mn(3, 'D5', 'quarter')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, ['F#3', 'B3'], 'quarter'), mn(2.5, 'D3', 'quarter'), mn(3.5, 'D3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'A4', 'quarter'), mn(2.5, 'C5', 'eighth'), mn(3, 'B4', 'quarter')],
        [mn(0, 'A2', 'quarter', true), mn(1.5, ['G3', 'C4'], 'quarter'), mn(2.5, 'D3', 'quarter'), mn(3.5, 'D3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C5', 'quarter'), mn(2, 'A4', 'quarter'), mn(3, 'F#4', 'quarter')],
        [mn(0, 'E2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'F#5'], 'whole')],
        [mn(0, ['G2', 'D3'], 'whole')]
      ),
    ],
  },
  {
    id: 'scherzino-wiosenne',
    title: 'Scherzino Wiosenne',
    subtitle: 'Kompozycja własna • Żartobliwe 2/4 w As-dur (4 bemole) z szesnastkami',
    difficulty: 'Średnia',
    keySignature: 'Ab Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 104,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'C5', 'sixteenth'), mn(0.25, 'Db5', 'sixteenth'), mn(0.5, 'Eb5', 'eighth'), mn(1, 'Ab4', 'quarter')],
        [mn(0, 'Ab2', 'quarter'), mn(1, ['Eb3', 'C4'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Db5', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'C5', 'quarter')],
        [mn(0, 'Eb3', 'quarter'), mn(1, 'Ab2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'sixteenth'), mn(0.25, 'Eb5', 'sixteenth'), mn(0.5, 'Db5', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'Bb4', 'eighth')],
        [mn(0, 'Db3', 'quarter'), mn(1, 'Eb3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Ab4', 'quarter')],
        [mn(0, 'Ab2', 'quarter'), mn(1, 'Eb3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Eb5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'Db5', 'sixteenth'), mn(1.25, 'C5', 'sixteenth'), mn(1.5, 'Bb4', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, 'Db3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'Ab4', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'Eb3', 'quarter'), mn(1, 'Eb2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'Ab4', 'sixteenth'), mn(0.25, 'Bb4', 'sixteenth'), mn(0.5, 'C5', 'eighth'), mn(1, 'Db5', 'eighth'), mn(1.5, 'Eb5', 'eighth')],
        [mn(0, 'F2', 'quarter'), mn(1, 'Eb3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['C5', 'Ab5'], 'half')],
        [mn(0, ['Ab2', 'Eb3'], 'half')]
      ),
    ],
  },
  {
    id: 'fantazja-orientalna',
    title: 'Fantazja Orientalna',
    subtitle: 'Kompozycja własna • Wyraziste skale z podwyższonym G♯ w h-moll i szesnastki',
    difficulty: 'Średnia',
    keySignature: 'D Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 88,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'C#5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'E5', 'sixteenth'), mn(2.25, 'D5', 'sixteenth'), mn(2.5, 'C#5', 'eighth'), mn(3, 'B4', 'quarter')],
        [mn(0, ['B2', 'F#3'], 'half'), mn(2, ['B2', 'F#3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'A#4', 'quarter'), mn(1, 'B4', 'eighth'), mn(1.5, 'G4', 'eighth'), mn(2, 'F#4', 'half')],
        [mn(0, 'F#2', 'half'), mn(2, 'B2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'F#4', 'eighth'), mn(1.5, 'E4', 'eighth'), mn(2, 'D4', 'quarter'), mn(3, 'C#4', 'quarter')],
        [mn(0, 'E2', 'half'), mn(2, 'F#2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F#4', 'half', true)],
        [mn(0, 'B2', 'half'), mn(2, 'F#2', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'F#5', 'quarter'), mn(2, 'G5', 'eighth'), mn(2.5, 'F#5', 'eighth'), mn(3, 'E5', 'quarter')],
        [mn(0, 'B2', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C#5', 'sixteenth'), mn(1.25, 'D5', 'sixteenth'), mn(1.5, 'E5', 'eighth'), mn(2, 'C#5', 'half')],
        [mn(0, 'G2', 'half'), mn(2, 'F#2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'A#4', 'eighth'), mn(2, 'B4', 'quarter'), mn(3, 'F#4', 'quarter')],
        [mn(0, 'E2', 'half'), mn(2, 'F#2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['D4', 'F#4', 'B4'], 'whole')],
        [mn(0, ['B2', 'F#3'], 'whole')]
      ),
    ],
  },
  {
    id: 'kaprys-zegarmistrza',
    title: 'Kaprys Zegarmistrza',
    subtitle: 'Kompozycja własna • Zegarowy bieg szesnastek i chromatyka w 2/4 (C-dur)',
    difficulty: 'Średnia',
    keySignature: 'C Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 108,
    maxNotesPerBeat: 4,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'sixteenth'), mn(0.25, 'F#4', 'sixteenth'), mn(0.5, 'G4', 'sixteenth'), mn(0.75, 'A4', 'sixteenth'), mn(1, 'G4', 'eighth'), mn(1.5, 'E4', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'sixteenth'), mn(0.25, 'E4', 'sixteenth'), mn(0.5, 'F4', 'sixteenth'), mn(0.75, 'G4', 'sixteenth'), mn(1, 'F4', 'eighth'), mn(1.5, 'D4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'F3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, 'E3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, 'D3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'sixteenth'), mn(0.25, 'C#5', 'sixteenth'), mn(0.5, 'D5', 'sixteenth'), mn(0.75, 'E5', 'sixteenth'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'sixteenth'), mn(0.25, 'B4', 'sixteenth'), mn(0.5, 'C5', 'sixteenth'), mn(0.75, 'D5', 'sixteenth'), mn(1, 'C5', 'eighth'), mn(1.5, 'A4', 'eighth')],
        [mn(0, 'A2', 'quarter'), mn(1, 'F2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'D5', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'C5'], 'half')],
        [mn(0, ['C2', 'C3'], 'half')]
      ),
    ],
  },
  {
    id: 'piesn-trubadura',
    title: 'Pieśń Trubadura',
    subtitle: 'Kompozycja własna • Rycerska ballada 6/8 w H-dur (5 krzyżyków)',
    difficulty: 'Średnia',
    keySignature: 'B Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 84,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'F#4', 'quarter'), mn(1, 'B4', 'eighth'), mn(1.5, 'D#5', 'quarter'), mn(2.5, 'C#5', 'eighth')],
        [mn(0, ['B2', 'F#3'], 'quarter', true), mn(1.5, 'B2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter', true), mn(1.5, 'A#4', 'quarter'), mn(2.5, 'F#4', 'eighth')],
        [mn(0, 'G#2', 'quarter', true), mn(1.5, 'F#2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G#4', 'eighth'), mn(0.5, 'A#4', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'C#5', 'quarter'), mn(2.5, 'D#5', 'eighth')],
        [mn(0, 'E2', 'quarter', true), mn(1.5, 'F#2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'F#5', 'half', true)],
        [mn(0, 'B2', 'quarter', true), mn(1.5, 'F#3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D#5', 'eighth'), mn(1, 'C#5', 'eighth'), mn(1.5, 'D#5', 'quarter'), mn(2.5, 'B4', 'eighth')],
        [mn(0, 'E3', 'quarter', true), mn(1.5, 'B2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C#5', 'quarter'), mn(1, 'B4', 'eighth'), mn(1.5, 'A#4', 'quarter', true)],
        [mn(0, 'C#3', 'quarter', true), mn(1.5, 'F#2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'D#5', 'eighth'), mn(1.5, 'C#5', 'quarter'), mn(2.5, 'A#4', 'eighth')],
        [mn(0, 'G#2', 'quarter', true), mn(1.5, 'F#2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['D#4', 'B4'], 'half', true)],
        [mn(0, ['B2', 'F#3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'oberek-mazowiecki',
    title: 'Oberek Mazowiecki',
    subtitle: 'Kompozycja własna • Żywiołowy taniec ludowy 3/4 w G-dur z ósemkami',
    difficulty: 'Średnia',
    keySignature: 'G Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 120,
    maxNotesPerBeat: 4,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'E5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'eighth'), mn(2, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'B3'], 'quarter'), mn(2, ['D3', 'B3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'A4', 'eighth'), mn(2, 'F#4', 'quarter')],
        [mn(0, 'D2', 'quarter'), mn(1, ['A2', 'F#3'], 'quarter'), mn(2, ['A2', 'F#3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'C#5', 'eighth'), mn(2, 'D5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'A2', 'quarter'), mn(2, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'half'), mn(2, 'D5', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'G3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G5', 'eighth'), mn(0.5, 'F#5', 'eighth'), mn(1, 'E5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'C5', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'A4', 'eighth'), mn(2, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'B3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C5', 'quarter'), mn(2, 'F#4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'G5'], 'half', true)],
        [mn(0, ['G2', 'D3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'blues-w-d-moll',
    title: 'Blues w d-moll',
    subtitle: 'Kompozycja własna • Wyraziste frazy bluesowe z G♯ i septymami w lewej ręce',
    difficulty: 'Średnia',
    keySignature: 'F Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 92,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'A4', 'eighth'), mn(2, 'G#4', 'eighth'), mn(2.5, 'G4', 'eighth'), mn(3, 'F4', 'quarter')],
        [mn(0, ['D3', 'C4'], 'half'), mn(2, ['D3', 'C4'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'quarter'), mn(1, 'F4', 'eighth'), mn(1.5, 'G#4', 'eighth'), mn(2, 'A4', 'half')],
        [mn(0, ['D3', 'F3'], 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'Db5', 'quarter'), mn(3, 'Bb4', 'quarter')],
        [mn(0, ['G2', 'F3'], 'half'), mn(2, ['G2', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half', true)],
        [mn(0, ['D3', 'C4'], 'half'), mn(2, 'A2', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C#5', 'quarter'), mn(2, 'A4', 'quarter'), mn(3, 'G4', 'quarter')],
        [mn(0, ['A2', 'G3'], 'half'), mn(2, ['A2', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'G#4', 'eighth'), mn(1, 'A4', 'quarter'), mn(2, 'G4', 'quarter'), mn(3, 'F4', 'quarter')],
        [mn(0, ['G2', 'F3'], 'half'), mn(2, 'Bb2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'eighth'), mn(0.5, 'F4', 'eighth'), mn(1, 'G4', 'eighth'), mn(1.5, 'G#4', 'eighth'), mn(2, 'A4', 'quarter'), mn(3, 'C#5', 'quarter')],
        [mn(0, 'D3', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['F4', 'A4', 'D5'], 'whole')],
        [mn(0, ['D2', 'A2'], 'whole')]
      ),
    ],
  },
  {
    id: 'sonatina-klasyczna',
    title: 'Sonatina Klasyczna',
    subtitle: 'Kompozycja własna • Klasyczny bas Albertiego w ósemkach i szybkie pasaże w C-dur',
    difficulty: 'Średnia',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 104,
    maxNotesPerBeat: 5,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'C5', 'half'), mn(2, 'E5', 'quarter'), mn(3, 'G5', 'quarter')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'G3', 'eighth'), mn(2, 'C3', 'eighth'), mn(2.5, 'G3', 'eighth'), mn(3, 'E3', 'eighth'), mn(3.5, 'G3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'sixteenth'), mn(0.25, 'E5', 'sixteenth'), mn(0.5, 'D5', 'sixteenth'), mn(0.75, 'C5', 'sixteenth'), mn(1, 'B4', 'quarter'), mn(2, 'D5', 'half')],
        [mn(0, 'G2', 'eighth'), mn(0.5, 'D3', 'eighth'), mn(1, 'B2', 'eighth'), mn(1.5, 'D3', 'eighth'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'B4', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'D5', 'eighth'), mn(2.5, 'E5', 'eighth'), mn(3, 'F5', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'D5', 'quarter'), mn(2, 'C5', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'C3', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G5', 'eighth'), mn(0.5, 'F5', 'eighth'), mn(1, 'E5', 'eighth'), mn(1.5, 'D5', 'eighth'), mn(2, 'C5', 'quarter'), mn(3, 'A4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'sixteenth'), mn(1.25, 'B4', 'sixteenth'), mn(1.5, 'A4', 'eighth'), mn(2, 'B4', 'half')],
        [mn(0, 'D3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'sixteenth'), mn(0.25, 'D5', 'sixteenth'), mn(0.5, 'E5', 'sixteenth'), mn(0.75, 'F5', 'sixteenth'), mn(1, 'G5', 'quarter'), mn(2, 'D5', 'quarter'), mn(3, 'B4', 'quarter')],
        [mn(0, 'E2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'half'), mn(2, 'E5', 'quarter'), mn(3, 'C5', 'quarter')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'G3', 'eighth'), mn(2, 'C3', 'half')]
      ),
      // Przetworzenie w klasycznym stylu
      composeMeasure(
        [mn(0, 'G5', 'quarter'), mn(1, 'E5', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'A4', 'quarter'), mn(3, 'F5', 'quarter')],
        [mn(0, 'A2', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'C3', 'eighth'), mn(1.5, 'E3', 'eighth'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'sixteenth'), mn(0.25, 'D5', 'sixteenth'), mn(0.5, 'C5', 'sixteenth'), mn(0.75, 'B4', 'sixteenth'), mn(1, 'A4', 'quarter'), mn(2, 'D5', 'half')],
        [mn(0, 'D3', 'eighth'), mn(0.5, 'A3', 'eighth'), mn(1, 'F3', 'eighth'), mn(1.5, 'A3', 'eighth'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'E5', 'eighth'), mn(2, 'F5', 'eighth'), mn(2.5, 'E5', 'eighth'), mn(3, 'D5', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'B2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G5', 'half')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')],
        [mr(2, 'half')],
        [mr(2, 'half')]
      ),
      // Repryza sonatiny i koda
      composeMeasure(
        [mn(0, 'C5', 'half'), mn(2, 'E5', 'quarter'), mn(3, 'G5', 'quarter')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'G3', 'eighth'), mn(2, 'C3', 'eighth'), mn(2.5, 'G3', 'eighth'), mn(3, 'E3', 'eighth'), mn(3.5, 'G3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'A5', 'sixteenth'), mn(0.25, 'G5', 'sixteenth'), mn(0.5, 'F5', 'sixteenth'), mn(0.75, 'E5', 'sixteenth'), mn(1, 'D5', 'quarter'), mn(2, 'F5', 'quarter'), mn(3, 'D5', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'sixteenth'), mn(1.25, 'E5', 'sixteenth'), mn(1.5, 'F5', 'eighth'), mn(2, 'D5', 'quarter'), mn(3, 'B4', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'G4', 'C5'], 'whole')],
        [mn(0, ['C2', 'C3'], 'whole')]
      ),
    ],
  },
  {
    id: 'walc-w-chmurach',
    title: 'Walc w Chmurach',
    subtitle: 'Kompozycja własna • Rozmarzony walc w Des-dur (5 bemoli) z bogatą harmonią',
    difficulty: 'Średnia',
    keySignature: 'Db Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 90,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'F5', 'half'), mn(2, 'Eb5', 'quarter')],
        [mn(0, 'Db3', 'quarter'), mn(1, ['Ab3', 'F4'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'Db5', 'quarter'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'Db5', 'quarter')],
        [mn(0, 'Gb2', 'quarter'), mn(1, ['Db3', 'Bb3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'half'), mn(2, 'Ab4', 'quarter')],
        [mn(0, 'Ab2', 'quarter'), mn(1, ['Eb3', 'C4'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'half', true)],
        [mn(0, 'Bb2', 'quarter'), mn(1, 'F3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'Gb4', 'eighth'), mn(0.5, 'Ab4', 'eighth'), mn(1, 'Bb4', 'quarter'), mn(2, 'Eb5', 'quarter')],
        [mn(0, 'Eb2', 'quarter'), mn(1, ['Bb2', 'Gb3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'Db5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'A4', 'quarter')],
        [mn(0, 'Ab2', 'quarter'), mn(1, 'Eb3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'Db5', 'quarter'), mn(2, 'C5', 'quarter')],
        [mn(0, 'Gb2', 'quarter'), mn(1, 'Ab2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['F4', 'Ab4', 'Db5'], 'half', true)],
        [mn(0, ['Db2', 'Ab2'], 'half', true)]
      ),
    ],
  },
  {
    id: 'fuga-szkolna',
    title: 'Mała Inwencja Dwugłosowa',
    subtitle: 'Kompozycja własna • Polifoniczny dialog obu rąk w stylu barokowym (G-dur)',
    difficulty: 'Średnia',
    keySignature: 'G Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 94,
    maxNotesPerBeat: 4,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'D5', 'quarter'), mn(3, 'B4', 'quarter')],
        [],
        [],
        [mr(0, 'whole')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'B4', 'eighth'), mn(2.5, 'A4', 'eighth'), mn(3, 'G4', 'quarter')],
        [mn(0, 'G2', 'eighth'), mn(0.5, 'A2', 'eighth'), mn(1, 'B2', 'eighth'), mn(1.5, 'C3', 'eighth'), mn(2, 'D3', 'quarter'), mn(3, 'B2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F#4', 'quarter'), mn(1, 'G4', 'eighth'), mn(1.5, 'A4', 'eighth'), mn(2, 'B4', 'quarter'), mn(3, 'C#5', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'B2', 'quarter'), mn(2, 'G2', 'quarter'), mn(3, 'A2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'half')],
        [mn(0, 'D3', 'eighth'), mn(0.5, 'C3', 'eighth'), mn(1, 'B2', 'eighth'), mn(1.5, 'A2', 'eighth'), mn(2, 'G2', 'half')],
        [mr(2, 'half')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'B4', 'eighth'), mn(2, 'A4', 'quarter'), mn(3, 'D5', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'F#2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'quarter'), mn(2, 'G4', 'quarter'), mn(3, 'C5', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'sixteenth'), mn(0.25, 'B4', 'sixteenth'), mn(0.5, 'C5', 'sixteenth'), mn(0.75, 'A4', 'sixteenth'), mn(1, 'B4', 'quarter'), mn(2, 'A4', 'quarter'), mn(3, 'F#4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'D3', 'half'), mn(3, 'D2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'G5'], 'whole')],
        [mn(0, ['G2', 'D3'], 'whole')]
      ),
    ],
  },
  {
    id: 'habanera-wieczorna',
    title: 'Habanera Wieczorna',
    subtitle: 'Kompozycja własna • Zmysłowy rytm habanery w 2/4 i chromatyka (a-moll)',
    difficulty: 'Średnia',
    keySignature: 'C Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 84,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'eighth')],
        [mn(0, 'A2', 'eighth', true), mn(0.75, 'E3', 'sixteenth'), mn(1, 'A3', 'eighth'), mn(1.5, 'E3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'A2', 'eighth', true), mn(0.75, 'E3', 'sixteenth'), mn(1, 'A3', 'eighth'), mn(1.5, 'E3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth', true), mn(0.75, 'C5', 'sixteenth'), mn(1, 'B4', 'eighth'), mn(1.5, 'A4', 'eighth')],
        [mn(0, 'D3', 'eighth', true), mn(0.75, 'A3', 'sixteenth'), mn(1, 'F3', 'eighth'), mn(1.5, 'D3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'G#4', 'quarter')],
        [mn(0, 'E2', 'eighth', true), mn(0.75, 'B2', 'sixteenth'), mn(1, 'E3', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'eighth'), mn(0.5, 'E5', 'eighth'), mn(1, 'D#5', 'eighth'), mn(1.5, 'E5', 'eighth')],
        [mn(0, 'F2', 'eighth', true), mn(0.75, 'C3', 'sixteenth'), mn(1, 'A3', 'eighth'), mn(1.5, 'C3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'A2', 'eighth', true), mn(0.75, 'E3', 'sixteenth'), mn(1, 'C4', 'eighth'), mn(1.5, 'E3', 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'sixteenth'), mn(0.25, 'C5', 'sixteenth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'G#4', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, 'E2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['C4', 'E4', 'A4'], 'half')],
        [mn(0, ['A2', 'E3'], 'half')]
      ),
    ],
  },
  {
    id: 'ragtime-sloneczny',
    title: 'Ragtime Słoneczny',
    subtitle: 'Kompozycja własna • Klasyczny bas stride 2/4 i radosne synkopy w E♭-dur',
    difficulty: 'Średnia',
    keySignature: 'Eb Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 100,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'Eb5', 'eighth'), mn(1.5, 'F#5', 'eighth')],
        [mn(0, 'Eb2', 'eighth'), mn(0.5, ['Bb2', 'G3'], 'eighth'), mn(1, 'Bb2', 'eighth'), mn(1.5, ['Bb2', 'G3'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'G5', 'eighth'), mn(0.5, 'Eb5', 'eighth'), mn(1, 'C5', 'quarter')],
        [mn(0, 'Eb2', 'eighth'), mn(0.5, ['C3', 'Ab3'], 'eighth'), mn(1, 'Ab2', 'eighth'), mn(1.5, ['Eb3', 'C4'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'sixteenth'), mn(0.25, 'C5', 'sixteenth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'Ab4', 'eighth'), mn(1.5, 'G4', 'eighth')],
        [mn(0, 'Bb2', 'eighth'), mn(0.5, ['F3', 'D4'], 'eighth'), mn(1, 'F2', 'eighth'), mn(1.5, ['F3', 'D4'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter')],
        [mn(0, 'Eb2', 'quarter'), mn(1, 'Bb2', 'quarter')],
        [mr(1, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'Bb4', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'Eb5', 'eighth')],
        [mn(0, 'F2', 'eighth'), mn(0.5, ['C3', 'A3'], 'eighth'), mn(1, 'Bb2', 'eighth'), mn(1.5, ['F3', 'D4'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'eighth'), mn(0.5, 'F5', 'eighth'), mn(1, 'Bb4', 'quarter')],
        [mn(0, 'Bb2', 'eighth'), mn(0.5, ['F3', 'D4'], 'eighth'), mn(1, 'D3', 'eighth'), mn(1.5, ['F3', 'Bb3'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'Eb5', 'sixteenth'), mn(0.75, 'C5', 'sixteenth'), mn(1, 'Bb4', 'eighth'), mn(1.5, 'D5', 'eighth')],
        [mn(0, 'Ab2', 'quarter'), mn(1, 'Bb2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['G4', 'Bb4', 'Eb5'], 'half')],
        [mn(0, ['Eb2', 'Eb3'], 'half')]
      ),
    ],
  },

  // ======================== 6 DODATKOWYCH TEMATÓW KLASYCZNYCH ========================
  {
    id: 'kolysanka-brahmsa',
    title: 'Kołysanka (Brahms)',
    subtitle: 'J. Brahms • Słynna kołysanka 3/4 w F-dur z delikatnym basem i ósemkami',
    difficulty: 'Łatwa',
    keySignature: 'F Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 72,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(2, 'A4', 'eighth'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'F2', 'half', true)],
        [mr(0, 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'half'), mn(2, 'A4', 'eighth'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'half'), mn(2, 'A4', 'eighth'), mn(2.5, 'C5', 'eighth')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'quarter'), mn(1, 'E5', 'quarter', true), mn(2.5, 'D5', 'eighth')],
        [mn(0, 'Bb2', 'quarter'), mn(1, ['D3', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'G4', 'eighth'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'G4', 'eighth'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'Bb3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'half'), mn(2, 'G4', 'eighth'), mn(2.5, 'Bb4', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, ['G3', 'Bb3'], 'half')]
      ),
      composeMeasure(
        [mn(0, ['A4', 'F5'], 'half', true)],
        [mn(0, ['F2', 'C3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'poranek-grieg',
    title: 'Poranek (Peer Gynt)',
    subtitle: 'E. Grieg • Świetlisty temat pasterski w 6/8 (E-dur) z falującym rytmem',
    difficulty: 'Łatwa',
    keySignature: 'E Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 78,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'G#4', 'eighth'), mn(1, 'F#4', 'eighth'), mn(1.5, 'E4', 'eighth'), mn(2, 'F#4', 'eighth'), mn(2.5, 'G#4', 'eighth')],
        [mn(0, ['E2', 'B2'], 'half', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'G#4', 'eighth'), mn(1, 'F#4', 'eighth'), mn(1.5, 'E4', 'eighth'), mn(2, 'F#4', 'eighth'), mn(2.5, 'G#4', 'eighth')],
        [mn(0, ['E2', 'B2'], 'half', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'G#4', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'C#5', 'eighth'), mn(2, 'G#4', 'eighth'), mn(2.5, 'C#5', 'eighth')],
        [mn(0, 'E2', 'quarter', true), mn(1.5, 'A2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'G#4', 'eighth'), mn(1.5, 'F#4', 'quarter', true)],
        [mn(0, 'E2', 'quarter', true), mn(1.5, 'B2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'A4', 'eighth'), mn(2, 'B4', 'eighth'), mn(2.5, 'C#5', 'eighth')],
        [mn(0, 'A2', 'half', true)]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'C#5', 'eighth'), mn(1, 'B4', 'eighth'), mn(1.5, 'A4', 'quarter', true)],
        [mn(0, 'A2', 'quarter', true), mn(1.5, 'F#2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'G#4', 'eighth'), mn(1, 'F#4', 'eighth'), mn(1.5, 'E4', 'quarter'), mn(2.5, 'F#4', 'eighth')],
        [mn(0, 'B2', 'quarter', true), mn(1.5, 'B2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['G#4', 'E5'], 'half', true)],
        [mn(0, ['E2', 'B2'], 'half', true)]
      ),
    ],
  },
  {
    id: 'nowy-swiat-dvorak',
    title: 'Largo z Nowego Świata',
    subtitle: 'A. Dvořák • Majestatyczny chorał 4/4 w Des-dur (5 bemoli) z rytmem punktowanym',
    difficulty: 'Łatwa',
    keySignature: 'Db Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 68,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'F4', 'quarter', true), mn(1.5, 'Ab4', 'eighth'), mn(2, 'Ab4', 'half')],
        [mn(0, ['Db2', 'Ab2'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter', true), mn(1.5, 'Eb4', 'eighth'), mn(2, 'Db4', 'half')],
        [mn(0, 'Gb2', 'half'), mn(2, 'Db3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'Eb4', 'quarter'), mn(1, 'F4', 'quarter'), mn(2, 'Ab4', 'quarter'), mn(3, 'F4', 'quarter')],
        [mn(0, 'Ab2', 'half'), mn(2, 'Bb2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'Eb4', 'whole')],
        [mn(0, ['Ab2', 'Eb3'], 'whole')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter', true), mn(1.5, 'Ab4', 'eighth'), mn(2, 'Ab4', 'half')],
        [mn(0, 'Db2', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'Bb4', 'quarter', true), mn(1.5, 'Db5', 'eighth'), mn(2, 'Ab4', 'half')],
        [mn(0, 'Gb2', 'half'), mn(2, 'Db3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'Eb4', 'quarter'), mn(2, 'Db4', 'quarter'), mn(3, 'Eb4', 'quarter')],
        [mn(0, 'Ab2', 'half'), mn(2, 'Ab2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['F4', 'Db5'], 'whole')],
        [mn(0, ['Db2', 'Ab2'], 'whole')]
      ),
    ],
  },
  {
    id: 'zielone-rekawy',
    title: 'Zielone Rękawy (Greensleeves)',
    subtitle: 'Melodia tradycyjna • Renesansowe 6/8 w a-moll z dźwiękami F♯ i G♯',
    difficulty: 'Średnia',
    keySignature: 'C Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 84,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'C5', 'quarter'), mn(1.5, 'D5', 'eighth'), mn(2, 'E5', 'eighth', true), mn(2.75, 'F5', 'sixteenth')],
        [mn(0, 'A2', 'quarter', true), mn(1.5, ['E3', 'A3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'quarter', true)],
        [mn(0, 'G2', 'quarter', true), mn(1.5, ['D3', 'G3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth', true), mn(0.75, 'A4', 'sixteenth'), mn(1, 'B4', 'eighth'), mn(1.5, 'C5', 'quarter'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'A2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth', true), mn(0.75, 'G#4', 'sixteenth'), mn(1, 'A4', 'eighth'), mn(1.5, 'B4', 'quarter'), mn(2.5, 'G#4', 'eighth')],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'E2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'E4', 'eighth'), mn(0.5, 'C5', 'quarter'), mn(1.5, 'D5', 'eighth'), mn(2, 'E5', 'eighth', true), mn(2.75, 'F5', 'sixteenth')],
        [mn(0, 'A2', 'quarter', true), mn(1.5, ['E3', 'A3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'quarter', true)],
        [mn(0, 'G2', 'quarter', true), mn(1.5, ['D3', 'G3'], 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth', true), mn(0.75, 'A4', 'sixteenth'), mn(1, 'B4', 'eighth'), mn(1.5, 'C5', 'eighth'), mn(2, 'B4', 'eighth'), mn(2.5, 'G#4', 'eighth')],
        [mn(0, 'D3', 'quarter', true), mn(1.5, 'E2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['C4', 'E4', 'A4'], 'half', true)],
        [mn(0, ['A2', 'E3'], 'half', true)]
      ),
    ],
  },
  {
    id: 'marsz-turecki-motyw',
    title: 'Marsz Turecki (Motyw)',
    subtitle: 'W. A. Mozart • Słynny temat Rondo Alla Turca w 2/4 z szesnastkami w a-moll',
    difficulty: 'Średnia',
    keySignature: 'C Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 112,
    maxNotesPerBeat: 5,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'B4', 'sixteenth'), mn(0.25, 'A4', 'sixteenth'), mn(0.5, 'G#4', 'sixteenth'), mn(0.75, 'A4', 'sixteenth'), mn(1, 'C5', 'quarter')],
        [mn(1, 'A2', 'eighth'), mn(1.5, ['E3', 'A3'], 'eighth')],
        [],
        [mr(0, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'sixteenth'), mn(0.25, 'C5', 'sixteenth'), mn(0.5, 'B4', 'sixteenth'), mn(0.75, 'C5', 'sixteenth'), mn(1, 'E5', 'quarter')],
        [mn(0, 'A2', 'eighth'), mn(0.5, ['E3', 'A3'], 'eighth'), mn(1, 'A2', 'eighth'), mn(1.5, ['E3', 'C4'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'sixteenth'), mn(0.25, 'E5', 'sixteenth'), mn(0.5, 'D#5', 'sixteenth'), mn(0.75, 'E5', 'sixteenth'), mn(1, 'B5', 'sixteenth'), mn(1.25, 'A5', 'sixteenth'), mn(1.5, 'G#5', 'sixteenth'), mn(1.75, 'A5', 'sixteenth')],
        [mn(0, 'D3', 'eighth'), mn(0.5, ['F3', 'B3'], 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, ['E3', 'B3'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, 'C6', 'quarter'), mn(1, ['A4', 'C5'], 'eighth'), mn(1.5, ['A4', 'C5'], 'eighth')],
        [mn(0, 'A2', 'quarter'), mn(1, ['A2', 'E3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'D5'], 'eighth'), mn(0.5, ['A4', 'C5'], 'eighth'), mn(1, ['G4', 'B4'], 'eighth'), mn(1.5, ['A4', 'C5'], 'eighth')],
        [mn(0, 'G2', 'eighth'), mn(0.5, ['D3', 'G3'], 'eighth'), mn(1, 'G2', 'eighth'), mn(1.5, ['D3', 'G3'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'D5'], 'eighth'), mn(0.5, ['A4', 'C5'], 'eighth'), mn(1, ['G4', 'B4'], 'eighth'), mn(1.5, ['F#4', 'A4'], 'eighth')],
        [mn(0, 'G2', 'eighth'), mn(0.5, ['D3', 'G3'], 'eighth'), mn(1, 'B2', 'eighth'), mn(1.5, ['F#3', 'B3'], 'eighth')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'G4'], 'eighth'), mn(0.5, ['F#4', 'A4'], 'eighth'), mn(1, ['G4', 'B4'], 'eighth'), mn(1.5, ['A4', 'D#5'], 'eighth')],
        [mn(0, 'E2', 'quarter'), mn(1, 'B2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['G4', 'E5'], 'half')],
        [mn(0, ['E2', 'B2', 'E3'], 'half')]
      ),
    ],
  },
  {
    id: 'walc-kwiatow-motyw',
    title: 'Walc Kwiatów (Motyw)',
    subtitle: 'P. Czajkowski • Szeroki walc koncertowy 3/4 w D-dur z łukami i akordami',
    difficulty: 'Średnia',
    keySignature: 'D Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 108,
    maxNotesPerBeat: 6,
    usesAccidentals: true,
    measures: [
      composeMeasure(
        [mn(0, 'F#4', 'quarter'), mn(1, 'A4', 'half')],
        [mn(0, 'D2', 'quarter'), mn(1, ['A2', 'F#3'], 'quarter'), mn(2, ['A2', 'F#3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'F#5', 'half')],
        [mn(0, 'D2', 'quarter'), mn(1, ['A2', 'F#3'], 'quarter'), mn(2, ['A2', 'F#3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'D5', 'eighth'), mn(1, 'C#5', 'quarter'), mn(2, 'B4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'B3'], 'quarter'), mn(2, ['D3', 'B3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'half', true)],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'C#4'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'B4', 'half')],
        [mn(0, 'E2', 'quarter'), mn(1, ['B2', 'G3'], 'quarter'), mn(2, ['B2', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'D5', 'quarter'), mn(2, 'C#5', 'quarter')],
        [mn(0, 'A2', 'quarter'), mn(1, ['E3', 'G3'], 'quarter'), mn(2, ['E3', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'A#4', 'eighth'), mn(1, 'B4', 'quarter'), mn(2, 'C#5', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['F#4', 'A4', 'D5'], 'half', true)],
        [mn(0, ['D2', 'A2', 'D3'], 'half', true)]
      ),
    ],
  },
];


