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

export const POLISH_CAROLS: MelodyDefinition[] = [
  // 1. Cicha noc (Silent Night) — 6/8, C Major, 12 measures
  {
    id: 'koleda-cicha-noc',
    title: 'Cicha noc',
    subtitle: 'Kolęda tradycyjna • F. X. Gruber • Spokojne kołysanie w 6/8 (C-dur)',
    difficulty: 'Kolędy',
    keySignature: 'C Major',
    timeSignature: { numerator: 6, denominator: 8 },
    bpm: 64,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'G4', 'eighth', true), mn(0.75, 'A4', 'sixteenth'), mn(1, 'G4', 'eighth'), mn(1.5, 'E4', 'quarter', true)],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'G3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth', true), mn(0.75, 'A4', 'sixteenth'), mn(1, 'G4', 'eighth'), mn(1.5, 'E4', 'quarter', true)],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'C4', 'eighth'), mn(1.5, 'G3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'quarter', true)],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'D3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'C5', 'eighth'), mn(1.5, 'G4', 'quarter', true)],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'E3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'C5', 'eighth', true), mn(2.25, 'B4', 'sixteenth'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'C3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth', true), mn(0.75, 'A4', 'sixteenth'), mn(1, 'G4', 'eighth'), mn(1.5, 'E4', 'quarter', true)],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, 'E3', 'eighth'), mn(1.5, 'C3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'C5', 'eighth', true), mn(2.25, 'B4', 'sixteenth'), mn(2.5, 'A4', 'eighth')],
        [mn(0, 'F2', 'quarter', true), mn(1.5, 'C3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth', true), mn(0.75, 'A4', 'sixteenth'), mn(1, 'G4', 'eighth'), mn(1.5, 'E4', 'quarter', true)],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'G3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'D5', 'eighth'), mn(1.5, 'F5', 'eighth', true), mn(2.25, 'D5', 'sixteenth'), mn(2.5, 'B4', 'eighth')],
        [mn(0, 'G2', 'quarter', true), mn(1.5, 'F3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter', true), mn(1.5, 'E5', 'quarter', true)],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'G3', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth', true), mn(0.75, 'G4', 'sixteenth'), mn(1, 'E4', 'eighth'), mn(1.5, 'G4', 'eighth', true), mn(2.25, 'F4', 'sixteenth'), mn(2.5, 'D4', 'eighth')],
        [mn(0, 'C3', 'quarter', true), mn(1.5, 'G2', 'quarter', true)]
      ),
      composeMeasure(
        [mn(0, ['E4', 'C5'], 'half', true)],
        [mn(0, ['C2', 'C3'], 'half', true)]
      ),
    ],
  },

  // 2. Lulajże, Jezuniu — 3/4, C Major, 16 measures
  {
    id: 'koleda-lulajze-jezuniu',
    title: 'Lulajże, Jezuniu',
    subtitle: 'Kolęda tradycyjna • Kołysanka wykorzystana przez F. Chopina w Scherzu h-moll',
    difficulty: 'Kolędy',
    keySignature: 'C Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 84,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'E4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter', true), mn(1.5, 'F4', 'eighth'), mn(2, 'E4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'D4', 'quarter'), mn(2, 'D4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'E4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter', true), mn(1.5, 'F4', 'eighth'), mn(2, 'E4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'D4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'E4', 'half')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      // Refren: Lulajże, Jezuniu, lulajże, lulaj
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'C5', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'A4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'F4', 'quarter'), mn(2, 'F4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F3', 'A3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'E4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter', true), mn(1.5, 'F4', 'eighth'), mn(2, 'E4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'D4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, ['C4', 'E4'], 'half', true)],
        [mn(0, ['C2', 'G2'], 'half', true)]
      ),
    ],
  },

  // 3. Bóg się rodzi — 3/4 polonaise, C Major, 16 measures
  {
    id: 'koleda-bog-sie-rodzi',
    title: 'Bóg się rodzi',
    subtitle: 'Kolęda tradycyjna • Uroczysty rytm poloneza do słów F. Karpińskiego',
    difficulty: 'Kolędy',
    keySignature: 'C Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 90,
    maxNotesPerBeat: 5,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'C4', 'eighth'), mn(1, 'C5', 'quarter'), mn(2, 'C5', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'quarter'), mn(2, ['E3', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'F4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'A3'], 'quarter'), mn(2, ['C3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'A4', 'quarter'), mn(2, 'A4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F3', 'A3'], 'quarter'), mn(2, ['F3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'F4', 'eighth'), mn(1, 'E4', 'half')],
        [mn(0, 'G2', 'quarter'), mn(1, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'E4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'C5', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'quarter'), mn(2, ['E3', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'F4', 'eighth'), mn(1, 'E4', 'half')],
        [mn(0, 'G2', 'quarter'), mn(1, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'F4', 'quarter'), mn(2, 'E4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D4', 'quarter'), mn(1, 'C4', 'half')],
        [mn(0, 'G2', 'quarter'), mn(1, 'C3', 'half')]
      ),
      // Druga część zwrotki: Wzgardzony – okryty chwałą / A Słowo Ciałem się stało
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'C4', 'eighth'), mn(1, 'C5', 'quarter'), mn(2, 'C5', 'quarter')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'G3', 'eighth'), mn(1, ['E3', 'G3'], 'quarter'), mn(2, ['E3', 'G3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'F4', 'quarter')],
        [mn(0, 'F2', 'eighth'), mn(0.5, 'C3', 'eighth'), mn(1, ['C3', 'A3'], 'quarter'), mn(2, ['C3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'A4', 'quarter'), mn(2, 'A4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F3', 'A3'], 'quarter'), mn(2, ['F3', 'A3'], 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'F4', 'eighth'), mn(1, 'E4', 'half')],
        [mn(0, 'G2', 'quarter'), mn(1, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'E4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'C5', 'quarter')],
        [mn(0, 'C3', 'eighth'), mn(0.5, 'E3', 'eighth'), mn(1, 'G3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'F4', 'eighth'), mn(1, 'E4', 'quarter'), mn(2, 'D4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'eighth'), mn(0.5, 'F4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'B3', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['C4', 'E4', 'C5'], 'half', true)],
        [mn(0, ['C2', 'G2'], 'half', true)]
      ),
    ],
  },

  // 4. Dzisiaj w Betlejem — 4/4, C Major, 16 measures
  {
    id: 'koleda-dzisiaj-w-betlejem',
    title: 'Dzisiaj w Betlejem',
    subtitle: 'Kolęda tradycyjna • Radosna zwrotka i refren „Chrystus się rodzi”',
    difficulty: 'Kolędy',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 100,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'C4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'C4', 'quarter'), mn(3, 'D4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'eighth'), mn(0.5, 'E4', 'eighth'), mn(1, 'D4', 'quarter'), mn(2, 'E4', 'quarter'), mn(3, 'F4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'G4', 'quarter'), mn(3, 'F4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'half'), mn(2, 'D4', 'half')],
        [mn(0, 'G2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'C4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'C4', 'quarter'), mn(3, 'D4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'eighth'), mn(0.5, 'E4', 'eighth'), mn(1, 'D4', 'quarter'), mn(2, 'E4', 'quarter'), mn(3, 'F4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'G4', 'quarter'), mn(3, 'F4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'half'), mn(2, 'E4', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'C3', 'half')]
      ),
      // Refren: Chrystus się rodzi, nas oswobodzi
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'F4', 'eighth'), mn(1.5, 'E4', 'eighth'), mn(2, 'D4', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'C4', 'eighth'), mn(1, 'G4', 'eighth'), mn(1.5, 'C4', 'eighth'), mn(2, 'E4', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'eighth'), mn(0.5, 'G4', 'eighth'), mn(1, 'F4', 'eighth'), mn(1.5, 'E4', 'eighth'), mn(2, 'D4', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'C4', 'eighth'), mn(1, 'G4', 'eighth'), mn(1.5, 'C4', 'eighth'), mn(2, 'E4', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'eighth'), mn(2, 'F4', 'quarter'), mn(3, 'E4', 'eighth'), mn(3.5, 'F4', 'eighth')],
        [mn(0, 'C3', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'A4', 'eighth'), mn(1.5, 'G4', 'eighth'), mn(2, 'F4', 'quarter'), mn(3, 'E4', 'eighth'), mn(3.5, 'F4', 'eighth')],
        [mn(0, 'C3', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'A4', 'quarter'), mn(3, 'G4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'E4', 'eighth'), mn(1, 'D4', 'quarter'), mn(2, ['E4', 'C5'], 'half')],
        [mn(0, 'G2', 'half'), mn(2, ['C2', 'C3'], 'half')]
      ),
    ],
  },

  // 5. Wśród nocnej ciszy — 4/4, C Major, 16 measures
  {
    id: 'koleda-wsrod-nocnej-ciszy',
    title: 'Wśród nocnej ciszy',
    subtitle: 'Kolęda tradycyjna • Zwrotka i refren „Czym prędzej się wybierajcie”',
    difficulty: 'Kolędy',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 92,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'D5', 'quarter'), mn(3, 'B4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'G4', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'E5', 'quarter'), mn(2, 'E5', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G5', 'quarter'), mn(1, 'F5', 'quarter'), mn(2, 'D5', 'half')],
        [mn(0, 'G2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'D5', 'quarter'), mn(3, 'B4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'G4', 'half')],
        [mn(0, 'C3', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'E5', 'quarter'), mn(2, 'F5', 'quarter'), mn(3, 'D5', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'half', true)],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'quarter')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      // Refren: Czym prędzej się wybierajcie
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'E5', 'quarter'), mn(3, 'C5', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'G5', 'quarter'), mn(2, 'F5', 'quarter'), mn(3, 'D5', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'C5', 'half')],
        [mn(0, 'G2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'E5', 'quarter'), mn(3, 'C5', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'G5', 'quarter'), mn(2, 'F5', 'quarter'), mn(3, 'D5', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'C5', 'quarter'), mn(3, 'D5', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'D5', 'quarter'), mn(3, 'B4', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'C5'], 'whole')],
        [mn(0, ['C2', 'C3'], 'whole')]
      ),
    ],
  },

  // 6. Przybieżeli do Betlejem — 4/4, C Major, 16 measures
  {
    id: 'koleda-przybiezeli-do-betlejem',
    title: 'Przybieżeli do Betlejem',
    subtitle: 'Kolęda tradycyjna • Żwawa zwrotka i refren „Chwała na wysokości”',
    difficulty: 'Kolędy',
    keySignature: 'C Major',
    timeSignature: { numerator: 4, denominator: 4 },
    bpm: 112,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'B4', 'quarter'), mn(3, 'C5', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'E5', 'quarter'), mn(2, 'D5', 'quarter'), mn(3, 'E5', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'G5', 'quarter'), mn(3, 'F5', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A5', 'quarter'), mn(1, 'G5', 'half')],
        [mn(0, 'F2', 'quarter'), mn(1, 'C3', 'half')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'B4', 'quarter'), mn(3, 'C5', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'D5', 'quarter'), mn(1, 'E5', 'quarter'), mn(2, 'D5', 'quarter'), mn(3, 'E5', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'F5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'G5', 'quarter'), mn(3, 'F5', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A5', 'quarter'), mn(1, 'G5', 'half')],
        [mn(0, 'F2', 'quarter'), mn(1, 'C3', 'half')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      // Refren: Chwała na wysokości
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'C5', 'quarter'), mn(2, 'G4', 'quarter'), mn(3, 'G4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'E2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'A4', 'quarter'), mn(2, 'G4', 'quarter'), mn(3, 'F4', 'quarter')],
        [mn(0, 'F2', 'half'), mn(2, 'D3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'D4', 'quarter'), mn(2, 'F4', 'quarter'), mn(3, 'F4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'G4', 'half')],
        [mn(0, 'G2', 'quarter'), mn(1, 'C3', 'half')],
        [mr(3, 'quarter')],
        [mr(3, 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'G4', 'quarter'), mn(3, 'F4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'C5', 'quarter'), mn(3, 'E4', 'quarter')],
        [mn(0, 'C3', 'half'), mn(2, 'A2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'D4', 'quarter'), mn(2, 'E4', 'quarter'), mn(3, 'D4', 'quarter')],
        [mn(0, 'G2', 'half'), mn(2, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'C5'], 'whole')],
        [mn(0, ['C2', 'C3'], 'whole')]
      ),
    ],
  },

  // 7. Pójdźmy wszyscy do stajenki — 2/4, G Major, 16 measures
  {
    id: 'koleda-pojdmy-wszyscy',
    title: 'Pójdźmy wszyscy do stajenki',
    subtitle: 'Kolęda tradycyjna • Żwawe metrum 2/4 w G-dur z tradycyjnym refrenem',
    difficulty: 'Kolędy',
    keySignature: 'G Major',
    timeSignature: { numerator: 2, denominator: 4 },
    bpm: 98,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'F#4', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'C5', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'A4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'C5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'B4', 'eighth')],
        [mn(0, 'G2', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'F#4', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, 'G2', 'quarter')]
      ),
      // Refren: Powitajmy Maleńkiego i Maryję Matkę Jego
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'E5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'E2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'A4', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, 'D2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'G2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'E5', 'eighth'), mn(0.5, 'E5', 'eighth'), mn(1, 'D5', 'eighth'), mn(1.5, 'C5', 'eighth')],
        [mn(0, 'C3', 'quarter'), mn(1, 'D3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'B4', 'eighth'), mn(0.5, 'A4', 'eighth'), mn(1, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, 'E2', 'quarter')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'eighth'), mn(0.5, 'B4', 'eighth'), mn(1, 'C5', 'eighth'), mn(1.5, 'A4', 'eighth')],
        [mn(0, 'D3', 'quarter'), mn(1, 'C3', 'quarter')]
      ),
      composeMeasure(
        [mn(0, ['B4', 'G5'], 'half')],
        [mn(0, ['G2', 'D3'], 'half')]
      ),
    ],
  },

  // 8. W żłobie leży — 3/4, C Major, 16 measures
  {
    id: 'koleda-w-zlobie-lezy',
    title: 'W żłobie leży',
    subtitle: 'Kolęda tradycyjna • Dostojne metrum 3/4 w C-dur (akordy C, F, Dm, G7)',
    difficulty: 'Kolędy',
    keySignature: 'C Major',
    timeSignature: { numerator: 3, denominator: 4 },
    bpm: 96,
    maxNotesPerBeat: 4,
    usesAccidentals: false,
    measures: [
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'E4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'E4', 'eighth'), mn(1, 'D4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'F4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, 'F2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'G4', 'half')],
        [mn(0, 'G2', 'quarter'), mn(1, 'C3', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C4', 'eighth'), mn(0.5, 'E4', 'eighth'), mn(1, 'G4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'eighth'), mn(0.5, 'E4', 'eighth'), mn(1, 'D4', 'quarter'), mn(2, 'G4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'E4', 'quarter'), mn(1, 'F4', 'quarter'), mn(2, 'D4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, 'G2', 'half')]
      ),
      composeMeasure(
        [mn(0, 'C4', 'half', true)],
        [mn(0, ['C3', 'G3'], 'half', true)]
      ),
      // Refren: Pastuszkowie przybywajcie, Jemu wdzięcznie przygrywajcie
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'A4', 'quarter')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'D4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F3', 'A3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'F4', 'quarter'), mn(2, 'E4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'E4', 'half')],
        [mn(0, 'C3', 'quarter'), mn(1, ['E3', 'G3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'A4', 'quarter'), mn(1, 'G4', 'quarter'), mn(2, 'F4', 'quarter')],
        [mn(0, 'F2', 'quarter'), mn(1, ['C3', 'A3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'F4', 'quarter'), mn(1, 'E4', 'quarter'), mn(2, 'D4', 'quarter')],
        [mn(0, 'D3', 'quarter'), mn(1, ['F3', 'A3'], 'half')]
      ),
      composeMeasure(
        [mn(0, 'G4', 'quarter'), mn(1, 'F4', 'quarter'), mn(2, 'D4', 'quarter')],
        [mn(0, 'G2', 'quarter'), mn(1, ['D3', 'F3'], 'half')]
      ),
      composeMeasure(
        [mn(0, ['E4', 'C5'], 'half', true)],
        [mn(0, ['C2', 'C3'], 'half', true)]
      ),
    ],
  },
];
