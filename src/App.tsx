/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Piano } from './components/Piano';
import { Staff } from './components/Staff';
import { audioService } from './services/audioService';
import { audioInputService, AudioInputStatus, AudioInputSource, MicCalibrationConfig, DEFAULT_MIC_CALIBRATION, MIC_CALIBRATION_PRESETS, LearnCalibrationReport } from './services/audioInputService';
import { wakeLockService } from './services/wakeLockService';
import { MELODIES, ALL_MELODY_KEYS, MelodyDefinition, MelodyDifficulty, MelodyKeySignature, CompiledMelodyRest, NoteDuration, compileMelodyMeasureWithRests, countMelodyTotalNotes, getMelodyEffectiveUsesAccidentals } from './data/melodies';
import { parseMidiArrayBuffer, buildMelodyFromParsedMidi, ParsedMidiData, MidiQuantizeGrid, MidiHandSplitMode } from './services/midiFileParser';
import { Play, Pause, RotateCcw, Settings, Music, Trophy, Clock, Sun, Moon, Volume2, VolumeX, TrendingUp, History, Calendar, Trash2, X, SlidersHorizontal, Plus, ChevronDown, ChevronUp, Mic, MicOff, Radio, SkipForward, Lightbulb, HelpCircle, Info, CheckCircle2, Download, Smartphone, Laptop, Wifi, WifiOff, ArrowUp, ArrowDown, ArrowRight, Target, CheckSquare, Square, Filter, FilterX, MoreVertical, ListMusic, RotateCw, Sparkles, Upload, PanelRightClose, PanelRightOpen, PanelBottomClose, PanelBottomOpen, Shuffle } from 'lucide-react';

interface Note {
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

interface HistoryItem {
  id: string;
  date: string;
  minutes: number;
  seconds: number;
  score: number;
}

const KEY_SIGNATURES = {
  'C Major': { sharps: [], flats: [] },
  // Sharps
  'G Major': { sharps: ['F'], flats: [] },
  'D Major': { sharps: ['F', 'C'], flats: [] },
  'A Major': { sharps: ['F', 'C', 'G'], flats: [] },
  'E Major': { sharps: ['F', 'C', 'G', 'D'], flats: [] },
  'B Major': { sharps: ['F', 'C', 'G', 'D', 'A'], flats: [] },
  'F# Major': { sharps: ['F', 'C', 'G', 'D', 'A', 'E'], flats: [] },
  // Flats
  'F Major': { sharps: [], flats: ['B'] },
  'Bb Major': { sharps: [], flats: ['B', 'E'] },
  'Eb Major': { sharps: [], flats: ['B', 'E', 'A'] },
  'Ab Major': { sharps: [], flats: ['B', 'E', 'A', 'D'] },
  'Db Major': { sharps: [], flats: ['B', 'E', 'A', 'D', 'G'] },
  'Gb Major': { sharps: [], flats: ['B', 'E', 'A', 'D', 'G', 'C'] },
};

const getMelodyKeyLabel = (key: MelodyKeySignature): string => {
  const sig = KEY_SIGNATURES[key as keyof typeof KEY_SIGNATURES];
  if (!sig) return key;
  if (sig.sharps.length > 0) return `${key} (${sig.sharps.length}♯)`;
  if (sig.flats.length > 0) return `${key} (${sig.flats.length}♭)`;
  return `${key} (0)`;
};

const NOTE_NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const CHROMATIC_NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const ALL_CALIBRATION_PITCHES = [
  'A0', 'A#0', 'B0',
  ...Array.from({ length: 7 }, (_, i) => i + 1).flatMap(octave =>
    CHROMATIC_NOTE_NAMES.map(note => `${note}${octave}`)
  )
];

export interface LedgerOption {
  id: string;
  name: string;
  compactName: string;
  badgeLabel: string;
  group: 'standard' | 'keyboard';
  linesBetween: number;
  minTreble: string;
  maxTreble: string;
  minBass: string;
  maxBass: string;
  sortWeight: number;
  description: string;
}

export const ALL_LEDGER_OPTIONS: LedgerOption[] = [
  // Standardowe symetryczne (1–5 kresek)
  {
    id: '1',
    name: '1 linia (standard)',
    compactName: '1L',
    badgeLabel: '1 linia',
    group: 'standard',
    linesBetween: 1,
    minTreble: 'C4',
    maxTreble: 'A5',
    minBass: 'E2',
    maxBass: 'C4',
    sortWeight: 1,
    description: 'Symetrycznie 1 linia poza pięciolinią (C4–A5 w wiolinowym, E2–C4 w basowym)'
  },
  {
    id: '2',
    name: '2 linie (standard)',
    compactName: '2L',
    badgeLabel: '2 linie',
    group: 'standard',
    linesBetween: 2,
    minTreble: 'A3',
    maxTreble: 'C6',
    minBass: 'C2',
    maxBass: 'E4',
    sortWeight: 2,
    description: 'Symetrycznie 2 linie poza pięciolinią (A3–C6 w wiolinowym, C2–E4 w basowym)'
  },
  {
    id: '3',
    name: '3 linie (standard)',
    compactName: '3L',
    badgeLabel: '3 linie',
    group: 'standard',
    linesBetween: 3,
    minTreble: 'F3',
    maxTreble: 'E6',
    minBass: 'A1',
    maxBass: 'G4',
    sortWeight: 3,
    description: 'Symetrycznie 3 linie poza pięciolinią (F3–E6 w wiolinowym, A1–G4 w basowym)'
  },
  {
    id: '4',
    name: '4 linie (standard)',
    compactName: '4L',
    badgeLabel: '4 linie',
    group: 'standard',
    linesBetween: 4,
    minTreble: 'D3',
    maxTreble: 'G6',
    minBass: 'F1',
    maxBass: 'B4',
    sortWeight: 4,
    description: 'Symetrycznie 4 linie poza pięciolinią (D3–G6 w wiolinowym, F1–B4 w basowym)'
  },
  {
    id: '5',
    name: '5 linii (standard)',
    compactName: '5L',
    badgeLabel: '5 linii',
    group: 'standard',
    linesBetween: 5,
    minTreble: 'B2',
    maxTreble: 'B6',
    minBass: 'D1',
    maxBass: 'D5',
    sortWeight: 5,
    description: 'Symetrycznie 5 linii poza pięciolinią (B2–B6 w wiolinowym, D1–D5 w basowym)'
  },

  // Keyboard C2–C7: 2 kreski w basie (C2) i do C7 w wiolinowym (5 kresek + pole)
  {
    id: 'kb1',
    name: 'Keyboard C2–C7: 1 linia między (C4)',
    compactName: 'C2-C7 (1L)',
    badgeLabel: 'C2-C7 (1L między)',
    group: 'keyboard',
    linesBetween: 1,
    minTreble: 'C4',
    maxTreble: 'C7',
    minBass: 'C2',
    maxBass: 'C4',
    sortWeight: 11,
    description: 'Dla keyboardu C2–C7: 2 kreski w basie (C2), do C7 w wiolinowym. Między pięcioliniami: 1 linia (C4).'
  },
  {
    id: 'kb2',
    name: 'Keyboard C2–C7: 2 linie między (A3 / E4)',
    compactName: 'C2-C7 (2L)',
    badgeLabel: 'C2-C7 (2L między)',
    group: 'keyboard',
    linesBetween: 2,
    minTreble: 'A3',
    maxTreble: 'C7',
    minBass: 'C2',
    maxBass: 'E4',
    sortWeight: 12,
    description: 'Dla keyboardu C2–C7: 2 kreski w basie (C2), do C7 w wiolinowym. Między pięcioliniami: 2 linie (do A3 / E4).'
  },
  {
    id: 'kb3',
    name: 'Keyboard C2–C7: 3 linie między (F3 / G4)',
    compactName: 'C2-C7 (3L)',
    badgeLabel: 'C2-C7 (3L między)',
    group: 'keyboard',
    linesBetween: 3,
    minTreble: 'F3',
    maxTreble: 'C7',
    minBass: 'C2',
    maxBass: 'G4',
    sortWeight: 13,
    description: 'Dla keyboardu C2–C7: 2 kreski w basie (C2), do C7 w wiolinowym. Między pięcioliniami: 3 linie (do F3 / G4).'
  },
  {
    id: 'kb4',
    name: 'Keyboard C2–C7: 4 linie między (D3 / B4)',
    compactName: 'C2-C7 (4L)',
    badgeLabel: 'C2-C7 (4L między)',
    group: 'keyboard',
    linesBetween: 4,
    minTreble: 'D3',
    maxTreble: 'C7',
    minBass: 'C2',
    maxBass: 'B4',
    sortWeight: 14,
    description: 'Dla keyboardu C2–C7: 2 kreski w basie (C2), do C7 w wiolinowym. Między pięcioliniami: 4 linie (do D3 / B4).'
  },
  {
    id: 'kb5',
    name: 'Keyboard C2–C7: 5 linii między (B2 / D5)',
    compactName: 'C2-C7 (5L)',
    badgeLabel: 'C2-C7 (5L między)',
    group: 'keyboard',
    linesBetween: 5,
    minTreble: 'B2',
    maxTreble: 'C7',
    minBass: 'C2',
    maxBass: 'D5',
    sortWeight: 15,
    description: 'Dla keyboardu C2–C7: 2 kreski w basie (C2), do C7 w wiolinowym. Między pięcioliniami: 5 linii (do B2 / D5).'
  },
];

export const getLedgerOption = (id: string | number): LedgerOption => {
  const strId = String(id);
  const found = ALL_LEDGER_OPTIONS.find(o => o.id === strId);
  if (found) return found;
  const num = parseInt(strId, 10);
  if (!isNaN(num) && num >= 1 && num <= 5) {
    return ALL_LEDGER_OPTIONS.find(o => o.id === String(num)) || ALL_LEDGER_OPTIONS[1];
  }
  return ALL_LEDGER_OPTIONS[1]; // default 2 lines
};

const pitchToMidi = (p: string): number => {
  const noteMatch = p.toUpperCase().match(/^([A-G][#B]?)(-?\d+)$/);
  if (!noteMatch) return 60;
  const note = noteMatch[1];
  const oct = parseInt(noteMatch[2], 10);
  const semitones: Record<string, number> = {
    'C': 0, 'B#': 0,
    'C#': 1, 'DB': 1,
    'D': 2,
    'D#': 3, 'EB': 3,
    'E': 4, 'FB': 4,
    'F': 5, 'E#': 5,
    'F#': 6, 'GB': 6,
    'G': 7,
    'G#': 8, 'AB': 8,
    'A': 9,
    'A#': 10, 'BB': 10,
    'B': 11, 'CB': 11
  };
  return (oct + 1) * 12 + (semitones[note] ?? 0);
};

const getNotePool = (clef: 'treble' | 'bass', ledgerLines: number | string, keySignature?: string) => {
  const opt = getLedgerOption(ledgerLines);
  const rawPool = clef === 'treble'
    ? generateRange(opt.minTreble, opt.maxTreble)
    : generateRange(opt.minBass, opt.maxBass);

  if (!keySignature || !KEY_SIGNATURES[keySignature as keyof typeof KEY_SIGNATURES]) {
    return rawPool;
  }

  const sig = KEY_SIGNATURES[keySignature as keyof typeof KEY_SIGNATURES];
  const isKeyboardRange = String(ledgerLines).startsWith('kb');
  const isLowestC2 = opt.minBass === 'C2' || isKeyboardRange;
  const isHighestC7 = opt.maxTreble === 'C7' || isKeyboardRange;

  return rawPool.filter(pitch => {
    // Jeśli najniższy klawisz/nuta to C2, nie może być wylosowana nuta C2 w tonacji, w której C zmienia się na B (bemol / C♭, np. Gb Major)
    if (isLowestC2 && pitch === 'C2' && sig.flats.includes('C')) {
      return false;
    }
    // Jeśli najwyższy klawisz/nuta to C7, nie może być wylosowana nuta C7 w tonacji, w której C zmienia się na Cis (C#, np. D, A, E, B, F# Major)
    if (isHighestC7 && pitch === 'C7' && sig.sharps.includes('C')) {
      return false;
    }
    return true;
  });
};

const generateRange = (start: string, end: string) => {
  const res: string[] = [];
  const startNote = start.slice(0, -1);
  const startOct = parseInt(start.slice(-1));
  const endNote = end.slice(0, -1);
  const endOct = parseInt(end.slice(-1));
  
  let currNote = startNote;
  let currOct = startOct;
  
  while (currOct < endOct || (currOct === endOct && NOTE_NAMES.indexOf(currNote) <= NOTE_NAMES.indexOf(endNote))) {
    res.push(`${currNote}${currOct}`);
    let nextIdx = NOTE_NAMES.indexOf(currNote) + 1;
    if (nextIdx === 7) {
      nextIdx = 0;
      currOct++;
    }
    currNote = NOTE_NAMES[nextIdx];
  }
  return res;
};

const isAccidentalAllowed = (noteName: string, mod: 'sharp' | 'flat' | 'natural', keyName: string): boolean => {
  if (keyName === 'C Major') return true;
  const sig = KEY_SIGNATURES[keyName as keyof typeof KEY_SIGNATURES];
  if (!sig) return true;

  const baseSemitones: Record<string, number> = { 'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11 };
  
  const getScalePitchClass = (name: string): number => {
    let semitone = baseSemitones[name];
    if (sig.sharps.includes(name)) {
      semitone = (semitone + 1) % 12;
    } else if (sig.flats.includes(name)) {
      semitone = (semitone - 1 + 12) % 12;
    }
    return semitone;
  };

  let candidateSemitone = baseSemitones[noteName];
  if (mod === 'sharp') {
    candidateSemitone = (candidateSemitone + 1) % 12;
  } else if (mod === 'flat') {
    candidateSemitone = (candidateSemitone - 1 + 12) % 12;
  }

  // Find if any other diatonic note in the key's scale maps to this semitone class
  for (const name of NOTE_NAMES) {
    if (name !== noteName) {
      if (getScalePitchClass(name) === candidateSemitone) {
        return false;
      }
    }
  }

  return true;
};

export type SortField = 'score' | 'notes' | 'ledger' | 'accCount' | 'keyName' | 'useAccidentals';
export type SortOrder = 'desc' | 'asc';

export interface SortRule {
  field: SortField;
  order: SortOrder;
}

const SORT_FIELD_LABELS: Record<SortField, string> = {
  score: 'Prędkość (NPM)',
  notes: 'Liczba nut naraz',
  ledger: 'Linie dodane (kreski)',
  accCount: 'Liczba znaków (♯/♭)',
  keyName: 'Nazwa tonacji',
  useAccidentals: 'Znaki przypadkowe (Tak/Nie)'
};

const formatKeySignatureWithAccidentals = (keyName: string) => {
  if (!keyName) return '';
  if (keyName === 'Random' || keyName === 'Losowo') return 'Losowo';
  const sig = KEY_SIGNATURES[keyName as keyof typeof KEY_SIGNATURES];
  if (!sig) return keyName;
  if (sig.sharps.length > 0) {
    return `${keyName} (${sig.sharps.length}♯)`;
  }
  if (sig.flats.length > 0) {
    return `${keyName} (${sig.flats.length}♭)`;
  }
  return `${keyName} (0)`;
};

const parseConfigKey = (key: string) => {
  const parts = key.split('_');
  if (parts.length >= 4) {
    const accPart = parts[parts.length - 1];
    const ledgerPart = parts[parts.length - 2];
    const notesPart = parts[parts.length - 3];
    const keySigPart = parts.slice(0, parts.length - 3).join('_');
    
    const notesNum = parseInt(notesPart, 10) || 1;
    const ledgerOpt = getLedgerOption(ledgerPart);

    let accidentalsCount = 0;
    const sig = KEY_SIGNATURES[keySigPart as keyof typeof KEY_SIGNATURES];
    if (sig) {
      accidentalsCount = sig.sharps.length + sig.flats.length;
    }

    return {
      keySignature: keySigPart,
      maxNotesPerSpawn: `${notesPart} ${notesNum === 1 ? 'nuta' : (notesNum < 5 ? 'nuty' : 'nut')}`,
      ledgerLines: ledgerOpt.badgeLabel,
      ledgerKey: ledgerPart,
      useAccidentals: accPart === 'acc' ? 'Ze znakami' : 'Bez znaków',
      rawNotes: notesNum,
      rawLedger: ledgerOpt.sortWeight,
      rawAccidentals: accPart === 'acc' ? 1 : 0,
      accidentalsCount
    };
  }
  return {
    keySignature: key,
    maxNotesPerSpawn: '',
    ledgerLines: '',
    ledgerKey: '2',
    useAccidentals: '',
    rawNotes: 1,
    rawLedger: 2,
    rawAccidentals: 0,
    accidentalsCount: 0
  };
};

const compareParsedRecords = (
  keyA: string,
  scoreA: number,
  keyB: string,
  scoreB: number,
  rules: SortRule[]
) => {
  const parsedA = parseConfigKey(keyA);
  const parsedB = parseConfigKey(keyB);

  for (const rule of rules) {
    let diff = 0;
    switch (rule.field) {
      case 'score':
        diff = scoreA - scoreB;
        break;
      case 'notes':
        diff = parsedA.rawNotes - parsedB.rawNotes;
        break;
      case 'ledger':
        diff = parsedA.rawLedger - parsedB.rawLedger;
        break;
      case 'accCount':
        diff = parsedA.accidentalsCount - parsedB.accidentalsCount;
        break;
      case 'keyName':
        diff = parsedA.keySignature.localeCompare(parsedB.keySignature, 'pl');
        break;
      case 'useAccidentals':
        diff = parsedA.rawAccidentals - parsedB.rawAccidentals;
        break;
    }
    if (diff !== 0) {
      return rule.order === 'desc' ? -diff : diff;
    }
  }
  return 0;
};

const deduplicateHistory = (items: HistoryItem[]): HistoryItem[] => {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const result: HistoryItem[] = [];
  for (const item of items) {
    if (!item) continue;
    const dateStr = (item.date || '').trim();
    const minutes = item.minutes ?? 0;
    const seconds = item.seconds ?? 0;
    const score = item.score ?? 0;
    const key = `${dateStr}_${minutes}_${seconds}_${score}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result;
};

const getRankForConfig = (scores: Record<string, number>, targetKey: string): number | null => {
  const targetScore = scores[targetKey];
  if (!targetScore || targetScore <= 0) return null;
  const sorted = (Object.entries(scores) as [string, number][])
    .filter(([_, scoreVal]) => scoreVal > 0)
    .sort((a, b) => b[1] - a[1]);
  const idx = sorted.findIndex(([key]) => key === targetKey);
  return idx !== -1 ? idx + 1 : null;
};

export default function App() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [ledgerLines, setLedgerLines] = useState<number | string>(() => {
    const saved = localStorage.getItem('piano_ledger_lines');
    if (!saved) return 2;
    if (saved.startsWith('kb')) return saved;
    const num = parseInt(saved, 10);
    return isNaN(num) ? 2 : num;
  });
  const activeLedgerLinesRef = useRef<number | string>(ledgerLines);
  useEffect(() => {
    localStorage.setItem('piano_ledger_lines', String(ledgerLines));
    activeLedgerLinesRef.current = ledgerLines;
  }, [ledgerLines]);
  const [selectedAccidentals, setSelectedAccidentals] = useState<boolean | 'Random'>(() => {
    const saved = localStorage.getItem('piano_selected_accidentals');
    if (saved === 'Random') return 'Random';
    if (saved === 'true') return true;
    if (saved === 'false') return false;
    const legacy = localStorage.getItem('piano_use_accidentals');
    if (legacy !== null) return legacy === 'true';
    return false;
  });
  const [activeUseAccidentals, setActiveUseAccidentals] = useState<boolean>(() => {
    const saved = localStorage.getItem('piano_selected_accidentals');
    if (saved === 'true') return true;
    if (saved === 'false') return false;
    const legacy = localStorage.getItem('piano_use_accidentals');
    if (legacy !== null) return legacy === 'true';
    return false;
  });
  const activeUseAccidentalsRef = useRef<boolean>(activeUseAccidentals);

  const [selectedMaxNotes, setSelectedMaxNotes] = useState<number | 'Random'>(() => {
    const saved = localStorage.getItem('piano_selected_max_notes');
    if (saved === 'Random') return 'Random';
    if (saved !== null) {
      const parsed = parseInt(saved, 10);
      if (!isNaN(parsed) && parsed >= 1 && parsed <= 5) return parsed;
    }
    const legacy = localStorage.getItem('piano_max_notes_per_spawn');
    if (legacy !== null) {
      const parsed = parseInt(legacy, 10);
      if (!isNaN(parsed) && parsed >= 1 && parsed <= 5) return parsed;
    }
    return 1;
  });
  const [activeMaxNotes, setActiveMaxNotes] = useState<number>(() => {
    const saved = localStorage.getItem('piano_selected_max_notes');
    if (saved && saved !== 'Random') {
      const parsed = parseInt(saved, 10);
      if (!isNaN(parsed) && parsed >= 1 && parsed <= 5) return parsed;
    }
    const legacy = localStorage.getItem('piano_max_notes_per_spawn');
    if (legacy !== null) {
      const parsed = parseInt(legacy, 10);
      if (!isNaN(parsed) && parsed >= 1 && parsed <= 5) return parsed;
    }
    return 1;
  });
  const activeMaxNotesRef = useRef<number>(activeMaxNotes);

  const [selectedKeySignature, setSelectedKeySignature] = useState<keyof typeof KEY_SIGNATURES | 'Random'>(() => {
    const saved = localStorage.getItem('piano_selected_key_signature');
    return (saved as any) || 'C Major';
  });
  const [activeKeySignature, setActiveKeySignature] = useState<keyof typeof KEY_SIGNATURES>(() => {
    const saved = localStorage.getItem('piano_selected_key_signature');
    if (saved && saved !== 'Random' && KEY_SIGNATURES[saved as keyof typeof KEY_SIGNATURES]) {
      return saved as keyof typeof KEY_SIGNATURES;
    }
    return 'C Major';
  });
  const activeKeySignatureRef = useRef<keyof typeof KEY_SIGNATURES>(activeKeySignature);
  const [rotationIntervalMeasures, setRotationIntervalMeasures] = useState<4 | 8>(() => {
    const saved = localStorage.getItem('piano_rotation_interval_measures');
    return saved === '8' ? 8 : 4;
  });
  const rotationIntervalMeasuresRef = useRef<4 | 8>(rotationIntervalMeasures);
  const handleRotationIntervalChange = useCallback((val: 4 | 8) => {
    setRotationIntervalMeasures(val);
    rotationIntervalMeasuresRef.current = val;
    localStorage.setItem('piano_rotation_interval_measures', String(val));
  }, []);
  const measuresPlayedRef = useRef<number>(0);
  const [score, setScore] = useState(0);
  const [notes, setNotes] = useState<Note[]>([]);
  const [measureRests, setMeasureRests] = useState<CompiledMelodyRest[]>([]);
  const [measureHasExplicitRests, setMeasureHasExplicitRests] = useState<boolean>(false);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [measureId, setMeasureId] = useState(0);
  const [activePianoNotes, setActivePianoNotes] = useState<Map<string, 'hit' | 'miss' | 'wrong-octave' | 'default'>>(new Map());
  const [keyChangeAlert, setKeyChangeAlert] = useState<{
    id: number;
    keyName: string;
    maxNotesText?: string;
    accidentalsText?: string;
    prevKeyName?: string;
    prevKeyPace?: number | null;
    isNewRecord?: boolean;
    wasFirstRecord?: boolean;
    previousRecordPace?: number | null;
    missingPace?: number | null;
    rankText?: string;
    rankImproved?: boolean;
    droppedFromPool?: boolean;
    remainingPoolCount?: number;
    duration?: number;
  } | null>(null);
  const keyChangeAlertRef = useRef<typeof keyChangeAlert>(null);
  useEffect(() => {
    keyChangeAlertRef.current = keyChangeAlert;
  }, [keyChangeAlert]);
  const [recordsPoolExhaustedSummary, setRecordsPoolExhaustedSummary] = useState<{
    id: number;
    lastKeyName?: string;
    lastPace?: number | null;
    previousRecordPace?: number | null;
    totalBeatenCount: number;
  } | null>(null);
  const recordsPoolExhaustedSummaryRef = useRef<typeof recordsPoolExhaustedSummary>(null);
  useEffect(() => {
    recordsPoolExhaustedSummaryRef.current = recordsPoolExhaustedSummary;
  }, [recordsPoolExhaustedSummary]);
  const [startRanks, setStartRanks] = useState<Record<string, number | null>>({});
  const startRanksRef = useRef<Record<string, number | null>>({});
  const startScoresRef = useRef<Record<string, number>>({});
  const segmentInitialRecordRef = useRef<number>(0);
  const segmentInitialRankRef = useRef<number | null>(null);
  const segmentRecordBeatenRef = useRef<boolean>(false);
  const trainingInitialPoolCountRef = useRef<number>(0);
  const isListeningModeRef = useRef<boolean>(false);
  const [startTime, setStartTime] = useState<string | null>(null);
  const [startDateTime, setStartDateTime] = useState<Date | null>(null);
  const [elapsedMinutes, setElapsedMinutes] = useState<number>(0);
  const [activeDurationMs, setActiveDurationMs] = useState<number>(0);
  const [showPaceTracker, setShowPaceTracker] = useState<boolean>(() => {
    return localStorage.getItem('piano_show_pace_tracker') === 'true';
  });
  const [correctHits, setCorrectHits] = useState<number>(0);
  const [currentPace, setCurrentPace] = useState<number | null>(null);
  const [paceTrend, setPaceTrend] = useState<'up' | 'down' | 'equal' | null>(null);
  const [segmentMeasuresCompleted, setSegmentMeasuresCompleted] = useState<number>(0);
  const lastMeasurePaceRef = useRef<number | null>(null);
  const [sessionBeatenKeys, setSessionBeatenKeys] = useState<Set<string>>(new Set());
  const [highScores, setHighScores] = useState<Record<string, number>>(() => {
    const saved = localStorage.getItem('piano_pace_high_scores');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return {};
      }
    }
    return {};
  });
  const highScoresRef = useRef<Record<string, number>>(highScores);
  useEffect(() => {
    highScoresRef.current = highScores;
  }, [highScores]);

  const [selectedRecordKeysForTraining, setSelectedRecordKeysForTraining] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('piano_pace_training_selected_records');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const selectedRecordKeysForTrainingRef = useRef<string[]>(selectedRecordKeysForTraining);
  useEffect(() => {
    selectedRecordKeysForTrainingRef.current = selectedRecordKeysForTraining;
    localStorage.setItem('piano_pace_training_selected_records', JSON.stringify(selectedRecordKeysForTraining));
  }, [selectedRecordKeysForTraining]);

  const [isPracticeFromRecordsActive, setIsPracticeFromRecordsActive] = useState<boolean>(() => {
    return localStorage.getItem('piano_practice_selected_records_active') === 'true';
  });
  const isPracticeFromRecordsActiveRef = useRef<boolean>(isPracticeFromRecordsActive);
  useEffect(() => {
    isPracticeFromRecordsActiveRef.current = isPracticeFromRecordsActive;
    localStorage.setItem('piano_practice_selected_records_active', String(isPracticeFromRecordsActive));
  }, [isPracticeFromRecordsActive]);

  const [audioInputStatus, setAudioInputStatus] = useState<AudioInputStatus>({
    isMidiConnected: false,
    midiDeviceName: null,
    isMicActive: false,
    detectedPitch: null,
    detectedPitches: [],
    detectedFrequency: null,
    volumeLevel: 0,
    currentRms: 0,
    currentPeakDb: -100,
    isCalibratingNoise: false,
    calibrationProgress: 0,
    isCapturingSample: false,
    captureStage: 'idle',
    captureProgress: 0,
    micError: null
  });
  const [micCalibration, setMicCalibration] = useState<MicCalibrationConfig>(() => audioInputService.getMicCalibration());
  const [showMicCalibrationPanel, setShowMicCalibrationPanel] = useState<boolean>(true);
  const [noiseCalibMessage, setNoiseCalibMessage] = useState<string | null>(null);
  const [showAudioInputModal, setShowAudioInputModal] = useState<boolean>(false);
  const showAudioInputModalRef = useRef<boolean>(false);
  const [soundBindTargetPitch, setSoundBindTargetPitch] = useState<string>('C2');
  const [soundBindOctaveGroup, setSoundBindOctaveGroup] = useState<number>(2);
  const [isBindingAudioSample, setIsBindingAudioSample] = useState<boolean>(false);
  const [soundBindMessage, setSoundBindMessage] = useState<{ text: string; type: 'success' | 'warn' } | null>(null);
  useEffect(() => {
    showAudioInputModalRef.current = showAudioInputModal;
    if (!showAudioInputModal) {
      audioInputService.cancelSampleCapture();
      setIsBindingAudioSample(false);
    }
  }, [showAudioInputModal]);

  // Interactive Guided Instrument & Chord Learning Calibration Wizard state
  const [calibrationWizardMode, setCalibrationWizardMode] = useState<'guided' | 'custom'>('guided');
  const [guidedStepIdx, setGuidedStepIdx] = useState<number>(0);
  const [guidedBassPitch, setGuidedBassPitch] = useState<'C3' | 'C2'>('C3');
  const [customTargetPitches, setCustomTargetPitches] = useState<string[]>(['C4', 'E4', 'G4']);
  const [customPickerOctave, setCustomPickerOctave] = useState<number>(4);
  const [learnReport, setLearnReport] = useState<LearnCalibrationReport | null>(null);
  const [learnStatusMessage, setLearnStatusMessage] = useState<string | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [settingsModalTab, setSettingsModalTab] = useState<'random' | 'melodies'>('random');
  const [showMoreMenu, setShowMoreMenu] = useState<boolean>(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  // Melody Practice Mode State
  const [practiceMode, setPracticeMode] = useState<'random' | 'melody'>(() => {
    return localStorage.getItem('piano_practice_mode') === 'melody' ? 'melody' : 'random';
  });
  const practiceModeRef = useRef<'random' | 'melody'>(practiceMode);
  useEffect(() => {
    practiceModeRef.current = practiceMode;
    localStorage.setItem('piano_practice_mode', practiceMode);
  }, [practiceMode]);

  const [importedMelodies, setImportedMelodies] = useState<MelodyDefinition[]>(() => {
    try {
      const saved = localStorage.getItem('piano_imported_melodies');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('piano_imported_melodies', JSON.stringify(importedMelodies));
    } catch {
      // Ignore storage quota errors
    }
  }, [importedMelodies]);

  const allMelodies = useMemo<MelodyDefinition[]>(() => {
    return [...importedMelodies, ...MELODIES];
  }, [importedMelodies]);
  const allMelodiesRef = useRef<MelodyDefinition[]>(allMelodies);
  useEffect(() => {
    allMelodiesRef.current = allMelodies;
  }, [allMelodies]);

  const [selectedMelodyId, setSelectedMelodyId] = useState<string>(() => {
    const saved = localStorage.getItem('piano_selected_melody_id');
    try {
      const importedRaw = localStorage.getItem('piano_imported_melodies');
      const importedList: MelodyDefinition[] = importedRaw ? JSON.parse(importedRaw) : [];
      const combined = [...(Array.isArray(importedList) ? importedList : []), ...MELODIES];
      return saved && combined.some(m => m.id === saved) ? saved : MELODIES[0].id;
    } catch {
      return saved && MELODIES.some(m => m.id === saved) ? saved : MELODIES[0].id;
    }
  });
  useEffect(() => {
    localStorage.setItem('piano_selected_melody_id', selectedMelodyId);
  }, [selectedMelodyId]);

  const activeMelody = useMemo<MelodyDefinition | null>(() => {
    if (practiceMode !== 'melody') return null;
    return allMelodies.find(m => m.id === selectedMelodyId) || allMelodies[0] || MELODIES[0];
  }, [practiceMode, selectedMelodyId, allMelodies]);
  const activeMelodyRef = useRef<MelodyDefinition | null>(activeMelody);
  useEffect(() => {
    activeMelodyRef.current = activeMelody;
  }, [activeMelody]);

  // MIDI File Import state
  const midiFileInputRef = useRef<HTMLInputElement>(null);
  const [midiImportError, setMidiImportError] = useState<string | null>(null);
  const [midiPreviewParsed, setMidiPreviewParsed] = useState<ParsedMidiData | null>(null);
  const [midiImportTitle, setMidiImportTitle] = useState<string>('');
  const [midiImportKey, setMidiImportKey] = useState<MelodyKeySignature>('C Major');
  const [midiImportGrid, setMidiImportGrid] = useState<MidiQuantizeGrid>('1/8');
  const [midiImportSplit, setMidiImportSplit] = useState<MidiHandSplitMode>('auto');
  const [midiImportTrackIndices, setMidiImportTrackIndices] = useState<number[]>([]);

  const midiPreviewBuilt = useMemo(() => {
    if (!midiPreviewParsed) return null;
    try {
      return buildMelodyFromParsedMidi(midiPreviewParsed, {
        title: midiImportTitle,
        keySignature: midiImportKey,
        quantizeGrid: midiImportGrid,
        handSplitMode: midiImportSplit,
        includedTrackIndices: midiImportTrackIndices,
      });
    } catch {
      return null;
    }
  }, [midiPreviewParsed, midiImportTitle, midiImportKey, midiImportGrid, midiImportSplit, midiImportTrackIndices]);

  const [globalMelodyKey, setGlobalMelodyKey] = useState<'original' | MelodyKeySignature>(() => {
    try {
      const saved = localStorage.getItem('piano_global_melody_key');
      if (saved && ALL_MELODY_KEYS.includes(saved as MelodyKeySignature)) {
        return saved as MelodyKeySignature;
      }
      return 'original';
    } catch {
      return 'original';
    }
  });
  const globalMelodyKeyRef = useRef<'original' | MelodyKeySignature>(globalMelodyKey);
  useEffect(() => {
    globalMelodyKeyRef.current = globalMelodyKey;
    localStorage.setItem('piano_global_melody_key', globalMelodyKey);
  }, [globalMelodyKey]);

  const [melodyKeyOverrides, setMelodyKeyOverrides] = useState<Record<string, MelodyKeySignature>>(() => {
    try {
      const saved = localStorage.getItem('piano_melody_key_overrides');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const melodyKeyOverridesRef = useRef<Record<string, MelodyKeySignature>>(melodyKeyOverrides);
  useEffect(() => {
    melodyKeyOverridesRef.current = melodyKeyOverrides;
    localStorage.setItem('piano_melody_key_overrides', JSON.stringify(melodyKeyOverrides));
  }, [melodyKeyOverrides]);

  const getMelodyTargetKey = useCallback((
    melody: MelodyDefinition,
    overrides = melodyKeyOverrides,
    globalKey = globalMelodyKey
  ): MelodyKeySignature => {
    const candidate = overrides[melody.id];
    if (candidate && ALL_MELODY_KEYS.includes(candidate)) return candidate;
    if (globalKey !== 'original' && ALL_MELODY_KEYS.includes(globalKey)) return globalKey;
    return melody.keySignature;
  }, [melodyKeyOverrides, globalMelodyKey]);

  const getMelodyRecordKey = useCallback((melodyId: string, targetKey: MelodyKeySignature, originalKey: MelodyKeySignature): string => {
    return targetKey === originalKey ? melodyId : `${melodyId}__${targetKey}`;
  }, []);

  const activeMelodyKey = useMemo<MelodyKeySignature | null>(() => {
    if (!activeMelody) return null;
    return getMelodyTargetKey(activeMelody, melodyKeyOverrides, globalMelodyKey);
  }, [activeMelody, melodyKeyOverrides, globalMelodyKey, getMelodyTargetKey]);

  const [melodyMeasureIndex, setMelodyMeasureIndex] = useState<number>(0);
  const melodyMeasureIndexRef = useRef<number>(0);
  const melodyMistakesRef = useRef<number>(0);
  const [melodyDifficultyFilter, setMelodyDifficultyFilter] = useState<'Wszystkie' | MelodyDifficulty>(() => {
    try {
      const saved = localStorage.getItem('piano_melody_difficulty_filter');
      if (saved === 'Wszystkie' || saved === 'Łatwa' || saved === 'Średnia' || saved === 'Zaawansowana' || saved === 'Kolędy') {
        return saved;
      }
      return 'Wszystkie';
    } catch {
      return 'Wszystkie';
    }
  });
  const melodyDifficultyFilterRef = useRef<'Wszystkie' | MelodyDifficulty>(melodyDifficultyFilter);
  useEffect(() => {
    melodyDifficultyFilterRef.current = melodyDifficultyFilter;
    localStorage.setItem('piano_melody_difficulty_filter', melodyDifficultyFilter);
  }, [melodyDifficultyFilter]);

  const [isMelodyRandomPoolMode, setIsMelodyRandomPoolMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('piano_melody_random_pool_mode') === 'true';
    } catch {
      return false;
    }
  });
  const isMelodyRandomPoolModeRef = useRef<boolean>(isMelodyRandomPoolMode);
  useEffect(() => {
    isMelodyRandomPoolModeRef.current = isMelodyRandomPoolMode;
    localStorage.setItem('piano_melody_random_pool_mode', String(isMelodyRandomPoolMode));
  }, [isMelodyRandomPoolMode]);

  const [completedMelodyPoolIds, setCompletedMelodyPoolIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('piano_melody_pool_completed_ids');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const completedMelodyPoolIdsRef = useRef<string[]>(completedMelodyPoolIds);
  useEffect(() => {
    completedMelodyPoolIdsRef.current = completedMelodyPoolIds;
    localStorage.setItem('piano_melody_pool_completed_ids', JSON.stringify(completedMelodyPoolIds));
  }, [completedMelodyPoolIds]);

  const melodiesScrollContainerRef = useRef<HTMLDivElement>(null);
  const melodyItemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const wasMelodiesTabOpenRef = useRef<boolean>(false);
  const pendingScrollToMelodyRef = useRef<boolean>(false);
  const [melodyBestPace, setMelodyBestPace] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem('piano_melody_best_pace');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const melodyBestPaceRef = useRef<Record<string, number>>(melodyBestPace);
  useEffect(() => {
    melodyBestPaceRef.current = melodyBestPace;
  }, [melodyBestPace]);

  const [melodyCompletionSummary, setMelodyCompletionSummary] = useState<{
    melodyId: string;
    title: string;
    keySignature: MelodyKeySignature;
    originalKeySignature: MelodyKeySignature;
    measuresCount: number;
    totalNotes: number;
    durationSecs: number;
    paceNpm: number;
    mistakes: number;
    isNewBest: boolean;
    previousBest: number | null;
    poolMode?: boolean;
    poolDifficulty?: 'Wszystkie' | MelodyDifficulty;
    poolCompletedCount?: number;
    poolTotalCount?: number;
    poolRemainingCount?: number;
    isPoolExhausted?: boolean;
  } | null>(null);
  const melodyCompletionSummaryRef = useRef<typeof melodyCompletionSummary>(null);
  useEffect(() => {
    melodyCompletionSummaryRef.current = melodyCompletionSummary;
  }, [melodyCompletionSummary]);

  useEffect(() => {
    if (!showMoreMenu) return;
    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [showMoreMenu]);

  useEffect(() => {
    if (!showSettingsModal) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSettingsModal(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [showSettingsModal]);

  useEffect(() => {
    const isMelodiesTabOpen = showSettingsModal && settingsModalTab === 'melodies';
    const justEnteredMelodiesTab = isMelodiesTabOpen && !wasMelodiesTabOpenRef.current;
    wasMelodiesTabOpenRef.current = isMelodiesTabOpen;

    if (justEnteredMelodiesTab) {
      pendingScrollToMelodyRef.current = true;
    }

    if (!isMelodiesTabOpen || !pendingScrollToMelodyRef.current) return;

    const targetId = activeMelody?.id || selectedMelodyId;
    let innerRaf = 0;
    const outerRaf = requestAnimationFrame(() => {
      innerRaf = requestAnimationFrame(() => {
        const container = melodiesScrollContainerRef.current;
        const targetEl = targetId ? melodyItemRefs.current[targetId] : null;
        if (container && targetEl) {
          const desiredTop =
            targetEl.offsetTop - container.clientHeight / 2 + targetEl.clientHeight / 2;
          container.scrollTop = Math.max(0, desiredTop);
        }
        pendingScrollToMelodyRef.current = false;
      });
    });

    return () => {
      cancelAnimationFrame(outerRaf);
      if (innerRaf) cancelAnimationFrame(innerRaf);
    };
  }, [showSettingsModal, settingsModalTab, melodyDifficultyFilter, activeMelody?.id, selectedMelodyId, allMelodies]);

  useEffect(() => {
    isListeningModeRef.current = audioInputStatus.isMicActive || audioInputStatus.isMidiConnected;
  }, [audioInputStatus.isMicActive, audioInputStatus.isMidiConnected]);

  // Keep screen awake whenever listening mode (Mic or MIDI) or active playing session is running
  useEffect(() => {
    const shouldKeepAwake = audioInputStatus.isMicActive || audioInputStatus.isMidiConnected || isPlaying;
    if (shouldKeepAwake) {
      wakeLockService.enable();
    } else {
      wakeLockService.disable();
    }
  }, [audioInputStatus.isMicActive, audioInputStatus.isMidiConnected, isPlaying]);

  useEffect(() => {
    return () => {
      wakeLockService.disable();
    };
  }, []);

  // Pitch Calibration & Remapping State
  const [transposeOffset, setTransposeOffset] = useState<number>(() => {
    const saved = localStorage.getItem('piano_transpose_offset');
    return saved !== null ? parseInt(saved, 10) : 0;
  });

  const [customPitchMap, setCustomPitchMap] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem('piano_custom_pitch_map');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return {};
      }
    }
    return {};
  });

  const [calibrationDetectedInput, setCalibrationDetectedInput] = useState<string>('C4');
  const [calibrationTargetOutput, setCalibrationTargetOutput] = useState<string>('C4');
  const [isCapturingInput, setIsCapturingInput] = useState<boolean>(false);
  const [showCalibrationHelp, setShowCalibrationHelp] = useState<boolean>(true);

  useEffect(() => {
    localStorage.setItem('piano_transpose_offset', transposeOffset.toString());
  }, [transposeOffset]);

  useEffect(() => {
    localStorage.setItem('piano_custom_pitch_map', JSON.stringify(customPitchMap));
  }, [customPitchMap]);

  useEffect(() => {
    if (isCapturingInput && audioInputStatus.detectedPitch) {
      setCalibrationDetectedInput(audioInputStatus.detectedPitch);
    }
  }, [isCapturingInput, audioInputStatus.detectedPitch]);

  const remapPitch = useCallback((rawPitch: string): string => {
    if (!rawPitch) return rawPitch;

    // 1. Direct custom remapping rule
    if (customPitchMap[rawPitch]) {
      return customPitchMap[rawPitch];
    }

    // 2. Transpose offset in semitones
    if (transposeOffset !== 0) {
      const noteName = rawPitch.replace(/-?\d+$/, '');
      const octMatch = rawPitch.match(/-?\d+$/);
      const octave = parseInt(octMatch ? octMatch[0] : '4', 10);
      const idx = CHROMATIC_NOTE_NAMES.indexOf(noteName);
      if (idx !== -1) {
        const midi = (octave + 1) * 12 + idx + transposeOffset;
        if (midi >= 0 && midi <= 127) {
          const newNoteName = CHROMATIC_NOTE_NAMES[midi % 12];
          const newOctave = Math.floor(midi / 12) - 1;
          return `${newNoteName}${newOctave}`;
        }
      }
    }

    return rawPitch;
  }, [transposeOffset, customPitchMap]);

  const handleAddCalibrationRule = () => {
    if (!calibrationDetectedInput || !calibrationTargetOutput) return;
    setCustomPitchMap(prev => ({
      ...prev,
      [calibrationDetectedInput]: calibrationTargetOutput
    }));
    setIsCapturingInput(false);
  };

  const handleRemoveCalibrationRule = (detected: string) => {
    setCustomPitchMap(prev => {
      const next = { ...prev };
      delete next[detected];
      return next;
    });
  };

  const handleResetCalibration = () => {
    setTransposeOffset(0);
    setCustomPitchMap({});
    const updated = audioInputService.clearSoundBindings();
    setMicCalibration(updated);
    setSoundBindMessage(null);
  };

  const handleCaptureAndBindSound = async () => {
    if (!soundBindTargetPitch || isBindingAudioSample || audioInputStatus.isCalibratingNoise || audioInputStatus.isCapturingSample) {
      return;
    }
    setSoundBindMessage(null);
    setIsBindingAudioSample(true);
    try {
      const sample = await audioInputService.captureSpectrumSample(900, 9000);
      if (!sample) {
        setSoundBindMessage({
          text: 'Przerwano lub nie usłyszano dźwięku w ciągu 9 s — zagraj klawisz wyraźniej bliżej mikrofonu.',
          type: 'warn'
        });
        return;
      }
      const res = audioInputService.learnSoundBindingFromSample(soundBindTargetPitch, sample);
      if (!res) {
        setSoundBindMessage({
          text: 'Nie udało się zapisać wyraźnego widma tego dźwięku — spróbuj przytrzymać klawisz nieco dłużej (~1 s).',
          type: 'warn'
        });
        return;
      }
      setMicCalibration(res.config);
      const rawHint = res.binding.detectedRawPitch
        ? ` (wcześniej wykrywane jako ${res.binding.detectedRawPitch})`
        : ' (zapisano z widma niskiego tonu)';
      setSoundBindMessage({
        text: `Przypisano zagrany dźwięk do nuty ${res.binding.targetPitch}${rawHint}. Zagraj ponownie, aby przetestować w podglądzie na żywo!`,
        type: 'success'
      });
    } finally {
      setIsBindingAudioSample(false);
    }
  };

  const startDateTimeRef = useRef<Date | null>(null);
  const scoreRef = useRef<number>(0);
  const activeDurationMsRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);
  const correctHitsRef = useRef<number>(0);
  const segmentStartHitsRef = useRef<number>(0);
  const segmentStartDurationMsRef = useRef<number>(0);
  const segmentMeasuresCompletedRef = useRef<number>(0);

  useEffect(() => {
    startDateTimeRef.current = startDateTime;
    scoreRef.current = score;
    isPlayingRef.current = isPlaying;
    correctHitsRef.current = correctHits;
  }, [startDateTime, score, isPlaying, correctHits]);

  useEffect(() => {
    const handleUnload = () => {
      const isPlayingVal = isPlayingRef.current;
      const startDateTimeVal = startDateTimeRef.current;
      const durationMs = activeDurationMsRef.current;
      const scoreVal = scoreRef.current;

      if (isPlayingVal && startDateTimeVal && durationMs >= 3000) {
        const minutes = Math.floor(durationMs / 60000);
        const seconds = Math.floor((durationMs % 60000) / 1000);
        
        const formattedDate = startDateTimeVal.toLocaleString('pl-PL', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });

        const item: HistoryItem = {
          id: `${startDateTimeVal.getTime()}_${Date.now()}`,
          date: formattedDate,
          minutes,
          seconds,
          score: scoreVal
        };

        const saved = localStorage.getItem('piano_practice_history');
        let currentHistory: HistoryItem[] = [];
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              currentHistory = parsed;
            }
          } catch (e) {
            currentHistory = [];
          }
        }
        const updated = deduplicateHistory([item, ...currentHistory]).slice(0, 50);
        localStorage.setItem('piano_practice_history', JSON.stringify(updated));
      }
    };

    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);

    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
    };
  }, []);

  const [isCompact, setIsCompact] = useState(false);
  const [isShortLandscape, setIsShortLandscape] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [isLandscapeHudCollapsed, setIsLandscapeHudCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('piano_landscape_hud_collapsed') === 'true';
  });
  useEffect(() => {
    localStorage.setItem('piano_landscape_hud_collapsed', String(isLandscapeHudCollapsed));
  }, [isLandscapeHudCollapsed]);
  const [hidePianoInListeningMode, setHidePianoInListeningMode] = useState<boolean>(() => {
    return localStorage.getItem('piano_hide_keyboard_in_listening') === 'true';
  });
  useEffect(() => {
    localStorage.setItem('piano_hide_keyboard_in_listening', String(hidePianoInListeningMode));
  }, [hidePianoInListeningMode]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('piano_sound_enabled');
    return saved !== null ? saved === 'true' : true;
  });
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('piano_note_master_dark_mode');
    if (saved !== null) {
      return saved === 'true';
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const [showHistory, setShowHistory] = useState(false);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState<string[]>([]);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showRecordsModal, setShowRecordsModal] = useState(false);
  const [showClearRecordsConfirm, setShowClearRecordsConfirm] = useState(false);
  const [showPracticeModeLockDialog, setShowPracticeModeLockDialog] = useState(false);
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [sortRules, setSortRules] = useState<SortRule[]>([
    { field: 'score', order: 'desc' },
    { field: 'notes', order: 'desc' },
    { field: 'ledger', order: 'desc' }
  ]);
  const [showAdvancedSortPanel, setShowAdvancedSortPanel] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [recordFilters, setRecordFilters] = useState<{
    keySignature: string;
    notes: string;
    ledger: string;
    accidentals: string;
  }>({
    keySignature: 'all',
    notes: 'all',
    ledger: 'all',
    accidentals: 'all'
  });
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    const saved = localStorage.getItem('piano_practice_history');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return deduplicateHistory(parsed);
        }
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  const handleDeleteHistoryItem = (idToDelete: string) => {
    setHistory(prev => {
      const updated = prev.filter(item => item.id !== idToDelete);
      localStorage.setItem('piano_practice_history', JSON.stringify(updated));
      return updated;
    });
    setSelectedHistoryIds(prev => prev.filter(id => id !== idToDelete));
  };

  const handleCleanDuplicates = () => {
    setHistory(prev => {
      const cleaned = deduplicateHistory(prev);
      localStorage.setItem('piano_practice_history', JSON.stringify(cleaned));
      const keptIds = new Set(cleaned.map(item => item.id));
      setSelectedHistoryIds(sel => sel.filter(id => keptIds.has(id)));
      return cleaned;
    });
  };

  const handleDeleteRecord = (keyToDelete: string) => {
    setHighScores(prev => {
      const next = { ...prev };
      delete next[keyToDelete];
      localStorage.setItem('piano_pace_high_scores', JSON.stringify(next));
      return next;
    });
    setSelectedRecordKeysForTraining(prev => prev.filter(k => k !== keyToDelete));
  };

  const handleClearAllRecords = () => {
    setHighScores({});
    highScoresRef.current = {};
    startRanksRef.current = {};
    startScoresRef.current = {};
    setStartRanks({});
    localStorage.removeItem('piano_pace_high_scores');
    setSelectedRecordKeysForTraining([]);
    setIsPracticeFromRecordsActive(false);
    setShowClearRecordsConfirm(false);
  };

  const toggleRecordKeyForTraining = useCallback((key: string) => {
    setSelectedRecordKeysForTraining(prev => {
      if (prev.includes(key)) {
        return prev.filter(k => k !== key);
      } else {
        return [...prev, key];
      }
    });
  }, []);

  const selectAllRecordsForTraining = useCallback(() => {
    const allKeys = (Object.entries(highScoresRef.current) as [string, number][])
      .filter(([_, scoreVal]) => scoreVal > 0)
      .map(([k]) => k);
    setSelectedRecordKeysForTraining(allKeys);
  }, []);

  const deselectAllRecordsForTraining = useCallback(() => {
    setSelectedRecordKeysForTraining([]);
    setIsPracticeFromRecordsActive(false);
  }, []);

  const handleDisablePracticeFromRecords = useCallback(() => {
    setIsPracticeFromRecordsActive(false);
    isPracticeFromRecordsActiveRef.current = false;
    setShowPracticeModeLockDialog(false);
  }, []);

  const keyToUse = isPracticeFromRecordsActive ? activeKeySignature : (selectedKeySignature === 'Random' ? activeKeySignature : selectedKeySignature);
  const maxNotesToUse = isPracticeFromRecordsActive ? activeMaxNotes : (selectedMaxNotes === 'Random' ? activeMaxNotes : selectedMaxNotes);
  const accidentalsToUse = isPracticeFromRecordsActive ? activeUseAccidentals : (selectedAccidentals === 'Random' ? activeUseAccidentals : selectedAccidentals);
  const ledgerToUse = isPracticeFromRecordsActive ? (activeLedgerLinesRef.current ?? ledgerLines) : ledgerLines;
  const configKey = `${keyToUse}_${maxNotesToUse}_${ledgerToUse}_${accidentalsToUse ? 'acc' : 'noacc'}`;
  const configRecord = highScores[configKey] || 0;

  const allValidRecords = useMemo(() => {
    return (Object.entries(highScores) as [string, number][])
      .filter(([_, scoreVal]) => scoreVal > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [highScores]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (recordFilters.keySignature !== 'all') count++;
    if (recordFilters.notes !== 'all') count++;
    if (recordFilters.ledger !== 'all') count++;
    if (recordFilters.accidentals !== 'all') count++;
    return count;
  }, [recordFilters]);

  const resetRecordFilters = useCallback(() => {
    setRecordFilters({
      keySignature: 'all',
      notes: 'all',
      ledger: 'all',
      accidentals: 'all'
    });
  }, []);

  const sortedRecordsForModal = useMemo(() => {
    return (Object.entries(highScores) as [string, number][])
      .filter(([_, scoreVal]) => scoreVal > 0)
      .sort(([keyA, scoreA], [keyB, scoreB]) =>
        compareParsedRecords(keyA, scoreA, keyB, scoreB, sortRules)
      );
  }, [highScores, sortRules]);

  const availableKeysInRecords = useMemo(() => {
    const keysSet = new Set<string>();
    sortedRecordsForModal.forEach(([k]) => {
      const parsed = parseConfigKey(k);
      if (parsed && parsed.keySignature) {
        keysSet.add(parsed.keySignature);
      }
    });
    const orderMap = Object.keys(KEY_SIGNATURES);
    return Array.from(keysSet).sort((a, b) => {
      const idxA = orderMap.indexOf(a);
      const idxB = orderMap.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [sortedRecordsForModal]);

  const filteredRecords = useMemo(() => {
    return sortedRecordsForModal.filter(([key]) => {
      const parsed = parseConfigKey(key);
      if (!parsed) return true;
      if (recordFilters.keySignature !== 'all' && parsed.keySignature !== recordFilters.keySignature) {
        return false;
      }
      if (recordFilters.notes !== 'all' && parsed.rawNotes !== parseInt(recordFilters.notes, 10)) {
        return false;
      }
      if (recordFilters.ledger !== 'all') {
        const matchesKey = parsed.ledgerKey === recordFilters.ledger;
        const matchesNum = String(parsed.rawLedger) === recordFilters.ledger;
        if (!matchesKey && !matchesNum) {
          return false;
        }
      }
      if (recordFilters.accidentals !== 'all') {
        const isAcc = parsed.rawAccidentals === 1;
        if (recordFilters.accidentals === 'acc' && !isAcc) return false;
        if (recordFilters.accidentals === 'noacc' && isAcc) return false;
      }
      return true;
    });
  }, [sortedRecordsForModal, recordFilters]);

  const selectFilteredRecordsForTraining = useCallback(() => {
    const visibleKeys = filteredRecords.map(([k]) => k);
    setSelectedRecordKeysForTraining(prev => Array.from(new Set([...prev, ...visibleKeys])));
  }, [filteredRecords]);

  const deselectFilteredRecordsForTraining = useCallback(() => {
    const visibleKeySet = new Set(filteredRecords.map(([k]) => k));
    setSelectedRecordKeysForTraining(prev => prev.filter(k => !visibleKeySet.has(k)));
  }, [filteredRecords]);

  const selectTopRecordsForTraining = useCallback((count: number) => {
    const topKeys = filteredRecords.slice(0, count).map(([k]) => k);
    setSelectedRecordKeysForTraining(topKeys);
  }, [filteredRecords]);

  const currentConfigRank = useMemo(() => {
    if (configRecord <= 0) return null;
    const index = allValidRecords.findIndex(([key]) => key === configKey);
    return index !== -1 ? index + 1 : null;
  }, [allValidRecords, configKey, configRecord]);

  const projectedRank = useMemo(() => {
    if (currentPace === null || currentPace <= 0) return null;
    const simScores: Record<string, number> = {
      ...highScores,
      [configKey]: Math.max(currentPace, highScores[configKey] || 0)
    };
    return getRankForConfig(simScores, configKey);
  }, [currentPace, highScores, configKey]);

  const initialRank = useMemo(() => {
    if (startRanks[configKey] !== undefined) {
      return startRanks[configKey];
    }
    return currentConfigRank;
  }, [startRanks, configKey, currentConfigRank]);

  useEffect(() => {
    if (isPlaying && configKey) {
      if (startRanksRef.current[configKey] === undefined) {
        startRanksRef.current[configKey] = currentConfigRank;
        setStartRanks(prev => ({
          ...prev,
          [configKey]: currentConfigRank
        }));
      }
      if (startScoresRef.current[configKey] === undefined) {
        startScoresRef.current[configKey] = highScoresRef.current[configKey] || 0;
      }
    }
  }, [isPlaying, configKey, currentConfigRank]);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    const checkStandalone = () => {
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;
      setIsInstalled(isStandalone);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    checkStandalone();

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleInstallPWA = async () => {
    if (!deferredPrompt) return;
    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } catch (err) {
      console.warn('Install error:', err);
    }
  };

  useEffect(() => {
    localStorage.setItem('piano_show_pace_tracker', String(showPaceTracker));
  }, [showPaceTracker]);

  useEffect(() => {
    localStorage.setItem('piano_ledger_lines', String(ledgerLines));
  }, [ledgerLines]);

  useEffect(() => {
    localStorage.setItem('piano_selected_accidentals', String(selectedAccidentals));
    localStorage.setItem('piano_use_accidentals', String(activeUseAccidentals));
  }, [selectedAccidentals, activeUseAccidentals]);

  useEffect(() => {
    localStorage.setItem('piano_selected_max_notes', String(selectedMaxNotes));
    localStorage.setItem('piano_max_notes_per_spawn', String(maxNotesToUse));
  }, [selectedMaxNotes, maxNotesToUse]);

  useEffect(() => {
    localStorage.setItem('piano_selected_key_signature', selectedKeySignature);
  }, [selectedKeySignature]);

  useEffect(() => {
    localStorage.setItem('piano_sound_enabled', String(soundEnabled));
  }, [soundEnabled]);

  const resetSegmentPace = useCallback(() => {
    segmentStartHitsRef.current = correctHitsRef.current;
    segmentStartDurationMsRef.current = activeDurationMsRef.current;
    segmentMeasuresCompletedRef.current = 0;
    setSegmentMeasuresCompleted(0);
    lastMeasurePaceRef.current = null;
    setCurrentPace(null);
    setPaceTrend(null);
  }, []);

  useEffect(() => {
    // Reset segment-specific pace variables on parameter changes
    resetSegmentPace();
  }, [selectedKeySignature, selectedMaxNotes, selectedAccidentals, ledgerLines, resetSegmentPace]);

  const calculateAndSavePace = useCallback(() => {
    const startDateTimeVal = startDateTimeRef.current;
    if (!startDateTimeVal) return;

    segmentMeasuresCompletedRef.current += 1;
    const measuresCount = segmentMeasuresCompletedRef.current;
    setSegmentMeasuresCompleted(measuresCount);

    const segmentHits = correctHitsRef.current - segmentStartHitsRef.current;
    const segmentDurationMs = activeDurationMsRef.current - segmentStartDurationMsRef.current;
    const segmentDurationSecs = segmentDurationMs / 1000;

    if (segmentDurationSecs < 1 || segmentHits <= 0) {
      setCurrentPace(null);
      setPaceTrend(null);
      lastMeasurePaceRef.current = null;
      return;
    }

    // Pace = correct notes per minute (NPM) for current segment (live preview)
    const pace = (segmentHits * 60) / segmentDurationSecs;
    setCurrentPace(pace);

    // Calculate trend compared to previous measure's pace
    if (lastMeasurePaceRef.current !== null) {
      const prevFixed = Number(lastMeasurePaceRef.current.toFixed(2));
      const currFixed = Number(pace.toFixed(2));
      if (currFixed > prevFixed) {
        setPaceTrend('up');
      } else if (currFixed < prevFixed) {
        setPaceTrend('down');
      } else {
        setPaceTrend('equal');
      }
    } else {
      setPaceTrend('equal');
    }
    lastMeasurePaceRef.current = pace;

    // In Melody mode, track live pace without overwriting Random Mode's config high scores
    if (practiceModeRef.current === 'melody') {
      return;
    }

    // After 4th measure, and on every subsequent measure (>= 4), check and save/update record
    if (measuresCount >= 4) {
      const currentKey = activeKeySignatureRef.current;
      const currentMaxNotes = activeMaxNotesRef.current;
      const currentAccidentals = activeUseAccidentalsRef.current;
      const currentLedger = activeLedgerLinesRef.current;
      const activeConfigKey = `${currentKey}_${currentMaxNotes}_${currentLedger}_${currentAccidentals ? 'acc' : 'noacc'}`;

      const currentRecord = highScoresRef.current[activeConfigKey] || 0;
      if (pace > currentRecord) {
        const nextHighScores = {
          ...highScoresRef.current,
          [activeConfigKey]: pace,
        };
        highScoresRef.current = nextHighScores;
        setHighScores(nextHighScores);
        localStorage.setItem('piano_pace_high_scores', JSON.stringify(nextHighScores));
        segmentRecordBeatenRef.current = true;
        setSessionBeatenKeys(prev => {
          const next = new Set(prev);
          next.add(activeConfigKey);
          return next;
        });
      }
    }
  }, [selectedKeySignature, selectedMaxNotes, selectedAccidentals, ledgerLines]);

  const saveSessionToHistory = useCallback(() => {
    const startDt = startDateTimeRef.current;
    if (!startDt) return;
    const durationMs = activeDurationMsRef.current;
    if (durationMs < 3000) return; // ignore sessions shorter than 3 seconds
    
    const minutes = Math.floor(durationMs / 60000);
    const seconds = Math.floor((durationMs % 60000) / 1000);
    const formattedDate = startDt.toLocaleString('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const newItem: HistoryItem = {
      id: `${startDt.getTime()}_${Date.now()}`,
      date: formattedDate,
      minutes,
      seconds,
      score: scoreRef.current
    };

    setHistory(prev => {
      const updated = deduplicateHistory([newItem, ...prev]).slice(0, 50);
      localStorage.setItem('piano_practice_history', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const saveSessionToHistoryRef = useRef(saveSessionToHistory);
  useEffect(() => {
    saveSessionToHistoryRef.current = saveSessionToHistory;
  }, [saveSessionToHistory]);

  useEffect(() => {
    if (!isPlaying) return;

    let lastTime = Date.now();

    const handleResetTime = () => {
      lastTime = Date.now();
    };

    document.addEventListener('visibilitychange', handleResetTime);
    window.addEventListener('blur', handleResetTime);
    window.addEventListener('focus', handleResetTime);

    const interval = setInterval(() => {
      const now = Date.now();
      const delta = now - lastTime;
      lastTime = now;

      const isDocumentActive = !document.hidden;
      const isModalOpen = showHistory || showRecordsModal || Boolean(keyChangeAlert) || showPracticeModeLockDialog || Boolean(melodyCompletionSummary) || Boolean(recordsPoolExhaustedSummary);

      if (isDocumentActive && !isModalOpen && delta > 0 && delta <= 1500) {
        const nextVal = activeDurationMsRef.current + delta;
        activeDurationMsRef.current = nextVal;
        const nextMins = Math.floor(nextVal / 60000);
        setElapsedMinutes(prev => (prev === nextMins ? prev : nextMins));
      }
    }, 200);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleResetTime);
      window.removeEventListener('blur', handleResetTime);
      window.removeEventListener('focus', handleResetTime);
    };
  }, [isPlaying, showHistory, showRecordsModal, keyChangeAlert, showPracticeModeLockDialog, melodyCompletionSummary, recordsPoolExhaustedSummary]);

  useEffect(() => {
    localStorage.setItem('piano_note_master_dark_mode', String(isDarkMode));
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  useEffect(() => {
    if (!showHistory) {
      setShowClearConfirm(false);
    } else {
      setActiveDurationMs(activeDurationMsRef.current);
      setHistory(prev => {
        const cleaned = deduplicateHistory(prev);
        if (cleaned.length !== prev.length) {
          localStorage.setItem('piano_practice_history', JSON.stringify(cleaned));
        }
        return cleaned;
      });
    }
  }, [showHistory]);

  const dismissKeyChangeAlert = useCallback(() => {
    setKeyChangeAlert(null);
    keyChangeAlertRef.current = null;
    segmentStartHitsRef.current = correctHitsRef.current;
    segmentStartDurationMsRef.current = activeDurationMsRef.current;
    setCurrentPace(null);
  }, []);

  useEffect(() => {
    if (!keyChangeAlert) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dismissKeyChangeAlert();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [keyChangeAlert, dismissKeyChangeAlert]);

  const notesRef = useRef<Note[]>([]);
  const currentBeatRef = useRef<number>(0);
  const lastPressBeatRef = useRef<number>(0);
  const wrongPitchesInCurrentBeatRef = useRef<{ beat: number; pitches: Set<string> }>({ beat: 0, pitches: new Set() });
  // Tracks timestamps and beat index of hits per pitch to prevent acoustic sound bleed from consecutive identical notes
  const lastHitPitchesRef = useRef<Map<string, { beat: number; time: number }>>(new Map());
  // Tracks strokeId used per sounding pitch to ensure ONE physical strike cannot credit consecutive beats with the same note
  const lastHitStrokeIdByPitchRef = useRef<Map<string, number>>(new Map());
  // Tracks info of the immediately completed beat and when the transition occurred
  const lastCompletedBeatInfoRef = useRef<{ beat: number; pitches: Set<string>; completedAt: number; completionStrokeId: number | null }>({
    beat: -1,
    pitches: new Set(),
    completedAt: 0,
    completionStrokeId: null
  });
  const beatActivatedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    const compactMql = window.matchMedia('(min-width: 768px) and (orientation: landscape), (max-height: 540px) and (orientation: landscape)');
    const shortLandscapeMql = window.matchMedia('(max-height: 540px) and (orientation: landscape)');
    const landscapeMql = window.matchMedia('(orientation: landscape) and (min-width: 560px)');
    const checkViewport = () => {
      setIsCompact(compactMql.matches);
      setIsShortLandscape(shortLandscapeMql.matches);
      setIsLandscape(landscapeMql.matches);
    };
    checkViewport();
    compactMql.addEventListener('change', checkViewport);
    shortLandscapeMql.addEventListener('change', checkViewport);
    landscapeMql.addEventListener('change', checkViewport);
    return () => {
      compactMql.removeEventListener('change', checkViewport);
      shortLandscapeMql.removeEventListener('change', checkViewport);
      landscapeMql.removeEventListener('change', checkViewport);
    };
  }, []);

  const createFinishedSegmentSummary = useCallback((
    finishedKey: string, 
    finishedMaxNotes: number, 
    finishedUseAccidentals: boolean,
    finishedLedgerLinesParam?: number | string
  ) => {
    const ledger = finishedLedgerLinesParam !== undefined ? finishedLedgerLinesParam : activeLedgerLinesRef.current;
    const finishedConfigKey = `${finishedKey}_${finishedMaxNotes}_${ledger}_${finishedUseAccidentals ? 'acc' : 'noacc'}`;
    const hitsInKey = correctHitsRef.current - segmentStartHitsRef.current;
    const durationInKeyMs = activeDurationMsRef.current - segmentStartDurationMsRef.current;
    const durationInKeySecs = durationInKeyMs / 1000;

    let keyPace: number | null = null;
    let isNewRecord = false;
    let wasFirstRecord = false;
    let rankText: string | undefined = undefined;
    let rankImproved = false;

    const initialScore = segmentInitialRecordRef.current > 0
      ? segmentInitialRecordRef.current
      : (startScoresRef.current[finishedConfigKey] !== undefined
          ? startScoresRef.current[finishedConfigKey]
          : (highScoresRef.current[finishedConfigKey] || 0));
    const initialRank = segmentInitialRankRef.current !== null
      ? segmentInitialRankRef.current
      : (startRanksRef.current[finishedConfigKey] !== undefined
          ? startRanksRef.current[finishedConfigKey]
          : (initialScore > 0 ? getRankForConfig(highScoresRef.current, finishedConfigKey) : null));
    const previousRecordPace = initialScore > 0 ? initialScore : null;

    if (durationInKeySecs >= 1 && hitsInKey > 0) {
      keyPace = (hitsInKey * 60) / durationInKeySecs;
      const currentScores = highScoresRef.current;

      if (initialScore <= 0 || keyPace > initialScore) {
        isNewRecord = true;
        wasFirstRecord = initialScore <= 0;
        const nextHighScores = { ...currentScores, [finishedConfigKey]: keyPace };
        highScoresRef.current = nextHighScores;
        setHighScores(nextHighScores);
        localStorage.setItem('piano_pace_high_scores', JSON.stringify(nextHighScores));
        setSessionBeatenKeys(prev => new Set(prev).add(finishedConfigKey));

        const newRank = getRankForConfig(nextHighScores, finishedConfigKey);

        if (initialRank !== null && newRank !== null) {
          if (initialRank !== newRank) {
            rankText = `#${initialRank} -> #${newRank}`;
            rankImproved = newRank < initialRank;
          } else {
            rankText = `#${newRank}`;
            rankImproved = false;
          }
        } else if (initialRank === null && newRank !== null) {
          rankText = `brak -> #${newRank}`;
          rankImproved = true;
        } else if (newRank !== null) {
          rankText = `#${newRank}`;
        }

        startScoresRef.current[finishedConfigKey] = keyPace;
        startRanksRef.current[finishedConfigKey] = newRank;
      } else {
        isNewRecord = false;
        rankText = initialRank !== null ? `#${initialRank}` : 'brak';
      }
    } else {
      if (initialRank !== null) {
        rankText = `#${initialRank}`;
      }
    }

    const missingPace = (!isNewRecord && keyPace !== null && previousRecordPace !== null && previousRecordPace > keyPace)
      ? Number((previousRecordPace - keyPace).toFixed(2))
      : null;

    const accLabel = finishedUseAccidentals ? 'ze znakami' : 'bez znaków';
    return {
      prevKeyName: `${finishedKey} (N${finishedMaxNotes}, ${accLabel})`,
      prevKeyPace: keyPace,
      isNewRecord,
      wasFirstRecord,
      previousRecordPace,
      missingPace,
      rankText,
      rankImproved
    };
  }, [ledgerLines]);

  const handleKeySignatureChange = useCallback((val: keyof typeof KEY_SIGNATURES | 'Random') => {
    if (isPracticeFromRecordsActiveRef.current) {
      setShowPracticeModeLockDialog(true);
      return;
    }
    setSelectedKeySignature(val);
    const wasPlaying = isPlayingRef.current;
    const finishedKey = activeKeySignatureRef.current;
    const finishedMaxNotes = activeMaxNotesRef.current;
    const finishedAccidentals = activeUseAccidentalsRef.current;
    const hitsInKey = correctHitsRef.current - segmentStartHitsRef.current;
    const durationInKeyMs = activeDurationMsRef.current - segmentStartDurationMsRef.current;

    let summary: ReturnType<typeof createFinishedSegmentSummary> | null = null;
    if (wasPlaying && hitsInKey > 0 && durationInKeyMs >= 1000) {
      summary = createFinishedSegmentSummary(finishedKey, finishedMaxNotes, finishedAccidentals);
    }

    const accidentalsToUse = selectedAccidentals === 'Random' ? activeUseAccidentalsRef.current : selectedAccidentals;

    if (val === 'Random') {
      measuresPlayedRef.current = 0;
      const keys = Object.keys(KEY_SIGNATURES) as Array<keyof typeof KEY_SIGNATURES>;
      const randomKey = keys[Math.floor(Math.random() * keys.length)];
      activeKeySignatureRef.current = randomKey;
      setActiveKeySignature(randomKey);
      segmentStartHitsRef.current = correctHitsRef.current;
      segmentStartDurationMsRef.current = activeDurationMsRef.current;
      segmentMeasuresCompletedRef.current = 0;
      setSegmentMeasuresCompleted(0);
      lastMeasurePaceRef.current = null;
      setCurrentPace(null);
      setPaceTrend(null);

      const nextConfigKey = `${randomKey}_${finishedMaxNotes}_${ledgerLines}_${accidentalsToUse ? 'acc' : 'noacc'}`;
      const nextScore = highScoresRef.current[nextConfigKey] || 0;
      const rankVal = getRankForConfig(highScoresRef.current, nextConfigKey);
      segmentInitialRecordRef.current = nextScore;
      segmentInitialRankRef.current = rankVal;
      startRanksRef.current[nextConfigKey] = rankVal;
      startScoresRef.current[nextConfigKey] = nextScore;
      setStartRanks(prev => ({ ...prev, [nextConfigKey]: rankVal }));

      if (wasPlaying) {
        setKeyChangeAlert({
          id: Date.now(),
          keyName: `Losowa tonacja: ${randomKey}`,
          prevKeyName: summary?.prevKeyName,
          prevKeyPace: summary?.prevKeyPace,
          isNewRecord: summary?.isNewRecord,
          wasFirstRecord: summary?.wasFirstRecord,
          previousRecordPace: summary?.previousRecordPace,
          missingPace: summary?.missingPace,
          rankText: summary?.rankText,
          rankImproved: summary?.rankImproved,
        });
      }
    } else {
      activeKeySignatureRef.current = val;
      setActiveKeySignature(val);
      segmentStartHitsRef.current = correctHitsRef.current;
      segmentStartDurationMsRef.current = activeDurationMsRef.current;
      segmentMeasuresCompletedRef.current = 0;
      setSegmentMeasuresCompleted(0);
      lastMeasurePaceRef.current = null;
      setCurrentPace(null);
      setPaceTrend(null);

      const nextConfigKey = `${val}_${finishedMaxNotes}_${ledgerLines}_${accidentalsToUse ? 'acc' : 'noacc'}`;
      const nextScore = highScoresRef.current[nextConfigKey] || 0;
      const rankVal = getRankForConfig(highScoresRef.current, nextConfigKey);
      segmentInitialRecordRef.current = nextScore;
      segmentInitialRankRef.current = rankVal;
      startRanksRef.current[nextConfigKey] = rankVal;
      startScoresRef.current[nextConfigKey] = nextScore;
      setStartRanks(prev => ({ ...prev, [nextConfigKey]: rankVal }));

      if (wasPlaying) {
        setKeyChangeAlert({
          id: Date.now(),
          keyName: val,
          prevKeyName: summary?.prevKeyName,
          prevKeyPace: summary?.prevKeyPace,
          isNewRecord: summary?.isNewRecord,
          wasFirstRecord: summary?.wasFirstRecord,
          previousRecordPace: summary?.previousRecordPace,
          missingPace: summary?.missingPace,
          rankText: summary?.rankText,
          rankImproved: summary?.rankImproved,
        });
      }
    }
  }, [createFinishedSegmentSummary, ledgerLines, selectedAccidentals]);

  const handleMaxNotesChange = useCallback((val: number | 'Random') => {
    if (isPracticeFromRecordsActiveRef.current) {
      setShowPracticeModeLockDialog(true);
      return;
    }
    setSelectedMaxNotes(val);
    const wasPlaying = isPlayingRef.current;
    const finishedKey = activeKeySignatureRef.current;
    const finishedMaxNotes = activeMaxNotesRef.current;
    const finishedAccidentals = activeUseAccidentalsRef.current;
    const hitsInKey = correctHitsRef.current - segmentStartHitsRef.current;
    const durationInKeyMs = activeDurationMsRef.current - segmentStartDurationMsRef.current;

    let summary: ReturnType<typeof createFinishedSegmentSummary> | null = null;
    if (wasPlaying && hitsInKey > 0 && durationInKeyMs >= 1000) {
      summary = createFinishedSegmentSummary(finishedKey, finishedMaxNotes, finishedAccidentals);
    }

    const accidentalsToUse = selectedAccidentals === 'Random' ? activeUseAccidentalsRef.current : selectedAccidentals;

    if (val === 'Random') {
      measuresPlayedRef.current = 0;
      const possible = [1, 2, 3, 4, 5];
      const randomNotes = possible[Math.floor(Math.random() * possible.length)];
      activeMaxNotesRef.current = randomNotes;
      setActiveMaxNotes(randomNotes);
      segmentStartHitsRef.current = correctHitsRef.current;
      segmentStartDurationMsRef.current = activeDurationMsRef.current;
      segmentMeasuresCompletedRef.current = 0;
      setSegmentMeasuresCompleted(0);
      lastMeasurePaceRef.current = null;
      setCurrentPace(null);
      setPaceTrend(null);

      const nextConfigKey = `${finishedKey}_${randomNotes}_${ledgerLines}_${accidentalsToUse ? 'acc' : 'noacc'}`;
      const nextScore = highScoresRef.current[nextConfigKey] || 0;
      const rankVal = getRankForConfig(highScoresRef.current, nextConfigKey);
      segmentInitialRecordRef.current = nextScore;
      segmentInitialRankRef.current = rankVal;
      startRanksRef.current[nextConfigKey] = rankVal;
      startScoresRef.current[nextConfigKey] = nextScore;
      setStartRanks(prev => ({ ...prev, [nextConfigKey]: rankVal }));

      if (wasPlaying) {
        setKeyChangeAlert({
          id: Date.now(),
          keyName: selectedKeySignature === 'Random' ? `Losowa: ${activeKeySignatureRef.current}` : activeKeySignatureRef.current,
          maxNotesText: `Maks. nut: ${randomNotes} (Losowo)`,
          prevKeyName: summary?.prevKeyName,
          prevKeyPace: summary?.prevKeyPace,
          isNewRecord: summary?.isNewRecord,
          wasFirstRecord: summary?.wasFirstRecord,
          previousRecordPace: summary?.previousRecordPace,
          missingPace: summary?.missingPace,
          rankText: summary?.rankText,
          rankImproved: summary?.rankImproved,
        });
      }
    } else {
      activeMaxNotesRef.current = val;
      setActiveMaxNotes(val);
      segmentStartHitsRef.current = correctHitsRef.current;
      segmentStartDurationMsRef.current = activeDurationMsRef.current;
      segmentMeasuresCompletedRef.current = 0;
      setSegmentMeasuresCompleted(0);
      lastMeasurePaceRef.current = null;
      setCurrentPace(null);
      setPaceTrend(null);

      const nextConfigKey = `${finishedKey}_${val}_${ledgerLines}_${accidentalsToUse ? 'acc' : 'noacc'}`;
      const nextScore = highScoresRef.current[nextConfigKey] || 0;
      const rankVal = getRankForConfig(highScoresRef.current, nextConfigKey);
      segmentInitialRecordRef.current = nextScore;
      segmentInitialRankRef.current = rankVal;
      startRanksRef.current[nextConfigKey] = rankVal;
      startScoresRef.current[nextConfigKey] = nextScore;
      setStartRanks(prev => ({ ...prev, [nextConfigKey]: rankVal }));

      if (wasPlaying) {
        setKeyChangeAlert({
          id: Date.now(),
          keyName: selectedKeySignature === 'Random' ? `Losowa: ${activeKeySignatureRef.current}` : activeKeySignatureRef.current,
          maxNotesText: `Maks. nut: ${val}`,
          prevKeyName: summary?.prevKeyName,
          prevKeyPace: summary?.prevKeyPace,
          isNewRecord: summary?.isNewRecord,
          wasFirstRecord: summary?.wasFirstRecord,
          previousRecordPace: summary?.previousRecordPace,
          missingPace: summary?.missingPace,
          rankText: summary?.rankText,
          rankImproved: summary?.rankImproved,
        });
      }
    }
  }, [createFinishedSegmentSummary, selectedKeySignature, ledgerLines, selectedAccidentals]);

  const handleAccidentalsChange = useCallback((val: boolean | 'Random') => {
    if (isPracticeFromRecordsActiveRef.current) {
      setShowPracticeModeLockDialog(true);
      return;
    }
    setSelectedAccidentals(val);
    const wasPlaying = isPlayingRef.current;
    const finishedKey = activeKeySignatureRef.current;
    const finishedMaxNotes = activeMaxNotesRef.current;
    const finishedAccidentals = activeUseAccidentalsRef.current;
    const hitsInKey = correctHitsRef.current - segmentStartHitsRef.current;
    const durationInKeyMs = activeDurationMsRef.current - segmentStartDurationMsRef.current;

    let summary: ReturnType<typeof createFinishedSegmentSummary> | null = null;
    if (wasPlaying && hitsInKey > 0 && durationInKeyMs >= 1000) {
      summary = createFinishedSegmentSummary(finishedKey, finishedMaxNotes, finishedAccidentals);
    }

    if (val === 'Random') {
      measuresPlayedRef.current = 0;
      const randomAcc = Math.random() < 0.5;
      activeUseAccidentalsRef.current = randomAcc;
      setActiveUseAccidentals(randomAcc);
      segmentStartHitsRef.current = correctHitsRef.current;
      segmentStartDurationMsRef.current = activeDurationMsRef.current;
      segmentMeasuresCompletedRef.current = 0;
      setSegmentMeasuresCompleted(0);
      lastMeasurePaceRef.current = null;
      setCurrentPace(null);
      setPaceTrend(null);

      const nextConfigKey = `${finishedKey}_${finishedMaxNotes}_${ledgerLines}_${randomAcc ? 'acc' : 'noacc'}`;
      const nextScore = highScoresRef.current[nextConfigKey] || 0;
      const rankVal = getRankForConfig(highScoresRef.current, nextConfigKey);
      segmentInitialRecordRef.current = nextScore;
      segmentInitialRankRef.current = rankVal;
      startRanksRef.current[nextConfigKey] = rankVal;
      startScoresRef.current[nextConfigKey] = nextScore;
      setStartRanks(prev => ({ ...prev, [nextConfigKey]: rankVal }));

      if (wasPlaying) {
        setKeyChangeAlert({
          id: Date.now(),
          keyName: selectedKeySignature === 'Random' ? `Losowa: ${activeKeySignatureRef.current}` : activeKeySignatureRef.current,
          maxNotesText: selectedMaxNotes === 'Random' ? `Maks. nut: ${activeMaxNotesRef.current}` : undefined,
          accidentalsText: `Znaki: ${randomAcc ? 'WŁ' : 'WYŁ'} (Losowo)`,
          prevKeyName: summary?.prevKeyName,
          prevKeyPace: summary?.prevKeyPace,
          isNewRecord: summary?.isNewRecord,
          wasFirstRecord: summary?.wasFirstRecord,
          previousRecordPace: summary?.previousRecordPace,
          missingPace: summary?.missingPace,
          rankText: summary?.rankText,
          rankImproved: summary?.rankImproved,
        });
      }
    } else {
      activeUseAccidentalsRef.current = val;
      setActiveUseAccidentals(val);
      segmentStartHitsRef.current = correctHitsRef.current;
      segmentStartDurationMsRef.current = activeDurationMsRef.current;
      segmentMeasuresCompletedRef.current = 0;
      setSegmentMeasuresCompleted(0);
      lastMeasurePaceRef.current = null;
      setCurrentPace(null);
      setPaceTrend(null);

      const nextConfigKey = `${finishedKey}_${finishedMaxNotes}_${ledgerLines}_${val ? 'acc' : 'noacc'}`;
      const nextScore = highScoresRef.current[nextConfigKey] || 0;
      const rankVal = getRankForConfig(highScoresRef.current, nextConfigKey);
      segmentInitialRecordRef.current = nextScore;
      segmentInitialRankRef.current = rankVal;
      startRanksRef.current[nextConfigKey] = rankVal;
      startScoresRef.current[nextConfigKey] = nextScore;
      setStartRanks(prev => ({ ...prev, [nextConfigKey]: rankVal }));

      if (wasPlaying) {
        setKeyChangeAlert({
          id: Date.now(),
          keyName: selectedKeySignature === 'Random' ? `Losowa: ${activeKeySignatureRef.current}` : activeKeySignatureRef.current,
          maxNotesText: selectedMaxNotes === 'Random' ? `Maks. nut: ${activeMaxNotesRef.current}` : undefined,
          accidentalsText: `Znaki: ${val ? 'WŁ' : 'WYŁ'}`,
          prevKeyName: summary?.prevKeyName,
          prevKeyPace: summary?.prevKeyPace,
          isNewRecord: summary?.isNewRecord,
          wasFirstRecord: summary?.wasFirstRecord,
          previousRecordPace: summary?.previousRecordPace,
          missingPace: summary?.missingPace,
          rankText: summary?.rankText,
          rankImproved: summary?.rankImproved,
        });
      }
    }
  }, [createFinishedSegmentSummary, selectedKeySignature, selectedMaxNotes, ledgerLines]);

  const handleLedgerLinesChange = useCallback((val: number | string) => {
    if (isPracticeFromRecordsActiveRef.current) {
      setShowPracticeModeLockDialog(true);
      return;
    }
    const wasPlaying = isPlayingRef.current;
    if (wasPlaying) {
      calculateAndSavePace();
    }
    setLedgerLines(val);
    activeLedgerLinesRef.current = val;

    if (wasPlaying) {
      segmentStartHitsRef.current = correctHitsRef.current;
      segmentStartDurationMsRef.current = activeDurationMsRef.current;
      segmentMeasuresCompletedRef.current = 0;
      setSegmentMeasuresCompleted(0);
      lastMeasurePaceRef.current = null;
      setCurrentPace(null);
      setPaceTrend(null);

      const nextConfigKey = `${activeKeySignatureRef.current}_${activeMaxNotesRef.current}_${val}_${activeUseAccidentalsRef.current ? 'acc' : 'noacc'}`;
      const nextScore = highScoresRef.current[nextConfigKey] || 0;
      const rankVal = getRankForConfig(highScoresRef.current, nextConfigKey);
      segmentInitialRecordRef.current = nextScore;
      segmentInitialRankRef.current = rankVal;
      startRanksRef.current[nextConfigKey] = rankVal;
      startScoresRef.current[nextConfigKey] = nextScore;
      setStartRanks(prev => ({ ...prev, [nextConfigKey]: rankVal }));
    }
  }, [calculateAndSavePace]);

  const handleApplyRecordConfig = useCallback((keyToApply: string) => {
    const parsed = parseConfigKey(keyToApply);
    if (!parsed) return;

    setIsPracticeFromRecordsActive(false);
    isPracticeFromRecordsActiveRef.current = false;

    if (parsed.keySignature === 'Random' || parsed.keySignature === 'Losowo') {
      handleKeySignatureChange('Random');
    } else if (KEY_SIGNATURES[parsed.keySignature as keyof typeof KEY_SIGNATURES]) {
      handleKeySignatureChange(parsed.keySignature as keyof typeof KEY_SIGNATURES);
    }

    handleMaxNotesChange(parsed.rawNotes);
    handleLedgerLinesChange(parsed.ledgerKey);
    handleAccidentalsChange(parsed.rawAccidentals === 1);

    setShowRecordsModal(false);
  }, [handleKeySignatureChange, handleMaxNotesChange, handleLedgerLinesChange, handleAccidentalsChange]);

  const generateMeasure = useCallback((overrideMelodyMeasureIdx?: number) => {
    if (practiceModeRef.current === 'melody' && activeMelodyRef.current) {
      const melody = activeMelodyRef.current;
      const idx = overrideMelodyMeasureIdx !== undefined ? overrideMelodyMeasureIdx : melodyMeasureIndexRef.current;
      const safeIdx = Math.max(0, Math.min(idx, melody.measures.length - 1));
      const targetKey: MelodyKeySignature = getMelodyTargetKey(
        melody,
        melodyKeyOverridesRef.current,
        globalMelodyKeyRef.current
      );

      melodyMeasureIndexRef.current = safeIdx;
      setMelodyMeasureIndex(safeIdx);

      activeKeySignatureRef.current = targetKey;
      setActiveKeySignature(targetKey);
      activeMaxNotesRef.current = melody.maxNotesPerBeat;
      setActiveMaxNotes(melody.maxNotesPerBeat);
      const effectiveAcc = getMelodyEffectiveUsesAccidentals(melody, targetKey);
      activeUseAccidentalsRef.current = effectiveAcc;
      setActiveUseAccidentals(effectiveAcc);

      const compiled = compileMelodyMeasureWithRests(melody, safeIdx, targetKey);
      notesRef.current = compiled.notes;
      currentBeatRef.current = 0;
      setNotes(compiled.notes);
      setMeasureRests(compiled.rests);
      setMeasureHasExplicitRests(compiled.hasExplicitRests);
      setCurrentBeat(0);
      setMeasureId(id => id + 1);
      setActivePianoNotes(new Map());
      lastPressBeatRef.current = 0;
      beatActivatedAtRef.current = Date.now();
      return;
    }

    let currentKey = activeKeySignatureRef.current;
    let currentMaxNotes = activeMaxNotesRef.current;
    let currentAccidentals = activeUseAccidentalsRef.current;
    let currentLedger = activeLedgerLinesRef.current;

    const isCustomPool = isPracticeFromRecordsActiveRef.current && selectedRecordKeysForTrainingRef.current.length > 0;
    const isRandomKey = selectedKeySignature === 'Random';
    const isRandomNotes = selectedMaxNotes === 'Random';
    const isRandomAccidentals = selectedAccidentals === 'Random';
    const rotationInterval = rotationIntervalMeasuresRef.current;

    if (isCustomPool) {
      const isNewRun = measuresPlayedRef.current === 0;
      const needsChange = !isNewRun && (segmentMeasuresCompletedRef.current >= rotationInterval);
      const currentConfigKey = `${currentKey}_${currentMaxNotes}_${currentLedger}_${currentAccidentals ? 'acc' : 'noacc'}`;

      let activePoolSource = selectedRecordKeysForTrainingRef.current;
      let currentPool = activePoolSource.filter(k => (highScoresRef.current[k] || 0) > 0);
      let effectivePool = currentPool.length > 0 ? currentPool : activePoolSource;
      const isAlreadyInPool = effectivePool.includes(currentConfigKey);

      if (needsChange || (isNewRun && !isAlreadyInPool)) {
        let finishedSummary: ReturnType<typeof createFinishedSegmentSummary> | null = null;
        let wasRecordBeaten = false;

        if (needsChange) {
          finishedSummary = createFinishedSegmentSummary(currentKey, currentMaxNotes, currentAccidentals, currentLedger);
          wasRecordBeaten = finishedSummary.isNewRecord || segmentRecordBeatenRef.current;
          segmentRecordBeatenRef.current = false;

          if (wasRecordBeaten) {
            activePoolSource = activePoolSource.filter(k => k !== currentConfigKey);
            selectedRecordKeysForTrainingRef.current = activePoolSource;
            setSelectedRecordKeysForTraining(activePoolSource);
            currentPool = activePoolSource.filter(k => (highScoresRef.current[k] || 0) > 0);
            effectivePool = currentPool;

            if (effectivePool.length === 0) {
              setIsPracticeFromRecordsActive(false);
              isPracticeFromRecordsActiveRef.current = false;
              saveSessionToHistoryRef.current();
              setIsPlaying(false);
              isPlayingRef.current = false;
              setStartTime(null);
              setStartDateTime(null);
              setElapsedMinutes(0);
              setActiveDurationMs(0);
              activeDurationMsRef.current = 0;
              measuresPlayedRef.current = 0;
              segmentMeasuresCompletedRef.current = 0;
              setSegmentMeasuresCompleted(0);
              lastMeasurePaceRef.current = null;
              setCurrentPace(null);
              setPaceTrend(null);
              notesRef.current = [];
              setNotes([]);
              setCurrentBeat(0);
              currentBeatRef.current = 0;
              setActivePianoNotes(new Map());

              const beatenCount = Math.max(1, trainingInitialPoolCountRef.current);
              trainingInitialPoolCountRef.current = 0;
              setRecordsPoolExhaustedSummary({
                id: Date.now(),
                lastKeyName: finishedSummary.prevKeyName,
                lastPace: finishedSummary.prevKeyPace,
                previousRecordPace: finishedSummary.previousRecordPace,
                totalBeatenCount: beatenCount,
              });
              return;
            }
          }
        }

        let nextConfigKeyToApply: string;
        if (effectivePool.length > 1) {
          const differentPool = effectivePool.filter(k => k !== currentConfigKey);
          const candidates = differentPool.length > 0 ? differentPool : effectivePool;
          nextConfigKeyToApply = candidates[Math.floor(Math.random() * candidates.length)];
        } else {
          nextConfigKeyToApply = effectivePool[0];
        }

        const parsed = parseConfigKey(nextConfigKeyToApply);
        const nextKey = (parsed.keySignature as keyof typeof KEY_SIGNATURES) || currentKey;
        const nextMaxNotes = parsed.rawNotes || currentMaxNotes;
        const nextAccidentals = parsed.rawAccidentals === 1;
        const nextLedger = parsed.ledgerKey !== undefined ? parsed.ledgerKey : currentLedger;

        if (needsChange && finishedSummary) {
          setKeyChangeAlert({
            id: Date.now(),
            keyName: nextKey,
            maxNotesText: `Maks. nut: ${nextMaxNotes}`,
            accidentalsText: `Znaki: ${nextAccidentals ? 'WŁ' : 'WYŁ'}`,
            prevKeyName: finishedSummary.prevKeyName,
            prevKeyPace: finishedSummary.prevKeyPace,
            isNewRecord: finishedSummary.isNewRecord,
            wasFirstRecord: finishedSummary.wasFirstRecord,
            previousRecordPace: finishedSummary.previousRecordPace,
            missingPace: finishedSummary.missingPace,
            rankText: finishedSummary.rankText,
            rankImproved: finishedSummary.rankImproved,
            droppedFromPool: wasRecordBeaten,
            remainingPoolCount: effectivePool.length,
          });
        }

        currentKey = nextKey;
        activeKeySignatureRef.current = nextKey;
        setActiveKeySignature(nextKey);
        setSelectedKeySignature(nextKey);

        currentMaxNotes = nextMaxNotes;
        activeMaxNotesRef.current = nextMaxNotes;
        setActiveMaxNotes(nextMaxNotes);
        setSelectedMaxNotes(nextMaxNotes);

        currentAccidentals = nextAccidentals;
        activeUseAccidentalsRef.current = nextAccidentals;
        setActiveUseAccidentals(nextAccidentals);
        setSelectedAccidentals(nextAccidentals);

        currentLedger = nextLedger;
        activeLedgerLinesRef.current = nextLedger;
        setLedgerLines(nextLedger);

        const nextConfigKey = `${nextKey}_${nextMaxNotes}_${nextLedger}_${nextAccidentals ? 'acc' : 'noacc'}`;
        const currentScores = highScoresRef.current;
        const nextScore = currentScores[nextConfigKey] || 0;
        const rankVal = getRankForConfig(currentScores, nextConfigKey);
        segmentInitialRecordRef.current = nextScore;
        segmentInitialRankRef.current = rankVal;
        startRanksRef.current[nextConfigKey] = rankVal;
        startScoresRef.current[nextConfigKey] = nextScore;
        setStartRanks(prev => ({ ...prev, [nextConfigKey]: rankVal }));

        segmentStartHitsRef.current = correctHitsRef.current;
        segmentStartDurationMsRef.current = activeDurationMsRef.current;
        segmentMeasuresCompletedRef.current = 0;
        setSegmentMeasuresCompleted(0);
        lastMeasurePaceRef.current = null;
        setCurrentPace(null);
        setPaceTrend(null);
        segmentRecordBeatenRef.current = false;
      }
    } else if (isRandomKey || isRandomNotes || isRandomAccidentals) {
      const isNewRun = measuresPlayedRef.current === 0;
      const needsChange = !isNewRun && (segmentMeasuresCompletedRef.current >= rotationInterval);
      
      if (isNewRun || needsChange) {
        let nextKey = currentKey;
        let nextMaxNotes = currentMaxNotes;
        let nextAccidentals = currentAccidentals;

        if (isRandomKey) {
          const keys = Object.keys(KEY_SIGNATURES) as Array<keyof typeof KEY_SIGNATURES>;
          const availableKeys = keys.filter(k => k !== currentKey);
          nextKey = availableKeys[Math.floor(Math.random() * availableKeys.length)];
        }

        if (isRandomNotes) {
          const possible = [1, 2, 3, 4, 5];
          const availableNotes = possible.filter(n => n !== currentMaxNotes);
          nextMaxNotes = availableNotes[Math.floor(Math.random() * availableNotes.length)];
        }

        if (isRandomAccidentals) {
          nextAccidentals = isNewRun ? (Math.random() < 0.5) : !currentAccidentals;
        }
        
        if (needsChange) {
          const finishedKey = currentKey;
          const finishedMaxNotes = currentMaxNotes;
          const finishedAccidentals = currentAccidentals;
          const finishedLedger = activeLedgerLinesRef.current;
          const summary = createFinishedSegmentSummary(finishedKey, finishedMaxNotes, finishedAccidentals, finishedLedger);

          setKeyChangeAlert({
            id: Date.now(),
            keyName: nextKey,
            maxNotesText: isRandomNotes ? `Maks. nut: ${nextMaxNotes}` : undefined,
            accidentalsText: isRandomAccidentals ? `Znaki: ${nextAccidentals ? 'WŁ' : 'WYŁ'}` : undefined,
            prevKeyName: summary.prevKeyName,
            prevKeyPace: summary.prevKeyPace,
            isNewRecord: summary.isNewRecord,
            wasFirstRecord: summary.wasFirstRecord,
            previousRecordPace: summary.previousRecordPace,
            missingPace: summary.missingPace,
            rankText: summary.rankText,
            rankImproved: summary.rankImproved,
          });
        }

        currentKey = nextKey;
        activeKeySignatureRef.current = nextKey;
        setActiveKeySignature(nextKey);

        currentMaxNotes = nextMaxNotes;
        activeMaxNotesRef.current = nextMaxNotes;
        setActiveMaxNotes(nextMaxNotes);

        currentAccidentals = nextAccidentals;
        activeUseAccidentalsRef.current = nextAccidentals;
        setActiveUseAccidentals(nextAccidentals);

        const nextConfigKey = `${nextKey}_${nextMaxNotes}_${currentLedger}_${nextAccidentals ? 'acc' : 'noacc'}`;
        const currentScores = highScoresRef.current;
        const nextScore = currentScores[nextConfigKey] || 0;
        const rankVal = getRankForConfig(currentScores, nextConfigKey);
        segmentInitialRecordRef.current = nextScore;
        segmentInitialRankRef.current = rankVal;
        startRanksRef.current[nextConfigKey] = rankVal;
        startScoresRef.current[nextConfigKey] = nextScore;
        setStartRanks(prev => ({ ...prev, [nextConfigKey]: rankVal }));

        segmentStartHitsRef.current = correctHitsRef.current;
        segmentStartDurationMsRef.current = activeDurationMsRef.current;
        segmentMeasuresCompletedRef.current = 0;
        setSegmentMeasuresCompleted(0);
        lastMeasurePaceRef.current = null;
        setCurrentPace(null);
        setPaceTrend(null);
      }
    }
    
    measuresPlayedRef.current += 1;

    const newNotes: Note[] = [];
    const beatXs = [300, 500, 700, 900];
    const measureAccidentals = new Map<string, string>(); // displayPitch -> 'sharp' | 'flat' | 'natural'
    const useAccidentalsForNotes = activeUseAccidentalsRef.current;
    const ledgerOpt = getLedgerOption(currentLedger);
    const isKeyboardRange = String(currentLedger).startsWith('kb');
    const isLowestC2 = ledgerOpt.minBass === 'C2' || isKeyboardRange;
    const isHighestC7 = ledgerOpt.maxTreble === 'C7' || isKeyboardRange;

    for (let beatIndex = 0; beatIndex < 4; beatIndex++) {
      const count = Math.floor(Math.random() * activeMaxNotesRef.current) + 1;
      const xPos = beatXs[beatIndex];
      const usedNotesInBeat: { pitch: string, isTreble: boolean, abs: number }[] = [];
      const noteNames = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

      for (let i = 0; i < count; i++) {
        let isTreble = Math.random() > 0.5;
        if (count === 5) {
          const trebleCount = usedNotesInBeat.filter(n => n.isTreble).length;
          const bassCount = usedNotesInBeat.filter(n => !n.isTreble).length;
          if (trebleCount === 4) {
            isTreble = false;
          } else if (bassCount === 4) {
            isTreble = true;
          }
        }
        const pool = isTreble ? getNotePool('treble', currentLedger, currentKey) : getNotePool('bass', currentLedger, currentKey);
        
        let basePitch: string = pool[0];
        let attempts = 0;

        const checkValid = (p: string) => {
          if (!pool.includes(p)) return false;
          if (usedNotesInBeat.some(n => n.pitch === p)) return false;
          const pNote = p.slice(0, -1);
          const pOctave = parseInt(p.slice(-1));
          const pAbs = pOctave * 7 + noteNames.indexOf(pNote);
          
          let minAbsForClef = pAbs;
          let maxAbsForClef = pAbs;

          for (const usedN of usedNotesInBeat) {
            // Avoid seconds universally (so we don't have overlapping notes)
            if (Math.abs(pAbs - usedN.abs) === 1) return false;

            if (usedN.isTreble === isTreble) {
              minAbsForClef = Math.min(minAbsForClef, usedN.abs);
              maxAbsForClef = Math.max(maxAbsForClef, usedN.abs);
            } else {
              // Avoid situation where bass notes are higher or equal to treble notes (and vice-versa)
              if (isTreble && pAbs <= usedN.abs) return false;
              if (!isTreble && pAbs >= usedN.abs) return false;
            }
          }
          
          // Constrain notes on the same clef to be within one octave (max interval of 7 diatonic steps)
          if (maxAbsForClef - minAbsForClef > 7) return false;

          return true;
        };

        // If a previously generated note in this measure got an accidental, increase the probability of repeating it
        const recurringNotesWithAccidentals = useAccidentalsForNotes ? newNotes.filter(
          n => n.clef === (isTreble ? 'treble' : 'bass') && n.accidental !== null && n.accidental !== undefined
        ) : [];
        let chosenFromRecurring = false;
        
        // 60% chance to repeat a note with an accidental from previously generated beats in this measure
        if (recurringNotesWithAccidentals.length > 0 && Math.random() < 0.6) {
          const candidatePitches = Array.from(new Set(recurringNotesWithAccidentals.map(n => n.displayPitch)));
          const validCandidates = candidatePitches.filter(p => pool.includes(p) && checkValid(p));
          if (validCandidates.length > 0) {
            basePitch = validCandidates[Math.floor(Math.random() * validCandidates.length)];
            chosenFromRecurring = true;
          }
        }

        if (!chosenFromRecurring) {
          do {
            basePitch = pool[Math.floor(Math.random() * pool.length)];
            attempts++;
          } while (!checkValid(basePitch) && attempts < 50);
        }

        const pNoteInit = basePitch.slice(0, -1);
        const pOctaveInit = parseInt(basePitch.slice(-1));
        const pAbsInit = pOctaveInit * 7 + noteNames.indexOf(pNoteInit);
        usedNotesInBeat.push({ pitch: basePitch, isTreble, abs: pAbsInit });
        
        const noteName = basePitch.slice(0, -1);
        const octave = parseInt(basePitch.slice(-1));
        const sig = KEY_SIGNATURES[currentKey];
        
        let accidental: '♯' | '♭' | '♮' | null = null;
        let displayPitch = basePitch;
        let finalActualPitch = basePitch;

        const getShiftedPitch = (note: string, oct: number, shift: 'sharp' | 'flat'): string => {
          const scale = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
          let index = scale.indexOf(note);
          if (shift === 'sharp') {
            index++;
          } else {
            index--;
          }
          let finalOct = oct;
          if (index > 11) { index = 0; finalOct++; }
          if (index < 0) { index = 11; finalOct--; }
          return `${scale[index]}${finalOct}`;
        };

        const isSharpInSig = sig.sharps.includes(noteName);
        const isFlatInSig = sig.flats.includes(noteName);
        const sigState = isSharpInSig ? 'sharp' : (isFlatInSig ? 'flat' : 'natural');
        
        let targetMod = sigState;

        const clefKey = isTreble ? 'treble' : 'bass';
        const accidentalKey = `${clefKey}_${basePitch}`;

        const hasMeasureAccidental = measureAccidentals.has(accidentalKey);
        const existingMeasureMod = measureAccidentals.get(accidentalKey);

        if (useAccidentalsForNotes) {
          if (hasMeasureAccidental && existingMeasureMod && Math.random() < 0.90) {
            // Keep the existing modification 90% of the time, so cancellations/changes are rare
            targetMod = existingMeasureMod;
          } else {
            if (currentKey !== 'C Major' && sigState !== 'natural' && Math.random() > 0.8) {
              if (isAccidentalAllowed(noteName, 'natural', currentKey)) {
                targetMod = 'natural';
              }
            } else if (Math.random() > 0.7) {
              const canHaveSharp = ['C', 'D', 'F', 'G', 'A'].includes(noteName);
              const canHaveFlat = ['D', 'E', 'G', 'A', 'B'].includes(noteName);
              
              const validOptions: ('sharp' | 'flat' | 'natural')[] = [];
              if (canHaveSharp && isAccidentalAllowed(noteName, 'sharp', currentKey)) {
                // Dla klawisza C7 w trybie keyboardu znak podwyższający nie może wystąpić (dałby C#7 powyżej C7)
                if (!(basePitch === 'C7' && (isHighestC7 || isKeyboardRange))) {
                  validOptions.push('sharp');
                }
              }
              if (canHaveFlat && isAccidentalAllowed(noteName, 'flat', currentKey)) {
                // Dla klawisza C2 w trybie keyboardu znak obniżający nie może wystąpić (dałby C♭2/B1 poniżej C2)
                if (!(basePitch === 'C2' && (isLowestC2 || isKeyboardRange))) {
                  validOptions.push('flat');
                }
              }
              if (isAccidentalAllowed(noteName, 'natural', currentKey)) {
                validOptions.push('natural');
              }

              if (validOptions.length > 0) {
                targetMod = validOptions[Math.floor(Math.random() * validOptions.length)];
              } else {
                targetMod = sigState;
              }
            }
          }
        }

        // Zabezpieczenie przed przekroczeniem zakresu keyboardu C2–C7 przy powtórzonych znakach w takcie
        if (basePitch === 'C2' && (isLowestC2 || isKeyboardRange) && targetMod === 'flat') {
          targetMod = 'natural';
        }
        if (basePitch === 'C7' && (isHighestC7 || isKeyboardRange) && targetMod === 'sharp') {
          targetMod = 'natural';
        }

        if (targetMod === 'sharp') {
          finalActualPitch = getShiftedPitch(noteName, octave, 'sharp');
        } else if (targetMod === 'flat') {
          finalActualPitch = getShiftedPitch(noteName, octave, 'flat');
        } else {
          finalActualPitch = basePitch;
        }

        const currentMod = measureAccidentals.has(accidentalKey) ? measureAccidentals.get(accidentalKey) : sigState;

        if (targetMod !== currentMod) {
          if (targetMod === 'sharp') accidental = '♯';
          else if (targetMod === 'flat') accidental = '♭';
          else accidental = '♮';
          
          measureAccidentals.set(accidentalKey, targetMod);
        }

        if (isKeyboardRange) {
          const midiVal = pitchToMidi(finalActualPitch);
          if (midiVal < 36) {
            finalActualPitch = 'C2';
            targetMod = 'natural';
            accidental = sigState === 'flat' ? '♮' : null;
          } else if (midiVal > 96) {
            finalActualPitch = 'C7';
            targetMod = 'natural';
            accidental = sigState === 'sharp' ? '♮' : null;
          }
        }

        newNotes.push({
          id: Date.now() + Math.random() + i + beatIndex * 10,
          displayPitch: displayPitch,
          actualPitch: finalActualPitch,
          x: xPos,
          beatIndex,
          clef: isTreble ? 'treble' : 'bass',
          accidental
        });
      }
    }
    
    notesRef.current = newNotes;
    currentBeatRef.current = 0;
    setNotes(notesRef.current);
    setMeasureRests([]);
    setMeasureHasExplicitRests(false);
    setCurrentBeat(0);
    setMeasureId(id => id + 1);
    setActivePianoNotes(new Map());
    lastPressBeatRef.current = 0;
    beatActivatedAtRef.current = Date.now();
  }, [createFinishedSegmentSummary, selectedKeySignature, selectedMaxNotes, selectedAccidentals, ledgerLines]);

  const startTrainingSelectedRecords = useCallback((keysToUse?: string[]) => {
    const rawPool = keysToUse || selectedRecordKeysForTrainingRef.current;
    const pool = rawPool.filter(k => (highScoresRef.current[k] || 0) > 0);
    if (pool.length === 0) return;

    setIsPracticeFromRecordsActive(true);
    isPracticeFromRecordsActiveRef.current = true;
    setRecordsPoolExhaustedSummary(null);
    recordsPoolExhaustedSummaryRef.current = null;
    segmentRecordBeatenRef.current = false;
    trainingInitialPoolCountRef.current = pool.length;
    setShowRecordsModal(false);

    // Pick first random key from pool
    const chosenKey = pool[Math.floor(Math.random() * pool.length)];
    const parsed = parseConfigKey(chosenKey);
    if (parsed) {
      if (KEY_SIGNATURES[parsed.keySignature as keyof typeof KEY_SIGNATURES]) {
        activeKeySignatureRef.current = parsed.keySignature as keyof typeof KEY_SIGNATURES;
        setActiveKeySignature(parsed.keySignature as keyof typeof KEY_SIGNATURES);
        setSelectedKeySignature(parsed.keySignature as keyof typeof KEY_SIGNATURES);
      }
      activeMaxNotesRef.current = parsed.rawNotes;
      setActiveMaxNotes(parsed.rawNotes);
      setSelectedMaxNotes(parsed.rawNotes);
      activeUseAccidentalsRef.current = parsed.rawAccidentals === 1;
      setActiveUseAccidentals(parsed.rawAccidentals === 1);
      setSelectedAccidentals(parsed.rawAccidentals === 1);
      activeLedgerLinesRef.current = parsed.ledgerKey;
      setLedgerLines(parsed.ledgerKey);

      const startConfigKey = `${parsed.keySignature}_${parsed.rawNotes}_${parsed.ledgerKey}_${parsed.rawAccidentals === 1 ? 'acc' : 'noacc'}`;
      const currentRec = highScoresRef.current[startConfigKey] || 0;
      const currentRk = currentRec > 0 ? getRankForConfig(highScoresRef.current, startConfigKey) : null;
      segmentInitialRecordRef.current = currentRec;
      segmentInitialRankRef.current = currentRk;
      startScoresRef.current[startConfigKey] = currentRec;
      startRanksRef.current[startConfigKey] = currentRk;
    }

    measuresPlayedRef.current = 0;
    segmentStartHitsRef.current = 0;
    segmentStartDurationMsRef.current = 0;
    segmentMeasuresCompletedRef.current = 0;
    setSegmentMeasuresCompleted(0);
    lastMeasurePaceRef.current = null;
    setCurrentPace(null);
    setPaceTrend(null);

    // Prepare the exercise ready on the staff, but wait for explicit Start click
    setIsPlaying(false);
    isPlayingRef.current = false;
    setStartTime(null);
    setStartDateTime(null);
    setElapsedMinutes(0);
    setActiveDurationMs(0);
    activeDurationMsRef.current = 0;
    setCorrectHits(0);
    correctHitsRef.current = 0;

    generateMeasure();
  }, [generateMeasure]);

  // Regenerate only when settings are manually changed while playing
  const isSettingsInitialMount = useRef(true);
  useEffect(() => {
    if (isSettingsInitialMount.current) {
      isSettingsInitialMount.current = false;
      return;
    }
    if (isPlayingRef.current && !isPracticeFromRecordsActiveRef.current && practiceModeRef.current !== 'melody') {
      generateMeasure();
    }
  }, [selectedAccidentals, selectedKeySignature, selectedMaxNotes, ledgerLines, generateMeasure]);

const PITCH_CLASS_MAP: Record<string, number> = {
  'C': 0, 'B#': 0,
  'C#': 1, 'DB': 1,
  'D': 2,
  'D#': 3, 'EB': 3,
  'E': 4, 'FB': 4,
  'F': 5, 'E#': 5,
  'F#': 6, 'GB': 6,
  'G': 7,
  'G#': 8, 'AB': 8,
  'A': 9,
  'A#': 10, 'BB': 10,
  'B': 11, 'CB': 11,
};

const getPitchClass = (p: string): number | null => {
  if (!p) return null;
  const noteName = p.replace(/-?\d+$/, '').toUpperCase();
  return PITCH_CLASS_MAP[noteName] ?? null;
};

  const finishActiveMelody = useCallback(() => {
    const melody = activeMelodyRef.current;
    if (!melody) return;

    const targetKey: MelodyKeySignature = getMelodyTargetKey(
      melody,
      melodyKeyOverridesRef.current,
      globalMelodyKeyRef.current
    );
    const recKey = targetKey === melody.keySignature ? melody.id : `${melody.id}__${targetKey}`;

    const durationMs = activeDurationMsRef.current;
    const durationSecs = Math.max(1, durationMs / 1000);
    const totalNotes = countMelodyTotalNotes(melody);
    const hits = correctHitsRef.current > 0 ? correctHitsRef.current : totalNotes;
    const paceNpm = Number(((hits * 60) / durationSecs).toFixed(1));
    const prevBest = melodyBestPaceRef.current[recKey] || 0;
    const isNewBest = durationMs >= 1000 && paceNpm > prevBest;

    if (isNewBest) {
      const nextBest = { ...melodyBestPaceRef.current, [recKey]: paceNpm };
      melodyBestPaceRef.current = nextBest;
      setMelodyBestPace(nextBest);
      localStorage.setItem('piano_melody_best_pace', JSON.stringify(nextBest));
    }

    saveSessionToHistory();
    setIsPlaying(false);
    isPlayingRef.current = false;

    const poolMode = isMelodyRandomPoolModeRef.current;
    const poolDiff = melodyDifficultyFilterRef.current;
    let poolCompletedCount: number | undefined;
    let poolTotalCount: number | undefined;
    let poolRemainingCount: number | undefined;
    let isPoolExhausted = false;

    if (poolMode) {
      const nextCompleted = completedMelodyPoolIdsRef.current.includes(melody.id)
        ? completedMelodyPoolIdsRef.current
        : [...completedMelodyPoolIdsRef.current, melody.id];
      completedMelodyPoolIdsRef.current = nextCompleted;
      setCompletedMelodyPoolIds(nextCompleted);
      localStorage.setItem('piano_melody_pool_completed_ids', JSON.stringify(nextCompleted));

      const poolList = poolDiff === 'Wszystkie'
        ? allMelodiesRef.current
        : allMelodiesRef.current.filter(m => m.difficulty === poolDiff);
      const completedSet = new Set(nextCompleted);
      const remaining = poolList.filter(m => !completedSet.has(m.id));

      poolTotalCount = poolList.length;
      poolRemainingCount = remaining.length;
      poolCompletedCount = poolList.length - remaining.length;
      isPoolExhausted = poolList.length > 0 && remaining.length === 0;
    }

    setMelodyCompletionSummary({
      melodyId: melody.id,
      title: melody.title,
      keySignature: targetKey,
      originalKeySignature: melody.keySignature,
      measuresCount: melody.measures.length,
      totalNotes,
      durationSecs: Math.round(durationMs / 1000),
      paceNpm,
      mistakes: melodyMistakesRef.current,
      isNewBest,
      previousBest: prevBest > 0 ? prevBest : null,
      poolMode,
      poolDifficulty: poolDiff,
      poolCompletedCount,
      poolTotalCount,
      poolRemainingCount,
      isPoolExhausted,
    });
  }, [saveSessionToHistory]);

  const handleSelectMelody = useCallback((melodyId: string, autoStart = false) => {
    const melody = allMelodiesRef.current.find(m => m.id === melodyId) || allMelodiesRef.current[0] || MELODIES[0];

    setIsPracticeFromRecordsActive(false);
    isPracticeFromRecordsActiveRef.current = false;
    setKeyChangeAlert(null);
    keyChangeAlertRef.current = null;
    setMelodyCompletionSummary(null);
    melodyCompletionSummaryRef.current = null;

    setPracticeMode('melody');
    practiceModeRef.current = 'melody';
    setSelectedMelodyId(melody.id);
    activeMelodyRef.current = melody;

    melodyMeasureIndexRef.current = 0;
    setMelodyMeasureIndex(0);
    melodyMistakesRef.current = 0;
    measuresPlayedRef.current = 0;
    setCorrectHits(0);
    correctHitsRef.current = 0;
    segmentStartHitsRef.current = 0;
    segmentStartDurationMsRef.current = 0;
    segmentMeasuresCompletedRef.current = 0;
    setSegmentMeasuresCompleted(0);
    lastMeasurePaceRef.current = null;
    setCurrentPace(null);
    setPaceTrend(null);
    setElapsedMinutes(0);
    setActiveDurationMs(0);
    activeDurationMsRef.current = 0;

    if (autoStart) {
      const now = new Date();
      setStartTime(now.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      setStartDateTime(now);
      setIsPlaying(true);
      isPlayingRef.current = true;
    } else {
      setStartTime(null);
      setStartDateTime(null);
      setIsPlaying(false);
      isPlayingRef.current = false;
    }

    generateMeasure(0);
    setShowSettingsModal(false);
  }, [generateMeasure]);

  const handleChangeMelodyKey = useCallback((melodyId: string, newKey: MelodyKeySignature) => {
    const melody = allMelodiesRef.current.find(m => m.id === melodyId);
    if (!melody) return;

    const baseKey = globalMelodyKeyRef.current !== 'original'
      ? globalMelodyKeyRef.current
      : melody.keySignature;
    const nextOverrides = { ...melodyKeyOverridesRef.current };
    if (newKey === baseKey) {
      delete nextOverrides[melodyId];
    } else {
      nextOverrides[melodyId] = newKey;
    }
    melodyKeyOverridesRef.current = nextOverrides;
    setMelodyKeyOverrides(nextOverrides);

    if (practiceModeRef.current === 'melody' && activeMelodyRef.current?.id === melodyId) {
      setMelodyCompletionSummary(null);
      melodyCompletionSummaryRef.current = null;
      melodyMeasureIndexRef.current = 0;
      setMelodyMeasureIndex(0);
      melodyMistakesRef.current = 0;
      setCorrectHits(0);
      correctHitsRef.current = 0;
      segmentStartHitsRef.current = 0;
      segmentStartDurationMsRef.current = 0;
      segmentMeasuresCompletedRef.current = 0;
      setSegmentMeasuresCompleted(0);
      lastMeasurePaceRef.current = null;
      setCurrentPace(null);
      setPaceTrend(null);
      if (isPlayingRef.current) {
        const now = new Date();
        setStartTime(now.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        setStartDateTime(now);
        setElapsedMinutes(0);
        setActiveDurationMs(0);
        activeDurationMsRef.current = 0;
      }
      generateMeasure(0);
    }
  }, [generateMeasure]);

  const handleResetMelodyPool = useCallback((diffToReset?: 'Wszystkie' | MelodyDifficulty): string[] => {
    const diff = diffToReset ?? melodyDifficultyFilterRef.current;
    if (diff === 'Wszystkie') {
      completedMelodyPoolIdsRef.current = [];
      setCompletedMelodyPoolIds([]);
      localStorage.setItem('piano_melody_pool_completed_ids', '[]');
      return [];
    }
    const idsInDiff = new Set(allMelodiesRef.current.filter(m => m.difficulty === diff).map(m => m.id));
    const next = completedMelodyPoolIdsRef.current.filter(id => !idsInDiff.has(id));
    completedMelodyPoolIdsRef.current = next;
    setCompletedMelodyPoolIds(next);
    localStorage.setItem('piano_melody_pool_completed_ids', JSON.stringify(next));
    return next;
  }, []);

  const handlePickRandomMelodyFromPool = useCallback((autoStart = true, forceResetIfEmpty = false) => {
    const diff = melodyDifficultyFilterRef.current;
    const pool = diff === 'Wszystkie'
      ? allMelodiesRef.current
      : allMelodiesRef.current.filter(m => m.difficulty === diff);
    if (pool.length === 0) return;

    let completedIds = completedMelodyPoolIdsRef.current;
    let remaining = pool.filter(m => !completedIds.includes(m.id));
    if (remaining.length === 0 && forceResetIfEmpty) {
      completedIds = handleResetMelodyPool(diff);
      remaining = pool.filter(m => !completedIds.includes(m.id));
    }
    if (remaining.length === 0) return;

    const chosen = remaining[Math.floor(Math.random() * remaining.length)];
    handleSelectMelody(chosen.id, autoStart);
  }, [handleResetMelodyPool, handleSelectMelody]);

  const handleChangeGlobalMelodyKey = useCallback((newGlobalKey: 'original' | MelodyKeySignature, resetActiveIfPlaying = true) => {
    globalMelodyKeyRef.current = newGlobalKey;
    setGlobalMelodyKey(newGlobalKey);

    // Clear per-melody overrides so all existing, newly added, and upcoming melodies follow the global setting
    melodyKeyOverridesRef.current = {};
    setMelodyKeyOverrides({});

    if (resetActiveIfPlaying && practiceModeRef.current === 'melody' && activeMelodyRef.current && !melodyCompletionSummaryRef.current) {
      melodyMeasureIndexRef.current = 0;
      setMelodyMeasureIndex(0);
      melodyMistakesRef.current = 0;
      setCorrectHits(0);
      correctHitsRef.current = 0;
      segmentStartHitsRef.current = 0;
      segmentStartDurationMsRef.current = 0;
      segmentMeasuresCompletedRef.current = 0;
      setSegmentMeasuresCompleted(0);
      lastMeasurePaceRef.current = null;
      setCurrentPace(null);
      setPaceTrend(null);
      if (isPlayingRef.current) {
        const now = new Date();
        setStartTime(now.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        setStartDateTime(now);
        setElapsedMinutes(0);
        setActiveDurationMs(0);
        activeDurationMsRef.current = 0;
      }
      generateMeasure(0);
    }
  }, [generateMeasure]);

  const handleSwitchToRandomMode = useCallback(() => {
    setMelodyCompletionSummary(null);
    melodyCompletionSummaryRef.current = null;
    setPracticeMode('random');
    practiceModeRef.current = 'random';
    melodyMeasureIndexRef.current = 0;
    setMelodyMeasureIndex(0);
    melodyMistakesRef.current = 0;

    const restoredKey = selectedKeySignature === 'Random'
      ? (Object.keys(KEY_SIGNATURES)[0] as keyof typeof KEY_SIGNATURES)
      : selectedKeySignature;
    const restoredMaxNotes = selectedMaxNotes === 'Random' ? 2 : selectedMaxNotes;
    const restoredAccidentals = selectedAccidentals === 'Random' ? false : selectedAccidentals;

    activeKeySignatureRef.current = restoredKey;
    setActiveKeySignature(restoredKey);
    activeMaxNotesRef.current = restoredMaxNotes;
    setActiveMaxNotes(restoredMaxNotes);
    activeUseAccidentalsRef.current = restoredAccidentals;
    setActiveUseAccidentals(restoredAccidentals);

    setIsPlaying(false);
    isPlayingRef.current = false;
    setStartTime(null);
    setStartDateTime(null);
    setElapsedMinutes(0);
    setActiveDurationMs(0);
    activeDurationMsRef.current = 0;
    setCorrectHits(0);
    correctHitsRef.current = 0;
    measuresPlayedRef.current = 0;
    segmentStartHitsRef.current = 0;
    segmentStartDurationMsRef.current = 0;
    segmentMeasuresCompletedRef.current = 0;
    setSegmentMeasuresCompleted(0);
    lastMeasurePaceRef.current = null;
    setCurrentPace(null);
    setPaceTrend(null);
    notesRef.current = [];
    setNotes([]);
    setCurrentBeat(0);
    currentBeatRef.current = 0;
    setActivePianoNotes(new Map());
  }, [selectedKeySignature, selectedMaxNotes, selectedAccidentals]);

  const handlePianoPress = useCallback((pitch: string, isFromAudioInput = false, strokeId?: number, isNewAttack = false, source?: AudioInputSource) => {
    const isMicEvent = isFromAudioInput && source !== 'midi';
    if (soundEnabled && !isMicEvent) {
      audioService.playNote(pitch);
    }
    
    let status: 'hit' | 'miss' | 'wrong-octave' | 'default' = 'default';

    if (!isPlaying || showHistory || showAudioInputModalRef.current || keyChangeAlertRef.current || melodyCompletionSummaryRef.current || recordsPoolExhaustedSummaryRef.current) {
      setActivePianoNotes(prev => new Map(prev).set(pitch, 'default'));
      setTimeout(() => setActivePianoNotes(prev => {
        const next = new Map(prev);
        next.delete(pitch);
        return next;
      }), 200);
      return;
    }

    const currentNotes = notesRef.current;
    let beat = currentBeatRef.current;

    // Reset wrong pitches tracking if we moved to a new beat
    if (wrongPitchesInCurrentBeatRef.current.beat !== beat) {
      wrongPitchesInCurrentBeatRef.current = { beat, pitches: new Set() };
    }
    
    const notesInBeat = currentNotes.filter(n => n.beatIndex === beat);
    const unplayedInBeat = notesInBeat.filter(n => !n.isHit);
    
    if (unplayedInBeat.length === 0) {
      return; // Waiting for new measure
    }

    const matchingNote = unplayedInBeat.find(n => n.actualPitch === pitch);

    // If the pitch is part of the current beat but has already been fully played/hit,
    // ignore the press instead of counting it as a miss (prevents double-tap penalties)
    const isAlreadyHitInBeat = notesInBeat.some(n => n.actualPitch === pitch && n.isHit);
    if (!matchingNote && isAlreadyHitInBeat) {
      return;
    }

    let isLastOfBeat = false;
    const isListeningModeActive = isFromAudioInput || isListeningModeRef.current || audioInputStatus.isMicActive || audioInputStatus.isMidiConnected;

    // Guard against acoustic/frame overflow immediately after completing the previous beat:
    // 1. A note from the exact same physical strokeId that completed the previous beat cannot also credit the next beat.
    // 2. For microphone input, ignore echoes/late FFT partials arriving within 260ms of beat transition.
    if (isFromAudioInput) {
      if (
        strokeId !== undefined &&
        lastCompletedBeatInfoRef.current.completionStrokeId !== null &&
        strokeId <= lastCompletedBeatInfoRef.current.completionStrokeId
      ) {
        return;
      }

      const timeSinceBeatActivated = Date.now() - beatActivatedAtRef.current;
      if (isMicEvent && timeSinceBeatActivated < 260) {
        return;
      }
    }

    // Protection against acoustic bleed on consecutive beats with the same sounding pitch
    // (works across both beat-to-beat AND measure-to-measure transitions):
    if (matchingNote && isListeningModeActive) {
      const isRepeatedFromPrevBeat =
        lastCompletedBeatInfoRef.current.pitches.has(matchingNote.actualPitch) ||
        (beat > 0 && currentNotes.some(n => n.beatIndex === beat - 1 && n.actualPitch === matchingNote.actualPitch));

      if (isRepeatedFromPrevBeat) {
        // 1. One physical strike cannot credit two beats
        if (strokeId !== undefined) {
          const prevStrokeId = lastHitStrokeIdByPitchRef.current.get(matchingNote.actualPitch);
          if (prevStrokeId !== undefined && strokeId <= prevStrokeId) {
            return; // Reject: same physical strike from previous beat
          }
        }

        // 2. Minimum interval between consecutive physical strikes of the exact same pitch
        const prevHitInfo = lastHitPitchesRef.current.get(matchingNote.actualPitch);
        if (prevHitInfo) {
          const elapsed = Date.now() - prevHitInfo.time;
          if (elapsed < 420) {
            return; // Reject: acoustic reverberation within 420ms
          }
        }

        // 3. Beat transition guard for non-attack bleed
        const timeSinceBeatActivated = Date.now() - beatActivatedAtRef.current;
        if (timeSinceBeatActivated < 250 && isFromAudioInput && !isNewAttack) {
          return;
        }
      }
    }

    if (matchingNote) {
      status = 'hit';
      lastHitPitchesRef.current.set(matchingNote.actualPitch, { beat, time: Date.now() });
      if (strokeId !== undefined) {
        lastHitStrokeIdByPitchRef.current.set(matchingNote.actualPitch, strokeId);
      }

      notesRef.current = currentNotes.map(n =>
        n.id === matchingNote.id ? { ...n, isHit: true } : n
      );

      const newUnplayed = notesRef.current.filter(n => n.beatIndex === beat && !n.isHit);

      setScore(s => s + 10);
      setCorrectHits(c => {
        const next = c + 1;
        correctHitsRef.current = next;
        return next;
      });

      if (newUnplayed.length === 0) {
        isLastOfBeat = true;
        const pitchesInThisBeat = new Set(notesRef.current.filter(n => n.beatIndex === beat).map(n => n.actualPitch));
        lastCompletedBeatInfoRef.current = {
          beat,
          pitches: pitchesInThisBeat,
          completedAt: Date.now(),
          completionStrokeId: strokeId ?? null
        };
        beatActivatedAtRef.current = Date.now();
        const maxBeatInMeasure = notesRef.current.length > 0
          ? Math.max(...notesRef.current.map(n => n.beatIndex))
          : 3;
        if (beat < maxBeatInMeasure) {
          currentBeatRef.current = beat + 1;
          setCurrentBeat(beat + 1);
        } else {
          // Reached end of measure
          setTimeout(() => {
            if (isPlayingRef.current) {
              calculateAndSavePace();
              if (practiceModeRef.current === 'melody' && activeMelodyRef.current) {
                const nextIdx = melodyMeasureIndexRef.current + 1;
                if (nextIdx < activeMelodyRef.current.measures.length) {
                  generateMeasure(nextIdx);
                } else {
                  finishActiveMelody();
                }
              } else {
                generateMeasure(); // only generate if still playing
              }
            }
          }, 500);
        }

        // Clear piano keys shortly after beat completes
        setTimeout(() => {
          setActivePianoNotes(new Map());
        }, 150);
      }
    } else {
      // Prevent duplicate penalties for the exact same wrong pitch on the current beat
      if (wrongPitchesInCurrentBeatRef.current.pitches.has(pitch)) {
        return;
      }
      wrongPitchesInCurrentBeatRef.current.pitches.add(pitch);
      if (practiceModeRef.current === 'melody' && !isListeningModeActive) {
        melodyMistakesRef.current += 1;
      }

      const pressedPitchClass = getPitchClass(pitch);
      const wrongOctaveNote = pressedPitchClass !== null
        ? unplayedInBeat.find(n => getPitchClass(n.actualPitch) === pressedPitchClass)
        : undefined;

      if (wrongOctaveNote) {
        status = 'wrong-octave';
        // In listening mode (playing on physical instrument with mic/MIDI), do not deduct points
        if (!isListeningModeActive) {
          setScore(s => Math.max(0, s - 3));
        }
      } else {
        status = 'miss';
        // In listening mode, do not deduct points for wrong sound or ambient room noise
        if (!isListeningModeActive) {
          setScore(s => Math.max(0, s - 5));
        }
      }

      // Auto-clear wrong key highlight after 450ms so keyboard stays clean while waiting
      setTimeout(() => {
        setActivePianoNotes(prev => {
          const currentStatus = prev.get(pitch);
          if (currentStatus === 'miss' || currentStatus === 'wrong-octave') {
            const next = new Map(prev);
            next.delete(pitch);
            return next;
          }
          return prev;
        });
      }, 450);
    }

    setNotes([...notesRef.current]);

    setActivePianoNotes(prev => {
      let next;
      // Start fresh if we are on a new beat
      if (lastPressBeatRef.current !== beat) {
        next = new Map();
        lastPressBeatRef.current = beat;
      } else {
        next = new Map(prev);
      }
      next.set(pitch, status);
      return next;
    });
  }, [isPlaying, generateMeasure, soundEnabled, showHistory, calculateAndSavePace, finishActiveMelody, audioInputStatus.isMicActive, audioInputStatus.isMidiConnected]);

  const skipCurrentBeat = useCallback(() => {
    const beat = currentBeatRef.current;
    
    // Mark all notes in current beat as hit/skipped
    notesRef.current = notesRef.current.map(n => 
      n.beatIndex === beat ? { ...n, isHit: true } : n
    );
    setNotes([...notesRef.current]);
    setActivePianoNotes(new Map());
    wrongPitchesInCurrentBeatRef.current = { beat: beat + 1, pitches: new Set() };

    const maxBeatInMeasure = notesRef.current.length > 0
      ? Math.max(...notesRef.current.map(n => n.beatIndex))
      : 3;
    if (beat < maxBeatInMeasure) {
      beatActivatedAtRef.current = Date.now();
      currentBeatRef.current = beat + 1;
      setCurrentBeat(beat + 1);
    } else {
      // Reached end of measure -> generate next measure
      calculateAndSavePace();
      if (practiceModeRef.current === 'melody' && activeMelodyRef.current) {
        const nextIdx = melodyMeasureIndexRef.current + 1;
        if (nextIdx < activeMelodyRef.current.measures.length) {
          generateMeasure(nextIdx);
        } else {
          finishActiveMelody();
        }
      } else {
        generateMeasure();
      }
    }
  }, [calculateAndSavePace, generateMeasure, finishActiveMelody]);

  const handlePianoPressRef = useRef(handlePianoPress);
  useEffect(() => {
    handlePianoPressRef.current = handlePianoPress;
  }, [handlePianoPress]);

  const remapPitchRef = useRef(remapPitch);
  useEffect(() => {
    remapPitchRef.current = remapPitch;
  }, [remapPitch]);

  useEffect(() => {
    audioInputService.setCallbacks(
      (pitch, strokeId, isNewAttack, source) => {
        const calibratedPitch = remapPitchRef.current(pitch);
        handlePianoPressRef.current(calibratedPitch, true, strokeId, isNewAttack, source);
      },
      (status) => {
        setAudioInputStatus(status);
      },
      (config) => {
        setMicCalibration(config);
      }
    );

    audioInputService.initMidi();
  }, []);

  // Provide active multi-note beat pitches to audioInputService for target-guided chord verification
  useEffect(() => {
    if (
      !isPlaying ||
      showHistory ||
      showAudioInputModal ||
      keyChangeAlert ||
      melodyCompletionSummary ||
      recordsPoolExhaustedSummary
    ) {
      audioInputService.setExpectedBeatPitches([]);
      return;
    }

    const notesInBeat = notes.filter(n => n.beatIndex === currentBeat);
    const hasUnplayed = notesInBeat.some(n => !n.isHit);
    if (!hasUnplayed || notesInBeat.length < 2) {
      audioInputService.setExpectedBeatPitches([]);
      return;
    }

    const rawExpected: string[] = [];
    for (const n of notesInBeat) {
      const target = n.actualPitch;
      let matchedCustom = false;
      for (const [rawKey, mappedVal] of Object.entries(customPitchMap)) {
        if (mappedVal === target) {
          rawExpected.push(rawKey);
          matchedCustom = true;
        }
      }
      if (!matchedCustom) {
        if (transposeOffset !== 0) {
          const noteName = target.replace(/-?\d+$/, '');
          const octMatch = target.match(/-?\d+$/);
          const octave = parseInt(octMatch ? octMatch[0] : '4', 10);
          const idx = CHROMATIC_NOTE_NAMES.indexOf(noteName);
          if (idx !== -1) {
            const rawMidi = (octave + 1) * 12 + idx - transposeOffset;
            if (rawMidi >= 0 && rawMidi <= 127) {
              const rawName = CHROMATIC_NOTE_NAMES[rawMidi % 12];
              const rawOctave = Math.floor(rawMidi / 12) - 1;
              rawExpected.push(`${rawName}${rawOctave}`);
              continue;
            }
          }
        }
        rawExpected.push(target);
      }
    }

    audioInputService.setExpectedBeatPitches(rawExpected);
  }, [
    notes,
    currentBeat,
    isPlaying,
    showHistory,
    showAudioInputModal,
    keyChangeAlert,
    melodyCompletionSummary,
    recordsPoolExhaustedSummary,
    transposeOffset,
    customPitchMap
  ]);

  const resetGame = () => {
    saveSessionToHistory();
    setScore(0);
    setNotes([]);
    notesRef.current = [];
    setCurrentBeat(0);
    currentBeatRef.current = 0;
    setIsPlaying(false);
    setStartTime(null);
    setStartDateTime(null);
    setElapsedMinutes(0);
    setActiveDurationMs(0);
    activeDurationMsRef.current = 0;
    setActivePianoNotes(new Map());
    lastPressBeatRef.current = 0;
    lastHitPitchesRef.current.clear();
    lastHitStrokeIdByPitchRef.current.clear();
    lastCompletedBeatInfoRef.current = { beat: -1, pitches: new Set(), completedAt: 0, completionStrokeId: null };
    beatActivatedAtRef.current = Date.now();
    measuresPlayedRef.current = 0;
    setCorrectHits(0);
    correctHitsRef.current = 0;
    segmentStartHitsRef.current = 0;
    segmentStartDurationMsRef.current = 0;
    segmentMeasuresCompletedRef.current = 0;
    setSegmentMeasuresCompleted(0);
    lastMeasurePaceRef.current = null;
    setCurrentPace(null);
    setPaceTrend(null);
    setKeyChangeAlert(null);
    keyChangeAlertRef.current = null;
    setMelodyCompletionSummary(null);
    melodyCompletionSummaryRef.current = null;
    setRecordsPoolExhaustedSummary(null);
    recordsPoolExhaustedSummaryRef.current = null;
    segmentRecordBeatenRef.current = false;
    melodyMeasureIndexRef.current = 0;
    setMelodyMeasureIndex(0);
    melodyMistakesRef.current = 0;
    startRanksRef.current = {};
    startScoresRef.current = {};
    setStartRanks({});
    segmentInitialRecordRef.current = 0;
    segmentInitialRankRef.current = null;
  };

  const totalSecs = history.reduce((acc, item) => acc + ((item.minutes ?? 0) * 60 + (item.seconds ?? 0)), 0);
  const totalMins = Math.floor(totalSecs / 60);
  const remSecs = totalSecs % 60;
  const totalScore = history.reduce((acc, item) => acc + (item.score ?? 0), 0);

  const selectedHistoryIdSet = new Set(selectedHistoryIds);
  const selectedHistoryItems = history.filter(item => selectedHistoryIdSet.has(item.id));
  const selectedHistoryTotalSecs = selectedHistoryItems.reduce(
    (acc, item) => acc + ((item.minutes ?? 0) * 60 + (item.seconds ?? 0)),
    0
  );
  const selectedHistoryMins = Math.floor(selectedHistoryTotalSecs / 60);
  const selectedHistoryRemSecs = selectedHistoryTotalSecs % 60;
  const selectedHistoryDecimalMins = Number((selectedHistoryTotalSecs / 60).toFixed(2))
    .toString()
    .replace('.', ',');
  const selectedHistoryTotalScore = selectedHistoryItems.reduce((acc, item) => acc + (item.score ?? 0), 0);

  const toggleHistorySelection = (id: string) => {
    setSelectedHistoryIds(prev =>
      prev.includes(id) ? prev.filter(itemId => itemId !== id) : [...prev, id]
    );
  };

  const activeMinutes = Math.floor(activeDurationMs / 60000);
  const activeSeconds = Math.floor((activeDurationMs % 60000) / 1000);

  const handleTogglePlayPause = () => {
    if (isPlaying) {
      saveSessionToHistory();
      setStartTime(null);
      setStartDateTime(null);
      setElapsedMinutes(0);
      setActiveDurationMs(0);
      activeDurationMsRef.current = 0;
    } else {
      // Enable wake lock synchronously within click handler to retain user activation
      wakeLockService.enable();
      if (!startTime) {
        const now = new Date();
        setStartTime(now.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        setStartDateTime(now);
        setElapsedMinutes(0);
        setActiveDurationMs(0);
        activeDurationMsRef.current = 0;
        setCorrectHits(0);
        correctHitsRef.current = 0;
        segmentStartHitsRef.current = 0;
        segmentStartDurationMsRef.current = 0;
        segmentMeasuresCompletedRef.current = 0;
        setSegmentMeasuresCompleted(0);
        lastMeasurePaceRef.current = null;
        setCurrentPace(null);
        setPaceTrend(null);
        setRecordsPoolExhaustedSummary(null);
        recordsPoolExhaustedSummaryRef.current = null;
        segmentRecordBeatenRef.current = false;
        measuresPlayedRef.current = 0;
        if (practiceModeRef.current === 'melody' && activeMelodyRef.current) {
          setMelodyCompletionSummary(null);
          melodyCompletionSummaryRef.current = null;
          melodyMistakesRef.current = 0;
          if (notesRef.current.length === 0 || melodyMeasureIndexRef.current >= activeMelodyRef.current.measures.length) {
            melodyMeasureIndexRef.current = 0;
            setMelodyMeasureIndex(0);
            generateMeasure(0);
          }
        } else {
          let keyToUse = isPracticeFromRecordsActiveRef.current ? activeKeySignatureRef.current : (selectedKeySignature === 'Random' ? activeKeySignatureRef.current : selectedKeySignature);
          let maxNotesToUse = isPracticeFromRecordsActiveRef.current ? activeMaxNotesRef.current : (selectedMaxNotes === 'Random' ? activeMaxNotesRef.current : selectedMaxNotes);
          let accidentalsToUse = isPracticeFromRecordsActiveRef.current ? activeUseAccidentalsRef.current : (selectedAccidentals === 'Random' ? activeUseAccidentalsRef.current : selectedAccidentals);
          let ledgerToUse = activeLedgerLinesRef.current;

          if (isPracticeFromRecordsActiveRef.current && selectedRecordKeysForTrainingRef.current.length > 0) {
            const pool = selectedRecordKeysForTrainingRef.current.filter(k => (highScoresRef.current[k] || 0) > 0);
            const effectivePool = pool.length > 0 ? pool : selectedRecordKeysForTrainingRef.current;
            if (trainingInitialPoolCountRef.current === 0) {
              trainingInitialPoolCountRef.current = effectivePool.length;
            }
            const currentConfigKey = `${keyToUse}_${maxNotesToUse}_${ledgerToUse}_${accidentalsToUse ? 'acc' : 'noacc'}`;
            const isAlreadyInPool = effectivePool.includes(currentConfigKey);

            if ((!isAlreadyInPool || notesRef.current.length === 0) && effectivePool.length > 0) {
              const chosen = effectivePool[Math.floor(Math.random() * effectivePool.length)];
              const parsed = parseConfigKey(chosen);
              if (parsed) {
                if (KEY_SIGNATURES[parsed.keySignature as keyof typeof KEY_SIGNATURES]) {
                  keyToUse = parsed.keySignature as keyof typeof KEY_SIGNATURES;
                  activeKeySignatureRef.current = keyToUse;
                  setActiveKeySignature(keyToUse);
                  setSelectedKeySignature(keyToUse);
                }
                maxNotesToUse = parsed.rawNotes;
                activeMaxNotesRef.current = maxNotesToUse;
                setActiveMaxNotes(maxNotesToUse);
                setSelectedMaxNotes(maxNotesToUse);
                accidentalsToUse = parsed.rawAccidentals === 1;
                activeUseAccidentalsRef.current = accidentalsToUse;
                setActiveUseAccidentals(accidentalsToUse);
                setSelectedAccidentals(accidentalsToUse);
                ledgerToUse = parsed.ledgerKey;
                activeLedgerLinesRef.current = ledgerToUse;
                setLedgerLines(ledgerToUse);
              }
            }
          }

          const startConfigKey = `${keyToUse}_${maxNotesToUse}_${ledgerToUse}_${accidentalsToUse ? 'acc' : 'noacc'}`;
          const currentRec = highScoresRef.current[startConfigKey] || 0;
          const currentRk = currentRec > 0 ? getRankForConfig(highScoresRef.current, startConfigKey) : null;
          segmentInitialRecordRef.current = currentRec;
          segmentInitialRankRef.current = currentRk;
          startScoresRef.current[startConfigKey] = currentRec;
          startRanksRef.current[startConfigKey] = currentRk;
          if (startRanksRef.current[configKey] === undefined) {
            startRanksRef.current[configKey] = currentConfigRank;
            setStartRanks(prev => ({
              ...prev,
              [configKey]: currentConfigRank
            }));
          }
          if (notesRef.current.length === 0) {
            generateMeasure();
          }
        }
      }
    }
    setIsPlaying(!isPlaying);
  };

  const renderMoreMenuPopover = () => (
    <div
      className={`absolute right-0 mt-1.5 w-60 rounded-2xl border shadow-2xl p-1.5 z-50 flex flex-col gap-0.5 ${
        isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-100 shadow-black/80' : 'bg-white border-neutral-200 text-neutral-900 shadow-neutral-300/70'
      }`}
    >
      <button
        type="button"
        onClick={() => {
          setShowMoreMenu(false);
          setSettingsModalTab('melodies');
          setShowSettingsModal(true);
        }}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
          isDarkMode ? 'hover:bg-zinc-800' : 'hover:bg-neutral-100'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <ListMusic size={15} className="text-indigo-500 shrink-0" />
          <span>Melodie do ćwiczenia</span>
        </span>
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
          activeMelody
            ? 'bg-indigo-500 text-white'
            : (isDarkMode ? 'bg-zinc-800 text-indigo-300' : 'bg-indigo-100 text-indigo-700')
        }`}>
          {allMelodies.length}
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          setShowMoreMenu(false);
          setShowRecordsModal(true);
        }}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
          isDarkMode ? 'hover:bg-zinc-800' : 'hover:bg-neutral-100'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <Trophy size={15} className="text-amber-500 shrink-0" />
          <span>Tabela rekordów</span>
        </span>
        {allValidRecords.length > 0 && (
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
            isDarkMode ? 'bg-zinc-800 text-amber-400' : 'bg-amber-100 text-amber-800'
          }`}>
            {allValidRecords.length}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={() => {
          setShowMoreMenu(false);
          setShowHistory(true);
        }}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
          isDarkMode ? 'hover:bg-zinc-800' : 'hover:bg-neutral-100'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <History size={15} className="text-blue-500 shrink-0" />
          <span>Historia ćwiczeń</span>
        </span>
      </button>

      <button
        type="button"
        onClick={() => setShowPaceTracker(!showPaceTracker)}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
          isDarkMode ? 'hover:bg-zinc-800' : 'hover:bg-neutral-100'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <TrendingUp size={15} className={showPaceTracker ? 'text-emerald-500' : 'text-zinc-400'} />
          <span>Śledzenie tempa</span>
        </span>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
          showPaceTracker
            ? 'bg-emerald-500/20 text-emerald-500'
            : (isDarkMode ? 'bg-zinc-800 text-zinc-400' : 'bg-neutral-200 text-neutral-600')
        }`}>
          {showPaceTracker ? 'WŁ' : 'WYŁ'}
        </span>
      </button>

      <button
        type="button"
        onClick={() => setSoundEnabled(!soundEnabled)}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
          isDarkMode ? 'hover:bg-zinc-800' : 'hover:bg-neutral-100'
        }`}
      >
        <span className="flex items-center gap-2.5">
          {soundEnabled ? (
            <Volume2 size={15} className="text-blue-500 shrink-0" />
          ) : (
            <VolumeX size={15} className="text-red-500 shrink-0" />
          )}
          <span>Dźwięk klawiszy</span>
        </span>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
          soundEnabled
            ? 'bg-blue-500/20 text-blue-500'
            : 'bg-red-500/20 text-red-500'
        }`}>
          {soundEnabled ? 'WŁ' : 'WYŁ'}
        </span>
      </button>

      <button
        type="button"
        onClick={() => setIsDarkMode(!isDarkMode)}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
          isDarkMode ? 'hover:bg-zinc-800' : 'hover:bg-neutral-100'
        }`}
      >
        <span className="flex items-center gap-2.5">
          {isDarkMode ? (
            <Sun size={15} className="text-yellow-400 shrink-0" />
          ) : (
            <Moon size={15} className="text-indigo-500 shrink-0" />
          )}
          <span>Motyw</span>
        </span>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
          isDarkMode ? 'bg-zinc-800 text-zinc-300' : 'bg-neutral-200 text-neutral-700'
        }`}>
          {isDarkMode ? 'Ciemny' : 'Jasny'}
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          setShowMoreMenu(false);
          setShowOfflineModal(true);
        }}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
          isDarkMode ? 'hover:bg-zinc-800' : 'hover:bg-neutral-100'
        }`}
      >
        <span className="flex items-center gap-2.5">
          {!isOnline ? (
            <WifiOff size={15} className="text-amber-500 shrink-0" />
          ) : (
            <Download size={15} className={deferredPrompt ? 'text-blue-500' : 'text-zinc-400'} />
          )}
          <span>Praca offline / PWA</span>
        </span>
        {!isOnline && (
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-500">
            Offline
          </span>
        )}
      </button>

      <div className={`my-1 border-t ${isDarkMode ? 'border-zinc-800' : 'border-neutral-200'}`} />

      <button
        type="button"
        onClick={() => {
          setShowMoreMenu(false);
          resetGame();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-500 transition-colors cursor-pointer ${
          isDarkMode ? 'hover:bg-rose-950/40' : 'hover:bg-rose-50'
        }`}
      >
        <RotateCcw size={15} className="shrink-0" />
        <span>Resetuj sesję</span>
      </button>
    </div>
  );

  const melodyProgressPct = activeMelody
    ? Math.min(
        100,
        Math.round(
          ((melodyMeasureIndex +
            (notes.length > 0
              ? currentBeat / Math.max(1, Math.max(...notes.map(n => n.beatIndex)) + 1)
              : 0)) /
            activeMelody.measures.length) *
            100
        )
      )
    : 0;

  const isListeningActive = audioInputStatus.isMicActive || audioInputStatus.isMidiConnected;
  const isPianoHidden = isListeningActive && hidePianoInListeningMode;
  const staffIsCompact = isPianoHidden ? isShortLandscape : isCompact;

  return (
    <div className={`h-[100dvh] font-sans flex flex-col items-center overflow-hidden transition-all duration-500 w-full ${isDarkMode ? 'bg-zinc-950 text-zinc-100' : 'bg-neutral-50 text-neutral-900'} ${isCompact ? 'p-1' : 'p-1.5 sm:p-2 md:p-4'}`}>
      {!isLandscape && (
      <header className={`w-full shrink-0 flex flex-col gap-1 ${isCompact ? 'mb-1' : 'mb-1.5 sm:mb-2 md:mb-3'}`}>
        {/* Primary Compact Action Bar */}
        <div className="w-full flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Left: Brand + Parameters Summary Pill */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
            <div className="flex items-center gap-1.5 shrink-0">
              <div className={`bg-blue-600 rounded-lg text-white ${isCompact ? 'p-1' : 'p-1.5'}`}>
                <Music size={isCompact ? 14 : 18} />
              </div>
              <h1 className="hidden lg:block text-lg font-bold tracking-tight whitespace-nowrap">
                Piano Note Master
              </h1>
            </div>

            {/* Parameters Summary Trigger Button */}
            <button
              type="button"
              onClick={() => {
                setSettingsModalTab(activeMelody ? 'melodies' : 'random');
                setShowSettingsModal(true);
              }}
              className={`flex items-center gap-1.5 rounded-full border shadow-sm transition-all cursor-pointer min-w-0 max-w-full ${
                isCompact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs'
              } ${
                activeMelody
                  ? (isDarkMode ? 'bg-indigo-950/60 border-indigo-500/50 text-indigo-200 hover:bg-indigo-950/80' : 'bg-indigo-50 border-indigo-300 text-indigo-900 hover:bg-indigo-100')
                  : isPracticeFromRecordsActive
                  ? (isDarkMode ? 'bg-amber-950/50 border-amber-500/50 text-amber-200 hover:bg-amber-950/70' : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100')
                  : (isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-200 hover:bg-zinc-800/80' : 'bg-white border-neutral-200 text-neutral-800 hover:bg-neutral-100')
              }`}
              title={activeMelody
                ? `Ćwiczona melodia: ${activeMelody.title} (${activeMelodyKey || activeMelody.keySignature}). Kliknij, aby zmienić melodię lub parametry.`
                : 'Otwórz parametry ćwiczenia (tonacja, znaki, linie dodane, ilość nut, rotacja)'}
            >
              {activeMelody ? (
                <ListMusic size={isCompact ? 12 : 14} className="text-indigo-500 shrink-0" />
              ) : isPracticeFromRecordsActive ? (
                <Target size={isCompact ? 12 : 14} className="text-amber-500 shrink-0 animate-pulse" />
              ) : (
                <SlidersHorizontal size={isCompact ? 12 : 14} className="text-blue-500 shrink-0" />
              )}
              {activeMelody ? (
                <>
                  <span className="font-bold truncate">
                    <span className="sm:hidden">
                      {activeMelody.title} • {melodyMeasureIndex + 1}/{activeMelody.measures.length} ({(activeMelodyKey || activeMelody.keySignature).replace(' Major', '')})
                    </span>
                    <span className="hidden sm:inline">
                      Melodia: {activeMelody.title} • Takt {melodyMeasureIndex + 1}/{activeMelody.measures.length} ({activeMelodyKey || activeMelody.keySignature})
                    </span>
                  </span>
                  {activeMelodyKey && activeMelodyKey !== activeMelody.keySignature && (
                    <span
                      className="px-1 py-0.2 rounded bg-purple-500/20 text-purple-600 dark:text-purple-300 font-black text-[9px] sm:text-[10px] leading-none shrink-0"
                      title={`Transpozycja z ${activeMelody.keySignature}`}
                    >
                      Transp.
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="font-bold truncate">
                    <span className="sm:hidden">
                      {selectedKeySignature === 'Random' && !isPracticeFromRecordsActive
                        ? `Los:${activeKeySignature.replace(' Major', '')}`
                        : activeKeySignature.replace(' Major', '')}
                      {' • '}
                      {selectedMaxNotes === 'Random' && !isPracticeFromRecordsActive ? `N?(${activeMaxNotes})` : `N${activeMaxNotes}`}
                      {' • '}
                      {getLedgerOption(ledgerLines).compactName}
                    </span>
                    <span className="hidden sm:inline">
                      {selectedKeySignature === 'Random' && !isPracticeFromRecordsActive
                        ? `Losowo (${activeKeySignature})`
                        : activeKeySignature}
                      {' • '}
                      {selectedMaxNotes === 'Random' && !isPracticeFromRecordsActive
                        ? `Nut: Los(${activeMaxNotes})`
                        : `Nut: ${activeMaxNotes}`}
                      {' • '}
                      {getLedgerOption(ledgerLines).compactName}
                    </span>
                  </span>
                  {activeUseAccidentals && (
                    <span
                      className="px-1 py-0.2 rounded bg-purple-500/20 text-purple-600 dark:text-purple-300 font-black text-[9px] sm:text-[10px] leading-none shrink-0"
                      title="Znaki przypadkowe włączone"
                    >
                      ♯♭
                    </span>
                  )}
                  {(isPracticeFromRecordsActive || selectedKeySignature === 'Random' || selectedMaxNotes === 'Random' || selectedAccidentals === 'Random') && (
                    <span
                      className={`hidden md:inline-block px-1.5 py-0.5 rounded-full text-[9px] font-bold leading-none shrink-0 ${
                        isDarkMode ? 'bg-zinc-800 text-zinc-400' : 'bg-neutral-100 text-neutral-600'
                      }`}
                    >
                      co {rotationIntervalMeasures}t
                    </span>
                  )}
                </>
              )}
              <ChevronDown size={isCompact ? 11 : 13} className="opacity-60 shrink-0" />
            </button>
          </div>

          {/* Right: Live Controls & More Menu */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Audio / MIDI Input Listening Toggle */}
            <button
              type="button"
              onClick={() => setShowAudioInputModal(true)}
              className={`flex items-center gap-1 rounded-full border transition-all shadow-sm cursor-pointer ${
                isCompact ? 'text-[10px] px-2 py-0.5' : 'text-[11px] sm:text-xs px-2 sm:px-3 py-1'
              } ${
                audioInputStatus.isMicActive || audioInputStatus.isMidiConnected
                  ? (isDarkMode ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300 ring-1 ring-emerald-500/30' : 'bg-emerald-50 border-emerald-400 text-emerald-800 ring-1 ring-emerald-300/50')
                  : (isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200' : 'bg-white border-neutral-200 text-neutral-600 hover:text-neutral-900')
              }`}
              title="Słuchanie pianina i kalibracja dźwięków (Mikrofon / MIDI)"
            >
              {audioInputStatus.isMicActive ? (
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              ) : audioInputStatus.isMidiConnected ? (
                <Radio size={isCompact ? 12 : 14} className="text-emerald-500 shrink-0" />
              ) : (
                <Mic size={isCompact ? 12 : 14} className="shrink-0" />
              )}
              <span className="font-semibold whitespace-nowrap hidden sm:inline">
                {audioInputStatus.isMicActive
                  ? 'Słucham'
                  : audioInputStatus.isMidiConnected
                  ? 'MIDI'
                  : 'Słuchaj'}
              </span>
              {audioInputStatus.isMicActive && (
                <span
                  className="font-mono font-bold text-[10px] bg-emerald-500/20 text-emerald-500 dark:text-emerald-300 px-1 rounded min-w-[24px] max-w-[96px] truncate text-center shrink-0"
                  title={audioInputStatus.detectedPitches.length > 0 ? audioInputStatus.detectedPitches.map(remapPitch).join(' + ') : 'Brak dźwięku'}
                >
                  {audioInputStatus.detectedPitches.length > 0
                    ? audioInputStatus.detectedPitches.map(remapPitch).join('+')
                    : '—'}
                </span>
              )}
              {(transposeOffset !== 0 || Object.keys(customPitchMap).length > 0) && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" title="Kalibracja dźwięków jest aktywna" />
              )}
            </button>

            {/* Skip Beat Button (only in listening mode during play) */}
            {isPlaying && isListeningActive && (
              <button
                type="button"
                onClick={skipCurrentBeat}
                className={`flex items-center gap-1 rounded-full font-semibold transition-all shadow-sm border cursor-pointer ${
                  isCompact ? 'text-[10px] px-2 py-0.5' : 'text-[11px] sm:text-xs px-2 sm:px-2.5 py-1'
                } ${
                  isDarkMode
                    ? 'bg-amber-950/40 hover:bg-amber-900/60 text-amber-300 border-amber-600/50'
                    : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                }`}
                title="Pomiń to uderzenie nut"
              >
                <SkipForward size={isCompact ? 11 : 13} className="text-amber-500 shrink-0" />
                <span className="whitespace-nowrap hidden sm:inline">Pomiń</span>
              </button>
            )}

            {/* Score & Optional Timer Pill */}
            <div
              className={`flex items-center gap-1 sm:gap-1.5 rounded-full shadow-sm border transition-all ${
                isCompact ? 'px-2 py-0.5 text-[10px]' : 'px-2 sm:px-2.5 py-1 text-xs'
              } ${
                isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-200' : 'bg-white border-neutral-200 text-neutral-900'
              }`}
              title={audioInputStatus.isMicActive || audioInputStatus.isMidiConnected ? 'Tryb słuchania: brak kar punktowych' : 'Punkty'}
            >
              <Trophy size={isCompact ? 11 : 13} className="text-yellow-500 shrink-0" />
              <span className="font-mono font-bold">{score}</span>
              {startTime && (
                <span className={`hidden sm:inline-flex items-center gap-1 pl-1.5 ml-0.5 border-l text-[10px] opacity-80 ${
                  isDarkMode ? 'border-zinc-700' : 'border-neutral-200'
                }`}>
                  <Clock size={11} className="text-blue-500 shrink-0" />
                  <span>{elapsedMinutes}m</span>
                </span>
              )}
            </div>

            {/* Start / Pause Primary CTA */}
            <button
              type="button"
              onClick={handleTogglePlayPause}
              className={`flex items-center gap-1 rounded-full font-semibold transition-all shadow-md cursor-pointer ${
                isCompact ? 'text-[10px] px-2.5 py-0.5' : 'text-xs sm:text-sm px-2.5 sm:px-3.5 py-1'
              } ${
                isPlaying
                  ? (isDarkMode ? 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700 border border-zinc-700' : 'bg-neutral-200 text-neutral-800 hover:bg-neutral-300')
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {isPlaying ? <Pause size={isCompact ? 12 : 14} /> : <Play size={isCompact ? 12 : 14} />}
              <span>{isPlaying ? 'Pause' : 'Start'}</span>
            </button>

            {/* More Tools & Secondary Actions Menu */}
            <div className="relative" ref={moreMenuRef}>
              <button
                type="button"
                onClick={() => setShowMoreMenu(prev => !prev)}
                className={`relative rounded-full border transition-colors shadow-sm cursor-pointer ${
                  isCompact ? 'p-1' : 'p-1.5'
                } ${
                  showMoreMenu
                    ? (isDarkMode ? 'bg-zinc-800 border-zinc-600 text-white' : 'bg-neutral-200 border-neutral-300 text-neutral-900')
                    : (isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800' : 'bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-100')
                }`}
                title="Więcej opcji (rekordy, historia, dźwięk, motyw, offline, reset)"
                aria-label="Więcej opcji"
              >
                <MoreVertical size={isCompact ? 14 : 16} />
                {(!isOnline || !soundEnabled || deferredPrompt) && (
                  <span className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full border ${
                    isDarkMode ? 'border-zinc-950' : 'border-white'
                  } ${
                    !isOnline ? 'bg-amber-500' : !soundEnabled ? 'bg-red-500' : 'bg-blue-500'
                  }`} />
                )}
              </button>

              {showMoreMenu && renderMoreMenuPopover()}
            </div>
          </div>
        </div>

        {/* Optional Slim Pace Tracker Strip */}
        {showPaceTracker && (
          <div className={`w-full flex items-center justify-center gap-2 sm:gap-3 text-[10px] sm:text-xs font-mono px-2.5 py-0.5 rounded-full shadow-xs overflow-hidden whitespace-nowrap ${
            isDarkMode
              ? 'bg-zinc-900 border border-zinc-800 text-zinc-300'
              : 'bg-white border border-neutral-200 text-neutral-600'
          }`}>
            <div className="flex items-center gap-1 shrink-0">
              <TrendingUp size={11} className="text-blue-500 animate-pulse shrink-0" />
              <span className="hidden sm:inline">Aktualne tempo:</span>
              <span className="sm:hidden">Tempo:</span>
              <strong className={`flex items-center gap-0.5 font-extrabold ${isDarkMode ? 'text-zinc-100' : 'text-neutral-900'}`}>
                <span>{currentPace !== null ? `${currentPace.toFixed(1)} NPM` : '—'}</span>
                {currentPace !== null && paceTrend && (
                  <span className="inline-flex items-center shrink-0">
                    {paceTrend === 'up' && <ArrowUp size={12} className="text-emerald-500 stroke-[3]" />}
                    {paceTrend === 'down' && <ArrowDown size={12} className="text-rose-500 stroke-[3]" />}
                    {paceTrend === 'equal' && <span className="inline-block w-1.5 h-1.5 rounded-full bg-neutral-400 dark:bg-zinc-500" />}
                  </span>
                )}
              </strong>
            </div>
            <div className={`w-px h-3 shrink-0 ${isDarkMode ? 'bg-zinc-800' : 'bg-neutral-200'}`} />
            {activeMelody && activeMelodyKey ? (() => {
              const recKey = getMelodyRecordKey(activeMelody.id, activeMelodyKey, activeMelody.keySignature);
              const bestVal = melodyBestPace[recKey];
              return (
                <button
                  type="button"
                  onClick={() => {
                    setSettingsModalTab('melodies');
                    setShowSettingsModal(true);
                  }}
                  className="flex items-center gap-1 hover:opacity-90 cursor-pointer transition-all min-w-0 truncate"
                  title="Najlepsze tempo dla tej melodii w wybranej tonacji. Kliknij, aby zmienić melodię."
                >
                  <Trophy size={11} className="text-amber-500 shrink-0" />
                  <span className="hidden sm:inline font-semibold">Rekord melodii:</span>
                  <strong className={`font-extrabold truncate ${isDarkMode ? 'text-zinc-200' : 'text-neutral-800'}`}>
                    {bestVal ? `${bestVal.toFixed(1)} NPM` : '—'}
                  </strong>
                </button>
              );
            })() : (
              <button
                type="button"
                onClick={() => setShowRecordsModal(true)}
                className="flex items-center gap-1 hover:opacity-90 cursor-pointer group transition-all min-w-0 truncate"
                title={
                  (() => {
                    const effectiveRank = (currentPace !== null && projectedRank !== null) ? projectedRank : currentConfigRank;
                    if (currentPace !== null && segmentMeasuresCompleted > 0 && segmentMeasuresCompleted < 4 && projectedRank !== null) {
                      return `Aktualne tempo (${currentPace.toFixed(2)} NPM) daje pozycję #${projectedRank} w tabeli. Rekord zapisze się po 4. takcie.`;
                    }
                    if (effectiveRank) {
                      return `Pozycja #${effectiveRank} z ${allValidRecords.length} zapisanych rekordów. Kliknij, aby otworzyć tabelę.`;
                    }
                    return 'Kliknij, aby zobaczyć i zarządzać wszystkimi rekordami prędkości';
                  })()
                }
              >
                <Trophy size={11} className="text-amber-500 shrink-0" />
                <span className="hidden sm:inline font-semibold">Rekord:</span>
                {(() => {
                  const effectiveRank = (currentPace !== null && projectedRank !== null) ? projectedRank : currentConfigRank;
                  if (effectiveRank) {
                    return (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-amber-400 text-black font-black text-[10px] leading-tight shrink-0">
                        {initialRank && initialRank !== effectiveRank ? (
                          <>
                            <span>#{initialRank}→#{effectiveRank}</span>
                            {effectiveRank < initialRank && <span className="text-emerald-950 font-black">▲</span>}
                          </>
                        ) : initialRank === null && effectiveRank ? (
                          <>
                            <span>→#{effectiveRank}</span>
                            <span className="text-emerald-950 font-black">▲</span>
                          </>
                        ) : (
                          <span>#{effectiveRank}</span>
                        )}
                      </span>
                    );
                  }
                  return (
                    <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-neutral-200 dark:bg-zinc-800 text-black dark:text-zinc-100 font-bold text-[10px] leading-tight shrink-0">
                      brak
                    </span>
                  );
                })()}
                <strong className={`font-extrabold truncate ${
                  sessionBeatenKeys.has(configKey)
                    ? 'text-emerald-600 dark:text-emerald-400 animate-pulse'
                    : (isDarkMode ? 'text-zinc-200' : 'text-neutral-800')
                }`}>
                  {configRecord > 0 ? `${configRecord.toFixed(1)} NPM` : '—'}
                </strong>
              </button>
            )}
          </div>
        )}

        {/* Optional Slim Active Melody Progress & Transposition Strip */}
        {activeMelody && activeMelodyKey && (() => {
          const recKey = getMelodyRecordKey(activeMelody.id, activeMelodyKey, activeMelody.keySignature);
          const bestVal = melodyBestPace[recKey];
          return (
            <div className={`w-full flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-0.5 rounded-lg border transition-all h-6 overflow-hidden flex-nowrap ${
              isDarkMode
                ? 'bg-indigo-950/40 border-indigo-500/40 text-indigo-200'
                : 'bg-indigo-50 border-indigo-200 text-indigo-900'
            }`}>
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 overflow-hidden">
                <span className={`hidden sm:inline-block text-[9px] font-black px-1.5 py-0.2 rounded uppercase tracking-wider shrink-0 ${
                  activeMelody.difficulty === 'Łatwa'
                    ? 'bg-emerald-500/20 text-emerald-500'
                    : activeMelody.difficulty === 'Średnia'
                    ? 'bg-amber-500/20 text-amber-500'
                    : 'bg-rose-500/20 text-rose-500'
                }`}>
                  {activeMelody.difficulty}
                </span>
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <div className={`w-12 sm:w-24 h-1.5 rounded-full overflow-hidden shrink-0 ${
                    isDarkMode ? 'bg-indigo-950' : 'bg-indigo-200/70'
                  }`}>
                    <div
                      className="h-full bg-indigo-500 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.round(((melodyMeasureIndex + (notes.length > 0 ? currentBeat / Math.max(1, Math.max(...notes.map(n => n.beatIndex)) + 1) : 0)) / activeMelody.measures.length) * 100))}%`
                      }}
                    />
                  </div>
                  <span className="text-[10px] sm:text-xs font-semibold truncate">
                    <span className="hidden sm:inline">Takt </span>
                    {melodyMeasureIndex + 1}/{activeMelody.measures.length}
                    {bestVal ? (
                      <span className="hidden md:inline opacity-75"> • Rekord: {bestVal.toFixed(1)} NPM</span>
                    ) : null}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <select
                  value={activeMelodyKey}
                  onChange={(e) => handleChangeMelodyKey(activeMelody.id, e.target.value as MelodyKeySignature)}
                  aria-label="Tonacja melodii"
                  title={`Transponuj melodię (oryginał: ${activeMelody.keySignature})`}
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded border outline-none cursor-pointer leading-none h-4.5 ${
                    activeMelodyKey !== activeMelody.keySignature
                      ? (isDarkMode ? 'bg-purple-950/70 border-purple-500/60 text-purple-200' : 'bg-purple-100 border-purple-300 text-purple-900')
                      : (isDarkMode ? 'bg-indigo-950/80 border-indigo-500/40 text-indigo-200' : 'bg-white border-indigo-300 text-indigo-900')
                  }`}
                >
                  {ALL_MELODY_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k === activeMelody.keySignature ? `${k} (oryg.)` : k}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleSelectMelody(activeMelody.id, isPlaying)}
                  className="flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30 whitespace-nowrap cursor-pointer transition-colors leading-none"
                  title="Zacznij melodię od 1. taktu"
                >
                  <RotateCw size={10} />
                  <span className="hidden sm:inline">Od nowa</span>
                </button>
                <button
                  type="button"
                  onClick={handleSwitchToRandomMode}
                  className="flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 text-neutral-600 dark:text-zinc-300 whitespace-nowrap cursor-pointer transition-colors leading-none"
                  title="Wróć do trybu losowego"
                >
                  <X size={11} />
                  <span className="hidden sm:inline">Tryb losowy</span>
                </button>
              </div>
            </div>
          );
        })()}

        {/* Optional Slim Active Record-Training Banner */}
        {!activeMelody && isPracticeFromRecordsActive && (
          <div className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-0.5 rounded-lg border transition-all h-6 overflow-hidden flex-nowrap ${
            isDarkMode
              ? 'bg-amber-950/40 border-amber-500/40 text-amber-200'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}>
            <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
              <Target size={12} className="text-amber-500 animate-pulse shrink-0" />
              <span className="text-[10px] sm:text-xs truncate font-medium">
                <span className="hidden sm:inline">Trening rekordów:</span>
                <span className="sm:hidden">Trening:</span>{' '}
                <strong className="text-amber-500 dark:text-amber-400 font-black">
                  {selectedRecordKeysForTraining.filter(k => (highScores[k] || 0) > 0).length}
                </strong>{' '}
                {(() => {
                  const count = selectedRecordKeysForTraining.filter(k => (highScores[k] || 0) > 0).length;
                  return count === 1 ? 'zestaw' : (count < 5 ? 'zestawy' : 'zestawów');
                })()}{' '}
                <span className="opacity-75">
                  (co {rotationIntervalMeasures === 4 ? '4 takty' : '8 taktów'})
                </span>
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowRecordsModal(true)}
                className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30 whitespace-nowrap cursor-pointer transition-colors leading-none"
                title="Zarządzaj wybranymi rekordami do ćwiczeń"
              >
                Zmień
              </button>
              <button
                type="button"
                onClick={() => setIsPracticeFromRecordsActive(false)}
                className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 text-neutral-500 dark:text-zinc-400 hover:text-red-500 transition-colors cursor-pointer leading-none"
                title="Wyłącz tryb treningu wybranych rekordów"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        )}
      </header>
      )}

      <main className={`w-full flex flex-col flex-1 min-h-0 ${isCompact ? 'gap-1' : 'gap-1.5 sm:gap-2 md:gap-4'}`}>
        <div className={isLandscape ? 'w-full flex-1 min-h-0 flex items-stretch gap-1.5 sm:gap-2 relative' : 'w-full flex-1 min-h-0 flex flex-col'}>

        {/* Staff Section */}
        <section className={`relative flex-1 min-w-0 min-h-0 rounded-xl transition-shadow duration-300 w-full ${keyChangeAlert ? 'ring-4 ring-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.45)]' : ''}`}>
          {/* Tiny Top-Left Hide/Show On-Screen Piano Toggle in Listening Mode */}
          {isListeningActive && (
            <button
              type="button"
              onClick={() => setHidePianoInListeningMode(prev => !prev)}
              className={`absolute top-1.5 left-1.5 z-30 p-1 rounded-lg border shadow-xs backdrop-blur-xs transition-all cursor-pointer opacity-70 hover:opacity-100 active:scale-95 ${
                hidePianoInListeningMode
                  ? (isDarkMode ? 'bg-blue-950/80 border-blue-500/60 text-blue-300' : 'bg-blue-50/90 border-blue-400 text-blue-700')
                  : (isDarkMode ? 'bg-zinc-900/80 border-zinc-700/70 text-zinc-400 hover:text-zinc-100' : 'bg-white/85 border-neutral-200 text-neutral-500 hover:text-neutral-900')
              }`}
              title={hidePianoInListeningMode ? 'Pokaż klawiaturę pianina' : 'Schowaj klawiaturę pianina (większe pięciolinie)'}
              aria-label={hidePianoInListeningMode ? 'Pokaż klawiaturę' : 'Schowaj klawiaturę'}
            >
              {hidePianoInListeningMode ? <PanelBottomOpen size={12} /> : <PanelBottomClose size={12} />}
            </button>
          )}

          {/* Compact Corner Pill in Landscape when side HUD is collapsed */}
          {isLandscape && isLandscapeHudCollapsed && (
            <div className={`absolute top-1.5 right-1.5 z-30 flex items-center gap-1 px-1.5 py-1 rounded-xl border shadow-md ${
              isDarkMode ? 'bg-zinc-900/95 border-zinc-700/80 text-zinc-100' : 'bg-white/95 border-neutral-200 text-neutral-900'
            }`}>
              <button
                type="button"
                onClick={handleTogglePlayPause}
                className={`p-1.5 rounded-lg shrink-0 cursor-pointer transition-colors ${
                  isPlaying
                    ? (isDarkMode ? 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700' : 'bg-neutral-200 text-neutral-800 hover:bg-neutral-300')
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
                aria-label={isPlaying ? 'Pauza' : 'Start'}
                title={isPlaying ? 'Pauza' : 'Start'}
              >
                {isPlaying ? <Pause size={13} /> : <Play size={13} />}
              </button>

              {isPlaying && (audioInputStatus.isMicActive || audioInputStatus.isMidiConnected) && (
                <button
                  type="button"
                  onClick={skipCurrentBeat}
                  className={`flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    isDarkMode
                      ? 'bg-amber-950/50 border-amber-600/50 text-amber-300 hover:bg-amber-900/60'
                      : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                  }`}
                  title="Pomiń to uderzenie nut"
                >
                  <SkipForward size={11} className="text-amber-500" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowAudioInputModal(true)}
                className={`flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  audioInputStatus.isMicActive || audioInputStatus.isMidiConnected
                    ? (isDarkMode ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300' : 'bg-emerald-50 border-emerald-400 text-emerald-800')
                    : (isDarkMode ? 'bg-zinc-800/80 border-zinc-700 text-zinc-300' : 'bg-neutral-100 border-neutral-200 text-neutral-700')
                }`}
                title="Słuchanie pianina i kalibracja"
              >
                {audioInputStatus.isMicActive ? (
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                ) : audioInputStatus.isMidiConnected ? (
                  <Radio size={12} className="text-emerald-500" />
                ) : (
                  <Mic size={12} />
                )}
              </button>

              <span
                className={`px-1 inline-flex items-center gap-0.5 text-[11px] font-mono font-bold tabular-nums shrink-0 ${
                  isDarkMode ? 'text-zinc-200' : 'text-neutral-800'
                }`}
                title={currentPace !== null ? `Aktualne tempo: ${currentPace.toFixed(1)} NPM` : 'Aktualne tempo (NPM)'}
              >
                <span>{currentPace !== null ? currentPace.toFixed(1) : '—'}</span>
                {currentPace !== null && paceTrend === 'up' && <ArrowUp size={10} className="text-emerald-500 stroke-[3]" />}
                {currentPace !== null && paceTrend === 'down' && <ArrowDown size={10} className="text-rose-500 stroke-[3]" />}
              </span>

              <button
                type="button"
                onClick={() => setIsLandscapeHudCollapsed(false)}
                className={`p-1 rounded-lg cursor-pointer transition-colors ${
                  isDarkMode ? 'hover:bg-zinc-800 text-zinc-300' : 'hover:bg-neutral-100 text-neutral-700'
                }`}
                aria-label="Pokaż panel boczny"
                title="Rozwiń panel informacji w rogu"
              >
                <PanelRightOpen size={14} />
              </button>
            </div>
          )}

          <Staff 
            notes={notes}
            rests={measureRests}
            hasExplicitRests={measureHasExplicitRests}
            timeSignature={activeMelody?.timeSignature}
            currentBeat={currentBeat}
            keySignature={activeKeySignature}
            isCompact={staffIsCompact}
            measureId={measureId}
            isDarkMode={isDarkMode}
            isListeningMode={isListeningActive}
            maxNotes={activeMaxNotes}
            expandToFill={isPianoHidden}
          />

          {/* Key Signature Change Announcement Overlay - covers full staff to hide notes until dismissed */}
          <AnimatePresence>
            {keyChangeAlert && (
              <motion.div
                key={`keychange-${keyChangeAlert.id}`}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ type: 'spring', damping: 22, stiffness: 260 }}
                className="absolute inset-0 z-40 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-zinc-950/95 dark:bg-zinc-950/98 backdrop-blur-md rounded-xl border-2 border-amber-500/50 shadow-2xl overflow-y-auto"
              >
                <div className="relative w-full max-w-sm sm:max-w-md p-3.5 sm:p-5 rounded-2xl bg-zinc-900/95 border border-amber-500/40 text-white shadow-2xl flex flex-col gap-2.5 sm:gap-3.5 my-auto pointer-events-auto">
                  {/* Top Bar with Title and Close 'X' Button */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-400 shrink-0">
                        <Music className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase font-bold tracking-wider text-amber-400">
                          Nowa tonacja i parametry
                        </div>
                        <div className="text-base sm:text-lg font-black text-white flex items-center gap-1.5 sm:gap-2 flex-wrap truncate">
                          <span>{keyChangeAlert.keyName}</span>
                          {keyChangeAlert.maxNotesText && (
                            <span className="text-[11px] bg-amber-500/20 text-amber-300 font-bold px-2 py-0.5 rounded-full border border-amber-400/30">
                              {keyChangeAlert.maxNotesText}
                            </span>
                          )}
                          {keyChangeAlert.accidentalsText && (
                            <span className="text-[11px] bg-purple-500/25 text-purple-300 font-bold px-2 py-0.5 rounded-full border border-purple-400/40">
                              {keyChangeAlert.accidentalsText}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Close (X) button */}
                    <button
                      onClick={dismissKeyChangeAlert}
                      className="p-1.5 sm:p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-zinc-300 hover:text-white border border-zinc-700 transition-all shrink-0 cursor-pointer"
                      title="Zamknij i rozpocznij (Esc / Enter / Spacja)"
                      aria-label="Zamknij i rozpocznij"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {/* Finishing Key Performance Summary */}
                  {keyChangeAlert.prevKeyName && (
                    <div className="w-full p-2.5 sm:p-3 rounded-xl bg-zinc-950/80 border border-zinc-800 flex flex-col gap-1.5 sm:gap-2 text-xs text-zinc-200">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Podsumowanie poprzedniej tonacji
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-zinc-300">
                          Tonacja: <span className="text-white font-bold">{keyChangeAlert.prevKeyName}</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] uppercase font-bold text-zinc-400">Twoja prędkość:</span>
                          <strong className="font-mono font-black text-amber-400 text-xs sm:text-sm">
                            {keyChangeAlert.prevKeyPace !== undefined && keyChangeAlert.prevKeyPace !== null
                              ? `${keyChangeAlert.prevKeyPace.toFixed(2)} NPM`
                              : '—'}
                          </strong>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-zinc-800/80">
                        {/* Status czy rekord został pobity */}
                        <div className="flex items-center gap-2">
                          {keyChangeAlert.isNewRecord ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="px-2 py-0.5 rounded-md bg-emerald-400 text-black text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-xs">
                                🏆 {keyChangeAlert.wasFirstRecord ? 'Nowy rekord!' : 'Rekord pobity!'}
                              </span>
                              {keyChangeAlert.previousRecordPace && !keyChangeAlert.wasFirstRecord && keyChangeAlert.prevKeyPace && (
                                <span className="text-[10px] text-emerald-400 font-mono font-bold">
                                  (+{(keyChangeAlert.prevKeyPace - keyChangeAlert.previousRecordPace).toFixed(2)} NPM)
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
                              <span className="px-1.5 py-0.5 rounded-md bg-zinc-800 text-zinc-300 text-[10px] font-medium border border-zinc-700">
                                Nie pobito rekordu
                              </span>
                              {keyChangeAlert.previousRecordPace ? (
                                <div className="flex items-center gap-1 text-[11px]">
                                  <span className="text-zinc-400 text-[10px] uppercase font-bold">Rekord:</span>
                                  <strong className="text-amber-300 font-mono font-bold">
                                    {keyChangeAlert.previousRecordPace.toFixed(2)} NPM
                                  </strong>
                                </div>
                              ) : null}
                            </div>
                          )}
                        </div>

                        {/* Z którego miejsca na które rekord zawędrował */}
                        {keyChangeAlert.rankText && (
                          <div className="flex items-center gap-1 font-mono font-black text-[10px] bg-zinc-800/90 text-amber-300 px-2 py-0.5 rounded-md border border-zinc-700 shrink-0 ml-auto">
                            <span className="text-[9px] font-sans font-medium text-zinc-400 mr-0.5 uppercase tracking-wider">
                              Miejsce:
                            </span>
                            <span>{keyChangeAlert.rankText}</span>
                            {keyChangeAlert.rankImproved && (
                              <span className="text-emerald-400 font-black text-xs leading-none">
                                ▲
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {keyChangeAlert.droppedFromPool && keyChangeAlert.remainingPoolCount !== undefined && (
                        <div className="text-[11px] font-semibold text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 rounded-lg px-2.5 py-1 flex items-center justify-between gap-2">
                          <span>Pakiet wypada z puli po pobiciu rekordu</span>
                          <span className="font-mono font-black text-emerald-400 shrink-0">
                            Pozostało: {keyChangeAlert.remainingPoolCount}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Informational tip */}
                  <div className="text-[11px] text-zinc-400 flex items-center gap-1.5">
                    <Clock size={13} className="text-amber-400 shrink-0" />
                    <span>Czas dla nowej tonacji zacznie się liczyć po kliknięciu krzyżyka lub przycisku poniżej.</span>
                  </div>

                  {/* Prominent Action Button */}
                  <button
                    onClick={dismissKeyChangeAlert}
                    className="w-full py-2 sm:py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-[0.99] text-zinc-950 font-black text-xs sm:text-sm tracking-wide shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <span>Rozpocznij nową tonację</span>
                    <span className="text-[10px] bg-black/20 text-zinc-950 px-1.5 py-0.5 rounded-md font-mono font-bold">✕</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Melody Completion Summary Overlay */}
          <AnimatePresence>
            {melodyCompletionSummary && (
              <motion.div
                key={`melody-done-${melodyCompletionSummary.melodyId}`}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ type: 'spring', damping: 22, stiffness: 260 }}
                className="absolute inset-0 z-40 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-zinc-950/92 backdrop-blur-md rounded-xl border-2 border-indigo-500/50 shadow-2xl overflow-y-auto"
              >
                <div className="relative w-full max-w-sm sm:max-w-md p-3.5 sm:p-5 rounded-2xl bg-zinc-900/95 border border-indigo-500/40 text-white shadow-2xl flex flex-col gap-3 my-auto">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`p-2 rounded-xl border shrink-0 ${
                        melodyCompletionSummary.isPoolExhausted
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                          : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-400'
                      }`}>
                        {melodyCompletionSummary.isPoolExhausted ? <Trophy className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <div className={`text-[10px] uppercase font-bold tracking-wider ${
                          melodyCompletionSummary.isPoolExhausted ? 'text-amber-400' : 'text-emerald-400'
                        }`}>
                          {melodyCompletionSummary.isPoolExhausted
                            ? 'Koniec ćwiczenia — cała pula ukończona!'
                            : 'Melodia ukończona!'}
                        </div>
                        <div className="text-base sm:text-lg font-black text-white truncate">
                          {melodyCompletionSummary.title}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {melodyCompletionSummary.keySignature}
                          {melodyCompletionSummary.keySignature !== melodyCompletionSummary.originalKeySignature
                            ? ` (transpozycja z ${melodyCompletionSummary.originalKeySignature})`
                            : ''}
                          {' • '}{melodyCompletionSummary.measuresCount} taktów ({melodyCompletionSummary.totalNotes} nut)
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMelodyCompletionSummary(null)}
                      className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 transition-all shrink-0 cursor-pointer"
                      aria-label="Zamknij"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800">
                      <div className="text-[10px] uppercase font-bold text-zinc-400">Czas</div>
                      <div className="text-sm font-black text-white">
                        {Math.floor(melodyCompletionSummary.durationSecs / 60)}m {melodyCompletionSummary.durationSecs % 60}s
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800">
                      <div className="text-[10px] uppercase font-bold text-zinc-400">Tempo</div>
                      <div className="text-sm font-black text-indigo-400">
                        {melodyCompletionSummary.paceNpm.toFixed(1)} NPM
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800">
                      <div className="text-[10px] uppercase font-bold text-zinc-400">Pomyłki</div>
                      <div className={`text-sm font-black ${
                        melodyCompletionSummary.mistakes === 0 ? 'text-emerald-400' : 'text-amber-400'
                      }`}>
                        {melodyCompletionSummary.mistakes}
                      </div>
                    </div>
                  </div>

                  {melodyCompletionSummary.isNewBest && (
                    <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5">
                      <Trophy size={14} className="text-amber-400 shrink-0" />
                      <span>
                        Nowy rekord melodii!
                        {melodyCompletionSummary.previousBest ? ` (poprzednio: ${melodyCompletionSummary.previousBest.toFixed(1)} NPM)` : ''}
                      </span>
                    </div>
                  )}

                  {melodyCompletionSummary.poolMode && melodyCompletionSummary.poolTotalCount !== undefined && (
                    <div className={`px-3 py-2 rounded-xl border text-xs flex flex-col gap-1 ${
                      melodyCompletionSummary.isPoolExhausted
                        ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200'
                        : 'bg-indigo-500/15 border-indigo-500/35 text-indigo-200'
                    }`}>
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span className="flex items-center gap-1.5">
                          <Shuffle size={13} className="shrink-0" />
                          <span>
                            Pula ({melodyCompletionSummary.poolDifficulty === 'Łatwa'
                              ? 'Proste'
                              : melodyCompletionSummary.poolDifficulty === 'Średnia'
                              ? 'Średnie'
                              : melodyCompletionSummary.poolDifficulty === 'Zaawansowana'
                              ? 'Zaawansowane'
                              : melodyCompletionSummary.poolDifficulty === 'Kolędy'
                              ? 'Kolędy'
                              : 'Wszystkie'})
                          </span>
                        </span>
                        <span className="font-mono">
                          {melodyCompletionSummary.poolCompletedCount}/{melodyCompletionSummary.poolTotalCount}
                        </span>
                      </div>
                      <div className="text-[11px] opacity-90">
                        {melodyCompletionSummary.isPoolExhausted
                          ? 'Wszystkie melodie z tej puli zostały zagrane bez powtórzeń. Świetna robota — to koniec ćwiczenia!'
                          : `Ukończona melodia wypadła z puli. Do wylosowania pozostało: ${melodyCompletionSummary.poolRemainingCount}.`}
                      </div>
                    </div>
                  )}

                  {/* Global Key Lock selector for subsequent melodies */}
                  <div className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="completion-global-key" className="text-[10px] uppercase font-bold tracking-wider text-zinc-400">
                        Tonacja kolejnych utworów
                      </label>
                      {globalMelodyKey !== 'original' && (
                        <span className="text-[10px] font-bold text-purple-300 bg-purple-500/20 px-1.5 py-0.5 rounded">
                          Wymuszona dla wszystkich
                        </span>
                      )}
                    </div>
                    <select
                      id="completion-global-key"
                      value={globalMelodyKey}
                      onChange={(e) => handleChangeGlobalMelodyKey(e.target.value as 'original' | MelodyKeySignature, false)}
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-bold outline-none cursor-pointer ${
                        globalMelodyKey !== 'original'
                          ? 'bg-purple-950/70 border-purple-500/60 text-purple-100'
                          : 'bg-zinc-900 border-zinc-700 text-zinc-100'
                      }`}
                    >
                      <option value="original">Oryginalna (każda melodia we własnej)</option>
                      {ALL_MELODY_KEYS.map((k) => (
                        <option key={k} value={k}>
                          Wymuś: {getMelodyKeyLabel(k)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {melodyCompletionSummary.poolMode && melodyCompletionSummary.isPoolExhausted ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          handleResetMelodyPool(melodyCompletionSummary.poolDifficulty);
                          setMelodyCompletionSummary(null);
                        }}
                        className="py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 border border-zinc-700 transition-all cursor-pointer"
                      >
                        <CheckCircle2 size={14} />
                        <span>Zakończ ćwiczenie</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handlePickRandomMelodyFromPool(true, true);
                        }}
                        className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/20 transition-all cursor-pointer"
                      >
                        <RotateCw size={14} />
                        <span>Ćwicz pulę od nowa</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectMelody(melodyCompletionSummary.melodyId, true)}
                        className="py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 border border-zinc-700 transition-all cursor-pointer"
                      >
                        <RotateCw size={14} />
                        <span>Zagraj ponownie</span>
                      </button>
                      {melodyCompletionSummary.poolMode ? (
                        <button
                          type="button"
                          onClick={() => handlePickRandomMelodyFromPool(true, false)}
                          className="py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-600/20 transition-all cursor-pointer"
                        >
                          <Shuffle size={14} />
                          <span>Losuj następną ({melodyCompletionSummary.poolRemainingCount})</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const filteredPool = melodyDifficultyFilter !== 'Wszystkie'
                              ? allMelodies.filter(m => m.difficulty === melodyDifficultyFilter)
                              : allMelodies;
                            const pool = filteredPool.some(m => m.id === melodyCompletionSummary.melodyId)
                              ? filteredPool
                              : allMelodies;
                            const idx = pool.findIndex(m => m.id === melodyCompletionSummary.melodyId);
                            const nextMelody = pool[(idx + 1) % pool.length];
                            handleSelectMelody(nextMelody.id, true);
                          }}
                          className="py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-600/20 transition-all cursor-pointer"
                        >
                          <span>Następna melodia</span>
                          <ArrowRight size={14} />
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setMelodyCompletionSummary(null);
                        setSettingsModalTab('melodies');
                        setShowSettingsModal(true);
                      }}
                      className="text-indigo-300 hover:text-indigo-200 font-semibold cursor-pointer underline underline-offset-2"
                    >
                      Wybierz inną melodię
                    </button>
                    <button
                      type="button"
                      onClick={handleSwitchToRandomMode}
                      className="text-zinc-400 hover:text-white font-semibold cursor-pointer"
                    >
                      Wróć do trybu losowego
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Landscape Corner Info & Controls Side Dock */}
        {isLandscape && !isLandscapeHudCollapsed && (
          <aside
            aria-label="Panel sterowania i informacji"
            className="w-[206px] sm:w-[238px] lg:w-[270px] shrink-0 flex flex-col justify-start gap-1.5 min-h-0"
          >
            {/* Primary Controls & Mode Box (relative z-40 without overflow clipping so dropdown never clips) */}
            <div className={`relative z-40 rounded-xl border p-1.5 sm:p-2 flex flex-col gap-1.5 shrink-0 ${
              isDarkMode ? 'bg-zinc-900/95 border-zinc-800 text-zinc-100' : 'bg-white border-neutral-200 text-neutral-900'
            }`}>
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={handleTogglePlayPause}
                  className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg font-semibold text-xs py-1.5 px-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isPlaying
                      ? (isDarkMode ? 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700 border border-zinc-700' : 'bg-neutral-200 text-neutral-800 hover:bg-neutral-300')
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                  <span>{isPlaying ? 'Pause' : 'Start'}</span>
                </button>

                <div
                  className={`flex items-center gap-1 px-1.5 py-1 text-xs font-mono font-bold tabular-nums shrink-0 ${
                    isDarkMode ? 'text-zinc-200' : 'text-neutral-800'
                  }`}
                  title={audioInputStatus.isMicActive || audioInputStatus.isMidiConnected ? 'Tryb słuchania: brak kar punktowych' : 'Punkty i czas'}
                >
                  <Trophy size={12} className="text-yellow-500 shrink-0" />
                  <span>{score}</span>
                  {startTime && (
                    <span className={`text-[10px] font-normal opacity-75 ${isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}`}>
                      · {elapsedMinutes}m
                    </span>
                  )}
                </div>

                <div className="relative shrink-0" ref={moreMenuRef}>
                  <button
                    type="button"
                    onClick={() => setShowMoreMenu(prev => !prev)}
                    className={`relative p-1.5 rounded-lg border transition-colors cursor-pointer ${
                      showMoreMenu
                        ? (isDarkMode ? 'bg-zinc-800 border-zinc-600 text-white' : 'bg-neutral-200 border-neutral-300 text-neutral-900')
                        : (isDarkMode ? 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800' : 'bg-neutral-50 border-neutral-200 text-neutral-600 hover:bg-neutral-100')
                    }`}
                    title="Więcej opcji"
                    aria-label="Więcej opcji"
                  >
                    <MoreVertical size={14} />
                    {(!isOnline || !soundEnabled || deferredPrompt) && (
                      <span className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full border ${
                        isDarkMode ? 'border-zinc-900' : 'border-white'
                      } ${
                        !isOnline ? 'bg-amber-500' : !soundEnabled ? 'bg-red-500' : 'bg-blue-500'
                      }`} />
                    )}
                  </button>
                  {showMoreMenu && renderMoreMenuPopover()}
                </div>

                <button
                  type="button"
                  onClick={() => setIsLandscapeHudCollapsed(true)}
                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                    isDarkMode ? 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800' : 'bg-neutral-50 border-neutral-200 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100'
                  }`}
                  title="Zwiń panel do rogu, aby powiększyć partyturę"
                  aria-label="Zwiń panel boczny"
                >
                  <PanelRightClose size={14} />
                </button>
              </div>

              {/* Listening + Skip Row */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowAudioInputModal(true)}
                  className={`flex-1 min-w-0 flex items-center justify-center gap-1.5 rounded-lg border py-1 px-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                    audioInputStatus.isMicActive || audioInputStatus.isMidiConnected
                      ? (isDarkMode ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300' : 'bg-emerald-50 border-emerald-400 text-emerald-800')
                      : (isDarkMode ? 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800' : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100')
                  }`}
                  title="Słuchanie pianina i kalibracja dźwięków (Mikrofon / MIDI)"
                >
                  {audioInputStatus.isMicActive ? (
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                  ) : audioInputStatus.isMidiConnected ? (
                    <Radio size={12} className="text-emerald-500 shrink-0" />
                  ) : (
                    <Mic size={12} className="shrink-0" />
                  )}
                  <span className="truncate">
                    {audioInputStatus.isMicActive
                      ? (audioInputStatus.detectedPitches.length > 0 ? audioInputStatus.detectedPitches.map(remapPitch).join('+') : 'Słucham...')
                      : audioInputStatus.isMidiConnected
                      ? 'MIDI aktywne'
                      : 'Słuchaj / MIDI'}
                  </span>
                  {(transposeOffset !== 0 || Object.keys(customPitchMap).length > 0) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" title="Kalibracja dźwięków jest aktywna" />
                  )}
                </button>

                {isPlaying && isListeningActive && (
                  <button
                    type="button"
                    onClick={skipCurrentBeat}
                    className={`flex items-center gap-1 rounded-lg font-semibold text-[11px] px-2 py-1 border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isDarkMode
                        ? 'bg-amber-950/40 hover:bg-amber-900/60 text-amber-300 border-amber-600/50'
                        : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                    }`}
                    title="Pomiń to uderzenie nut"
                  >
                    <SkipForward size={12} className="text-amber-500 shrink-0" />
                    <span>Pomiń</span>
                  </button>
                )}
              </div>

              {/* Parameters / Melody Trigger */}
              <button
                type="button"
                onClick={() => {
                  setSettingsModalTab(activeMelody ? 'melodies' : 'random');
                  setShowSettingsModal(true);
                }}
                className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg border text-left text-[11px] transition-colors cursor-pointer ${
                  activeMelody
                    ? (isDarkMode ? 'bg-indigo-950/50 border-indigo-500/40 text-indigo-200 hover:bg-indigo-950/70' : 'bg-indigo-50 border-indigo-200 text-indigo-900 hover:bg-indigo-100')
                    : isPracticeFromRecordsActive
                    ? (isDarkMode ? 'bg-amber-950/40 border-amber-500/40 text-amber-200 hover:bg-amber-950/60' : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100')
                    : (isDarkMode ? 'bg-zinc-950 border-zinc-800 text-zinc-200 hover:bg-zinc-800' : 'bg-neutral-50 border-neutral-200 text-neutral-800 hover:bg-neutral-100')
                }`}
                title={activeMelody
                  ? `Ćwiczona melodia: ${activeMelody.title}. Kliknij, aby zmienić melodię lub parametry.`
                  : 'Otwórz parametry ćwiczenia'}
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  {activeMelody ? (
                    <ListMusic size={13} className="text-indigo-500 shrink-0" />
                  ) : isPracticeFromRecordsActive ? (
                    <Target size={13} className="text-amber-500 shrink-0" />
                  ) : (
                    <SlidersHorizontal size={13} className="text-blue-500 shrink-0" />
                  )}
                  <span className="font-semibold truncate">
                    {activeMelody ? (
                      activeMelody.title
                    ) : (
                      <>
                        {selectedKeySignature === 'Random' && !isPracticeFromRecordsActive
                          ? `Los(${activeKeySignature.replace(' Major', '')})`
                          : activeKeySignature.replace(' Major', '')}
                        {' · '}
                        {selectedMaxNotes === 'Random' && !isPracticeFromRecordsActive ? `N?(${activeMaxNotes})` : `${activeMaxNotes}n`}
                        {' · '}
                        {getLedgerOption(ledgerLines).compactName}
                        {activeUseAccidentals ? ' · ♯♭' : ''}
                      </>
                    )}
                  </span>
                </div>
                <ChevronDown size={12} className="opacity-60 shrink-0" />
              </button>
            </div>

            {/* Scrollable Secondary Info Stack (Melody progress, Record training, Pace tracker) */}
            {(activeMelody || isPracticeFromRecordsActive || showPaceTracker) && (
              <div className="flex flex-col gap-1.5 min-h-0 overflow-y-auto pr-0.5">
                {activeMelody && activeMelodyKey && (() => {
                  const recKey = getMelodyRecordKey(activeMelody.id, activeMelodyKey, activeMelody.keySignature);
                  const bestVal = melodyBestPace[recKey];
                  return (
                    <div className={`rounded-xl border p-2 flex flex-col gap-1.5 ${
                      isDarkMode ? 'bg-zinc-900/90 border-zinc-800 text-zinc-200' : 'bg-white border-neutral-200 text-neutral-800'
                    }`}>
                      <div className="flex items-center justify-between gap-1 text-[10px] tabular-nums">
                        <span className={`font-semibold truncate ${isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}`}>
                          {activeMelody.difficulty} · Takt {melodyMeasureIndex + 1}/{activeMelody.measures.length}
                        </span>
                        {bestVal ? (
                          <span className="font-bold text-amber-500 shrink-0">
                            {bestVal.toFixed(1)} NPM
                          </span>
                        ) : null}
                      </div>

                      <div className={`w-full h-1.5 rounded-full overflow-hidden ${
                        isDarkMode ? 'bg-zinc-800' : 'bg-neutral-200'
                      }`}>
                        <div
                          className="h-full bg-indigo-500 transition-all duration-300"
                          style={{ width: `${melodyProgressPct}%` }}
                        />
                      </div>

                      <div className="flex items-center gap-1">
                        <select
                          value={activeMelodyKey}
                          onChange={(e) => handleChangeMelodyKey(activeMelody.id, e.target.value as MelodyKeySignature)}
                          aria-label="Tonacja melodii"
                          title={`Transponuj melodię (oryginał: ${activeMelody.keySignature})`}
                          className={`flex-1 min-w-0 text-[10px] font-bold px-1.5 py-1 rounded-lg border outline-none cursor-pointer ${
                            activeMelodyKey !== activeMelody.keySignature
                              ? (isDarkMode ? 'bg-purple-950/70 border-purple-500/60 text-purple-200' : 'bg-purple-100 border-purple-300 text-purple-900')
                              : (isDarkMode ? 'bg-zinc-950 border-zinc-700 text-zinc-200' : 'bg-neutral-50 border-neutral-300 text-neutral-800')
                          }`}
                        >
                          {ALL_MELODY_KEYS.map((k) => (
                            <option key={k} value={k}>
                              {k === activeMelody.keySignature ? `${k} (oryg.)` : k}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => handleSelectMelody(activeMelody.id, isPlaying)}
                          className={`p-1 rounded-lg border cursor-pointer transition-colors shrink-0 ${
                            isDarkMode ? 'bg-zinc-950 border-zinc-700 text-indigo-300 hover:bg-zinc-800' : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                          }`}
                          title="Zacznij melodię od 1. taktu"
                          aria-label="Od nowa"
                        >
                          <RotateCw size={12} />
                        </button>

                        <button
                          type="button"
                          onClick={handleSwitchToRandomMode}
                          className={`p-1 rounded-lg border cursor-pointer transition-colors shrink-0 ${
                            isDarkMode ? 'bg-zinc-950 border-zinc-700 text-zinc-400 hover:text-white hover:bg-zinc-800' : 'bg-neutral-50 border-neutral-200 text-neutral-600 hover:bg-neutral-100'
                          }`}
                          title="Wróć do trybu losowego"
                          aria-label="Tryb losowy"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {!activeMelody && isPracticeFromRecordsActive && (
                  <div className={`rounded-xl border p-2 flex items-center justify-between gap-1.5 text-[11px] ${
                    isDarkMode ? 'bg-amber-950/35 border-amber-500/40 text-amber-200' : 'bg-amber-50 border-amber-300 text-amber-900'
                  }`}>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold truncate tabular-nums">
                        Trening: {selectedRecordKeysForTraining.filter(k => (highScores[k] || 0) > 0).length} zest. · co {rotationIntervalMeasures}t
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowRecordsModal(true)}
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 cursor-pointer"
                      >
                        Zmień
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPracticeFromRecordsActive(false)}
                        className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                        aria-label="Wyłącz trening rekordów"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                )}

                {showPaceTracker && (
                  <div className={`rounded-xl border p-2 flex flex-col gap-1 text-[11px] font-mono tabular-nums ${
                    isDarkMode ? 'bg-zinc-900/90 border-zinc-800 text-zinc-300' : 'bg-white border-neutral-200 text-neutral-700'
                  }`}>
                    <div className="flex items-center justify-between gap-1">
                      <span className={isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}>Tempo</span>
                      <strong className={`flex items-center gap-1 font-bold ${isDarkMode ? 'text-zinc-100' : 'text-neutral-900'}`}>
                        <span>{currentPace !== null ? `${currentPace.toFixed(1)} NPM` : '—'}</span>
                        {currentPace !== null && paceTrend === 'up' && <ArrowUp size={11} className="text-emerald-500 stroke-[3]" />}
                        {currentPace !== null && paceTrend === 'down' && <ArrowDown size={11} className="text-rose-500 stroke-[3]" />}
                      </strong>
                    </div>

                    {activeMelody && activeMelodyKey ? (() => {
                      const recKey = getMelodyRecordKey(activeMelody.id, activeMelodyKey, activeMelody.keySignature);
                      const bestVal = melodyBestPace[recKey];
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsModalTab('melodies');
                            setShowSettingsModal(true);
                          }}
                          className="flex items-center justify-between gap-1 text-left hover:opacity-80 cursor-pointer"
                        >
                          <span className={isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}>Rekord</span>
                          <strong className="text-amber-500 font-bold">
                            {bestVal ? `${bestVal.toFixed(1)} NPM` : '—'}
                          </strong>
                        </button>
                      );
                    })() : (
                      <button
                        type="button"
                        onClick={() => setShowRecordsModal(true)}
                        className="flex items-center justify-between gap-1 text-left hover:opacity-80 cursor-pointer"
                      >
                        <span className={isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}>
                          Rekord {(() => {
                            const effectiveRank = (currentPace !== null && projectedRank !== null) ? projectedRank : currentConfigRank;
                            return effectiveRank ? `#${effectiveRank}` : '';
                          })()}
                        </span>
                        <strong className={sessionBeatenKeys.has(configKey) ? 'text-emerald-500 font-bold' : 'text-amber-500 font-bold'}>
                          {configRecord > 0 ? `${configRecord.toFixed(1)} NPM` : '—'}
                        </strong>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
        </div>

        {/* Piano Section (hidden when user chooses full-screen staves in listening mode) */}
        {!isPianoHidden && (
          <section className="w-full relative shrink-0">
            <Piano
              onNotePress={handlePianoPress}
              activeNotes={activePianoNotes}
              ledgerLines={activeMelody && (ledgerLines === 1 || ledgerLines === '1') ? '2' : ledgerLines}
              isCompact={isCompact}
              isDarkMode={isDarkMode}
            />
          </section>
        )}
      </main>

      {/* History Dialog Overlay */}
      <AnimatePresence>
        {showHistory && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowHistory(false)}
              className="absolute inset-0 bg-black/65 backdrop-blur-xs"
            />

            {/* Modal Content */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className={`relative w-full max-w-lg rounded-2xl shadow-2xl border flex flex-col max-h-[80vh] overflow-hidden ${
                isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-100 shadow-black/80' : 'bg-white border-neutral-200 text-neutral-900 shadow-neutral-300'
              }`}
            >
              {/* Header */}
              <div className={`p-4 border-b flex items-center justify-between ${
                isDarkMode ? 'border-zinc-800' : 'border-neutral-100'
              }`}>
                <div className="flex items-center gap-2">
                  <Clock className="text-blue-500 w-5 h-5" />
                  <h2 className="text-lg font-bold tracking-tight">Historia ostatnich ćwiczeń</h2>
                </div>
                <button
                  onClick={() => setShowHistory(false)}
                  className={`p-1.5 rounded-full transition-colors ${
                    isDarkMode ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-neutral-100 text-neutral-500'
                  }`}
                >
                  ✕
                </button>
              </div>

              {/* Stats Summary Panel */}
              {(history.length > 0 || startDateTime) && (
                <div className={`px-4 py-3 border-b flex justify-around items-center gap-4 text-center ${
                  isDarkMode ? 'border-zinc-800/60 bg-zinc-950/35' : 'border-neutral-100 bg-neutral-50/50'
                }`}>
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-neutral-800 dark:text-zinc-400 tracking-wider">Łączny czas gry</span>
                    <strong className="text-sm font-black text-blue-600 dark:text-blue-400">
                      {totalMins} min {remSecs} sek
                    </strong>
                  </div>
                  <div className={`w-px h-8 ${isDarkMode ? 'bg-zinc-800' : 'bg-neutral-200'}`} />
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-neutral-800 dark:text-zinc-400 tracking-wider">Liczba sesji</span>
                    <strong className="text-sm font-black text-neutral-900 dark:text-zinc-200">
                      {history.length}
                    </strong>
                  </div>
                  <div className={`w-px h-8 ${isDarkMode ? 'bg-zinc-800' : 'bg-neutral-200'}`} />
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-neutral-800 dark:text-zinc-400 tracking-wider">Zdobyte punkty</span>
                    <strong className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                      {totalScore}
                    </strong>
                  </div>
                </div>
              )}

              {/* Selection & Summed Duration Bar */}
              {history.length > 0 && (
                <div className={`px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 transition-colors ${
                  selectedHistoryItems.length > 0
                    ? (isDarkMode ? 'border-blue-500/40 bg-blue-950/35 text-blue-100' : 'border-blue-200 bg-blue-50 text-blue-950')
                    : (isDarkMode ? 'border-zinc-800/60 bg-zinc-900/60 text-zinc-400' : 'border-neutral-100 bg-neutral-50/70 text-neutral-600')
                }`}>
                  {selectedHistoryItems.length > 0 ? (
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-bold uppercase tracking-wide opacity-80 tabular-nums">
                          Zaznaczono: {selectedHistoryItems.length}
                        </span>
                        <span aria-hidden="true" className="opacity-40">·</span>
                        <span className="text-xs sm:text-sm font-black text-blue-600 dark:text-blue-400 tabular-nums">
                          Suma czasu: {selectedHistoryMins} min {selectedHistoryRemSecs} sek
                          {selectedHistoryRemSecs > 0 ? ` (${selectedHistoryDecimalMins} min)` : ''}
                        </span>
                      </div>
                      <span className="text-[11px] opacity-80 tabular-nums">
                        Łączny wynik zaznaczonych: +{selectedHistoryTotalScore} pkt
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs">
                      Zaznacz wpisy poniżej, aby zsumować czas ćwiczeń
                    </span>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                    {selectedHistoryItems.length < history.length && (
                      <button
                        type="button"
                        onClick={() => setSelectedHistoryIds(history.map(h => h.id))}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          isDarkMode
                            ? 'border-zinc-700 bg-zinc-800/80 text-zinc-200 hover:bg-zinc-700'
                            : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100'
                        }`}
                      >
                        Zaznacz wszystkie
                      </button>
                    )}
                    {selectedHistoryItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedHistoryIds([])}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          isDarkMode
                            ? 'border-zinc-700 bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700'
                            : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100'
                        }`}
                      >
                        Odznacz
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* List */}
              <div className="p-4 overflow-y-auto flex-1 custom-scrollbar space-y-3">
                {/* Active/In-Progress Session */}
                {startDateTime && (
                  <div
                    className={`p-3 rounded-xl border border-dashed flex justify-between items-center transition-all animate-pulse ${
                      isDarkMode ? 'bg-blue-950/20 border-blue-800/50 text-blue-300' : 'bg-blue-50/50 border-blue-200 text-blue-900'
                    }`}
                  >
                    <div className="flex flex-col gap-1.5 items-start">
                      <span className="text-xs font-bold text-blue-800 dark:text-blue-400 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        Aktualna sesja (w toku)
                      </span>
                      <div className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border ${
                        isDarkMode 
                          ? 'bg-blue-950/60 text-blue-100 border-blue-800/60' 
                          : 'bg-blue-900 text-white border-blue-950 shadow-xs'
                      }`}>
                        <Clock size={12} className="text-blue-300 dark:text-blue-400" />
                        <span>
                          Czas gry: <strong className="font-extrabold text-white">{activeMinutes} min {activeSeconds} sek</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex flex-col items-end">
                        <span className="text-[10px] uppercase font-bold text-neutral-800 dark:text-zinc-400 tracking-wider">Wynik</span>
                        <span className="text-sm font-mono font-black text-blue-600 dark:text-blue-400">+{score}</span>
                      </div>
                    </div>
                  </div>
                )}

                {history.length === 0 && !startDateTime ? (
                  <div className="text-center py-10 flex flex-col items-center justify-center gap-2">
                    <Music className={`w-8 h-8 ${isDarkMode ? 'text-zinc-700' : 'text-neutral-300'}`} />
                    <p className={`text-sm ${isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}`}>
                      Brak zapisanych sesji ćwiczeń.
                    </p>
                    <p className={`text-xs ${isDarkMode ? 'text-zinc-600' : 'text-neutral-400'} max-w-xs`}>
                      Zacznij grać i kliknij Pause lub Reset, aby zapisać swoją sesję w historii.
                    </p>
                  </div>
                ) : (
                  history.map((item) => {
                    const isSelected = selectedHistoryIdSet.has(item.id);
                    return (
                      <div
                        key={item.id}
                        role="checkbox"
                        aria-checked={isSelected}
                        tabIndex={0}
                        onClick={() => toggleHistorySelection(item.id)}
                        onKeyDown={(e) => {
                          if (e.key === ' ' || e.key === 'Enter') {
                            e.preventDefault();
                            toggleHistorySelection(item.id);
                          }
                        }}
                        className={`p-3 rounded-xl border flex justify-between items-center gap-3 transition-all cursor-pointer select-none ${
                          isSelected
                            ? (isDarkMode
                                ? 'bg-blue-950/35 border-blue-500/60 ring-1 ring-blue-500/30'
                                : 'bg-blue-50/80 border-blue-400 ring-1 ring-blue-300/60')
                            : (isDarkMode
                                ? 'bg-zinc-950/40 border-zinc-800/80 hover:bg-zinc-950/80'
                                : 'bg-neutral-50/50 border-neutral-200/80 hover:bg-neutral-50')
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={`shrink-0 ${
                            isSelected
                              ? 'text-blue-500'
                              : (isDarkMode ? 'text-zinc-600' : 'text-neutral-400')
                          }`}>
                            {isSelected ? <CheckSquare size={18} /> : <Square size={18} />}
                          </span>

                          <div className="flex flex-col gap-2 items-start min-w-0">
                            <div className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border ${
                              isDarkMode 
                                ? 'bg-zinc-900 text-zinc-100 border-zinc-850' 
                                : 'bg-zinc-800 text-white border-zinc-900 shadow-xs'
                            }`}>
                              <Calendar size={12} className="text-blue-300 dark:text-blue-400 shrink-0" />
                              <span>
                                Data: <strong className="font-extrabold text-white">{item.date}</strong>
                              </span>
                            </div>
                            <div className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border tabular-nums ${
                              isDarkMode 
                                ? 'bg-zinc-900 text-zinc-100 border-zinc-850' 
                                : 'bg-zinc-800 text-white border-zinc-900 shadow-xs'
                            }`}>
                              <Clock size={12} className="text-blue-300 dark:text-blue-400" />
                              <span>
                                Czas gry: <strong className="font-extrabold text-white">{(item.minutes ?? 0)} min {(item.seconds ?? 0)} sek</strong>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="flex flex-col items-end">
                            <span className="text-[10px] uppercase font-bold text-neutral-800 dark:text-zinc-400 tracking-wider">Wynik</span>
                            <span className="text-sm font-mono font-black text-blue-600 dark:text-blue-400 tabular-nums">+{item.score}</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteHistoryItem(item.id);
                            }}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              isDarkMode ? 'hover:bg-red-950/50 text-zinc-500 hover:text-red-400' : 'hover:bg-red-50 text-neutral-400 hover:text-red-600'
                            }`}
                            title="Usuń ten wpis z historii"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              {history.length > 0 && (
                <div className={`p-3 border-t flex items-center justify-between gap-2 ${
                  isDarkMode ? 'border-zinc-800 bg-zinc-950/20' : 'border-neutral-100 bg-neutral-50/20'
                }`}>
                  <button
                    onClick={handleCleanDuplicates}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                      isDarkMode
                        ? 'border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                        : 'border-neutral-200 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
                    }`}
                    title="Usuń powtarzające się wpisy w historii"
                  >
                    Wyczyść duplikaty
                  </button>

                  {showClearConfirm ? (
                    <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto justify-between sm:justify-end animate-in fade-in slide-in-from-bottom-1 duration-200">
                      <span className="text-xs font-bold text-red-600 dark:text-red-400">
                        Czy na pewno chcesz usunąć całą historię?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setHistory([]);
                            setSelectedHistoryIds([]);
                            localStorage.removeItem('piano_practice_history');
                            setShowClearConfirm(false);
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition-colors shadow-xs"
                        >
                          Tak, usuń
                        </button>
                        <button
                          onClick={() => setShowClearConfirm(false)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                            isDarkMode 
                              ? 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700' 
                              : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                          }`}
                        >
                          Anuluj
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowClearConfirm(true)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-red-500 hover:bg-red-500/10 transition-all border border-transparent hover:border-red-500/20"
                    >
                      Wyczyść historię
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </div>
        )}

        {/* Speed Records Modal */}
        {showRecordsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className={`relative w-full max-w-lg rounded-2xl shadow-2xl border flex flex-col max-h-[85vh] overflow-hidden ${
                isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-100 shadow-black/80' : 'bg-white border-neutral-200 text-neutral-900 shadow-neutral-300'
              }`}
            >
              {/* Header */}
              <div className={`p-4 border-b flex items-center justify-between ${
                isDarkMode ? 'border-zinc-800' : 'border-neutral-100'
              }`}>
                <div className="flex items-center gap-2">
                  <Trophy className="text-amber-500 w-5 h-5" />
                  <div>
                    <h2 className="text-lg font-bold tracking-tight">Tabela rekordów prędkości</h2>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">NPM - Nuty Na Minutę dla poszczególnych opcji</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowRecordsModal(false)}
                  className={`p-1.5 rounded-full transition-colors ${
                    isDarkMode ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-neutral-100 text-neutral-500'
                  }`}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Collapsible View Controls Bar: Sort & Filter */}
              {(Object.entries(highScores) as [string, number][]).filter(([_, scoreVal]) => scoreVal > 0).length > 0 && (
                <div className={`px-3 py-2 border-b text-xs flex flex-col gap-2 ${
                  isDarkMode ? 'border-zinc-800 bg-zinc-950/40' : 'border-neutral-100 bg-neutral-50/70'
                }`}>
                  {/* Buttons Row - strictly compact */}
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {/* Sort toggle button */}
                      <button
                        type="button"
                        onClick={() => setShowAdvancedSortPanel(prev => !prev)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer shadow-2xs ${
                          showAdvancedSortPanel
                            ? 'bg-amber-500/20 border-amber-500 text-amber-500 dark:text-amber-400 ring-1 ring-amber-500/30'
                            : (isDarkMode ? 'bg-zinc-800/90 border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-800' : 'bg-white border-neutral-200 text-neutral-700 hover:text-neutral-900')
                        }`}
                        title="Kliknij, aby rozwinąć panel sortowania"
                      >
                        <SlidersHorizontal size={13} className="text-amber-500 shrink-0" />
                        <span>Sortowanie</span>
                        {showAdvancedSortPanel ? <ChevronUp size={13} className="shrink-0" /> : <ChevronDown size={13} className="shrink-0" />}
                      </button>

                      {/* Filter toggle button */}
                      <button
                        type="button"
                        onClick={() => setShowFilterPanel(prev => !prev)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer shadow-2xs ${
                          showFilterPanel || activeFiltersCount > 0
                            ? 'bg-amber-500/20 border-amber-500 text-amber-500 dark:text-amber-400 ring-1 ring-amber-500/30'
                            : (isDarkMode ? 'bg-zinc-800/90 border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-800' : 'bg-white border-neutral-200 text-neutral-700 hover:text-neutral-900')
                        }`}
                        title="Kliknij, aby rozwinąć panel filtrowania po parametrach"
                      >
                        <Filter size={13} className={activeFiltersCount > 0 ? 'text-amber-500 animate-pulse shrink-0' : 'text-zinc-400 shrink-0'} />
                        <span>Filtrowanie</span>
                        {activeFiltersCount > 0 && (
                          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-amber-400 text-black leading-none">
                            {activeFiltersCount}
                          </span>
                        )}
                        {showFilterPanel ? <ChevronUp size={13} className="shrink-0" /> : <ChevronDown size={13} className="shrink-0" />}
                      </button>
                    </div>

                    {/* Counter & Clear filter */}
                    <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 ml-auto">
                      <span>
                        Widoczne: <strong className="text-amber-500 font-bold">{filteredRecords.length}</strong> z {allValidRecords.length}
                      </span>
                      {activeFiltersCount > 0 && (
                        <button
                          type="button"
                          onClick={resetRecordFilters}
                          className="flex items-center gap-0.5 text-rose-500 hover:underline font-bold cursor-pointer"
                          title="Wyczyść wszystkie aktywne filtry"
                        >
                          <FilterX size={12} />
                          <span>Reset</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expandable Sort Panel */}
                  {showAdvancedSortPanel && (
                    <div className={`p-3 rounded-xl border flex flex-col gap-2.5 animate-in fade-in slide-in-from-top-1 duration-150 ${
                      isDarkMode ? 'bg-zinc-950/90 border-zinc-800' : 'bg-white border-neutral-200 shadow-xs'
                    }`}>
                      {/* Presets */}
                      <div className="flex items-center justify-between flex-wrap gap-1.5 pb-2 border-b border-zinc-800/40">
                        <span className="text-[10px] font-bold text-neutral-400 dark:text-zinc-500 uppercase">
                          Szybkie presety:
                        </span>
                        <div className="flex items-center gap-1 text-[11px] flex-wrap">
                          <button
                            type="button"
                            onClick={() => setSortRules([{ field: 'score', order: 'desc' }])}
                            className={`px-2 py-0.5 rounded-md font-medium transition-all border cursor-pointer ${
                              sortRules.length === 1 && sortRules[0].field === 'score' && sortRules[0].order === 'desc'
                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/40 font-bold'
                                : (isDarkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:text-zinc-200' : 'bg-white border-neutral-200 text-neutral-600 hover:text-neutral-900')
                            }`}
                            title="Sortuj tylko po prędkości NPM (malejąco)"
                          >
                            ⚡ Prędkość
                          </button>
                          <button
                            type="button"
                            onClick={() => setSortRules([
                              { field: 'notes', order: 'desc' },
                              { field: 'ledger', order: 'desc' },
                              { field: 'score', order: 'desc' }
                            ])}
                            className={`px-2 py-0.5 rounded-md font-medium transition-all border cursor-pointer ${
                              sortRules.length === 3 && sortRules[0].field === 'notes' && sortRules[1].field === 'ledger'
                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/40 font-bold'
                                : (isDarkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:text-zinc-200' : 'bg-white border-neutral-200 text-neutral-600 hover:text-neutral-900')
                            }`}
                            title="Sortuj wg trudności: ilość nut, linie, prędkość"
                          >
                            🎼 Trudność
                          </button>
                          <button
                            type="button"
                            onClick={() => setSortRules([
                              { field: 'accCount', order: 'desc' },
                              { field: 'keyName', order: 'asc' },
                              { field: 'score', order: 'desc' }
                            ])}
                            className={`px-2 py-0.5 rounded-md font-medium transition-all border cursor-pointer ${
                              sortRules.length === 3 && sortRules[0].field === 'accCount'
                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/40 font-bold'
                                : (isDarkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:text-zinc-200' : 'bg-white border-neutral-200 text-neutral-600 hover:text-neutral-900')
                            }`}
                            title="Sortuj po ilości znaków przykluczowych, nazwie tonacji i prędkości"
                          >
                            🎵 Tonacja
                          </button>
                        </div>
                      </div>

                      <div className="text-[10px] font-bold text-neutral-400 dark:text-zinc-500 uppercase tracking-wider">
                        Kolejność kryteriów sortowania (priorytet od góry do dołu):
                      </div>

                      {sortRules.map((rule, index) => {
                        const availableFields: SortField[] = [
                          'score', 'notes', 'ledger', 'accCount', 'keyName', 'useAccidentals'
                        ];

                        return (
                          <div key={index} className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                            <span className="text-[11px] font-bold text-amber-500 shrink-0 w-8">
                              #{index + 1}.
                            </span>

                            <select
                              value={rule.field}
                              onChange={(e) => {
                                const newField = e.target.value as SortField;
                                setSortRules(prev => prev.map((r, idx) => idx === index ? { ...r, field: newField } : r));
                              }}
                              className={`flex-1 text-xs px-2.5 py-1.5 rounded-lg border font-medium focus:outline-hidden ${
                                isDarkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-100' : 'bg-neutral-50 border-neutral-300 text-neutral-800'
                              }`}
                            >
                              {availableFields.map(f => (
                                <option key={f} value={f} disabled={sortRules.some((r, idx) => idx !== index && r.field === f)}>
                                  {SORT_FIELD_LABELS[f]}
                                </option>
                              ))}
                            </select>

                            <select
                              value={rule.order}
                              onChange={(e) => {
                                const newOrder = e.target.value as SortOrder;
                                setSortRules(prev => prev.map((r, idx) => idx === index ? { ...r, order: newOrder } : r));
                              }}
                              className={`text-xs px-2.5 py-1.5 rounded-lg border font-semibold focus:outline-hidden ${
                                isDarkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-100' : 'bg-neutral-50 border-neutral-300 text-neutral-800'
                              }`}
                            >
                              <option value="desc">Malejąco ↓</option>
                              <option value="asc">Rosnąco ↑</option>
                            </select>

                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                disabled={index === 0}
                                onClick={() => {
                                  setSortRules(prev => {
                                    const next = [...prev];
                                    const temp = next[index - 1];
                                    next[index - 1] = next[index];
                                    next[index] = temp;
                                    return next;
                                  });
                                }}
                                className={`p-1.5 rounded-md transition-colors disabled:opacity-30 cursor-pointer ${
                                  isDarkMode ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-neutral-100 text-neutral-600'
                                }`}
                                title="Przesuń priorytet wyżej"
                              >
                                <ChevronUp size={14} />
                              </button>
                              <button
                                type="button"
                                disabled={index === sortRules.length - 1}
                                onClick={() => {
                                  setSortRules(prev => {
                                    const next = [...prev];
                                    const temp = next[index + 1];
                                    next[index + 1] = next[index];
                                    next[index] = temp;
                                    return next;
                                  });
                                }}
                                className={`p-1.5 rounded-md transition-colors disabled:opacity-30 cursor-pointer ${
                                  isDarkMode ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-neutral-100 text-neutral-600'
                                }`}
                                title="Przesuń priorytet niżej"
                              >
                                <ChevronDown size={14} />
                              </button>
                            </div>

                            {sortRules.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSortRules(prev => prev.filter((_, idx) => idx !== index));
                                }}
                                className="p-1.5 rounded-md transition-colors text-red-500 hover:bg-red-500/10 cursor-pointer"
                                title="Usuń ten warunek"
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>
                        );
                      })}

                      {sortRules.length < 6 && (
                        <button
                          type="button"
                          onClick={() => {
                            const used = new Set(sortRules.map(r => r.field));
                            const available: SortField[] = ['score', 'notes', 'ledger', 'accCount', 'keyName', 'useAccidentals'];
                            const nextUnused = available.find(f => !used.has(f));
                            if (nextUnused) {
                              setSortRules(prev => [...prev, { field: nextUnused, order: 'desc' }]);
                            }
                          }}
                          className="mt-1 self-start flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                        >
                          <Plus size={14} /> Dodaj kolejny warunek sortowania
                        </button>
                      )}
                    </div>
                  )}

                  {/* Expandable Filter Panel */}
                  {showFilterPanel && (
                    <div className={`p-3 rounded-xl border grid grid-cols-2 sm:grid-cols-4 gap-2.5 animate-in fade-in slide-in-from-top-1 duration-150 ${
                      isDarkMode ? 'bg-zinc-950/90 border-zinc-800' : 'bg-white border-neutral-200 shadow-xs'
                    }`}>
                      {/* Key Signature Filter */}
                      <div className="flex flex-col gap-1">
                        <div className="text-[10px] font-bold text-neutral-400 dark:text-zinc-500 uppercase flex items-center justify-between">
                          <span>Tonacja</span>
                          {recordFilters.keySignature !== 'all' && (
                            <button
                              type="button"
                              onClick={() => setRecordFilters(prev => ({ ...prev, keySignature: 'all' }))}
                              className="text-amber-500 hover:underline lowercase font-semibold cursor-pointer"
                            >
                              reset
                            </button>
                          )}
                        </div>
                        <select
                          value={recordFilters.keySignature}
                          onChange={(e) => setRecordFilters(prev => ({ ...prev, keySignature: e.target.value }))}
                          className={`w-full text-xs px-2 py-1.5 rounded-lg border outline-none focus:ring-1 focus:ring-amber-500 transition-colors ${
                            recordFilters.keySignature !== 'all'
                              ? 'border-amber-500/60 bg-amber-500/10 text-amber-600 dark:text-amber-300 font-bold'
                              : (isDarkMode ? 'bg-zinc-800/90 border-zinc-700 text-zinc-200' : 'bg-neutral-50 border-neutral-300 text-neutral-800')
                          }`}
                        >
                          <option value="all">Wszystkie ({allValidRecords.length})</option>
                          {availableKeysInRecords.map(k => (
                            <option key={k} value={k}>
                              {k} ({allValidRecords.filter(([recKey]) => parseConfigKey(recKey)?.keySignature === k).length})
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Max Notes Filter */}
                      <div className="flex flex-col gap-1">
                        <div className="text-[10px] font-bold text-neutral-400 dark:text-zinc-500 uppercase flex items-center justify-between">
                          <span>Ilość nut</span>
                          {recordFilters.notes !== 'all' && (
                            <button
                              type="button"
                              onClick={() => setRecordFilters(prev => ({ ...prev, notes: 'all' }))}
                              className="text-amber-500 hover:underline lowercase font-semibold cursor-pointer"
                            >
                              reset
                            </button>
                          )}
                        </div>
                        <select
                          value={recordFilters.notes}
                          onChange={(e) => setRecordFilters(prev => ({ ...prev, notes: e.target.value }))}
                          className={`w-full text-xs px-2 py-1.5 rounded-lg border outline-none focus:ring-1 focus:ring-amber-500 transition-colors ${
                            recordFilters.notes !== 'all'
                              ? 'border-amber-500/60 bg-amber-500/10 text-amber-600 dark:text-amber-300 font-bold'
                              : (isDarkMode ? 'bg-zinc-800/90 border-zinc-700 text-zinc-200' : 'bg-neutral-50 border-neutral-300 text-neutral-800')
                          }`}
                        >
                          <option value="all">Wszystkie (1-5)</option>
                          {[1, 2, 3, 4, 5].map(n => {
                            const count = allValidRecords.filter(([recKey]) => parseConfigKey(recKey)?.rawNotes === n).length;
                            return (
                              <option key={n} value={String(n)} disabled={count === 0}>
                                {n} {n === 1 ? 'nuta' : (n < 5 ? 'nuty' : 'nut')} ({count})
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {/* Ledger Lines Filter */}
                      <div className="flex flex-col gap-1">
                        <div className="text-[10px] font-bold text-neutral-400 dark:text-zinc-500 uppercase flex items-center justify-between">
                          <span>Linie dodane</span>
                          {recordFilters.ledger !== 'all' && (
                            <button
                              type="button"
                              onClick={() => setRecordFilters(prev => ({ ...prev, ledger: 'all' }))}
                              className="text-amber-500 hover:underline lowercase font-semibold cursor-pointer"
                            >
                              reset
                            </button>
                          )}
                        </div>
                        <select
                          value={recordFilters.ledger}
                          onChange={(e) => setRecordFilters(prev => ({ ...prev, ledger: e.target.value }))}
                          className={`w-full text-xs px-2 py-1.5 rounded-lg border outline-none focus:ring-1 focus:ring-amber-500 transition-colors ${
                            recordFilters.ledger !== 'all'
                              ? 'border-amber-500/60 bg-amber-500/10 text-amber-600 dark:text-amber-300 font-bold'
                              : (isDarkMode ? 'bg-zinc-800/90 border-zinc-700 text-zinc-200' : 'bg-neutral-50 border-neutral-300 text-neutral-800')
                          }`}
                        >
                          <option value="all">Wszystkie linie ({allValidRecords.length})</option>
                          <optgroup label="Standardowe (symetryczne)">
                            {ALL_LEDGER_OPTIONS.filter(o => o.group === 'standard').map(opt => {
                              const count = allValidRecords.filter(([recKey]) => {
                                const p = parseConfigKey(recKey);
                                return p.ledgerKey === opt.id || String(p.rawLedger) === opt.id;
                              }).length;
                              return (
                                <option key={opt.id} value={opt.id} disabled={count === 0}>
                                  {opt.name} ({count})
                                </option>
                              );
                            })}
                          </optgroup>
                          <optgroup label="Keyboard C2–C7">
                            {ALL_LEDGER_OPTIONS.filter(o => o.group === 'keyboard').map(opt => {
                              const count = allValidRecords.filter(([recKey]) => {
                                const p = parseConfigKey(recKey);
                                return p.ledgerKey === opt.id;
                              }).length;
                              return (
                                <option key={opt.id} value={opt.id} disabled={count === 0}>
                                  {opt.name} ({count})
                                </option>
                              );
                            })}
                          </optgroup>
                        </select>
                      </div>

                      {/* Accidentals Filter */}
                      <div className="flex flex-col gap-1">
                        <div className="text-[10px] font-bold text-neutral-400 dark:text-zinc-500 uppercase flex items-center justify-between">
                          <span>Znaki</span>
                          {recordFilters.accidentals !== 'all' && (
                            <button
                              type="button"
                              onClick={() => setRecordFilters(prev => ({ ...prev, accidentals: 'all' }))}
                              className="text-amber-500 hover:underline lowercase font-semibold cursor-pointer"
                            >
                              reset
                            </button>
                          )}
                        </div>
                        <select
                          value={recordFilters.accidentals}
                          onChange={(e) => setRecordFilters(prev => ({ ...prev, accidentals: e.target.value }))}
                          className={`w-full text-xs px-2 py-1.5 rounded-lg border outline-none focus:ring-1 focus:ring-amber-500 transition-colors ${
                            recordFilters.accidentals !== 'all'
                              ? 'border-amber-500/60 bg-amber-500/10 text-amber-600 dark:text-amber-300 font-bold'
                              : (isDarkMode ? 'bg-zinc-800/90 border-zinc-700 text-zinc-200' : 'bg-neutral-50 border-neutral-300 text-neutral-800')
                          }`}
                        >
                          <option value="all">Wszystkie</option>
                          <option value="acc">
                            WŁ (ze znakami) ({allValidRecords.filter(([recKey]) => parseConfigKey(recKey)?.rawAccidentals === 1).length})
                          </option>
                          <option value="noacc">
                            WYŁ (bez znaków) ({allValidRecords.filter(([recKey]) => parseConfigKey(recKey)?.rawAccidentals === 0).length})
                          </option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Training with Selected Records Bar */}
              {(Object.entries(highScores) as [string, number][]).filter(([_, scoreVal]) => scoreVal > 0).length > 0 && (
                <div className={`px-4 py-3 border-b text-xs flex flex-col gap-2.5 ${
                  isPracticeFromRecordsActive
                    ? (isDarkMode ? 'bg-amber-950/25 border-amber-500/30' : 'bg-amber-50 border-amber-200')
                    : (isDarkMode ? 'border-zinc-800 bg-zinc-950/50' : 'border-neutral-100 bg-neutral-50/80')
                }`}>
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Target className={`w-4 h-4 shrink-0 ${isPracticeFromRecordsActive ? 'text-amber-400 animate-pulse' : 'text-zinc-400'}`} />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-neutral-900 dark:text-zinc-100">
                            Ćwicz wybrane rekordy
                          </span>
                          {isPracticeFromRecordsActive && (
                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400 text-black shadow-xs">
                              Aktywny
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-zinc-400">
                          Zaznacz rekordy poniżej. Gra co {rotationIntervalMeasures === 4 ? '4 takty' : '8 taktów'} będzie losować parametry wyłącznie z tej wybranej puli.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ml-auto flex-wrap justify-end">
                      <div
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-xl border ${
                          isDarkMode ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-neutral-200'
                        }`}
                        title="Częstotliwość zmiany tonacji i parametrów"
                      >
                        <span className={`text-[10px] font-bold uppercase px-1 ${isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}`}>
                          Zmiana co:
                        </span>
                        {([4, 8] as const).map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => handleRotationIntervalChange(val)}
                            className={`text-[11px] px-2 py-0.5 rounded-lg font-bold transition-all cursor-pointer ${
                              rotationIntervalMeasures === val
                                ? 'bg-amber-500 text-black shadow-xs'
                                : (isDarkMode ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800' : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100')
                            }`}
                          >
                            {val} {val === 4 ? 'takty' : 'taktów'}
                          </button>
                        ))}
                      </div>
                      {isPracticeFromRecordsActive && (
                        <button
                          onClick={() => setIsPracticeFromRecordsActive(false)}
                          className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-red-500/40 text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                        >
                          Wyłącz tryb
                        </button>
                      )}
                      <button
                        onClick={() => startTrainingSelectedRecords()}
                        disabled={selectedRecordKeysForTraining.filter(k => (highScores[k] || 0) > 0).length === 0}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shadow-md cursor-pointer ${
                          selectedRecordKeysForTraining.filter(k => (highScores[k] || 0) > 0).length > 0
                            ? 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black active:scale-95 shadow-amber-500/20'
                            : 'bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-700'
                        }`}
                        title={
                          selectedRecordKeysForTraining.filter(k => (highScores[k] || 0) > 0).length === 0
                            ? 'Zaznacz przynajmniej jeden rekord z listy poniżej'
                            : 'Przygotuj ćwiczenie z rotacją po zaznaczonych rekordach (rozpoczęcie po naciśnięciu Start)'
                        }
                      >
                        <Play size={13} fill="currentColor" />
                        <span>
                          Ćwicz zaznaczone ({selectedRecordKeysForTraining.filter(k => (highScores[k] || 0) > 0).length})
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Selection helpers: Select all, First 5/10/20/30, Deselect, Counter */}
                  <div className="flex items-center justify-between gap-2 text-[11px] pt-1.5 border-t border-zinc-800/40 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={activeFiltersCount > 0 ? selectFilteredRecordsForTraining : selectAllRecordsForTraining}
                        className="text-amber-500 hover:underline font-semibold cursor-pointer"
                      >
                        {activeFiltersCount > 0 ? `Zaznacz widoczne (${filteredRecords.length})` : 'Zaznacz wszystkie'}
                      </button>
                      <span className="text-zinc-500">•</span>
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className={isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}>Pierwsze:</span>
                        {([5, 10, 20, 30] as const).map((count) => {
                          const targetSlice = filteredRecords.slice(0, count).map(([k]) => k);
                          const isTopExact =
                            filteredRecords.length >= count &&
                            selectedRecordKeysForTraining.length === count &&
                            targetSlice.every(k => selectedRecordKeysForTraining.includes(k));
                          return (
                            <button
                              key={count}
                              type="button"
                              disabled={filteredRecords.length === 0}
                              onClick={() => selectTopRecordsForTraining(count)}
                              className={`px-1.5 py-0.5 rounded-md border text-[11px] font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                isTopExact
                                  ? 'bg-amber-500 text-black border-amber-500 shadow-2xs'
                                  : (isDarkMode
                                      ? 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-amber-500/60 hover:text-amber-400'
                                      : 'bg-white border-neutral-300 text-neutral-700 hover:border-amber-500 hover:text-amber-600')
                              }`}
                              title={`Zaznacz pierwsze ${Math.min(count, filteredRecords.length)} z ${filteredRecords.length} rekordów na liście`}
                            >
                              {count}
                            </button>
                          );
                        })}
                      </div>
                      <span className="text-zinc-500">•</span>
                      <button
                        onClick={activeFiltersCount > 0 ? deselectFilteredRecordsForTraining : deselectAllRecordsForTraining}
                        className="text-zinc-400 hover:underline font-medium cursor-pointer"
                      >
                        {activeFiltersCount > 0 ? 'Odznacz widoczne' : 'Odznacz wszystkie'}
                      </button>
                    </div>
                    <span className="text-zinc-400 font-mono text-[11px] shrink-0">
                      Wybrano: <strong className="text-amber-400 font-bold">{selectedRecordKeysForTraining.filter(k => (highScores[k] || 0) > 0).length}</strong> z {allValidRecords.length}
                    </span>
                  </div>
                </div>
              )}

              {/* List of records */}
              <div className="p-3 sm:p-4 overflow-y-auto flex-1 custom-scrollbar space-y-1.5">
                {allValidRecords.length === 0 ? (
                  <div className="text-center py-10 flex flex-col items-center justify-center gap-2">
                    <Trophy className={`w-8 h-8 ${isDarkMode ? 'text-zinc-700' : 'text-neutral-300'}`} />
                    <p className={`text-sm ${isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}`}>
                      Brak zapisanych rekordów prędkości.
                    </p>
                    <p className={`text-xs ${isDarkMode ? 'text-zinc-600' : 'text-neutral-400'} max-w-xs`}>
                      Graj z włączonym śledzeniem tempa, aby automatycznie ustanawiać rekordy prędkości dla poszczególnych tonacji i opcji.
                    </p>
                  </div>
                ) : filteredRecords.length === 0 ? (
                  <div className="text-center py-10 flex flex-col items-center justify-center gap-2">
                    <FilterX className="w-8 h-8 text-amber-500/70" />
                    <p className={`text-sm font-bold ${isDarkMode ? 'text-zinc-200' : 'text-neutral-800'}`}>
                      Brak rekordów spełniających wybrane filtry
                    </p>
                    <p className={`text-xs ${isDarkMode ? 'text-zinc-400' : 'text-neutral-500'} max-w-xs`}>
                      Zmień ustawienia filtrów powyżej lub kliknij przycisk poniżej, aby zresetować filtrowanie.
                    </p>
                    <button
                      type="button"
                      onClick={resetRecordFilters}
                      className="mt-2 px-3 py-1.5 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-400 text-black transition-colors cursor-pointer"
                    >
                      Wyczyść filtry ({activeFiltersCount})
                    </button>
                  </div>
                ) : (
                  filteredRecords.map(([key, scoreVal], idx) => {
                    const parsed = parseConfigKey(key);
                      const isCurrentConfig = key === configKey;
                      const isBeatenInSession = sessionBeatenKeys.has(key);
                      const isSelectedForTraining = selectedRecordKeysForTraining.includes(key);

                      return (
                        <div
                          key={key}
                          className={`px-3 py-2 rounded-xl border flex justify-between items-center transition-all gap-2 sm:gap-3 ${
                            isSelectedForTraining
                              ? (isDarkMode ? 'ring-1 ring-amber-500/50 bg-amber-950/20 border-amber-500/40' : 'ring-1 ring-amber-400 bg-amber-50/70 border-amber-300')
                              : isBeatenInSession
                              ? (isDarkMode ? 'bg-emerald-950/20 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.1)]' : 'bg-emerald-50/90 border-emerald-300')
                              : isCurrentConfig
                              ? (isDarkMode ? 'bg-amber-950/25 border-amber-500/50' : 'bg-amber-50/80 border-amber-300')
                              : (isDarkMode ? 'bg-zinc-950/40 border-zinc-800/80 hover:bg-zinc-950/80' : 'bg-neutral-50/50 border-neutral-200/80 hover:bg-neutral-50')
                          }`}
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            {/* Checkbox for training pool */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleRecordKeyForTraining(key);
                              }}
                              className={`p-0.5 rounded-md transition-colors cursor-pointer shrink-0 ${
                                isSelectedForTraining
                                  ? 'text-amber-500 bg-amber-500/20'
                                  : (isDarkMode ? 'text-zinc-600 hover:text-zinc-400 hover:bg-zinc-800' : 'text-neutral-400 hover:text-neutral-600 hover:bg-neutral-200')
                              }`}
                              title={isSelectedForTraining ? 'Odznacz z puli treningu' : `Zaznacz do puli treningu (losowanie co ${rotationIntervalMeasures === 4 ? '4 takty' : '8 taktów'})`}
                            >
                              {isSelectedForTraining ? (
                                <CheckSquare size={16} className="text-amber-500" />
                              ) : (
                                <Square size={16} />
                              )}
                            </button>

                            <span className="text-xs font-black px-1.5 py-0.5 rounded-md bg-neutral-200 dark:bg-zinc-800 text-black dark:text-zinc-100 font-mono shrink-0">
                              #{idx + 1}
                            </span>

                            {/* Horizontally aligned details */}
                            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                              <span className="font-bold text-xs sm:text-sm text-neutral-900 dark:text-zinc-100 shrink-0">
                                {formatKeySignatureWithAccidentals(parsed.keySignature)}
                              </span>

                              <span className={`px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] border shrink-0 ${
                                isDarkMode ? 'bg-zinc-800/80 border-zinc-700/80 text-zinc-300' : 'bg-white border-neutral-200 text-neutral-600'
                              }`}>
                                {parsed.maxNotesPerSpawn}
                              </span>
                              <span className={`px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] border shrink-0 ${
                                isDarkMode ? 'bg-zinc-800/80 border-zinc-700/80 text-zinc-300' : 'bg-white border-neutral-200 text-neutral-600'
                              }`}>
                                {parsed.ledgerLines}
                              </span>
                              <span className={`px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] border shrink-0 ${
                                isDarkMode ? 'bg-zinc-800/80 border-zinc-700/80 text-zinc-300' : 'bg-white border-neutral-200 text-neutral-600'
                              }`}>
                                {parsed.useAccidentals}
                              </span>

                              {isSelectedForTraining && (
                                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-500 border border-amber-500/40 shrink-0">
                                  Do treningu
                                </span>
                              )}
                              {isCurrentConfig && (
                                <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-amber-400 text-black shadow-xs shrink-0">
                                  Aktualne {initialRank && initialRank !== idx + 1 ? `(#${initialRank} -> #${idx + 1})` : ''}
                                </span>
                              )}
                              {isBeatenInSession && (
                                <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500 text-black animate-pulse shrink-0">
                                  Pobity w tej sesji!
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                            <div className="flex items-baseline gap-1 text-right">
                              <span className="text-[9px] uppercase font-bold text-neutral-400 dark:text-zinc-500 tracking-wider">
                                Rekord:
                              </span>
                              <span className={`text-xs sm:text-sm font-mono font-black ${
                                isBeatenInSession
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : (isDarkMode ? 'text-zinc-200' : 'text-neutral-800')
                              }`}>
                                {scoreVal.toFixed(2)} NPM
                              </span>
                            </div>

                            {/* Button to apply parameters */}
                            {isCurrentConfig ? (
                              <button
                                onClick={() => setShowRecordsModal(false)}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                  isDarkMode
                                    ? 'bg-amber-950/40 text-amber-400 hover:bg-amber-900/50'
                                    : 'bg-amber-50 text-amber-600 hover:bg-amber-100'
                                }`}
                                title="Te parametry są aktualnie wybrane (kliknij, aby zamknąć)"
                              >
                                <CheckCircle2 size={16} />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleApplyRecordConfig(key)}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer active:scale-95 ${
                                  isDarkMode
                                    ? 'hover:bg-blue-950/60 text-zinc-400 hover:text-blue-400'
                                    : 'hover:bg-blue-50 text-neutral-400 hover:text-blue-600'
                                }`}
                                title="Ustaw te parametry i ćwicz"
                              >
                                <Play size={16} fill="currentColor" />
                              </button>
                            )}

                            <button
                              onClick={() => handleDeleteRecord(key)}
                              className={`p-1.5 rounded-lg transition-colors ${
                                isDarkMode ? 'hover:bg-red-950/50 text-zinc-500 hover:text-red-400' : 'hover:bg-red-50 text-neutral-400 hover:text-red-600'
                              }`}
                              title="Usuń ten rekord"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>

              {/* Footer */}
              {(Object.entries(highScores) as [string, number][]).filter(([_, scoreVal]) => scoreVal > 0).length > 0 && (
                <div className={`p-3 border-t flex items-center justify-end ${
                  isDarkMode ? 'border-zinc-800 bg-zinc-950/20' : 'border-neutral-100 bg-neutral-50/20'
                }`}>
                  {showClearRecordsConfirm ? (
                    <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto justify-between sm:justify-end animate-in fade-in slide-in-from-bottom-1 duration-200">
                      <span className="text-xs font-bold text-red-600 dark:text-red-400">
                        Czy na pewno chcesz usunąć wszystkie rekordy?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleClearAllRecords}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition-colors shadow-xs"
                        >
                          Tak, usuń
                        </button>
                        <button
                          onClick={() => setShowClearRecordsConfirm(false)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                            isDarkMode 
                              ? 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700' 
                              : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                          }`}
                        >
                          Anuluj
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowClearRecordsConfirm(true)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-red-500 hover:bg-red-500/10 transition-all border border-transparent hover:border-red-500/20"
                    >
                      Usuń wszystkie rekordy
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Audio & MIDI Input Modal */}
      <AnimatePresence>
        {showAudioInputModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAudioInputModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className={`relative z-10 w-full max-w-lg p-6 rounded-2xl border shadow-2xl transition-colors max-h-[88vh] overflow-y-auto ${
                isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-neutral-200 text-neutral-900'
              }`}
            >
              <div className="flex items-center justify-between pb-4 border-b border-zinc-800/20 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
                    <Mic size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">Słuchanie & Kalibracja Instrumentu</h3>
                    <p className="text-xs text-neutral-500 dark:text-zinc-400">Mikrofon, USB MIDI i dopasowanie dźwięków</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAudioInputModal(false)}
                  className={`p-1.5 rounded-full transition-colors ${
                    isDarkMode ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-neutral-100 text-neutral-500'
                  }`}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mt-4 space-y-4">
                {/* Full-Screen Staves Toggle (Hide On-Screen Piano in Listening Mode) */}
                <label className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                  hidePianoInListeningMode
                    ? (isDarkMode ? 'bg-blue-950/35 border-blue-500/45 text-blue-100' : 'bg-blue-50/90 border-blue-300 text-blue-950')
                    : (isDarkMode ? 'bg-zinc-950/40 border-zinc-800 text-zinc-200' : 'bg-neutral-50 border-neutral-200 text-neutral-800')
                }`}>
                  <div className="flex items-start gap-2.5 min-w-0">
                    {hidePianoInListeningMode ? (
                      <PanelBottomClose size={18} className="text-blue-500 shrink-0 mt-0.5" />
                    ) : (
                      <PanelBottomOpen size={18} className="text-neutral-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold leading-snug">
                        Ukryj klawiaturę pianina w trybie słuchania
                      </div>
                      <div className="text-[11px] text-neutral-500 dark:text-zinc-400 leading-snug mt-0.5">
                        Gdy grasz na prawdziwym instrumencie, pięciolinie zajmują cały ekran — szczególnie czytelne w poziomie.
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={hidePianoInListeningMode}
                    onChange={(e) => setHidePianoInListeningMode(e.target.checked)}
                    className="w-4 h-4 accent-blue-600 rounded shrink-0 cursor-pointer"
                  />
                </label>

                {/* Microphone Section */}
                <div className={`p-4 rounded-xl border transition-all ${
                  audioInputStatus.isMicActive
                    ? (isDarkMode ? 'bg-emerald-950/30 border-emerald-500/40' : 'bg-emerald-50/80 border-emerald-300')
                    : (isDarkMode ? 'bg-zinc-950/40 border-zinc-800' : 'bg-neutral-50 border-neutral-200')
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {audioInputStatus.isMicActive ? <Mic size={18} className="text-emerald-500" /> : <MicOff size={18} className="text-neutral-400" />}
                      <span className="font-semibold text-sm">Mikrofon (Detekcja dźwięku)</span>
                    </div>

                    <button
                      onClick={async () => {
                        if (audioInputStatus.isMicActive) {
                          audioInputService.stopMicrophone();
                          if (!audioInputStatus.isMidiConnected && !isPlaying) {
                            wakeLockService.disable();
                          }
                        } else {
                          // Call synchronously before awaiting getUserMedia to keep user gesture token
                          wakeLockService.enable();
                          const started = await audioInputService.startMicrophone();
                          if (started) {
                            wakeLockService.enable();
                          } else if (!audioInputStatus.isMidiConnected && !isPlaying) {
                            wakeLockService.disable();
                          }
                        }
                      }}
                      className={`px-3 py-1 text-xs font-bold rounded-full transition-all ${
                        audioInputStatus.isMicActive
                          ? 'bg-red-500 text-white hover:bg-red-600'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      {audioInputStatus.isMicActive ? 'Wyłącz' : 'Włącz mikrofon'}
                    </button>
                  </div>

                  <p className="text-xs text-neutral-500 dark:text-zinc-400 leading-relaxed mb-3">
                    Graj pojedyncze nuty lub akordy na prawdziwym pianinie lub keyboardzie. Mikrofon rozpoznaje również kilka nut zagranych jednocześnie — jeśli nie wszystkie zabrzmią naraz, zaliczone nuty pozostają na zielono, a aplikacja czeka na brakujące.
                  </p>

                  {audioInputStatus.micError && (
                    <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-500 text-xs mb-2">
                      ⚠️ {audioInputStatus.micError}
                    </div>
                  )}

                  {audioInputStatus.isMicActive && (
                    <div className="space-y-2.5 pt-2.5 border-t border-emerald-500/20">
                      {/* Audio Level Visualizer Bar with Visual Noise Gate Marker */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold uppercase text-neutral-500 dark:text-zinc-400">
                            Poziom sygnału vs Próg ciszy (Gate)
                          </span>
                          <span className={`font-mono font-bold ${
                            audioInputStatus.currentRms > micCalibration.noiseGateRms
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-neutral-400 dark:text-zinc-500'
                          }`}>
                            RMS {audioInputStatus.currentRms.toFixed(4)} • {audioInputStatus.currentPeakDb > -99 ? `${audioInputStatus.currentPeakDb.toFixed(0)} dB` : 'cisza'}
                          </span>
                        </div>
                        <div className="relative h-3 rounded-full bg-neutral-200 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-75 ${
                              audioInputStatus.currentRms > micCalibration.noiseGateRms
                                ? 'bg-emerald-500'
                                : 'bg-neutral-400 dark:bg-zinc-600'
                            }`}
                            style={{ width: `${Math.min(100, audioInputStatus.volumeLevel * 100)}%` }}
                          />
                          {/* Visual Noise Gate Marker */}
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-amber-500 shadow-[0_0_4px_rgba(245,158,11,0.9)] z-10"
                            style={{ left: `${Math.min(98, Math.max(2, micCalibration.noiseGateRms * 14 * 100))}%` }}
                            title={`Próg ciszy (Noise Gate): ${micCalibration.noiseGateRms.toFixed(4)}`}
                          />
                        </div>
                      </div>

                      {/* Live Polyphonic Chord Detection Badges */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-neutral-500 dark:text-zinc-400 shrink-0">Słyszane składowe (na żywo):</span>
                          {audioInputStatus.detectedFrequency && (
                            <span className="font-mono text-[11px] text-neutral-400 dark:text-zinc-500">
                              ~{audioInputStatus.detectedFrequency} Hz
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 min-h-[28px]">
                          {audioInputStatus.isCalibratingNoise ? (
                            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 animate-pulse">
                              🎙️ Mierzę szum tła pokoju — zachowaj ciszę...
                            </span>
                          ) : audioInputStatus.detectedPitches.length > 0 ? (
                            audioInputStatus.detectedPitches.map((rawP) => {
                              const calibratedP = remapPitch(rawP);
                              return (
                                <span
                                  key={rawP}
                                  className="px-2 py-0.5 rounded-md font-mono font-black text-xs bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                                >
                                  {calibratedP}
                                  {calibratedP !== rawP ? ` (${rawP})` : ''}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-xs italic text-neutral-400 dark:text-zinc-500">
                              Zagraj pojedynczą nutę lub cały akord, aby przetestować...
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Acoustic Microphone & Chord Sensitivity Calibration Panel */}
                  <div className={`mt-3 pt-3 border-t ${isDarkMode ? 'border-zinc-800/80' : 'border-neutral-200'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setShowMicCalibrationPanel(prev => !prev)}
                        className="flex items-center gap-1.5 text-xs font-bold text-left hover:opacity-80 transition-opacity"
                      >
                        <SlidersHorizontal size={14} className="text-emerald-500 shrink-0" />
                        <span>Kalibracja czułości mikrofonu i akordów</span>
                        {showMicCalibrationPanel ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          audioInputService.cancelSampleCapture();
                          const reset = audioInputService.resetMicCalibration();
                          setMicCalibration(reset);
                          setNoiseCalibMessage(null);
                          setLearnReport(null);
                          setLearnStatusMessage(null);
                        }}
                        className="text-[11px] font-semibold text-neutral-500 hover:text-amber-500 dark:text-zinc-400 dark:hover:text-amber-400 flex items-center gap-1 transition-colors"
                        title="Przywróć domyślne parametry mikrofonu"
                      >
                        <RotateCcw size={11} /> Domyślne
                      </button>
                    </div>

                    {showMicCalibrationPanel && (
                      <div className="mt-3 space-y-3">
                        {/* 0. Guided Instrument & Chord-Set Learning Wizard */}
                        {(() => {
                          const guidedSteps = [
                            {
                              id: 'silence',
                              title: 'Krok 1/5: Cisza pokoju',
                              subtitle: 'Zmierz szum tła w pomieszczeniu (2 s)',
                              hint: 'Nie dotykaj klawiszy — aplikacja ustawi próg ciszy tuż ponad szumem mikrofonu.',
                              type: 'silence' as const,
                              pitches: [] as string[]
                            },
                            {
                              id: 'bass',
                              title: 'Krok 2/5: Nuta basowa (lewa ręka)',
                              subtitle: `Zagraj i przytrzymaj samą nutę ${guidedBassPitch}`,
                              hint: 'Pozwala zmierzyć charakterystykę mikrofonu w dolnym rejestrze i wzmocnić słaby bas.',
                              type: 'notes' as const,
                              pitches: [guidedBassPitch]
                            },
                            {
                              id: 'mid',
                              title: 'Krok 3/5: Nuta środkowa (prawa ręka)',
                              subtitle: 'Zagraj i przytrzymaj samą nutę C4',
                              hint: 'Kalibruje równowagę głośności między basem a środkiem skali oraz profil alikwotów.',
                              type: 'notes' as const,
                              pitches: ['C4']
                            },
                            {
                              id: 'triad',
                              title: 'Krok 4/5: Trójdźwięk akordowy',
                              subtitle: 'Zagraj równocześnie C4 + E4 + G4',
                              hint: 'Uczy aplikację wyłapywać cichsze składowe akordu obok najgłośniejszej nuty.',
                              type: 'notes' as const,
                              pitches: ['C4', 'E4', 'G4']
                            },
                            {
                              id: 'octave',
                              title: 'Krok 5/5: Zestaw z oktawą',
                              subtitle: 'Zagraj równocześnie C3 + C4 + E4',
                              hint: 'Dostraja filtr oktawowy tak, aby rzeczywista nuta C4 nad C3 nie była brana za echo.',
                              type: 'notes' as const,
                              pitches: ['C3', 'C4', 'E4']
                            }
                          ];
                          const activeGuidedStep = guidedSteps[Math.min(guidedStepIdx, guidedSteps.length - 1)];
                          const activeExpectedPitches =
                            calibrationWizardMode === 'guided' ? activeGuidedStep.pitches : customTargetPitches;
                          const isBusy = audioInputStatus.isCalibratingNoise || audioInputStatus.isCapturingSample;

                          const runCaptureAndLearn = async (pitches: string[]) => {
                            if (pitches.length === 0) return;
                            wakeLockService.enable();
                            setLearnReport(null);
                            setLearnStatusMessage(null);
                            const sample = await audioInputService.captureSpectrumSample(1150, 9000);
                            if (!sample) {
                              setLearnStatusMessage('Przerwano lub nie wykryto dźwięku w ciągu 9 s — upewnij się, że mikrofon słyszy instrument i spróbuj ponownie.');
                              return;
                            }
                            const report = audioInputService.learnFromTargetNotes(pitches, sample);
                            setMicCalibration(report.config);
                            setLearnReport(report);
                          };

                          const customPresets = [
                            { label: 'C-dur (C4+E4+G4)', notes: ['C4', 'E4', 'G4'] },
                            { label: 'F-dur (F3+A3+C4)', notes: ['F3', 'A3', 'C4'] },
                            { label: 'G7 (G2+D3+F3+B3)', notes: ['G2', 'D3', 'F3', 'B3'] },
                            { label: 'Oktawa (C3+C4+E4)', notes: ['C3', 'C4', 'E4'] },
                            { label: 'Gęsty (C4+D4+E4+G4)', notes: ['C4', 'D4', 'E4', 'G4'] }
                          ];

                          const octaveNoteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

                          return (
                            <div className={`p-3.5 rounded-xl border ${
                              isDarkMode
                                ? 'bg-gradient-to-br from-indigo-950/35 via-zinc-900/80 to-emerald-950/25 border-indigo-500/30'
                                : 'bg-gradient-to-br from-indigo-50/90 via-white to-emerald-50/70 border-indigo-200'
                            }`}>
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                                <div className="flex items-center gap-1.5">
                                  <Sparkles size={15} className="text-indigo-500 shrink-0" />
                                  <span className="text-xs font-bold">Kreator nauki instrumentu i akordów</span>
                                </div>

                                <div className={`inline-flex rounded-lg p-0.5 border text-[11px] font-bold ${
                                  isDarkMode ? 'bg-zinc-950/70 border-zinc-800' : 'bg-white border-neutral-200'
                                }`}>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      setCalibrationWizardMode('guided');
                                      setLearnReport(null);
                                      setLearnStatusMessage(null);
                                    }}
                                    className={`px-2 py-1 rounded-md transition-colors ${
                                      calibrationWizardMode === 'guided'
                                        ? 'bg-indigo-600 text-white'
                                        : 'text-neutral-500 dark:text-zinc-400 hover:text-neutral-800 dark:hover:text-zinc-200'
                                    }`}
                                  >
                                    Kreator 5 kroków
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      setCalibrationWizardMode('custom');
                                      setLearnReport(null);
                                      setLearnStatusMessage(null);
                                    }}
                                    className={`px-2 py-1 rounded-md transition-colors ${
                                      calibrationWizardMode === 'custom'
                                        ? 'bg-indigo-600 text-white'
                                        : 'text-neutral-500 dark:text-zinc-400 hover:text-neutral-800 dark:hover:text-zinc-200'
                                    }`}
                                  >
                                    Własny zestaw nut
                                  </button>
                                </div>
                              </div>

                              {/* Learned Profile Status Badge */}
                              {micCalibration.learnedProfile && (
                                <div className={`mb-2.5 px-2.5 py-1.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-[11px] ${
                                  isDarkMode ? 'bg-emerald-950/35 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                }`}>
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                                    <span className="font-bold">Profil instrumentu aktywny</span>
                                    <span className="opacity-80">
                                      • kroki: {micCalibration.learnedProfile.stepsCompleted}
                                      {micCalibration.learnedProfile.chordSampleCount > 0 ? ` • akordy: ${micCalibration.learnedProfile.chordSampleCount}` : ''}
                                      {micCalibration.learnedProfile.bassSensitivityOffsetDb > 0 ? ` • kompensacja basu: +${micCalibration.learnedProfile.bassSensitivityOffsetDb} dB` : ''}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      const updated = audioInputService.setMicCalibration({ learnedProfile: null });
                                      setMicCalibration(updated);
                                      setLearnReport(null);
                                      setLearnStatusMessage('Wyczyszczono wyuczony profil instrumentu.');
                                    }}
                                    className="text-[10px] font-bold underline hover:opacity-80"
                                  >
                                    Wyczyść profil
                                  </button>
                                </div>
                              )}

                              {calibrationWizardMode === 'guided' ? (
                                <div className="space-y-2.5">
                                  {/* Step Progress Pills */}
                                  <div className="grid grid-cols-5 gap-1">
                                    {guidedSteps.map((st, idx) => (
                                      <button
                                        key={st.id}
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => {
                                          setGuidedStepIdx(idx);
                                          setLearnReport(null);
                                          setLearnStatusMessage(null);
                                        }}
                                        className={`py-1 px-1.5 rounded-md text-[10px] font-bold border transition-all truncate ${
                                          idx === guidedStepIdx
                                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                            : (isDarkMode
                                                ? 'bg-zinc-900/70 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
                                                : 'bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-50')
                                        }`}
                                        title={st.title}
                                      >
                                        {idx + 1}. {idx === 0 ? 'Cisza' : idx === 1 ? 'Bas' : idx === 2 ? 'Środek' : idx === 3 ? 'Akord' : 'Oktawa'}
                                      </button>
                                    ))}
                                  </div>

                                  <div className={`p-3 rounded-lg border ${
                                    isDarkMode ? 'bg-zinc-900/80 border-zinc-800' : 'bg-white border-neutral-200'
                                  }`}>
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div>
                                        <div className="text-xs font-bold">{activeGuidedStep.title}</div>
                                        <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">
                                          {activeGuidedStep.subtitle}
                                        </div>
                                      </div>

                                      {activeGuidedStep.id === 'bass' && (
                                        <div className={`inline-flex rounded-md border text-[10px] font-bold overflow-hidden ${
                                          isDarkMode ? 'border-zinc-700 bg-zinc-950' : 'border-neutral-200 bg-neutral-50'
                                        }`}>
                                          {(['C3', 'C2'] as const).map((bp) => (
                                            <button
                                              key={bp}
                                              type="button"
                                              disabled={isBusy}
                                              onClick={() => {
                                                setGuidedBassPitch(bp);
                                                setLearnReport(null);
                                              }}
                                              className={`px-2 py-0.5 transition-colors ${
                                                guidedBassPitch === bp
                                                  ? 'bg-indigo-600 text-white'
                                                  : 'text-neutral-500 dark:text-zinc-400'
                                              }`}
                                            >
                                              {bp}
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>

                                    <p className="text-[11px] text-neutral-500 dark:text-zinc-400 mt-1">
                                      {activeGuidedStep.hint}
                                    </p>

                                    {activeGuidedStep.pitches.length > 0 && (
                                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                        <span className="text-[10px] uppercase font-bold text-neutral-400 dark:text-zinc-500">
                                          Zagraj do mikrofonu:
                                        </span>
                                        {activeGuidedStep.pitches.map(p => (
                                          <span
                                            key={p}
                                            className="px-2 py-0.5 rounded-md font-mono font-black text-xs bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30"
                                          >
                                            {p}
                                          </span>
                                        ))}
                                      </div>
                                    )}

                                    <div className="mt-3 flex flex-wrap items-center gap-2">
                                      {activeGuidedStep.type === 'silence' ? (
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={async () => {
                                            wakeLockService.enable();
                                            setLearnReport(null);
                                            setLearnStatusMessage(null);
                                            setNoiseCalibMessage(null);
                                            const res = await audioInputService.calibrateAmbientSilence(2000);
                                            if (res) {
                                              setMicCalibration(res.config);
                                              const msg = `Zmierzono ciszę (RMS ${res.rmsP95.toFixed(4)}, ${res.peakDbP90.toFixed(0)} dB) → ustawiono Noise Gate ${res.config.noiseGateRms.toFixed(4)}.`;
                                              setNoiseCalibMessage(msg);
                                              setLearnStatusMessage(msg);
                                            }
                                          }}
                                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                            audioInputStatus.isCalibratingNoise
                                              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 cursor-wait'
                                              : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                                          }`}
                                        >
                                          {audioInputStatus.isCalibratingNoise
                                            ? `Mierzę ciszę... ${Math.round(audioInputStatus.calibrationProgress * 100)}%`
                                            : '🎙️ Rozpocznij pomiar ciszy (2 s)'}
                                        </button>
                                      ) : !audioInputStatus.isCapturingSample ? (
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => runCaptureAndLearn(activeExpectedPitches)}
                                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-all"
                                        >
                                          🎹 Słuchaj i naucz ({activeExpectedPitches.join(' + ')})
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => audioInputService.cancelSampleCapture()}
                                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30 hover:bg-red-500/25 transition-all"
                                        >
                                          Anuluj nasłuch
                                        </button>
                                      )}

                                      {guidedStepIdx < guidedSteps.length - 1 && !isBusy && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setGuidedStepIdx(prev => Math.min(guidedSteps.length - 1, prev + 1));
                                            setLearnReport(null);
                                            setLearnStatusMessage(null);
                                          }}
                                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                                            isDarkMode ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800' : 'border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                                          }`}
                                        >
                                          Następny krok →
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                /* Custom Chord / Note Set Trainer */
                                <div className={`p-3 rounded-lg border space-y-2.5 ${
                                  isDarkMode ? 'bg-zinc-900/80 border-zinc-800' : 'bg-white border-neutral-200'
                                }`}>
                                  <div className="text-[11px] text-neutral-500 dark:text-zinc-400">
                                    Wybierz dowolne 1–5 nut, które chcesz przećwiczyć (np. konkretny akord, który sprawia problem), a następnie zagraj je razem do mikrofonu.
                                  </div>

                                  {/* Quick Chord Presets */}
                                  <div className="flex flex-wrap gap-1">
                                    {customPresets.map(preset => (
                                      <button
                                        key={preset.label}
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => {
                                          setCustomTargetPitches(preset.notes);
                                          setLearnReport(null);
                                          setLearnStatusMessage(null);
                                        }}
                                        className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-colors ${
                                          JSON.stringify(customTargetPitches) === JSON.stringify(preset.notes)
                                            ? 'bg-indigo-600 text-white border-indigo-600'
                                            : (isDarkMode ? 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800' : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100')
                                        }`}
                                      >
                                        {preset.label}
                                      </button>
                                    ))}
                                  </div>

                                  {/* Octave + Note Toggle Grid */}
                                  <div className="space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-zinc-500">
                                        Oktawa do dodania nut:
                                      </span>
                                      <div className="flex items-center gap-1">
                                        {[2, 3, 4, 5].map(oct => (
                                          <button
                                            key={oct}
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => setCustomPickerOctave(oct)}
                                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                              customPickerOctave === oct
                                                ? 'bg-indigo-600 text-white border-indigo-600'
                                                : (isDarkMode ? 'border-zinc-800 text-zinc-400' : 'border-neutral-200 text-neutral-600')
                                            }`}
                                          >
                                            C{oct}
                                          </button>
                                        ))}
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-6 sm:grid-cols-12 gap-1">
                                      {octaveNoteNames.map(name => {
                                        const pitch = `${name}${customPickerOctave}`;
                                        const selected = customTargetPitches.includes(pitch);
                                        return (
                                          <button
                                            key={pitch}
                                            type="button"
                                            disabled={isBusy || (!selected && customTargetPitches.length >= 5)}
                                            onClick={() => {
                                              setLearnReport(null);
                                              setLearnStatusMessage(null);
                                              setCustomTargetPitches(prev => {
                                                if (prev.includes(pitch)) {
                                                  return prev.length > 1 ? prev.filter(x => x !== pitch) : prev;
                                                }
                                                if (prev.length >= 5) return prev;
                                                return [...prev, pitch];
                                              });
                                            }}
                                            className={`py-1 rounded text-[10px] font-mono font-bold border transition-all ${
                                              selected
                                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                                : (isDarkMode
                                                    ? 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800 disabled:opacity-40'
                                                    : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100 disabled:opacity-40')
                                            }`}
                                          >
                                            {pitch}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* Selected Target Set + Learn Action */}
                                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-1">
                                      <span className="text-[10px] font-bold text-neutral-400 dark:text-zinc-500 mr-1">Zestaw:</span>
                                      {customTargetPitches.map(p => (
                                        <button
                                          key={p}
                                          type="button"
                                          disabled={isBusy || customTargetPitches.length <= 1}
                                          onClick={() => setCustomTargetPitches(prev => prev.filter(x => x !== p))}
                                          className="px-2 py-0.5 rounded-md font-mono font-black text-xs bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 hover:bg-red-500/15 hover:text-red-500 transition-colors"
                                          title="Kliknij, aby usunąć nutę z zestawu"
                                        >
                                          {p}
                                        </button>
                                      ))}
                                    </div>

                                    {!audioInputStatus.isCapturingSample ? (
                                      <button
                                        type="button"
                                        disabled={isBusy || customTargetPitches.length === 0}
                                        onClick={() => runCaptureAndLearn(customTargetPitches)}
                                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-all"
                                      >
                                        🎹 Ucz zestawu ({customTargetPitches.length})
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => audioInputService.cancelSampleCapture()}
                                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30"
                                      >
                                        Anuluj nasłuch
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}

                              {/* Live Listening / Recording Banner */}
                              {audioInputStatus.isCalibratingNoise && (
                                <div className="mt-2.5 space-y-1">
                                  <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                    🎙️ Mierzę szum pokoju — zachowaj ciszę ({Math.round(audioInputStatus.calibrationProgress * 100)}%)
                                  </div>
                                  <div className="h-1.5 w-full rounded-full bg-neutral-200 dark:bg-zinc-800 overflow-hidden">
                                    <div
                                      className="h-full bg-amber-500 transition-all duration-75"
                                      style={{ width: `${Math.round(audioInputStatus.calibrationProgress * 100)}%` }}
                                    />
                                  </div>
                                </div>
                              )}

                              {audioInputStatus.isCapturingSample && !isBindingAudioSample && (
                                <div className="mt-2.5 p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 space-y-1.5">
                                  <div className="flex items-center justify-between text-[11px] font-bold text-indigo-600 dark:text-indigo-300">
                                    <span>
                                      {audioInputStatus.captureStage === 'waiting_sound'
                                        ? `🎧 Czekam aż zagrasz: ${activeExpectedPitches.join(' + ')}...`
                                        : `🔴 Nagrywam i analizuję widmo (${Math.round(audioInputStatus.captureProgress * 100)}%)`}
                                    </span>
                                    <span className="font-mono">
                                      {audioInputStatus.currentPeakDb > -99 ? `${audioInputStatus.currentPeakDb.toFixed(0)} dB` : ''}
                                    </span>
                                  </div>
                                  <div className="h-1.5 w-full rounded-full bg-neutral-200 dark:bg-zinc-800 overflow-hidden">
                                    <div
                                      className={`h-full transition-all duration-75 ${
                                        audioInputStatus.captureStage === 'waiting_sound' ? 'bg-indigo-400 animate-pulse w-1/3' : 'bg-emerald-500'
                                      }`}
                                      style={
                                        audioInputStatus.captureStage === 'recording'
                                          ? { width: `${Math.max(8, Math.round(audioInputStatus.captureProgress * 100))}%` }
                                          : undefined
                                      }
                                    />
                                  </div>
                                </div>
                              )}

                              {learnStatusMessage && !isBusy && (
                                <div className={`mt-2 text-[11px] font-medium ${
                                  learnStatusMessage.startsWith('Przerwano')
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }`}>
                                  {learnStatusMessage.startsWith('Przerwano') ? '⚠️' : '✓'} {learnStatusMessage}
                                </div>
                              )}

                              {/* Learning Report Feedback */}
                              {learnReport && !isBusy && (
                                <div className={`mt-2.5 p-3 rounded-lg border space-y-2 text-[11px] ${
                                  learnReport.matchedAllAfter
                                    ? (isDarkMode ? 'bg-emerald-950/30 border-emerald-500/35' : 'bg-emerald-50/90 border-emerald-200')
                                    : (isDarkMode ? 'bg-amber-950/25 border-amber-500/35' : 'bg-amber-50/90 border-amber-200')
                                }`}>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className={`font-bold ${
                                      learnReport.matchedAllAfter ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                                    }`}>
                                      {learnReport.matchedAllAfter
                                        ? `✓ Nauczono! Rozpoznano cały zestaw (${learnReport.expectedPitches.join(' + ')})`
                                        : `⚠️ Wykryto część zestawu — sprawdź szczegóły lub powtórz krok`}
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div>
                                      <div className="text-[10px] font-bold uppercase text-neutral-500 dark:text-zinc-400 mb-1">
                                        Przed nauką:
                                      </div>
                                      <div className="flex flex-wrap gap-1">
                                        {learnReport.detectedBefore.length > 0 ? learnReport.detectedBefore.map(p => (
                                          <span key={p} className="px-1.5 py-0.5 rounded font-mono font-bold bg-zinc-500/15 text-zinc-600 dark:text-zinc-300">
                                            {p}
                                          </span>
                                        )) : <span className="italic text-neutral-400">brak</span>}
                                      </div>
                                    </div>
                                    <div>
                                      <div className="text-[10px] font-bold uppercase text-neutral-500 dark:text-zinc-400 mb-1">
                                        Po nauce:
                                      </div>
                                      <div className="flex flex-wrap gap-1">
                                        {learnReport.detectedAfter.length > 0 ? learnReport.detectedAfter.map(p => {
                                          const isTarget = learnReport.expectedPitches.includes(p);
                                          return (
                                            <span
                                              key={p}
                                              className={`px-1.5 py-0.5 rounded font-mono font-bold border ${
                                                isTarget
                                                  ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                              }`}
                                            >
                                              {p}
                                            </span>
                                          );
                                        }) : <span className="italic text-neutral-400">brak</span>}
                                      </div>
                                    </div>
                                  </div>

                                  {/* Measured per-note levels */}
                                  <div className="flex flex-wrap gap-1.5">
                                    {learnReport.measuredNoteLevels.map(lvl => (
                                      <span
                                        key={lvl.pitch}
                                        className={`px-2 py-0.5 rounded border font-mono text-[10px] ${
                                          isDarkMode ? 'bg-zinc-900/70 border-zinc-800 text-zinc-300' : 'bg-white border-neutral-200 text-neutral-700'
                                        }`}
                                      >
                                        <strong>{lvl.pitch}</strong> {lvl.db} dB (SNR {lvl.snr}, {Math.round(lvl.strengthRatio * 100)}%)
                                      </span>
                                    ))}
                                  </div>

                                  {/* What got tuned */}
                                  <ul className="space-y-0.5 text-neutral-600 dark:text-zinc-300 list-disc list-inside">
                                    {learnReport.adjustmentsSummary.map((line, i) => (
                                      <li key={i}>{line}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* 1. Automatic 2s Room Noise Calibration */}
                        <div className={`p-3 rounded-xl border ${
                          isDarkMode ? 'bg-zinc-900/70 border-zinc-800' : 'bg-white border-neutral-200'
                        }`}>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold">Auto-kalibracja ciszy pokoju (2 s)</div>
                              <div className="text-[11px] text-neutral-500 dark:text-zinc-400">
                                Ustawia próg odcięcia tuż ponad naturalnym szumem tła w pokoju.
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={audioInputStatus.isCalibratingNoise || audioInputStatus.isCapturingSample}
                              onClick={async () => {
                                wakeLockService.enable();
                                setNoiseCalibMessage(null);
                                const res = await audioInputService.calibrateAmbientSilence(2000);
                                if (res) {
                                  setMicCalibration(res.config);
                                  setNoiseCalibMessage(
                                    `Skalibrowano! Szum tła: RMS ${res.rmsP95.toFixed(4)} (${res.peakDbP90.toFixed(0)} dB) → ustawiono próg ${res.config.noiseGateRms.toFixed(4)}.`
                                  );
                                }
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-all ${
                                audioInputStatus.isCalibratingNoise
                                  ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 cursor-wait'
                                  : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                              }`}
                            >
                              {audioInputStatus.isCalibratingNoise
                                ? `Mierzę ciszę... ${Math.round(audioInputStatus.calibrationProgress * 100)}%`
                                : '🎙️ Zmierz ciszę (2 s)'}
                            </button>
                          </div>

                          {audioInputStatus.isCalibratingNoise && (
                            <div className="mt-2 h-1.5 w-full rounded-full bg-neutral-200 dark:bg-zinc-800 overflow-hidden">
                              <div
                                className="h-full bg-amber-500 transition-all duration-75"
                                style={{ width: `${Math.round(audioInputStatus.calibrationProgress * 100)}%` }}
                              />
                            </div>
                          )}

                          {noiseCalibMessage && !audioInputStatus.isCalibratingNoise && (
                            <div className="mt-2 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              ✓ {noiseCalibMessage}
                            </div>
                          )}

                          {!noiseCalibMessage && micCalibration.lastNoiseCalibrationRms !== null && (
                            <div className="mt-1.5 text-[10px] text-neutral-400 dark:text-zinc-500">
                              Ostatni pomiar tła: RMS {micCalibration.lastNoiseCalibrationRms.toFixed(4)}
                              {micCalibration.lastNoiseCalibrationDb !== null ? ` (${micCalibration.lastNoiseCalibrationDb} dB)` : ''}
                            </div>
                          )}
                        </div>

                        {/* 2. Quick Acoustic Presets */}
                        <div>
                          <div className="text-[11px] font-bold text-neutral-500 dark:text-zinc-400 mb-1.5">
                            Szybkie profile akustyczne:
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                            {MIC_CALIBRATION_PRESETS.map((preset) => {
                              const isSelected =
                                Math.abs((preset.patch.secondaryVoiceRatio ?? 0) - micCalibration.secondaryVoiceRatio) < 0.005 &&
                                Math.abs((preset.patch.minPeakDb ?? 0) - micCalibration.minPeakDb) <= 1 &&
                                Math.abs((preset.patch.bassBoostDb ?? 0) - micCalibration.bassBoostDb) <= 0.5;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  title={preset.description}
                                  onClick={() => {
                                    const updated = audioInputService.setMicCalibration(preset.patch);
                                    setMicCalibration(updated);
                                  }}
                                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-all text-center ${
                                    isSelected
                                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                      : (isDarkMode
                                          ? 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                                          : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100')
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 3. Precision Calibration Sliders */}
                        <div className={`p-3 rounded-xl border space-y-3 ${
                          isDarkMode ? 'bg-zinc-900/70 border-zinc-800' : 'bg-white border-neutral-200'
                        }`}>
                          {/* Slider: Secondary Voice Sensitivity */}
                          <div>
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="font-semibold">Czułość cichych składowych w akordzie</span>
                              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                {Math.round(micCalibration.secondaryVoiceRatio * 100)}% progu
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.03}
                              max={0.25}
                              step={0.01}
                              value={micCalibration.secondaryVoiceRatio}
                              onChange={(e) => {
                                const updated = audioInputService.setMicCalibration({ secondaryVoiceRatio: parseFloat(e.target.value) });
                                setMicCalibration(updated);
                              }}
                              className="w-full accent-emerald-500 cursor-pointer"
                            />
                            <div className="flex justify-between text-[10px] text-neutral-400 dark:text-zinc-500">
                              <span>← Wyłapuje najcichsze nuty akordu</span>
                              <span>Tylko główne głosy →</span>
                            </div>
                          </div>

                          {/* Slider: Noise Gate RMS */}
                          <div>
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="font-semibold">Próg ciszy (Noise Gate RMS)</span>
                              <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                                {micCalibration.noiseGateRms.toFixed(4)}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.0015}
                              max={0.020}
                              step={0.0005}
                              value={micCalibration.noiseGateRms}
                              onChange={(e) => {
                                const updated = audioInputService.setMicCalibration({ noiseGateRms: parseFloat(e.target.value) });
                                setMicCalibration(updated);
                              }}
                              className="w-full accent-amber-500 cursor-pointer"
                            />
                            <div className="flex justify-between text-[10px] text-neutral-400 dark:text-zinc-500">
                              <span>← Bardzo ciche pianino</span>
                              <span>Mocne odcięcie szumu →</span>
                            </div>
                          </div>

                          {/* Slider: Min Peak dB */}
                          <div>
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="font-semibold">Minimalna głośność dźwięku (dB)</span>
                              <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                                {micCalibration.minPeakDb} dB
                              </span>
                            </div>
                            <input
                              type="range"
                              min={-82}
                              max={-45}
                              step={1}
                              value={micCalibration.minPeakDb}
                              onChange={(e) => {
                                const updated = audioInputService.setMicCalibration({ minPeakDb: parseInt(e.target.value, 10) });
                                setMicCalibration(updated);
                              }}
                              className="w-full accent-blue-500 cursor-pointer"
                            />
                            <div className="flex justify-between text-[10px] text-neutral-400 dark:text-zinc-500">
                              <span>← Słyszy odległe/ciche tony (-82 dB)</span>
                              <span>Tylko głośne (-45 dB) →</span>
                            </div>
                          </div>

                          {/* Slider: Min SNR dB */}
                          <div>
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="font-semibold">Kontrast tonu nad szumem (SNR)</span>
                              <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                                {micCalibration.minSnrDb.toFixed(1)} dB
                              </span>
                            </div>
                            <input
                              type="range"
                              min={7.5}
                              max={18.0}
                              step={0.5}
                              value={micCalibration.minSnrDb}
                              onChange={(e) => {
                                const updated = audioInputService.setMicCalibration({ minSnrDb: parseFloat(e.target.value) });
                                setMicCalibration(updated);
                              }}
                              className="w-full accent-blue-500 cursor-pointer"
                            />
                            <div className="flex justify-between text-[10px] text-neutral-400 dark:text-zinc-500">
                              <span>← Łatwiej łapie gęste akordy</span>
                              <span>Mniej fałszywych szumów →</span>
                            </div>
                          </div>

                          {/* Slider: Octave Suppression */}
                          <div>
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="font-semibold">Tłumienie ech oktawowych</span>
                              <span className="font-mono font-bold text-purple-600 dark:text-purple-400">
                                {Math.round(micCalibration.octaveSuppression * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.05}
                              max={0.95}
                              step={0.05}
                              value={micCalibration.octaveSuppression}
                              onChange={(e) => {
                                const updated = audioInputService.setMicCalibration({ octaveSuppression: parseFloat(e.target.value) });
                                setMicCalibration(updated);
                              }}
                              className="w-full accent-purple-500 cursor-pointer"
                            />
                            <div className="flex justify-between text-[10px] text-neutral-400 dark:text-zinc-500">
                              <span>← Łatwiej słyszy oktawy (np. C3+C4)</span>
                              <span>Odrzuca alikwoty →</span>
                            </div>
                          </div>

                          {/* Slider: Bass Boost */}
                          <div>
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="font-semibold">Wzmocnienie basu (&lt;220 Hz)</span>
                              <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                +{micCalibration.bassBoostDb.toFixed(1)} dB
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={15}
                              step={0.5}
                              value={micCalibration.bassBoostDb}
                              onChange={(e) => {
                                const updated = audioInputService.setMicCalibration({ bassBoostDb: parseFloat(e.target.value) });
                                setMicCalibration(updated);
                              }}
                              className="w-full accent-indigo-500 cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* MIDI USB Section */}
                <div className={`p-4 rounded-xl border transition-all ${
                  audioInputStatus.isMidiConnected
                    ? (isDarkMode ? 'bg-blue-950/30 border-blue-500/40' : 'bg-blue-50/80 border-blue-300')
                    : (isDarkMode ? 'bg-zinc-950/40 border-zinc-800' : 'bg-neutral-50 border-neutral-200')
                }`}>
                  <div className="flex items-center gap-2 mb-2">
                    <Radio size={18} className={audioInputStatus.isMidiConnected ? 'text-blue-500' : 'text-neutral-400'} />
                    <span className="font-semibold text-sm">Keyboard / Pianino USB MIDI</span>
                  </div>

                  <p className="text-xs text-neutral-500 dark:text-zinc-400 leading-relaxed mb-3">
                    Podłącz cyfrowe pianino przez kabel USB. Przeglądarka automatycznie odczyta wciskane klawisze i całe akordy bez opóźnień.
                  </p>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-zinc-800/20 dark:border-zinc-800">
                    <span className="text-neutral-500 dark:text-zinc-400">Stan połączenia:</span>
                    <span className={`font-semibold ${audioInputStatus.isMidiConnected ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-400'}`}>
                      {audioInputStatus.isMidiConnected
                        ? `🔌 Podłączono: ${audioInputStatus.midiDeviceName || 'MIDI Device'}`
                        : 'Nie wykryto urządzenia USB MIDI'}
                    </span>
                  </div>
                </div>

                {/* Instrument Sound Calibration & Remapping Section */}
                <div className={`p-4 rounded-xl border transition-all ${
                  transposeOffset !== 0 || Object.keys(customPitchMap).length > 0 || (micCalibration.soundBindings?.length ?? 0) > 0
                    ? (isDarkMode ? 'bg-amber-950/20 border-amber-500/40' : 'bg-amber-50/80 border-amber-300')
                    : (isDarkMode ? 'bg-zinc-950/40 border-zinc-800' : 'bg-neutral-50 border-neutral-200')
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal size={18} className={transposeOffset !== 0 || Object.keys(customPitchMap).length > 0 || (micCalibration.soundBindings?.length ?? 0) > 0 ? "text-amber-500" : "text-neutral-400"} />
                      <span className="font-semibold text-sm">Kalibracja i Remapowanie Dźwięków</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setShowCalibrationHelp(prev => !prev)}
                        className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold transition-all border ${
                          showCalibrationHelp
                            ? (isDarkMode ? 'bg-blue-950/60 border-blue-500/60 text-blue-300' : 'bg-blue-100 border-blue-300 text-blue-700')
                            : (isDarkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:text-zinc-200' : 'bg-neutral-100 border-neutral-300 text-neutral-600 hover:text-neutral-900')
                        }`}
                        title="Pokaż lub ukryj podpowiedź jak skalibrować dźwięki"
                      >
                        <Lightbulb size={13} className={showCalibrationHelp ? "text-amber-400 fill-amber-400/30" : ""} />
                        <span>Instrukcja</span>
                        {showCalibrationHelp ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                      {(transposeOffset !== 0 || Object.keys(customPitchMap).length > 0 || (micCalibration.soundBindings?.length ?? 0) > 0) && (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                          AKTYWNA
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-neutral-500 dark:text-zinc-400 leading-relaxed mb-3">
                    Jeśli aplikacja nie rozpoznaje niższych dźwięków z pianina lub myli wybrane klawisze, zagraj konkretny dźwięk i przypisz go bezpośrednio do nuty w aplikacji.
                  </p>

                  {/* Step-by-Step Calibration Help Guide Box */}
                  <AnimatePresence>
                    {showCalibrationHelp && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className={`overflow-hidden mb-3.5 rounded-xl border ${
                          isDarkMode
                            ? 'bg-blue-950/25 border-blue-500/30 text-blue-100'
                            : 'bg-blue-50/90 border-blue-200 text-neutral-800 shadow-xs'
                        }`}
                      >
                        <div className="p-3.5 space-y-2.5">
                          <div className="flex items-center gap-2 pb-2 border-b border-blue-500/20">
                            <Lightbulb size={16} className="text-amber-500 shrink-0" />
                            <h4 className="font-bold text-xs text-blue-700 dark:text-blue-300">
                              Jak łatwo przypisać lub skalibrować dźwięki instrumentu?
                            </h4>
                          </div>

                          <div className="space-y-2 text-xs leading-relaxed">
                            <div className="flex items-start gap-2">
                              <span className="font-mono font-bold text-[11px] px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5">
                                1
                              </span>
                              <div>
                                <strong className="text-neutral-900 dark:text-zinc-100">Przypisz zagrany dźwięk z pianina (najlepsze dla niskich tonów):</strong>
                                <p className="text-neutral-600 dark:text-zinc-300 text-[11px] mt-0.5">
                                  Wybierz docelową nutę w aplikacji (np. <strong>C2</strong>, <strong>A1</strong> lub <strong>F2</strong>), kliknij <strong>„🎙️ Zagraj dźwięk i przypisz”</strong> i uderz ten klawisz na swoim pianinie (~1 s). Aplikacja zapamięta jego dokładne brzmienie nawet jeśli wcześniej go nie rozpoznawała.
                                </p>
                              </div>
                            </div>

                            <div className="flex items-start gap-2">
                              <span className="font-mono font-bold text-[11px] px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5">
                                2
                              </span>
                              <div>
                                <strong className="text-neutral-900 dark:text-zinc-100">Lub skoryguj oktawę / nazwę nuty:</strong>
                                <p className="text-neutral-600 dark:text-zinc-300 text-[11px] mt-0.5">
                                  Użyj <strong>Transpozycji ogólnej</strong> (-12 / +12), jeśli całe pianino jest przesunięte o oktawę, albo <strong>Mapowania nazwy nuty</strong> dla pojedynczego klawisza.
                                </p>
                              </div>
                            </div>

                            <div className="flex items-start gap-2">
                              <span className="font-mono font-bold text-[11px] px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5">
                                3
                              </span>
                              <div>
                                <strong className="text-neutral-900 dark:text-zinc-100">Sprawdź w podglądzie na żywo:</strong>
                                <p className="text-neutral-600 dark:text-zinc-300 text-[11px] mt-0.5">
                                  Zagraj klawisz ponownie – w polu <strong>„Podgląd na żywo”</strong> u dołu pojawi się już właściwa nuta gotowa do gry.
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-blue-500/15 flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-zinc-400">
                            <Radio size={13} className="text-blue-500 shrink-0" />
                            <span>
                              <strong>Porada MIDI:</strong> Jeśli posiadasz keyboard/pianino ze złączem USB, podłącz je kablem USB — komunikacja cyfrowa wykrywa najniższe klawisze bez mikrofonu.
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* 0. Direct Acoustic Sound-to-Note Binding (learns actual sound spectrum) */}
                  <div className={`p-3 rounded-xl border mb-3 space-y-2.5 ${
                    isDarkMode ? 'bg-indigo-950/25 border-indigo-500/35' : 'bg-indigo-50/70 border-indigo-200 shadow-xs'
                  }`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                          <Mic size={14} className="shrink-0" />
                          <span>Przypisz zagrany dźwięk do konkretnej nuty w aplikacji</span>
                        </h4>
                        <p className="text-[11px] text-neutral-600 dark:text-zinc-400 mt-0.5">
                          Idealne dla niskich klawiszy (np. A1–B2), których mikrofon nie wykrywa automatycznie lub myli z wyższą oktawą.
                        </p>
                      </div>
                      {(micCalibration.soundBindings?.length ?? 0) > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30">
                          Nauczone: {micCalibration.soundBindings.length}
                        </span>
                      )}
                    </div>

                    {/* Target Note Selector by Octave */}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[10px] font-bold uppercase text-neutral-500 dark:text-zinc-400">
                          1. Wybierz nutę docelową w aplikacji:
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          {[
                            { oct: 1, label: 'A0–B1 (Najniższe)' },
                            { oct: 2, label: 'Okt. 2 (Bas)' },
                            { oct: 3, label: 'Okt. 3' },
                            { oct: 4, label: 'Okt. 4' },
                            { oct: 5, label: 'Okt. 5' }
                          ].map(item => (
                            <button
                              key={item.oct}
                              type="button"
                              disabled={isBindingAudioSample || audioInputStatus.isCalibratingNoise || audioInputStatus.isCapturingSample}
                              onClick={() => setSoundBindOctaveGroup(item.oct)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                                soundBindOctaveGroup === item.oct
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : (isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200' : 'bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-100')
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-6 sm:grid-cols-12 gap-1">
                        {(soundBindOctaveGroup === 1
                          ? ['A0', 'A#0', 'B0', ...CHROMATIC_NOTE_NAMES.map(n => `${n}1`)]
                          : CHROMATIC_NOTE_NAMES.map(n => `${n}${soundBindOctaveGroup}`)
                        ).map(pitch => {
                          const isSelected = soundBindTargetPitch === pitch;
                          const isAlreadyBound = (micCalibration.soundBindings || []).some(b => b.targetPitch === pitch);
                          return (
                            <button
                              key={pitch}
                              type="button"
                              disabled={isBindingAudioSample || audioInputStatus.isCalibratingNoise || audioInputStatus.isCapturingSample}
                              onClick={() => {
                                setSoundBindTargetPitch(pitch);
                                setCalibrationTargetOutput(pitch);
                                setSoundBindMessage(null);
                              }}
                              className={`py-1 rounded text-[10px] font-mono font-bold border transition-all relative ${
                                isSelected
                                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                  : isAlreadyBound
                                    ? (isDarkMode ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300' : 'bg-emerald-50 border-emerald-300 text-emerald-700')
                                    : (isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800' : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100')
                              }`}
                              title={isAlreadyBound ? `${pitch} ma już przypisaną próbkę` : `Wybierz ${pitch}`}
                            >
                              {pitch}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-neutral-500 dark:text-zinc-400">Wybrana nuta:</span>
                        <span className="px-2 py-0.5 rounded-md font-mono font-black text-xs bg-indigo-600 text-white">
                          {soundBindTargetPitch}
                        </span>
                      </div>

                      {!(isBindingAudioSample && audioInputStatus.isCapturingSample) ? (
                        <button
                          type="button"
                          disabled={audioInputStatus.isCalibratingNoise || audioInputStatus.isCapturingSample}
                          onClick={handleCaptureAndBindSound}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white shadow-xs transition-all flex items-center gap-1.5"
                        >
                          <Mic size={13} />
                          <span>Zagraj dźwięk i przypisz do {soundBindTargetPitch}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            audioInputService.cancelSampleCapture();
                            setIsBindingAudioSample(false);
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30 hover:bg-red-500/25 transition-all"
                        >
                          Anuluj nasłuch
                        </button>
                      )}
                    </div>

                    {/* Live Capture Progress inside Sound Binding Card */}
                    {isBindingAudioSample && audioInputStatus.isCapturingSample && (
                      <div className="p-2.5 rounded-lg bg-indigo-500/15 border border-indigo-500/35 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                          <span>
                            {audioInputStatus.captureStage === 'waiting_sound'
                              ? `🎧 Czekam — zagraj i przytrzymaj klawisz dla ${soundBindTargetPitch}...`
                              : `🔴 Nagrywam brzmienie dla ${soundBindTargetPitch} (${Math.round(audioInputStatus.captureProgress * 100)}%)`}
                          </span>
                          <span className="font-mono">
                            {audioInputStatus.currentPeakDb > -99 ? `${audioInputStatus.currentPeakDb.toFixed(0)} dB` : ''}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-neutral-200 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-75 ${
                              audioInputStatus.captureStage === 'waiting_sound' ? 'bg-indigo-400 animate-pulse w-1/3' : 'bg-emerald-500'
                            }`}
                            style={
                              audioInputStatus.captureStage === 'recording'
                                ? { width: `${Math.max(8, Math.round(audioInputStatus.captureProgress * 100))}%` }
                                : undefined
                            }
                          />
                        </div>
                      </div>
                    )}

                    {soundBindMessage && !isBindingAudioSample && (
                      <div className={`text-[11px] font-medium ${
                        soundBindMessage.type === 'warn'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}>
                        {soundBindMessage.type === 'warn' ? '⚠️' : '✓'} {soundBindMessage.text}
                      </div>
                    )}

                    {/* List of Active Learned Sound Bindings */}
                    {(micCalibration.soundBindings?.length ?? 0) > 0 && (
                      <div className="pt-1 space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {micCalibration.soundBindings.map((binding) => (
                          <div
                            key={binding.id}
                            className={`flex items-center justify-between p-2 rounded-lg text-xs border ${
                              isDarkMode ? 'bg-zinc-900/90 border-zinc-800' : 'bg-white border-indigo-100'
                            }`}
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-neutral-700 dark:text-zinc-200">
                                🔊 Próbka z pianina
                              </span>
                              <span className="text-[10px] font-mono text-neutral-400 dark:text-zinc-500">
                                ({binding.peakDb.toFixed(0)} dB{binding.detectedRawPitch ? `, surowo: ${binding.detectedRawPitch}` : ''})
                              </span>
                              <span className="text-indigo-500 font-bold">➔</span>
                              <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                                {binding.targetPitch}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = audioInputService.removeSoundBinding(binding.id);
                                setMicCalibration(updated);
                              }}
                              className="p-1 rounded text-neutral-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                              title={`Usuń przypisanie dla ${binding.targetPitch}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 1. Global Transpose Offset */}
                  <div className={`p-3 rounded-xl border mb-3 ${
                    isDarkMode ? 'bg-zinc-900/80 border-zinc-800' : 'bg-white border-neutral-200 shadow-xs'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold flex items-center gap-1.5 flex-wrap">
                        <span>Transpozycja ogólna (półtony):</span>
                        <span className={`font-mono text-xs px-2 py-0.5 rounded ${
                          transposeOffset === 0
                            ? (isDarkMode ? 'bg-zinc-800 text-zinc-400' : 'bg-neutral-100 text-neutral-600')
                            : 'bg-amber-500 text-white font-bold'
                        }`}>
                          {transposeOffset > 0 ? `+${transposeOffset}` : transposeOffset} {transposeOffset === 0 ? '(Brak)' : (Math.abs(transposeOffset) === 12 ? '(1 oktawa)' : 'półtonów')}
                        </span>
                      </label>
                      {transposeOffset !== 0 && (
                        <button
                          onClick={() => setTransposeOffset(0)}
                          className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                        >
                          <RotateCcw size={12} /> Resetuj
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {[-12, -2, -1, 0, 1, 2, 12].map(offset => (
                        <button
                          key={offset}
                          onClick={() => setTransposeOffset(offset)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all border ${
                            transposeOffset === offset
                              ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                              : (isDarkMode
                                  ? 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
                                  : 'bg-neutral-100 border-neutral-200 text-neutral-700 hover:bg-neutral-200')
                          }`}
                        >
                          {offset === 0 ? '0' : (offset > 0 ? `+${offset}` : offset)}
                          {Math.abs(offset) === 12 ? ' (oktawa)' : ''}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 2. Custom Key/Note Mapping Rules */}
                  <div className={`p-3 rounded-xl border mb-3 ${
                    isDarkMode ? 'bg-zinc-900/80 border-zinc-800' : 'bg-white border-neutral-200 shadow-xs'
                  }`}>
                    <h4 className="text-xs font-bold mb-2">Ręczne przypisanie konkretnej nazwy nuty</h4>
                    
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mb-3">
                      {/* Source/Detected Note */}
                      <div className="flex-1 flex flex-col gap-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold text-neutral-500 dark:text-zinc-400">Słychać z pianina:</span>
                          <button
                            onClick={() => setIsCapturingInput(prev => !prev)}
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded transition-all ${
                              isCapturingInput
                                ? 'bg-red-500 text-white animate-pulse'
                                : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20'
                            }`}
                          >
                            {isCapturingInput ? '🔴 Nasłuchuję...' : '🎙️ Uchwyć z gry'}
                          </button>
                        </div>
                        <select
                          value={calibrationDetectedInput}
                          onChange={(e) => setCalibrationDetectedInput(e.target.value)}
                          className={`text-xs px-2.5 py-1.5 rounded-lg border font-mono font-bold focus:outline-hidden ${
                            isDarkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-100' : 'bg-neutral-50 border-neutral-300 text-neutral-900'
                          }`}
                        >
                          {ALL_CALIBRATION_PITCHES.map(p => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </div>

                      <span className="text-xs font-bold text-center sm:pt-4 text-amber-500">➔</span>

                      {/* Target/Expected Note */}
                      <div className="flex-1 flex flex-col gap-1">
                        <span className="text-[10px] font-semibold text-neutral-500 dark:text-zinc-400">Oznacza w aplikacji:</span>
                        <select
                          value={calibrationTargetOutput}
                          onChange={(e) => setCalibrationTargetOutput(e.target.value)}
                          className={`text-xs px-2.5 py-1.5 rounded-lg border font-mono font-bold focus:outline-hidden ${
                            isDarkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-100' : 'bg-neutral-50 border-neutral-300 text-neutral-900'
                          }`}
                        >
                          {ALL_CALIBRATION_PITCHES.map(p => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </div>

                      <button
                        onClick={handleAddCalibrationRule}
                        className="sm:self-end px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition-all shadow-xs flex items-center justify-center gap-1 shrink-0 mt-1 sm:mt-0"
                      >
                        <Plus size={14} /> Dodaj
                      </button>
                    </div>

                    {/* List of mapped rules */}
                    {Object.keys(customPitchMap).length > 0 ? (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                        {Object.entries(customPitchMap).map(([detected, target]) => (
                          <div
                            key={detected}
                            className={`flex items-center justify-between p-2 rounded-lg text-xs font-mono border ${
                              isDarkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-neutral-50 border-neutral-200'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-neutral-600 dark:text-zinc-300">{detected}</span>
                              <span className="text-amber-500 font-bold">➔</span>
                              <span className="font-extrabold text-blue-600 dark:text-blue-400">{target}</span>
                            </div>
                            <button
                              onClick={() => handleRemoveCalibrationRule(detected)}
                              className="p-1 rounded text-neutral-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                              title="Usuń tę regułę"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-neutral-400 dark:text-zinc-500 italic">
                        Brak indywidualnych reguł mapowania nazw.
                      </p>
                    )}
                  </div>

                  {/* Live test readout */}
                  <div className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                    isDarkMode ? 'bg-zinc-950/60 border-zinc-800' : 'bg-neutral-100/70 border-neutral-200'
                  }`}>
                    <span className="text-neutral-500 dark:text-zinc-400 font-medium">Podgląd na żywo:</span>
                    <div className="flex items-center gap-2 font-mono font-bold">
                      <span className="text-neutral-600 dark:text-zinc-400">
                        {audioInputStatus.detectedPitch || '—'}
                      </span>
                      <span className="text-amber-500">➔</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-extrabold text-sm">
                        {audioInputStatus.detectedPitch ? remapPitch(audioInputStatus.detectedPitch) : '—'}
                      </span>
                    </div>
                  </div>

                  {/* Reset all calibration */}
                  {(transposeOffset !== 0 || Object.keys(customPitchMap).length > 0 || (micCalibration.soundBindings?.length ?? 0) > 0) && (
                    <div className="mt-3 flex justify-end">
                      <button
                        onClick={handleResetCalibration}
                        className="text-xs text-red-500 hover:underline flex items-center gap-1 font-semibold"
                      >
                        <RotateCcw size={12} /> Wyczyść całą kalibrację
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => setShowAudioInputModal(false)}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-all shadow-md"
                >
                  Gotowe
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Offline & PWA Installation Modal */}
        {showOfflineModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className={`w-full max-w-lg rounded-2xl shadow-2xl p-6 border max-h-[90vh] overflow-y-auto ${
                isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-neutral-200 text-neutral-900'
              }`}
            >
              <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-zinc-800">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-blue-600/10 text-blue-500 border border-blue-500/20">
                    <Download size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">Praca Offline i Instalacja PWA</h3>
                    <p className="text-xs text-neutral-500 dark:text-zinc-400">
                      Używaj aplikacji bez dostępu do internetu
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowOfflineModal(false)}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-zinc-200 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mt-5 space-y-4">
                {/* Status Box */}
                <div className={`p-4 rounded-xl border flex items-center justify-between ${
                  !isOnline
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                }`}>
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-full ${!isOnline ? 'bg-amber-500/20' : 'bg-emerald-500/20'}`}>
                      {!isOnline ? <WifiOff size={18} /> : <Wifi size={18} />}
                    </div>
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider">
                        {!isOnline ? 'Aktualny stan: Tryb Offline' : 'Aktualny stan: Online'}
                      </div>
                      <div className="text-xs opacity-90">
                        Pamięć podręczna Service Worker jest aktywna. Aplikacja działa bez internetu.
                      </div>
                    </div>
                  </div>
                </div>

                {/* Direct One-Click Install Button if supported by browser */}
                {deferredPrompt && (
                  <div className="p-4 rounded-xl bg-gradient-to-r from-blue-600/15 via-blue-500/10 to-indigo-600/15 border border-blue-500/30">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-sm text-blue-700 dark:text-blue-300">
                          Zainstaluj aplikację na urządzeniu
                        </div>
                        <div className="text-xs text-neutral-600 dark:text-zinc-400">
                          Dodaj skrót na pulpicie i uruchamiaj w osobnym oknie bez przeglądarki.
                        </div>
                      </div>
                      <button
                        onClick={handleInstallPWA}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all shrink-0 cursor-pointer active:scale-95"
                      >
                        Zainstaluj teraz
                      </button>
                    </div>
                  </div>
                )}

                {isInstalled && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                    <CheckCircle2 size={16} />
                    Aplikacja jest uruchomiona w trybie autonomicznym (zainstalowana PWA).
                  </div>
                )}

                {/* Installation Guides for platforms */}
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-neutral-500 dark:text-zinc-400 uppercase tracking-wider">
                    Jak zainstalować lub otworzyć offline:
                  </div>

                  {/* Desktop */}
                  <div className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                    isDarkMode ? 'bg-zinc-950/40 border-zinc-800' : 'bg-neutral-50 border-neutral-200'
                  }`}>
                    <div className="flex items-center gap-2 font-bold text-sm text-neutral-800 dark:text-zinc-200">
                      <Laptop size={16} className="text-blue-500" />
                      <span>Komputer (Chrome / Edge / Brave / Opera)</span>
                    </div>
                    <p className="text-neutral-600 dark:text-zinc-400 leading-relaxed">
                      1. Na pasku adresu przeglądarki (po prawej stronie) kliknij ikonę <strong>Instaluj aplikację</strong> (monitor ze strzałką w dół).<br />
                      2. Lub w menu przeglądarki wybierz <em>„Zapisz i udostępnij”</em> ➔ <em>„Zainstaluj aplikację Piano Note Master”</em>.<br />
                      3. Skrót pojawi się w menu Start i na pulpicie. Aplikacja będzie uruchamiać się bez internetu.
                    </p>
                  </div>

                  {/* Android */}
                  <div className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                    isDarkMode ? 'bg-zinc-950/40 border-zinc-800' : 'bg-neutral-50 border-neutral-200'
                  }`}>
                    <div className="flex items-center gap-2 font-bold text-sm text-neutral-800 dark:text-zinc-200">
                      <Smartphone size={16} className="text-emerald-500" />
                      <span>Smartfon / Tablet Android (Chrome / Edge)</span>
                    </div>
                    <p className="text-neutral-600 dark:text-zinc-400 leading-relaxed">
                      Dotknij ikony menu (<strong>⋮</strong>) w prawym górnym rogu ➔ wybierz <strong>„Zainstaluj aplikację”</strong> lub <strong>„Dodaj do ekranu głównego”</strong>.
                    </p>
                  </div>

                  {/* iOS Safari */}
                  <div className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                    isDarkMode ? 'bg-zinc-950/40 border-zinc-800' : 'bg-neutral-50 border-neutral-200'
                  }`}>
                    <div className="flex items-center gap-2 font-bold text-sm text-neutral-800 dark:text-zinc-200">
                      <Smartphone size={16} className="text-indigo-500" />
                      <span>iPhone / iPad (Przeglądarka Safari)</span>
                    </div>
                    <p className="text-neutral-600 dark:text-zinc-400 leading-relaxed">
                      1. W dolnym pasku przeglądarki Safari kliknij przycisk <strong>Udostępnij</strong> (kwadrat ze strzałką w górę <strong>⎋</strong>).<br />
                      2. Przewiń w dół i wybierz opcję <strong>„Do ekranu początkowego”</strong> (Add to Home Screen).
                    </p>
                  </div>

                  {/* ZIP export */}
                  <div className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                    isDarkMode ? 'bg-zinc-950/40 border-zinc-800' : 'bg-neutral-50 border-neutral-200'
                  }`}>
                    <div className="flex items-center gap-2 font-bold text-sm text-neutral-800 dark:text-zinc-200">
                      <Info size={16} className="text-amber-500" />
                      <span>Pobranie jako pliki ZIP na własny komputer</span>
                    </div>
                    <p className="text-neutral-600 dark:text-zinc-400 leading-relaxed">
                      Możesz w każdej chwili pobrać całe archiwum przez menu <strong>Export ➔ ZIP</strong> w Google AI Studio i uruchomić poleceniem <code className="px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-zinc-800 font-mono text-[11px]">npm run dev</code>.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => setShowOfflineModal(false)}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-all shadow-md cursor-pointer"
                >
                  Zamknij
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Practice Mode Locked Dialog */}
        {showPracticeModeLockDialog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className={`w-full max-w-md rounded-2xl p-6 shadow-2xl border text-center flex flex-col items-center gap-4 ${
                isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-100 shadow-black/80' : 'bg-white border-neutral-200 text-neutral-900 shadow-neutral-300'
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                <Target size={26} className="animate-pulse" />
              </div>

              <div>
                <h3 className="text-base sm:text-lg font-black tracking-tight mb-2">
                  Tryb ćwiczeń wybranych rekordów jest aktywny
                </h3>
                <p className={`text-xs sm:text-sm leading-relaxed ${isDarkMode ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Aktualnie trwa ćwiczenie wybranych rekordów (parametry losują się automatycznie co {rotationIntervalMeasures === 4 ? '4 takty' : '8 taktów'} z wybranej puli).
                  <br /><br />
                  Aby ręcznie zmienić parametry (tonację, znaki przygodne, linie dodane lub ilość nut), musisz najpierw <strong>wyłączyć tryb ćwiczeń wybranych rekordów</strong>.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full pt-2">
                <button
                  type="button"
                  onClick={handleDisablePracticeFromRecords}
                  className="w-full sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-black bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white shadow-lg shadow-red-600/20 transition-all cursor-pointer active:scale-95"
                >
                  Wyłącz tryb ćwiczeń
                </button>
                <button
                  type="button"
                  onClick={() => setShowPracticeModeLockDialog(false)}
                  className={`w-full sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    isDarkMode ? 'border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-300' : 'border-neutral-300 bg-neutral-100 hover:bg-neutral-200 text-neutral-700'
                  }`}
                >
                  Zostaw włączony
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Records Training Pool Exhausted Summary Modal */}
        {recordsPoolExhaustedSummary && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200">
            <motion.div
              key={`pool-exhausted-${recordsPoolExhaustedSummary.id}`}
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className={`w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 shadow-2xl border text-center flex flex-col items-center gap-4 ${
                isDarkMode ? 'bg-zinc-900 border-emerald-500/40 text-zinc-100 shadow-black/80' : 'bg-white border-emerald-300 text-neutral-900 shadow-neutral-300'
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0 border border-emerald-500/30">
                <Trophy size={26} />
              </div>

              <div>
                <div className="text-[10px] uppercase font-black tracking-wider text-emerald-500 mb-1">
                  Pula treningowa ukończona
                </div>
                <h3 className="text-base sm:text-lg font-black tracking-tight mb-2">
                  Dla wszystkich wybranych pakietów rekordy prędkości zostały pobite!
                </h3>
                <p className={`text-xs sm:text-sm leading-relaxed ${isDarkMode ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  {recordsPoolExhaustedSummary.totalBeatenCount > 1
                    ? `Wszystkie ${recordsPoolExhaustedSummary.totalBeatenCount} zaznaczone pakiety zostały zaliczone z nowym rekordem i wypadły z puli.`
                    : 'Wybrany pakiet został zaliczony z nowym rekordem i wypadł z puli.'}
                </p>
              </div>

              {recordsPoolExhaustedSummary.lastKeyName && (
                <div className={`w-full p-3 rounded-xl border text-left text-xs flex flex-col gap-1.5 ${
                  isDarkMode ? 'bg-zinc-950/70 border-zinc-800 text-zinc-200' : 'bg-neutral-50 border-neutral-200 text-neutral-800'
                }`}>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Ostatni pobity pakiet
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{recordsPoolExhaustedSummary.lastKeyName}</span>
                    {recordsPoolExhaustedSummary.lastPace !== undefined && recordsPoolExhaustedSummary.lastPace !== null && (
                      <strong className="font-mono font-black text-emerald-500">
                        {recordsPoolExhaustedSummary.lastPace.toFixed(2)} NPM
                        {recordsPoolExhaustedSummary.previousRecordPace
                          ? ` (+${(recordsPoolExhaustedSummary.lastPace - recordsPoolExhaustedSummary.previousRecordPace).toFixed(2)})`
                          : ''}
                      </strong>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setRecordsPoolExhaustedSummary(null);
                    setShowRecordsModal(true);
                  }}
                  className="w-full sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-black bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black shadow-lg shadow-amber-500/20 transition-all cursor-pointer active:scale-95"
                >
                  Wybierz nowe rekordy
                </button>
                <button
                  type="button"
                  onClick={() => setRecordsPoolExhaustedSummary(null)}
                  className={`w-full sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    isDarkMode ? 'border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-300' : 'border-neutral-300 bg-neutral-100 hover:bg-neutral-200 text-neutral-700'
                  }`}
                >
                  Zamknij
                </button>
              </div>
            </motion.div>
          </div>
        )}
        {/* Exercise Parameters Modal */}
        {showSettingsModal && (
          <div
            onClick={() => setShowSettingsModal(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.95, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 12 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className={`w-full max-w-lg max-h-[90dvh] flex flex-col rounded-2xl shadow-2xl border overflow-hidden ${
                isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-100 shadow-black/80' : 'bg-white border-neutral-200 text-neutral-900 shadow-neutral-300'
              }`}
            >
              {/* Header */}
              <div className={`px-4 py-3 border-b flex items-center justify-between shrink-0 ${
                isDarkMode ? 'border-zinc-800 bg-zinc-900/90' : 'border-neutral-100 bg-neutral-50/70'
              }`}>
                <div className="flex items-center gap-2">
                  <div className={`p-1.5 rounded-lg ${settingsModalTab === 'melodies' ? 'bg-indigo-600/15 text-indigo-500' : 'bg-blue-600/15 text-blue-500'}`}>
                    {settingsModalTab === 'melodies' ? <ListMusic size={18} /> : <SlidersHorizontal size={18} />}
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black tracking-tight">
                      {settingsModalTab === 'melodies' ? 'Melodie do ćwiczenia' : 'Parametry ćwiczenia'}
                    </h3>
                    <p className={`text-[11px] ${isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}`}>
                      {settingsModalTab === 'melodies'
                        ? 'Wybierz skomponowany utwór zamiast trybu losowego'
                        : 'Konfiguracja tonacji, zakresu nut i rotacji'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                    isDarkMode ? 'hover:bg-zinc-800 text-zinc-400 hover:text-white' : 'hover:bg-neutral-100 text-neutral-500 hover:text-neutral-900'
                  }`}
                  aria-label="Zamknij"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Mode Switcher Tabs */}
              <div className={`px-4 pt-3 pb-2 border-b shrink-0 ${
                isDarkMode ? 'border-zinc-800 bg-zinc-900/60' : 'border-neutral-100 bg-neutral-50/40'
              }`}>
                <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl border ${
                  isDarkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-neutral-100 border-neutral-200'
                }`}>
                  <button
                    type="button"
                    onClick={() => setSettingsModalTab('random')}
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      settingsModalTab === 'random'
                        ? (isDarkMode ? 'bg-blue-600 text-white shadow-sm' : 'bg-white text-blue-600 shadow-sm')
                        : (isDarkMode ? 'text-zinc-400 hover:text-zinc-200' : 'text-neutral-600 hover:text-neutral-900')
                    }`}
                  >
                    <SlidersHorizontal size={13} />
                    <span>Tryb losowy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettingsModalTab('melodies')}
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      settingsModalTab === 'melodies'
                        ? (isDarkMode ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-indigo-600 shadow-sm')
                        : (isDarkMode ? 'text-zinc-400 hover:text-zinc-200' : 'text-neutral-600 hover:text-neutral-900')
                    }`}
                  >
                    <ListMusic size={13} />
                    <span>Melodie ({allMelodies.length})</span>
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              {settingsModalTab === 'melodies' ? (
                <div ref={melodiesScrollContainerRef} className="relative p-4 overflow-y-auto space-y-3 custom-scrollbar">
                  {/* MIDI Import Bar & Hidden Input */}
                  <input
                    ref={midiFileInputRef}
                    type="file"
                    accept=".mid,.midi,audio/midi,audio/x-midi"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setMidiImportError(null);
                      try {
                        const buf = await file.arrayBuffer();
                        const parsed = parseMidiArrayBuffer(buf, file.name);
                        setMidiPreviewParsed(parsed);
                        setMidiImportTitle(file.name.replace(/\.(mid|midi)$/i, ''));
                        setMidiImportKey(parsed.detectedKeySignature);
                        setMidiImportGrid('1/8');
                        setMidiImportSplit('auto');
                        setMidiImportTrackIndices(parsed.tracks.map(t => t.index));
                      } catch (err) {
                        setMidiPreviewParsed(null);
                        setMidiImportError(
                          err instanceof Error ? err.message : 'Nie udało się odczytać pliku MIDI.'
                        );
                      }
                    }}
                  />

                  <div className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                    isDarkMode ? 'bg-zinc-950/80 border-zinc-800' : 'bg-neutral-50 border-neutral-200'
                  }`}>
                    <div className="min-w-0">
                      <div className="text-xs font-bold">Importuj partyturę z pliku MIDI (.mid)</div>
                      <div className={`text-[11px] ${isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}`}>
                        Obsługuje całe nuty, półnuty, ćwierćnuty, ósemki, szesnastki i pauzy — ćwiczenie krok po kroku.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => midiFileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <Upload size={13} />
                      <span>Wybierz plik MIDI</span>
                    </button>
                  </div>

                  {midiImportError && (
                    <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs">
                      {midiImportError}
                    </div>
                  )}

                  {/* Interactive MIDI Import Preview & Quantization Setup */}
                  {midiPreviewParsed && (
                    <div className={`p-3.5 rounded-xl border space-y-3 ${
                      isDarkMode ? 'bg-indigo-950/30 border-indigo-500/40' : 'bg-indigo-50/80 border-indigo-200'
                    }`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold">Podgląd importu MIDI: {midiPreviewParsed.fileName}</div>
                          <div className={`text-[11px] mt-0.5 ${isDarkMode ? 'text-zinc-400' : 'text-neutral-600'}`}>
                            Metrum {midiPreviewParsed.timeSignature.numerator}/{midiPreviewParsed.timeSignature.denominator} · ~{midiPreviewParsed.bpm} BPM · Tonacja wykryta: {midiPreviewParsed.detectedKeySignature} ({midiPreviewParsed.keySource === 'meta' ? 'z pliku' : 'oszacowana'})
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMidiPreviewParsed(null)}
                          className={`p-1 rounded-md text-xs ${isDarkMode ? 'text-zinc-400 hover:bg-zinc-800' : 'text-neutral-500 hover:bg-neutral-200'}`}
                          title="Zamknij podgląd importu"
                        >
                          <X size={14} />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">Nazwa melodii</label>
                          <input
                            type="text"
                            value={midiImportTitle}
                            onChange={(e) => setMidiImportTitle(e.target.value)}
                            placeholder="Nazwa utworu"
                            className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${
                              isDarkMode ? 'bg-zinc-900 border-zinc-700 text-zinc-100' : 'bg-white border-neutral-300 text-neutral-900'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold mb-1">Tonacja zapisu</label>
                          <select
                            value={midiImportKey}
                            onChange={(e) => setMidiImportKey(e.target.value as MelodyKeySignature)}
                            className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${
                              isDarkMode ? 'bg-zinc-900 border-zinc-700 text-zinc-100' : 'bg-white border-neutral-300 text-neutral-900'
                            }`}
                          >
                            {ALL_MELODY_KEYS.map((k) => (
                              <option key={k} value={k}>
                                {k === midiPreviewParsed.detectedKeySignature ? `${k} (wykryta)` : k}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold mb-1">Dokładność rytmu (kwantyzacja)</label>
                          <div className={`grid grid-cols-2 gap-1 p-0.5 rounded-lg border ${
                            isDarkMode ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-neutral-300'
                          }`}>
                            {([
                              { id: '1/8' as const, label: 'Ósemki (1/8)' },
                              { id: '1/16' as const, label: 'Szesnastki (1/16)' },
                            ]).map(opt => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setMidiImportGrid(opt.id)}
                                className={`py-1 px-2 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                                  midiImportGrid === opt.id
                                    ? 'bg-indigo-600 text-white'
                                    : (isDarkMode ? 'text-zinc-400 hover:text-zinc-200' : 'text-neutral-600 hover:text-neutral-900')
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold mb-1">Podział na ręce (klucze)</label>
                          <select
                            value={midiImportSplit}
                            onChange={(e) => setMidiImportSplit(e.target.value as MidiHandSplitMode)}
                            className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${
                              isDarkMode ? 'bg-zinc-900 border-zinc-700 text-zinc-100' : 'bg-white border-neutral-300 text-neutral-900'
                            }`}
                          >
                            <option value="auto">Automatyczny (ścieżki / C4)</option>
                            <option value="split-c4">Podział na C4 (góra/dół)</option>
                            <option value="treble-only">Tylko klucz wiolinowy</option>
                            <option value="bass-only">Tylko klucz basowy</option>
                          </select>
                        </div>
                      </div>

                      {/* Track selector when MIDI contains multiple melodic tracks */}
                      {midiPreviewParsed.tracks.length > 1 && (
                        <div>
                          <div className="text-[11px] font-semibold mb-1">Ścieżki do wczytania:</div>
                          <div className="flex flex-wrap gap-1.5">
                            {midiPreviewParsed.tracks.map(t => {
                              const checked = midiImportTrackIndices.includes(t.index);
                              return (
                                <button
                                  key={t.index}
                                  type="button"
                                  onClick={() => {
                                    setMidiImportTrackIndices(prev => {
                                      if (prev.includes(t.index)) {
                                        return prev.length > 1 ? prev.filter(i => i !== t.index) : prev;
                                      }
                                      return [...prev, t.index];
                                    });
                                  }}
                                  className={`px-2 py-1 rounded-md border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                                    checked
                                      ? 'bg-indigo-600 text-white border-indigo-600'
                                      : (isDarkMode ? 'bg-zinc-900 border-zinc-700 text-zinc-400' : 'bg-white border-neutral-300 text-neutral-600')
                                  }`}
                                >
                                  <span>{t.name} ({t.noteCount})</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {midiPreviewBuilt && (
                        <div className="pt-2 border-t border-indigo-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className={`text-[11px] ${isDarkMode ? 'text-zinc-300' : 'text-neutral-700'}`}>
                            Wynik: <strong>{midiPreviewBuilt.melody.measures.length}</strong> taktów ·{' '}
                            <strong>{countMelodyTotalNotes(midiPreviewBuilt.melody)}</strong> nut ·{' '}
                            wartości:{' '}
                            {midiPreviewBuilt.usedDurations
                              .map(d =>
                                d === 'whole' ? 'całe nuty'
                                  : d === 'half' ? 'półnuty'
                                  : d === 'quarter' ? 'ćwierćnuty'
                                  : d === 'eighth' ? 'ósemki'
                                  : 'szesnastki'
                              )
                              .join(', ')}
                            {midiPreviewBuilt.truncatedMeasures > 0 ? ` (skrócono o ${midiPreviewBuilt.truncatedMeasures} końcowych taktów do limitu 120)` : ''}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setMidiPreviewParsed(null)}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                isDarkMode ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800' : 'border-neutral-300 text-neutral-700 hover:bg-neutral-100'
                              }`}
                            >
                              Anuluj
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const newMelody = midiPreviewBuilt.melody;
                                const nextList = [newMelody, ...importedMelodies];
                                allMelodiesRef.current = [...nextList, ...MELODIES];
                                setImportedMelodies(nextList);
                                setMidiPreviewParsed(null);
                                setMidiImportError(null);
                                handleSelectMelody(newMelody.id, false);
                              }}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer transition-colors"
                            >
                              Zapisz i otwórz partyturę
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Global Forced Key Signature for All Melodies */}
                  <div className={`p-3 rounded-xl border space-y-2 ${
                    globalMelodyKey !== 'original'
                      ? (isDarkMode ? 'bg-purple-950/35 border-purple-500/50' : 'bg-purple-50/90 border-purple-300')
                      : (isDarkMode ? 'bg-zinc-950/80 border-zinc-800' : 'bg-neutral-50 border-neutral-200')
                  }`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold">Narzuć tonację dla wszystkich melodii</span>
                          {globalMelodyKey !== 'original' && (
                            <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded-full bg-purple-600 text-white">
                              Aktywna: {globalMelodyKey}
                            </span>
                          )}
                        </div>
                        <p className={`text-[11px] leading-snug mt-0.5 ${isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}`}>
                          Każdy utwór — obecny, nowo wybrany oraz kolejny po zakończeniu poprzedniego — zostanie automatycznie przetransponowany do tej tonacji.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          value={globalMelodyKey}
                          onChange={(e) => handleChangeGlobalMelodyKey(e.target.value as 'original' | MelodyKeySignature)}
                          aria-label="Narzucona tonacja dla wszystkich melodii"
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold outline-none cursor-pointer ${
                            globalMelodyKey !== 'original'
                              ? (isDarkMode ? 'bg-purple-950/80 border-purple-500/60 text-purple-100' : 'bg-white border-purple-400 text-purple-900')
                              : (isDarkMode ? 'bg-zinc-900 border-zinc-700 text-zinc-200' : 'bg-white border-neutral-300 text-neutral-800')
                          }`}
                        >
                          <option value="original">Oryginalna (każdy utwór własna)</option>
                          {ALL_MELODY_KEYS.map((k) => (
                            <option key={k} value={k}>
                              {getMelodyKeyLabel(k)}
                            </option>
                          ))}
                        </select>
                        {globalMelodyKey !== 'original' && (
                          <button
                            type="button"
                            onClick={() => handleChangeGlobalMelodyKey('original')}
                            className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                              isDarkMode ? 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:bg-zinc-800' : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-100'
                            }`}
                            title="Przywróć oryginalne tonacje utworów"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Difficulty Filter */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {([
                      { value: 'Wszystkie' as const, label: 'Wszystkie' },
                      { value: 'Łatwa' as const, label: 'Proste' },
                      { value: 'Średnia' as const, label: 'Średnie' },
                      { value: 'Zaawansowana' as const, label: 'Zaawansowane' },
                      { value: 'Kolędy' as const, label: 'Kolędy' },
                    ]).map((diffOpt) => {
                      const active = melodyDifficultyFilter === diffOpt.value;
                      const count = diffOpt.value === 'Wszystkie'
                        ? allMelodies.length
                        : allMelodies.filter(m => m.difficulty === diffOpt.value).length;
                      return (
                        <button
                          key={diffOpt.value}
                          type="button"
                          onClick={() => setMelodyDifficultyFilter(diffOpt.value)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                            active
                              ? 'bg-indigo-600 border-indigo-500 text-white shadow-xs'
                              : (isDarkMode ? 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800' : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100')
                          }`}
                        >
                          {diffOpt.label} ({count})
                        </button>
                      );
                    })}
                  </div>

                  {/* Random Pool Without Replacement Controls */}
                  {(() => {
                    const filteredPool = melodyDifficultyFilter === 'Wszystkie'
                      ? allMelodies
                      : allMelodies.filter(m => m.difficulty === melodyDifficultyFilter);
                    const completedSet = new Set(completedMelodyPoolIds);
                    const remainingPool = filteredPool.filter(m => !completedSet.has(m.id));
                    const completedCount = filteredPool.length - remainingPool.length;
                    const poolLabel = melodyDifficultyFilter === 'Wszystkie'
                      ? 'Wszystkie'
                      : melodyDifficultyFilter === 'Łatwa'
                      ? 'Proste'
                      : melodyDifficultyFilter === 'Średnia'
                      ? 'Średnie'
                      : melodyDifficultyFilter === 'Zaawansowana'
                      ? 'Zaawansowane'
                      : 'Kolędy';

                    return (
                      <div className={`p-3 rounded-xl border space-y-2 transition-colors ${
                        isMelodyRandomPoolMode
                          ? (isDarkMode ? 'bg-emerald-950/30 border-emerald-500/45' : 'bg-emerald-50/85 border-emerald-300')
                          : (isDarkMode ? 'bg-zinc-950/80 border-zinc-800' : 'bg-neutral-50 border-neutral-200')
                      }`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold flex items-center gap-1.5">
                                <Shuffle size={13} className={isMelodyRandomPoolMode ? 'text-emerald-500' : 'text-indigo-500'} />
                                <span>Losuj z puli bez powtórzeń</span>
                              </span>
                              {isMelodyRandomPoolMode && (
                                <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded-full bg-emerald-600 text-white">
                                  Włączony
                                </span>
                              )}
                            </div>
                            <p className={`text-[11px] leading-snug mt-0.5 ${isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}`}>
                              {isMelodyRandomPoolMode
                                ? `Pula „${poolLabel}”: zagrano ${completedCount}/${filteredPool.length} • pozostało do wylosowania: ${remainingPool.length}. Skończone utwory wypadają z puli aż do końca ćwiczenia.`
                                : `Po włączeniu kolejna melodia z puli „${poolLabel}” jest losowana bez powtórzeń, aż zagrasz wszystkie.`}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setIsMelodyRandomPoolMode(prev => !prev)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                                isMelodyRandomPoolMode
                                  ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500'
                                  : (isDarkMode ? 'bg-zinc-900 border-zinc-700 text-zinc-200 hover:bg-zinc-800' : 'bg-white border-neutral-300 text-neutral-800 hover:bg-neutral-100')
                              }`}
                            >
                              <Shuffle size={12} />
                              <span>{isMelodyRandomPoolMode ? 'Tryb losowy: WŁ' : 'Włącz losowanie'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={filteredPool.length === 0}
                              onClick={() => {
                                isMelodyRandomPoolModeRef.current = true;
                                setIsMelodyRandomPoolMode(true);
                                handlePickRandomMelodyFromPool(true, true);
                              }}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white flex items-center gap-1.5 cursor-pointer transition-colors"
                              title={remainingPool.length > 0 ? 'Wylosuj utwór z wybranej puli i rozpocznij ćwiczenie' : 'Zresetuj ukończoną pulę i wylosuj pierwszy utwór'}
                            >
                              <Play size={12} />
                              <span>
                                {remainingPool.length > 0
                                  ? `Losuj i graj (${remainingPool.length})`
                                  : 'Resetuj i losuj'}
                              </span>
                            </button>

                            {completedCount > 0 && (
                              <button
                                type="button"
                                onClick={() => handleResetMelodyPool(melodyDifficultyFilter)}
                                className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                                  isDarkMode ? 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:bg-zinc-800' : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-100'
                                }`}
                                title="Przywróć wszystkie melodie z tej puli do ponownego wylosowania"
                              >
                                Resetuj pulę
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Melodies List */}
                  <div className="space-y-2">
                    {allMelodies.filter(m => melodyDifficultyFilter === 'Wszystkie' || m.difficulty === melodyDifficultyFilter).map((melody) => {
                      const isActive = activeMelody?.id === melody.id;
                      const isLastSelected = !isActive && selectedMelodyId === melody.id;
                      const isCompletedInPool = isMelodyRandomPoolMode && completedMelodyPoolIds.includes(melody.id);
                      const chosenKey = getMelodyTargetKey(melody, melodyKeyOverrides, globalMelodyKey);
                      const isTransposed = chosenKey !== melody.keySignature;
                      const recKey = getMelodyRecordKey(melody.id, chosenKey, melody.keySignature);
                      const bestNpm = melodyBestPace[recKey];
                      const noteCount = countMelodyTotalNotes(melody);
                      const usesAcc = getMelodyEffectiveUsesAccidentals(melody, chosenKey);
                      return (
                        <div
                          key={melody.id}
                          ref={(el) => {
                            melodyItemRefs.current[melody.id] = el;
                          }}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleSelectMelody(melody.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectMelody(melody.id);
                            }
                          }}
                          className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                            isActive
                              ? (isDarkMode ? 'bg-indigo-950/50 border-indigo-500 ring-1 ring-indigo-500/40' : 'bg-indigo-50 border-indigo-400 ring-1 ring-indigo-300')
                              : isLastSelected
                              ? (isDarkMode ? 'bg-indigo-950/20 border-indigo-500/50 hover:border-indigo-400 hover:bg-zinc-900' : 'bg-indigo-50/40 border-indigo-300 hover:border-indigo-400 hover:bg-white')
                              : (isDarkMode ? 'bg-zinc-950 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900' : 'bg-neutral-50 border-neutral-200 hover:border-neutral-300 hover:bg-white')
                          } ${isCompletedInPool && !isActive ? 'opacity-70' : ''}`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-black tracking-tight truncate">
                                {melody.title}
                              </span>
                              {melody.isImported && (
                                <span className={`text-[10px] font-bold ${isDarkMode ? 'text-indigo-300' : 'text-indigo-600'}`}>
                                  · MIDI
                                </span>
                              )}
                              {isActive && (
                                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-indigo-600 text-white">
                                  Aktywna
                                </span>
                              )}
                              {isLastSelected && (
                                <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full ${
                                  isDarkMode ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-100 text-indigo-700'
                                }`}>
                                  Ostatnia
                                </span>
                              )}
                              {isCompletedInPool && (
                                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center gap-0.5">
                                  <CheckCircle2 size={10} />
                                  <span>Zagrana w puli</span>
                                </span>
                              )}
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                melody.difficulty === 'Łatwa'
                                  ? 'bg-emerald-500/15 text-emerald-500'
                                  : melody.difficulty === 'Średnia'
                                  ? 'bg-amber-500/15 text-amber-500'
                                  : melody.difficulty === 'Kolędy'
                                  ? 'bg-sky-500/15 text-sky-500'
                                  : 'bg-rose-500/15 text-rose-500'
                              }`}>
                                {melody.difficulty}
                              </span>
                            </div>
                            <p className={`text-[11px] mt-0.5 leading-snug ${
                              isDarkMode ? 'text-zinc-400' : 'text-neutral-500'
                            }`}>
                              {melody.subtitle}
                            </p>
                            <div className="flex items-center gap-2 mt-2 flex-wrap text-[10px] font-semibold">
                              <div
                                className="flex items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <span className={isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}>Tonacja:</span>
                                <select
                                  value={chosenKey}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => {
                                    e.stopPropagation();
                                    handleChangeMelodyKey(melody.id, e.target.value as MelodyKeySignature);
                                  }}
                                  aria-label={`Tonacja dla ${melody.title}`}
                                  className={`px-1.5 py-0.5 rounded-md border font-bold text-[10px] outline-none cursor-pointer ${
                                    isTransposed
                                      ? (isDarkMode ? 'bg-purple-950/70 border-purple-500/60 text-purple-200' : 'bg-purple-100 border-purple-300 text-purple-900')
                                      : (isDarkMode ? 'bg-zinc-900 border-zinc-700 text-zinc-200' : 'bg-white border-neutral-300 text-neutral-800')
                                  }`}
                                >
                                  {ALL_MELODY_KEYS.map((k) => (
                                    <option key={k} value={k}>
                                      {k === melody.keySignature ? `${k} (oryginał)` : k}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <span className={`px-1.5 py-0.5 rounded ${
                                isDarkMode ? 'bg-zinc-800 text-zinc-300' : 'bg-neutral-200/70 text-neutral-700'
                              }`}>
                                {melody.measures.length} taktów • {noteCount} nut
                              </span>
                              {usesAcc && (
                                <span className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-500 font-bold">
                                  ♯♭ Znaki
                                </span>
                              )}
                              {bestNpm ? (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 font-bold flex items-center gap-1">
                                  <Trophy size={10} />
                                  {bestNpm.toFixed(1)} NPM
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 self-center">
                            {melody.isImported && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const nextList = importedMelodies.filter(im => im.id !== melody.id);
                                  allMelodiesRef.current = [...nextList, ...MELODIES];
                                  setImportedMelodies(nextList);
                                  if (activeMelody?.id === melody.id) {
                                    handleSelectMelody(MELODIES[0].id, false);
                                  }
                                }}
                                aria-label={`Usuń zaimportowaną melodię ${melody.title}`}
                                title="Usuń zaimportowaną melodię"
                                className={`p-2 rounded-xl cursor-pointer transition-colors ${
                                  isDarkMode ? 'bg-zinc-900 text-zinc-500 hover:text-red-400' : 'bg-white text-neutral-400 hover:text-red-600 border border-neutral-200'
                                }`}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectMelody(melody.id);
                              }}
                              aria-label={`Wybierz ${melody.title}`}
                              className={`p-2 rounded-xl cursor-pointer ${
                                isActive
                                  ? 'bg-indigo-600 text-white'
                                  : (isDarkMode ? 'bg-zinc-900 text-zinc-400 hover:text-white' : 'bg-white text-neutral-500 hover:text-neutral-900 border border-neutral-200')
                              }`}
                            >
                              <Play size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
              <div className="p-4 overflow-y-auto space-y-4 custom-scrollbar">
                {activeMelody && (
                  <div className={`p-3 rounded-xl border flex items-center justify-between gap-2.5 ${
                    isDarkMode ? 'bg-indigo-950/35 border-indigo-500/40 text-indigo-200' : 'bg-indigo-50 border-indigo-300 text-indigo-900'
                  }`}>
                    <div className="text-xs min-w-0">
                      <div className="font-bold truncate">Aktywna melodia: {activeMelody.title}</div>
                      <div className="text-[11px] opacity-80">
                        Przełącz na tryb losowy, aby używać poniższych parametrów.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleSwitchToRandomMode}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white shrink-0 cursor-pointer"
                    >
                      Tryb losowy
                    </button>
                  </div>
                )}

                {isPracticeFromRecordsActive && (
                  <div className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                    isDarkMode ? 'bg-amber-950/30 border-amber-500/40 text-amber-200' : 'bg-amber-50 border-amber-300 text-amber-900'
                  }`}>
                    <div className="flex items-start gap-2 text-xs">
                      <Target size={16} className="text-amber-500 shrink-0 mt-0.5 animate-pulse" />
                      <div>
                        <div className="font-bold">Tryb treningu rekordów jest aktywny</div>
                        <div className="text-[11px] opacity-85">
                          Tonacja, znaki, linie i liczba nut losują się z wybranych rekordów.
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setShowSettingsModal(false);
                          setShowRecordsModal(true);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 cursor-pointer"
                      >
                        Pula
                      </button>
                      <button
                        type="button"
                        onClick={handleDisablePracticeFromRecords}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                      >
                        Wyłącz
                      </button>
                    </div>
                  </div>
                )}

                {/* Key Signature */}
                <div className="space-y-1.5">
                  <label className={`text-xs font-bold uppercase tracking-wider flex items-center justify-between ${
                    isDarkMode ? 'text-zinc-400' : 'text-neutral-500'
                  }`}>
                    <span>Tonacja</span>
                    {selectedKeySignature === 'Random' && !isPracticeFromRecordsActive && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 normal-case">
                        Aktualnie: {activeKeySignature}
                      </span>
                    )}
                  </label>
                  <select
                    value={isPracticeFromRecordsActive ? activeKeySignature : selectedKeySignature}
                    disabled={isPracticeFromRecordsActive}
                    onChange={(e) => handleKeySignatureChange(e.target.value as any)}
                    className={`w-full rounded-xl px-3 py-2 text-sm font-semibold border outline-none focus:ring-2 focus:ring-blue-500 transition-all ${
                      isPracticeFromRecordsActive ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      isDarkMode ? 'bg-zinc-950 border-zinc-800 text-zinc-100' : 'bg-neutral-50 border-neutral-200 text-neutral-900'
                    }`}
                  >
                    {!isPracticeFromRecordsActive && (
                      <option value="Random">Losowo (co {rotationIntervalMeasures === 4 ? '4 takty' : '8 taktów'})</option>
                    )}
                    {Object.keys(KEY_SIGNATURES).map(k => (
                      <option key={k} value={k}>{k}</option>
                    ))}
                  </select>
                </div>

                {/* Max Notes Per Beat */}
                <div className="space-y-1.5">
                  <div className={`text-xs font-bold uppercase tracking-wider flex items-center justify-between ${
                    isDarkMode ? 'text-zinc-400' : 'text-neutral-500'
                  }`}>
                    <span>Maks. nut w jednym uderzeniu</span>
                    {selectedMaxNotes === 'Random' && !isPracticeFromRecordsActive && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-500 normal-case">
                        Aktualnie: {activeMaxNotes}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {(['Random', 1, 2, 3, 4, 5] as const).map((opt) => {
                      const currentVal = isPracticeFromRecordsActive ? activeMaxNotes : selectedMaxNotes;
                      const isSelected = currentVal === opt;
                      if (opt === 'Random' && isPracticeFromRecordsActive) {
                        return (
                          <div key="Random" className={`py-2 rounded-xl text-xs font-bold text-center opacity-40 border ${
                            isDarkMode ? 'border-zinc-800 bg-zinc-950' : 'border-neutral-200 bg-neutral-100'
                          }`}>
                            Los
                          </div>
                        );
                      }
                      return (
                        <button
                          key={String(opt)}
                          type="button"
                          disabled={isPracticeFromRecordsActive}
                          onClick={() => handleMaxNotesChange(opt)}
                          className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                            isPracticeFromRecordsActive ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                          } ${
                            isSelected
                              ? 'bg-blue-600 border-blue-500 text-white shadow-sm'
                              : (isDarkMode ? 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800' : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100')
                          }`}
                        >
                          {opt === 'Random' ? 'Losowo' : opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Accidentals */}
                <div className="space-y-1.5">
                  <div className={`text-xs font-bold uppercase tracking-wider flex items-center justify-between ${
                    isDarkMode ? 'text-zinc-400' : 'text-neutral-500'
                  }`}>
                    <span>Znaki przypadkowe (♯ / ♭ / ♮)</span>
                    {selectedAccidentals === 'Random' && !isPracticeFromRecordsActive && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full normal-case ${
                        activeUseAccidentals ? 'bg-purple-500 text-white' : 'bg-zinc-700 text-zinc-300'
                      }`}>
                        Aktualnie: {activeUseAccidentals ? 'WŁ' : 'WYŁ'}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { id: 'Random', label: 'Losowo', val: 'Random' as const },
                      { id: 'ON', label: 'WŁ (ON)', val: true as const },
                      { id: 'OFF', label: 'WYŁ (OFF)', val: false as const },
                    ]).map((opt) => {
                      const currentVal = isPracticeFromRecordsActive ? activeUseAccidentals : selectedAccidentals;
                      const isSelected = currentVal === opt.val;
                      const isDisabled = isPracticeFromRecordsActive && opt.val === 'Random';
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isPracticeFromRecordsActive}
                          onClick={() => handleAccidentalsChange(opt.val)}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                            isPracticeFromRecordsActive || isDisabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                          } ${
                            isSelected
                              ? (opt.val === true ? 'bg-purple-600 border-purple-500 text-white shadow-sm' : 'bg-blue-600 border-blue-500 text-white shadow-sm')
                              : (isDarkMode ? 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800' : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100')
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ledger Lines / Range */}
                <div className="space-y-1.5">
                  <label className={`text-xs font-bold uppercase tracking-wider block ${
                    isDarkMode ? 'text-zinc-400' : 'text-neutral-500'
                  }`}>
                    Zakres nut i linie dodane
                  </label>
                  <select
                    value={ledgerLines}
                    disabled={isPracticeFromRecordsActive}
                    onChange={(e) => handleLedgerLinesChange(e.target.value)}
                    className={`w-full rounded-xl px-3 py-2 text-sm font-semibold border outline-none focus:ring-2 focus:ring-blue-500 transition-all ${
                      isPracticeFromRecordsActive ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      isDarkMode ? 'bg-zinc-950 border-zinc-800 text-zinc-100' : 'bg-neutral-50 border-neutral-200 text-neutral-900'
                    }`}
                  >
                    <optgroup label="Standardowe (symetryczne)">
                      {ALL_LEDGER_OPTIONS.filter(o => o.group === 'standard').map(opt => (
                        <option key={opt.id} value={opt.id}>{opt.name}</option>
                      ))}
                    </optgroup>
                    <optgroup label="Keyboard C2–C7 (2 w basie, do C7 w wiol.)">
                      {ALL_LEDGER_OPTIONS.filter(o => o.group === 'keyboard').map(opt => (
                        <option key={opt.id} value={opt.id}>{opt.name}</option>
                      ))}
                    </optgroup>
                  </select>
                  <p className={`text-[11px] leading-snug ${isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}`}>
                    {getLedgerOption(ledgerLines).description}
                  </p>
                </div>

                {/* Rotation Interval (4 or 8 measures) */}
                <div className="space-y-1.5">
                  <div className={`text-xs font-bold uppercase tracking-wider block ${
                    isDarkMode ? 'text-zinc-400' : 'text-neutral-500'
                  }`}>
                    Zmiana tonacji i parametrów (Losowo / Rekordy)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {([4, 8] as const).map((val) => {
                      const isSelected = rotationIntervalMeasures === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => handleRotationIntervalChange(val)}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-blue-600 border-blue-500 text-white shadow-sm'
                              : (isDarkMode ? 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800' : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100')
                          }`}
                        >
                          Co {val} {val === 4 ? 'takty' : 'taktów'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Pace Tracker Toggle */}
                <div className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                  isDarkMode ? 'bg-zinc-950 border-zinc-800' : 'bg-neutral-50 border-neutral-200'
                }`}>
                  <div>
                    <div className="text-xs font-bold">Śledzenie tempa (NPM) i rekordu</div>
                    <div className={`text-[11px] ${isDarkMode ? 'text-zinc-400' : 'text-neutral-500'}`}>
                      Pokazuje pasek aktualnej prędkości i pozycji w rankingu
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPaceTracker(!showPaceTracker)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer shrink-0 ${
                      showPaceTracker
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : (isDarkMode ? 'bg-zinc-800 text-zinc-400 hover:text-zinc-200' : 'bg-neutral-200 text-neutral-600 hover:text-neutral-900')
                    }`}
                  >
                    {showPaceTracker ? 'WŁĄCZONE' : 'WYŁĄCZONE'}
                  </button>
                </div>
              </div>
              )}

              {/* Footer */}
              <div className={`px-4 py-3 border-t flex items-center justify-between gap-2 shrink-0 ${
                isDarkMode ? 'border-zinc-800 bg-zinc-900/90' : 'border-neutral-100 bg-neutral-50/70'
              }`}>
                {activeMelody ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleSwitchToRandomMode();
                      setSettingsModalTab('random');
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      isDarkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-200 hover:bg-zinc-700' : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    Wróć do trybu losowego
                  </button>
                ) : (
                  <div />
                )}
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm transition-all shadow-md cursor-pointer"
                >
                  Gotowe
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

