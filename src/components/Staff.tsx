import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface Note {
  id: number;
  displayPitch: string;
  actualPitch: string;
  x: number;
  beatIndex: number;
  clef: 'treble' | 'bass';
  isHit?: boolean;
  isMissed?: boolean;
  accidental?: '♯' | '♭' | '♮' | null;
}

interface StaffProps {
  notes: Note[];
  currentBeat?: number;
  keySignature?: string;
  isCompact?: boolean;
  measureId?: number;
  isDarkMode?: boolean;
  isListeningMode?: boolean;
  maxNotes?: number;
  children?: React.ReactNode;
}

// Scaling constants
const DEFAULT_LINE_SPACING = 24; 
const DEFAULT_STAFF_PADDING = 150;
const DEFAULT_CLEF_X = 20;
const DEFAULT_SIG_START_X = 100;
const DEFAULT_SIG_STEP_X = 24;
const DEFAULT_BASS_OFFSET = 310;

const COMPACT_LINE_SPACING = 16;
const COMPACT_STAFF_PADDING = 90;
const COMPACT_CLEF_X = 15;
const COMPACT_SIG_START_X = 70;
const COMPACT_SIG_STEP_X = 16;
const COMPACT_BASS_OFFSET = 185;

// Map note names to vertical positions on the staff
const getNoteY = (pitch: string, clef: 'treble' | 'bass', padding: number, spacing: number): number => {
  const stepSpacing = spacing / 2;
  const notes = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  
  const getStepsFromC4 = (p: string) => {
    const note = p.slice(0, -1);
    const octave = parseInt(p.slice(-1));
    const noteIndex = notes.indexOf(note);
    return (octave - 4) * 7 + noteIndex;
  };

  const stepsFromC4 = getStepsFromC4(pitch);

  if (clef === 'treble') {
    const stepsFromF5 = stepsFromC4 - 10;
    return padding - (stepsFromF5 * stepSpacing);
  } else {
    const stepsFromA3 = stepsFromC4 - (-2);
    return padding - (stepsFromA3 * stepSpacing);
  }
};

const KEY_SIGNATURE_MAP: Record<string, { sharps: string[], flats: string[] }> = {
  'C Major': { sharps: [], flats: [] },
  'G Major': { sharps: ['F5'], flats: [] },
  'D Major': { sharps: ['F5', 'C5'], flats: [] },
  'A Major': { sharps: ['F5', 'C5', 'G5'], flats: [] },
  'E Major': { sharps: ['F5', 'C5', 'G5', 'D5'], flats: [] },
  'B Major': { sharps: ['F5', 'C5', 'G5', 'D5', 'A4'], flats: [] },
  'F# Major': { sharps: ['F5', 'C5', 'G5', 'D5', 'A4', 'E5'], flats: [] },
  'F Major': { sharps: [], flats: ['B4'] },
  'Bb Major': { sharps: [], flats: ['B4', 'E5'] },
  'Eb Major': { sharps: [], flats: ['B4', 'E5', 'A4'] },
  'Ab Major': { sharps: [], flats: ['B4', 'E5', 'A4', 'D5'] },
  'Db Major': { sharps: [], flats: ['B4', 'E5', 'A4', 'D5', 'G4'] },
  'Gb Major': { sharps: [], flats: ['B4', 'E5', 'A4', 'D5', 'G4', 'C5'] },
};

// Standard bass clef positions for key signature (offset from treble)
const getBassKeyPos = (pitch: string): string => {
  const note = pitch.slice(0, -1);
  const octave = parseInt(pitch.slice(-1));
  return `${note}${octave - 2}`;
};

export const Staff: React.FC<StaffProps> = React.memo(({ 
  notes, 
  currentBeat = 0, 
  keySignature = 'C Major', 
  isCompact = false, 
  measureId = 0, 
  isDarkMode = false, 
  isListeningMode = false,
  maxNotes,
  children 
}) => {
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement>(null);

  const LINE_SPACING = isCompact ? COMPACT_LINE_SPACING : DEFAULT_LINE_SPACING;
  const STEP_SPACING = LINE_SPACING / 2;
  const STAFF_PADDING = isCompact ? COMPACT_STAFF_PADDING : DEFAULT_STAFF_PADDING;
  const CLEF_X = isCompact ? COMPACT_CLEF_X : DEFAULT_CLEF_X;
  const SIG_START_X = isCompact ? COMPACT_SIG_START_X : DEFAULT_SIG_START_X;
  const SIG_STEP_X = isCompact ? COMPACT_SIG_STEP_X : DEFAULT_SIG_STEP_X;
  const BASS_OFFSET = isCompact ? COMPACT_BASS_OFFSET : DEFAULT_BASS_OFFSET;
  const canvasHeight = isCompact ? 430 : 690;

  // Colors based on dark mode
  const lineStrokeColor = isDarkMode ? 'rgba(255, 255, 255, 0.25)' : '#333333';
  const primaryFillColor = isDarkMode ? '#f4f4f5' : '#000000'; // zinc-100 vs black
  const secondaryTextColor = isDarkMode ? '#a1a1aa' : '#999999'; // zinc-400 vs grey-400
  const barlineStrokeColor = isDarkMode ? 'rgba(255, 255, 255, 0.4)' : '#000000';
  const activeHighlightColor = isDarkMode ? 'rgba(251, 191, 36, 0.18)' : '#FEF08A'; // amber light glow vs yellow

  // Background Canvas Effect (Lines, Clefs, Key Signature)
  useEffect(() => {
    const canvas = bgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw active beat highlight behind lines - spans full height from top to bottom
    // so any notes above treble or below bass staff (e.g. high ledger lines or low bass) are fully encompassed
    const activeNotes = notes.filter(n => n.beatIndex === currentBeat);
    if (activeNotes.length > 0) {
      const minX = Math.min(...activeNotes.map(n => n.x));
      const maxX = Math.max(...activeNotes.map(n => n.x));
      const centerX = (minX + maxX) / 2;
      const rectWidth = isCompact ? 80 : 120;
      
      ctx.fillStyle = activeHighlightColor; // theme active selector
      
      const highlightX = centerX - rectWidth / 2;
      const highlightY = 0;
      const highlightHeight = canvas.height;
      const radius = isCompact ? 8 : 12;

      // Rounded column from top to bottom edge
      ctx.beginPath();
      ctx.roundRect(highlightX, highlightY, rectWidth, highlightHeight, [radius, radius, radius, radius]);
      ctx.fill();
    }
    
    const drawClefStaff = (yOffset: number, label: string, clefSymbol: string, clefType: 'treble' | 'bass') => {
      ctx.strokeStyle = lineStrokeColor;
      ctx.lineWidth = 1.8;
      
      // Draw 5 lines
      for (let i = 0; i < 5; i++) {
        const y = yOffset + i * LINE_SPACING + STAFF_PADDING;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // Clef Symbol
      ctx.fillStyle = primaryFillColor;
      ctx.font = `${isCompact ? 60 : 90}px serif`;
      ctx.fillText(clefSymbol, CLEF_X, yOffset + STAFF_PADDING + 3.5 * LINE_SPACING);

      // Key Signature
      const sig = KEY_SIGNATURE_MAP[keySignature];
      ctx.font = `${isCompact ? 32 : 48}px serif`;
      let sigX = SIG_START_X;
      
      sig.sharps.forEach(note => {
        const pitch = clefType === 'treble' ? note : getBassKeyPos(note);
        const y = yOffset + getNoteY(pitch, clefType, STAFF_PADDING, LINE_SPACING);
        ctx.fillText('♯', sigX, y + (isCompact ? 12 : 18));
        sigX += SIG_STEP_X;
      });
      
      sig.flats.forEach(note => {
        const pitch = clefType === 'treble' ? note : getBassKeyPos(note);
        const y = yOffset + getNoteY(pitch, clefType, STAFF_PADDING, LINE_SPACING);
        ctx.fillText('♭', sigX, y + (isCompact ? 12 : 18));
        sigX += SIG_STEP_X;
      });

      // Label
      ctx.fillStyle = secondaryTextColor;
      ctx.font = `italic ${isCompact ? 10 : 12}px Georgia, serif`;
      ctx.fillText(label, 15, yOffset + STAFF_PADDING - (isCompact ? 20 : 30));
    };

    // Draw Treble Staff
    drawClefStaff(0, 'TREBLE CLEF', '𝄞', 'treble');
    // Draw Bass Staff
    drawClefStaff(BASS_OFFSET, 'BASS CLEF', '𝄢', 'bass');

    // Draw final measure barline connecting both staves
    const staffTop = STAFF_PADDING;
    const staffBottom = BASS_OFFSET + STAFF_PADDING + 4 * LINE_SPACING;
    
    ctx.beginPath();
    ctx.moveTo(980, staffTop);
    ctx.lineTo(980, staffBottom);
    ctx.strokeStyle = barlineStrokeColor;
    ctx.lineWidth = isCompact ? 1.5 : 2;
    ctx.stroke();

    // Draw initial measure barline (before clefs)
    ctx.beginPath();
    ctx.moveTo(0, staffTop);
    ctx.lineTo(0, staffBottom);
    ctx.stroke();
  }, [notes, currentBeat, keySignature, isCompact, LINE_SPACING, STAFF_PADDING, CLEF_X, SIG_START_X, SIG_STEP_X, BASS_OFFSET, isDarkMode]);

  // Foreground Canvas Effect (Notes, Accidentals, Ledger Lines)
  useEffect(() => {
    const canvas = fgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const primaryNoteColor = isDarkMode ? '#f4f4f5' : '#000000';
    const ledgerLineColor = isDarkMode ? 'rgba(255, 255, 255, 0.4)' : '#000000';

    // Render rests
    if (notes.length === 0) {
      // Draw a single whole rest (pauza cała) centered on treble and bass staff
      const drawWholeRest = (yOffset: number) => {
        ctx.save();
        ctx.fillStyle = primaryNoteColor;
        const x = canvas.width / 2;
        // Whole rest hangs down from the second line from the top (D5 on treble, F3 on bass)
        const yLine = yOffset + STAFF_PADDING + 1 * LINE_SPACING;
        const w = isCompact ? 18 : 26;
        const h = isCompact ? 9 : 13;
        ctx.fillRect(x - w / 2, yLine, w, h);
        ctx.restore();
      };
      drawWholeRest(0);
      drawWholeRest(BASS_OFFSET);
    } else {
      // Render quarter rests for beats with no notes on treble or bass clefs
      const beatXs = [300, 500, 700, 900];
      for (let b = 0; b < 4; b++) {
        const trebleNotesInBeat = notes.filter(n => n.beatIndex === b && n.clef === 'treble');
        const bassNotesInBeat = notes.filter(n => n.beatIndex === b && n.clef === 'bass');
        const anyNotesInBeat = notes.filter(n => n.beatIndex === b);
        
        const x = anyNotesInBeat.length > 0 ? anyNotesInBeat[0].x : beatXs[b];
        const isBeatCompleted = b < currentBeat;

        // Draw treble rest if empty
        if (trebleNotesInBeat.length === 0) {
          ctx.save();
          ctx.globalAlpha = 1.0;
          ctx.fillStyle = primaryNoteColor;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `${isCompact ? 40 : 56}px serif`;
          const yRest = STAFF_PADDING + 2 * LINE_SPACING;
          ctx.fillText('𝄽', x, yRest + (isCompact ? 1 : 2));
          ctx.restore();
        }

        // Draw bass rest if empty
        if (bassNotesInBeat.length === 0) {
          ctx.save();
          ctx.globalAlpha = 1.0;
          ctx.fillStyle = primaryNoteColor;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `${isCompact ? 40 : 56}px serif`;
          const yRest = BASS_OFFSET + STAFF_PADDING + 2 * LINE_SPACING;
          ctx.fillText('𝄽', x, yRest + (isCompact ? 1 : 2));
          ctx.restore();
        }
      }
    }

    // 1. Draw stems (unified direction per staff and beat) and ledger lines
    // Group notes by beat and clef to ensure that multiple notes on the same staff in the same beat
    // always share the exact same stem direction and a unified chord stem (standard music notation)
    const clefs: ('treble' | 'bass')[] = ['treble', 'bass'];
    const activeBeats = Array.from(new Set(notes.map(n => n.beatIndex)));

    clefs.forEach(clef => {
      const yBase = clef === 'treble' ? 0 : BASS_OFFSET;
      const staffMidLine = yBase + STAFF_PADDING + 2 * LINE_SPACING;

      activeBeats.forEach(b => {
        const chordNotes = notes.filter(n => n.beatIndex === b && n.clef === clef);
        if (chordNotes.length === 0) return;

        const noteData = chordNotes.map(n => {
          const y = yBase + getNoteY(n.displayPitch, n.clef, STAFF_PADDING, LINE_SPACING);
          const dist = y - staffMidLine; // dist < 0 means above middle line, dist > 0 means below middle line
          return { note: n, y, dist };
        });

        // Determine unified stem direction:
        // The note furthest from the staff middle line dictates the stem direction for the entire chord on this staff.
        // - Furthest note above middle line (dist < 0): stem points DOWN
        // - Furthest note below middle line (dist > 0): stem points UP
        // - Equidistant or on middle line: stem points DOWN (standard engraving rule)
        let maxAbsDist = 0;
        let furthestDist = 0;
        for (const item of noteData) {
          const absDist = Math.abs(item.dist);
          if (absDist > maxAbsDist) {
            maxAbsDist = absDist;
            furthestDist = item.dist;
          }
        }

        const isStemDown = furthestDist <= 0;

        const allHit = chordNotes.every(n => n.isHit);
        const isStemGreen = Boolean(isListeningMode && allHit);
        const hitGreenColor = isDarkMode ? '#4ade80' : '#16a34a';

        ctx.strokeStyle = isStemGreen ? hitGreenColor : primaryNoteColor;
        ctx.lineWidth = isCompact ? 1.2 : 1.8;
        ctx.beginPath();
        const stemHeight = isCompact ? 35 : 52;
        const noteX = chordNotes[0].x;

        const noteYs = noteData.map(d => d.y);
        const minY = Math.min(...noteYs); // Highest notehead on screen
        const maxY = Math.max(...noteYs); // Lowest notehead on screen

        if (isStemDown) {
          // Stem attaches to the left of noteheads and extends downwards from the highest notehead past the lowest notehead
          const stemXOffset = isCompact ? -7 : -11;
          const stemX = noteX + stemXOffset;
          ctx.moveTo(stemX, minY);
          ctx.lineTo(stemX, maxY + stemHeight);
        } else {
          // Stem attaches to the right of noteheads and extends upwards from the lowest notehead past the highest notehead
          const stemXOffset = isCompact ? 7 : 11;
          const stemX = noteX + stemXOffset;
          ctx.moveTo(stemX, maxY);
          ctx.lineTo(stemX, minY - stemHeight);
        }
        ctx.stroke();
      });
    });

    // Draw ledger lines per note
    notes.forEach(note => {
      ctx.globalAlpha = 1.0;
      const yBase = note.clef === 'treble' ? 0 : BASS_OFFSET;
      const y = yBase + getNoteY(note.displayPitch, note.clef, STAFF_PADDING, LINE_SPACING);

      ctx.strokeStyle = ledgerLineColor;
      const staffTopLine = yBase + STAFF_PADDING;
      const staffBottomLine = yBase + STAFF_PADDING + 4 * LINE_SPACING;
      const ledgerW = isCompact ? 14 : 21;

      if (y <= staffTopLine - STEP_SPACING) {
        for (let ly = staffTopLine - LINE_SPACING; ly >= y - 4; ly -= LINE_SPACING) {
          ctx.beginPath();
          ctx.moveTo(note.x - ledgerW, ly);
          ctx.lineTo(note.x + ledgerW, ly);
          ctx.stroke();
        }
      } else if (y >= staffBottomLine + STEP_SPACING) {
        for (let ly = staffBottomLine + LINE_SPACING; ly <= y + 4; ly += LINE_SPACING) {
          ctx.beginPath();
          ctx.moveTo(note.x - ledgerW, ly);
          ctx.lineTo(note.x + ledgerW, ly);
          ctx.stroke();
        }
      }
    });

    // 2. Draw noteheads and accidentals on top so green hit notes stand out clearly
    notes.forEach(note => {
      const isHit = !!note.isHit;

      // Green color in sound listening mode for correctly hit notes
      const isGreen = Boolean(isListeningMode && isHit);

      const hitGreenColor = isDarkMode ? '#4ade80' : '#16a34a';
      const currentNoteColor = isGreen ? hitGreenColor : primaryNoteColor;
      const currentAccidentalColor = isGreen ? hitGreenColor : primaryNoteColor;

      ctx.globalAlpha = 1.0;

      const yBase = note.clef === 'treble' ? 0 : BASS_OFFSET;
      const y = yBase + getNoteY(note.displayPitch, note.clef, STAFF_PADDING, LINE_SPACING);

      // Glowing green halo for correctly guessed notes
      if (isGreen) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(note.x, y, isCompact ? 14 : 20, 0, Math.PI * 2);
        ctx.fillStyle = isDarkMode ? 'rgba(74, 222, 128, 0.35)' : 'rgba(22, 163, 74, 0.25)';
        ctx.fill();
        ctx.restore();
      }

      // Scaled note head
      ctx.fillStyle = currentNoteColor;
      ctx.strokeStyle = currentNoteColor;
      ctx.lineWidth = 2;
      const headW = isCompact ? 9 : 13;
      const headH = isCompact ? 6 : 9;

      ctx.beginPath();
      ctx.ellipse(note.x, y, headW, headH, Math.PI / -6, 0, Math.PI * 2);
      ctx.fill();

      // Accidental sign
      if (note.accidental) {
        ctx.fillStyle = currentAccidentalColor;
        ctx.font = `bold ${isCompact ? 36 : 54}px serif`;
        ctx.fillText(note.accidental, note.x - (isCompact ? 34 : 51), y + (isCompact ? 12 : 18));
      }
    });

  }, [notes, currentBeat, isCompact, keySignature, LINE_SPACING, STEP_SPACING, STAFF_PADDING, BASS_OFFSET, isDarkMode, isListeningMode, maxNotes]);

  return (
    <div className={`w-full md:h-full flex items-center justify-center transition-colors duration-500 rounded-xl shadow-inner overflow-hidden border relative ${isCompact ? 'aspect-[1000/430]' : 'aspect-[1000/690]'} md:aspect-auto ${isDarkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}`}>
      <canvas
        ref={bgCanvasRef}
        width={1000}
        height={canvasHeight}
        className="absolute inset-0 w-full h-full max-w-[1000px] max-h-[690px] m-auto object-contain pointer-events-none"
      />
      {children}
      <canvas
        ref={fgCanvasRef}
        width={1000}
        height={canvasHeight}
        className="absolute inset-0 w-full h-full max-w-[1000px] max-h-[690px] m-auto object-contain pointer-events-none z-10"
      />
    </div>
  );
});
