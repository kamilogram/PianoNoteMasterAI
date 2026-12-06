import React, { useEffect, useRef } from 'react';
import type { CompiledMelodyRest, MelodyTimeSignature, NoteDuration } from '../data/melodies';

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
  duration?: NoteDuration;
  dotted?: boolean;
  offsetBeats?: number;
}

interface StaffProps {
  notes: Note[];
  rests?: CompiledMelodyRest[];
  hasExplicitRests?: boolean;
  timeSignature?: MelodyTimeSignature;
  currentBeat?: number;
  keySignature?: string;
  isCompact?: boolean;
  measureId?: number;
  isDarkMode?: boolean;
  isListeningMode?: boolean;
  maxNotes?: number;
  expandToFill?: boolean;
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
    const octave = parseInt(p.slice(-1), 10);
    const noteIndex = notes.indexOf(note);
    return (octave - 4) * 7 + noteIndex;
  };

  const stepsFromC4 = getStepsFromC4(pitch);

  if (clef === 'treble') {
    const stepsFromF5 = stepsFromC4 - 10;
    return padding - stepsFromF5 * stepSpacing;
  } else {
    const stepsFromA3 = stepsFromC4 - (-2);
    return padding - stepsFromA3 * stepSpacing;
  }
};

const KEY_SIGNATURE_MAP: Record<string, { sharps: string[]; flats: string[] }> = {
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

const getBassKeyPos = (pitch: string): string => {
  const note = pitch.slice(0, -1);
  const octave = parseInt(pitch.slice(-1), 10);
  return `${note}${octave - 2}`;
};

function drawVectorRest(
  ctx: CanvasRenderingContext2D,
  x: number,
  yOffset: number,
  staffPadding: number,
  lineSpacing: number,
  duration: NoteDuration,
  dotted: boolean | undefined,
  color: string,
  isCompact: boolean
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const scale = lineSpacing / 24;

  if (duration === 'whole') {
    // Hangs down from the 4th line from bottom (2nd line from top)
    const yLine = yOffset + staffPadding + 1 * lineSpacing;
    const w = isCompact ? 18 : 26;
    const h = isCompact ? 8 : 12;
    ctx.fillRect(x - w / 2, yLine, w, h);
  } else if (duration === 'half') {
    // Sits on top of the middle line (3rd line from bottom)
    const yLine = yOffset + staffPadding + 2 * lineSpacing;
    const w = isCompact ? 18 : 26;
    const h = isCompact ? 8 : 12;
    ctx.fillRect(x - w / 2, yLine - h, w, h);
  } else if (duration === 'quarter') {
    const midY = yOffset + staffPadding + 2 * lineSpacing;
    ctx.beginPath();
    ctx.lineWidth = Math.max(2, 3.2 * scale);
    ctx.moveTo(x - 4 * scale, midY - 22 * scale);
    ctx.lineTo(x + 6 * scale, midY - 10 * scale);
    ctx.lineTo(x - 5 * scale, midY - 1 * scale);
    ctx.lineTo(x + 6 * scale, midY + 11 * scale);
    ctx.quadraticCurveTo(x - 6 * scale, midY + 14 * scale, x + 2 * scale, midY + 23 * scale);
    ctx.stroke();
  } else if (duration === 'eighth' || duration === 'sixteenth') {
    const midY = yOffset + staffPadding + 2 * lineSpacing;
    const topY = midY - 10 * scale;
    const botY = midY + 17 * scale;

    // Angled stem
    ctx.lineWidth = Math.max(1.8, 2.4 * scale);
    ctx.beginPath();
    ctx.moveTo(x + 6 * scale, topY);
    ctx.lineTo(x - 4 * scale, botY);
    ctx.stroke();

    // First flag hook + ball
    const drawHook = (hookY: number, hookX: number) => {
      ctx.beginPath();
      ctx.arc(hookX - 6 * scale, hookY + 2 * scale, 4.2 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.lineWidth = Math.max(1.6, 2.2 * scale);
      ctx.moveTo(hookX - 4 * scale, hookY + 3 * scale);
      ctx.quadraticCurveTo(hookX + 2 * scale, hookY + 5 * scale, hookX + 6 * scale, hookY);
      ctx.stroke();
    };

    drawHook(topY, x);
    if (duration === 'sixteenth') {
      drawHook(topY + 11 * scale, x - 3.5 * scale);
    }
  }

  if (dotted && duration !== 'whole') {
    const dotY = yOffset + staffPadding + 1.5 * lineSpacing;
    ctx.beginPath();
    ctx.arc(x + (isCompact ? 11 : 16), dotY, isCompact ? 2.2 : 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawNoteFlag(
  ctx: CanvasRenderingContext2D,
  stemX: number,
  tipY: number,
  isStemDown: boolean,
  numFlags: number,
  color: string,
  isCompact: boolean
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = isCompact ? 2.0 : 2.8;
  ctx.lineCap = 'round';

  const flagSpacing = isCompact ? 7 : 10;
  const flagWidth = isCompact ? 11 : 16;
  const flagDrop = isCompact ? 16 : 24;

  for (let f = 0; f < numFlags; f++) {
    const startY = isStemDown ? tipY - f * flagSpacing : tipY + f * flagSpacing;
    ctx.beginPath();
    ctx.moveTo(stemX, startY);
    if (isStemDown) {
      ctx.bezierCurveTo(
        stemX + flagWidth * 0.85,
        startY - flagDrop * 0.35,
        stemX + flagWidth,
        startY - flagDrop * 0.72,
        stemX + flagWidth * 0.55,
        startY - flagDrop
      );
    } else {
      ctx.bezierCurveTo(
        stemX + flagWidth * 0.85,
        startY + flagDrop * 0.35,
        stemX + flagWidth,
        startY + flagDrop * 0.72,
        stemX + flagWidth * 0.55,
        startY + flagDrop
      );
    }
    ctx.stroke();
  }
  ctx.restore();
}

export const Staff: React.FC<StaffProps> = React.memo(({
  notes,
  rests = [],
  hasExplicitRests = false,
  timeSignature,
  currentBeat = 0,
  keySignature = 'C Major',
  isCompact = false,
  measureId = 0,
  isDarkMode = false,
  isListeningMode = false,
  maxNotes,
  expandToFill = false,
  children,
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

  const lineStrokeColor = isDarkMode ? 'rgba(255, 255, 255, 0.25)' : '#333333';
  const primaryFillColor = isDarkMode ? '#f4f4f5' : '#000000';
  const secondaryTextColor = isDarkMode ? '#a1a1aa' : '#999999';
  const barlineStrokeColor = isDarkMode ? 'rgba(255, 255, 255, 0.4)' : '#000000';
  const activeHighlightColor = isDarkMode ? 'rgba(251, 191, 36, 0.18)' : '#FEF08A';

  // Background Canvas Effect (Lines, Clefs, Key Signature, Time Signature, Active Beat Highlight)
  useEffect(() => {
    const canvas = bgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Compute dynamic highlight column width so dense eighth/sixteenth passages stay clean
    const activeNotes = notes.filter(n => n.beatIndex === currentBeat);
    if (activeNotes.length > 0) {
      const minX = Math.min(...activeNotes.map(n => n.x));
      const maxX = Math.max(...activeNotes.map(n => n.x));
      const centerX = (minX + maxX) / 2;

      const uniqueXs: number[] = Array.from(new Set<number>(notes.map(n => n.x))).sort((a, b) => a - b);
      let minDelta = isCompact ? 120 : 180;
      for (let i = 1; i < uniqueXs.length; i++) {
        minDelta = Math.min(minDelta, uniqueXs[i] - uniqueXs[i - 1]);
      }
      const defaultRectWidth = isCompact ? 80 : 120;
      const minFloorWidth = isCompact ? 34 : 46;
      const rectWidth = Math.max(minFloorWidth, Math.min(defaultRectWidth, minDelta * 0.88));

      ctx.fillStyle = activeHighlightColor;
      const highlightX = centerX - rectWidth / 2;
      const radius = isCompact ? 8 : 12;

      ctx.beginPath();
      ctx.roundRect(highlightX, 0, rectWidth, canvas.height, [radius, radius, radius, radius]);
      ctx.fill();
    }

    const drawClefStaff = (yOffset: number, label: string, clefSymbol: string, clefType: 'treble' | 'bass') => {
      ctx.strokeStyle = lineStrokeColor;
      ctx.lineWidth = 1.8;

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
      const sig = KEY_SIGNATURE_MAP[keySignature] || { sharps: [], flats: [] };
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

      // Time Signature (rendered neatly after Key Signature when specified)
      if (timeSignature) {
        const timeSigX = sigX + (isCompact ? 10 : 16);
        ctx.save();
        ctx.fillStyle = primaryFillColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `bold ${isCompact ? 26 : 38}px Georgia, serif`;
        ctx.fillText(String(timeSignature.numerator), timeSigX, yOffset + STAFF_PADDING + 1 * LINE_SPACING + 1);
        ctx.fillText(String(timeSignature.denominator), timeSigX, yOffset + STAFF_PADDING + 3 * LINE_SPACING + 1);
        ctx.restore();
      }

      // Label
      ctx.fillStyle = secondaryTextColor;
      ctx.font = `italic ${isCompact ? 10 : 12}px Georgia, serif`;
      ctx.fillText(label, 15, yOffset + STAFF_PADDING - (isCompact ? 20 : 30));
    };

    drawClefStaff(0, 'TREBLE CLEF', '𝄞', 'treble');
    drawClefStaff(BASS_OFFSET, 'BASS CLEF', '𝄢', 'bass');

    const staffTop = STAFF_PADDING;
    const staffBottom = BASS_OFFSET + STAFF_PADDING + 4 * LINE_SPACING;

    ctx.beginPath();
    ctx.moveTo(980, staffTop);
    ctx.lineTo(980, staffBottom);
    ctx.strokeStyle = barlineStrokeColor;
    ctx.lineWidth = isCompact ? 1.5 : 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, staffTop);
    ctx.lineTo(0, staffBottom);
    ctx.stroke();
  }, [
    notes,
    currentBeat,
    keySignature,
    timeSignature,
    isCompact,
    LINE_SPACING,
    STAFF_PADDING,
    CLEF_X,
    SIG_START_X,
    SIG_STEP_X,
    BASS_OFFSET,
    isDarkMode,
    activeHighlightColor,
    barlineStrokeColor,
    lineStrokeColor,
    primaryFillColor,
    secondaryTextColor,
  ]);

  // Foreground Canvas Effect (Rests, Stems, Beams/Flags, Ledger Lines, Noteheads, Accidentals, Dots)
  useEffect(() => {
    const canvas = fgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const primaryNoteColor = isDarkMode ? '#f4f4f5' : '#000000';
    const ledgerLineColor = isDarkMode ? 'rgba(255, 255, 255, 0.4)' : '#000000';
    const hitGreenColor = isDarkMode ? '#4ade80' : '#16a34a';

    // 0. Render rests
    if (hasExplicitRests) {
      rests.forEach(rest => {
        const yOffset = rest.clef === 'treble' ? 0 : BASS_OFFSET;
        drawVectorRest(
          ctx,
          rest.x,
          yOffset,
          STAFF_PADDING,
          LINE_SPACING,
          rest.duration,
          rest.dotted,
          primaryNoteColor,
          isCompact
        );
      });
    } else if (notes.length === 0) {
      drawVectorRest(ctx, canvas.width / 2, 0, STAFF_PADDING, LINE_SPACING, 'whole', false, primaryNoteColor, isCompact);
      drawVectorRest(ctx, canvas.width / 2, BASS_OFFSET, STAFF_PADDING, LINE_SPACING, 'whole', false, primaryNoteColor, isCompact);
    } else {
      // Legacy 4-beat quarter rests for empty beats
      const beatXs = [300, 500, 700, 900];
      for (let b = 0; b < 4; b++) {
        const trebleNotesInBeat = notes.filter(n => n.beatIndex === b && n.clef === 'treble');
        const bassNotesInBeat = notes.filter(n => n.beatIndex === b && n.clef === 'bass');
        const anyNotesInBeat = notes.filter(n => n.beatIndex === b);
        const x = anyNotesInBeat.length > 0 ? anyNotesInBeat[0].x : beatXs[b];

        if (trebleNotesInBeat.length === 0) {
          drawVectorRest(ctx, x, 0, STAFF_PADDING, LINE_SPACING, 'quarter', false, primaryNoteColor, isCompact);
        }
        if (bassNotesInBeat.length === 0) {
          drawVectorRest(ctx, x, BASS_OFFSET, STAFF_PADDING, LINE_SPACING, 'quarter', false, primaryNoteColor, isCompact);
        }
      }
    }

    // 1. Group notes by (clef, beatIndex) to build unified stems, beams, and flags
    const clefs: ('treble' | 'bass')[] = ['treble', 'bass'];
    const activeBeats: number[] = Array.from(new Set<number>(notes.map(n => n.beatIndex))).sort((a, b) => a - b);
    const stemHeight = isCompact ? 35 : 52;
    const stemXOffsetSize = isCompact ? 7 : 11;

    interface ChordRenderInfo {
      beatIndex: number;
      offsetBeats: number;
      x: number;
      minY: number;
      maxY: number;
      furthestDist: number;
      isStemDown: boolean;
      duration: NoteDuration;
      color: string;
      chordNotes: Note[];
    }

    clefs.forEach(clef => {
      const yBase = clef === 'treble' ? 0 : BASS_OFFSET;
      const staffMidLine = yBase + STAFF_PADDING + 2 * LINE_SPACING;

      const chords: ChordRenderInfo[] = [];

      activeBeats.forEach(b => {
        const chordNotes = notes.filter(n => n.beatIndex === b && n.clef === clef);
        if (chordNotes.length === 0) return;

        const noteData = chordNotes.map(n => {
          const y = yBase + getNoteY(n.displayPitch, n.clef, STAFF_PADDING, LINE_SPACING);
          return { note: n, y, dist: y - staffMidLine };
        });

        let maxAbsDist = -1;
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
        const color = isListeningMode && allHit ? hitGreenColor : primaryNoteColor;

        // Pick shortest duration in the chord for beaming/flagging
        const hasSixteenth = chordNotes.some(n => n.duration === 'sixteenth');
        const hasEighth = chordNotes.some(n => n.duration === 'eighth');
        const hasQuarter = chordNotes.some(n => !n.duration || n.duration === 'quarter');
        const hasHalf = chordNotes.some(n => n.duration === 'half');
        const duration: NoteDuration = hasSixteenth
          ? 'sixteenth'
          : hasEighth
          ? 'eighth'
          : hasQuarter
          ? 'quarter'
          : hasHalf
          ? 'half'
          : 'whole';

        const noteYs = noteData.map(d => d.y);
        chords.push({
          beatIndex: b,
          offsetBeats: chordNotes[0].offsetBeats ?? b,
          x: chordNotes[0].x,
          minY: Math.min(...noteYs),
          maxY: Math.max(...noteYs),
          furthestDist,
          isStemDown,
          duration,
          color,
          chordNotes,
        });
      });

      // Group consecutive eighth/sixteenth chords within the same beat group for clean beaming
      const isCompoundMeter = timeSignature && timeSignature.denominator === 8 && timeSignature.numerator % 3 === 0;
      const beamBeatUnit = isCompoundMeter ? 1.5 : 1.0;

      let i = 0;
      while (i < chords.length) {
        const curr = chords[i];

        if (curr.duration === 'whole') {
          i++;
          continue; // Whole notes have no stems or beams
        }

        const isBeamable = curr.duration === 'eighth' || curr.duration === 'sixteenth';
        if (isBeamable) {
          const group: ChordRenderInfo[] = [curr];
          const groupBucket = Math.floor((curr.offsetBeats + 0.001) / beamBeatUnit);

          let j = i + 1;
          while (j < chords.length) {
            const next = chords[j];
            const nextBeamable = next.duration === 'eighth' || next.duration === 'sixteenth';
            const nextBucket = Math.floor((next.offsetBeats + 0.001) / beamBeatUnit);
            // Must be consecutive beat index on this staff or within the same beat bucket without big gaps
            const gapBeats = next.offsetBeats - group[group.length - 1].offsetBeats;
            if (nextBeamable && nextBucket === groupBucket && gapBeats <= 0.76) {
              group.push(next);
              j++;
            } else {
              break;
            }
          }

          if (group.length >= 2) {
            // Unified stem direction for beamed group
            let grpMaxAbs = -1;
            let grpFurthest = 0;
            for (const g of group) {
              if (Math.abs(g.furthestDist) > grpMaxAbs) {
                grpMaxAbs = Math.abs(g.furthestDist);
                grpFurthest = g.furthestDist;
              }
            }
            const groupDown = grpFurthest <= 0;

            const stemXs = group.map(g => g.x + (groupDown ? -stemXOffsetSize : stemXOffsetSize));
            const rawTips = group.map(g => (groupDown ? g.maxY + stemHeight : g.minY - stemHeight));

            // Keep gentle bounded slope between first and last stem tip, ensuring every stem maintains minimum length
            const firstTip = rawTips[0];
            const lastTip = rawTips[rawTips.length - 1];
            const maxSlope = isCompact ? 10 : 16;
            const clampedLastTip = firstTip + Math.max(-maxSlope, Math.min(maxSlope, lastTip - firstTip));

            const startX = stemXs[0];
            const endX = stemXs[stemXs.length - 1];
            const spanX = Math.max(1, endX - startX);

            // Shift beam away from noteheads if any middle chord pushes past the line
            let beamOffset = 0;
            for (let k = 0; k < group.length; k++) {
              const t = (stemXs[k] - startX) / spanX;
              const lineY = firstTip + t * (clampedLastTip - firstTip);
              if (groupDown) {
                const needed = group[k].maxY + stemHeight * 0.75 - lineY;
                if (needed > beamOffset) beamOffset = needed;
              } else {
                const needed = group[k].minY - stemHeight * 0.75 - lineY;
                if (needed < beamOffset) beamOffset = needed;
              }
            }

            const yStartBeam = firstTip + beamOffset;
            const yEndBeam = clampedLastTip + beamOffset;

            // Draw stems for each chord in group
            for (let k = 0; k < group.length; k++) {
              const g = group[k];
              const t = (stemXs[k] - startX) / spanX;
              const tipY = yStartBeam + t * (yEndBeam - yStartBeam);
              ctx.strokeStyle = g.color;
              ctx.lineWidth = isCompact ? 1.3 : 1.9;
              ctx.beginPath();
              if (groupDown) {
                ctx.moveTo(stemXs[k], g.minY);
                ctx.lineTo(stemXs[k], tipY);
              } else {
                ctx.moveTo(stemXs[k], g.maxY);
                ctx.lineTo(stemXs[k], tipY);
              }
              ctx.stroke();
            }

            // Draw primary 8th beam bar
            const allGroupHit = group.every(g => g.chordNotes.every(n => n.isHit));
            const beamColor = isListeningMode && allGroupHit ? hitGreenColor : primaryNoteColor;
            const beamThickness = isCompact ? 3.8 : 5.6;
            const dirSign = groupDown ? -1 : 1;

            ctx.save();
            ctx.fillStyle = beamColor;
            ctx.beginPath();
            ctx.moveTo(startX, yStartBeam);
            ctx.lineTo(endX, yEndBeam);
            ctx.lineTo(endX, yEndBeam + dirSign * beamThickness);
            ctx.lineTo(startX, yStartBeam + dirSign * beamThickness);
            ctx.closePath();
            ctx.fill();

            // Draw secondary 16th beams / stubs
            const secGap = isCompact ? 6.2 : 9.2;
            const stubLen = isCompact ? 9 : 14;
            for (let k = 0; k < group.length; k++) {
              if (group[k].duration !== 'sixteenth') continue;
              const nextIs16 = k + 1 < group.length && group[k + 1].duration === 'sixteenth';
              const prevIs16 = k - 1 >= 0 && group[k - 1].duration === 'sixteenth';

              if (nextIs16) {
                const t1 = (stemXs[k] - startX) / spanX;
                const t2 = (stemXs[k + 1] - startX) / spanX;
                const y1 = yStartBeam + t1 * (yEndBeam - yStartBeam) + dirSign * secGap;
                const y2 = yStartBeam + t2 * (yEndBeam - yStartBeam) + dirSign * secGap;
                ctx.beginPath();
                ctx.moveTo(stemXs[k], y1);
                ctx.lineTo(stemXs[k + 1], y2);
                ctx.lineTo(stemXs[k + 1], y2 + dirSign * beamThickness);
                ctx.lineTo(stemXs[k], y1 + dirSign * beamThickness);
                ctx.closePath();
                ctx.fill();
              } else if (!prevIs16) {
                const t1 = (stemXs[k] - startX) / spanX;
                const sx = stemXs[k];
                const ex = k < group.length - 1 ? sx + stubLen : sx - stubLen;
                const t2 = (ex - startX) / spanX;
                const y1 = yStartBeam + t1 * (yEndBeam - yStartBeam) + dirSign * secGap;
                const y2 = yStartBeam + t2 * (yEndBeam - yStartBeam) + dirSign * secGap;
                ctx.beginPath();
                ctx.moveTo(sx, y1);
                ctx.lineTo(ex, y2);
                ctx.lineTo(ex, y2 + dirSign * beamThickness);
                ctx.lineTo(sx, y1 + dirSign * beamThickness);
                ctx.closePath();
                ctx.fill();
              }
            }
            ctx.restore();

            i = j;
            continue;
          }
        }

        // Single chord stem (half, quarter, or solo eighth/sixteenth with flag)
        const stemX = curr.x + (curr.isStemDown ? -stemXOffsetSize : stemXOffsetSize);
        const tipY = curr.isStemDown ? curr.maxY + stemHeight : curr.minY - stemHeight;

        ctx.strokeStyle = curr.color;
        ctx.lineWidth = isCompact ? 1.3 : 1.9;
        ctx.beginPath();
        if (curr.isStemDown) {
          ctx.moveTo(stemX, curr.minY);
          ctx.lineTo(stemX, tipY);
        } else {
          ctx.moveTo(stemX, curr.maxY);
          ctx.lineTo(stemX, tipY);
        }
        ctx.stroke();

        if (curr.duration === 'eighth') {
          drawNoteFlag(ctx, stemX, tipY, curr.isStemDown, 1, curr.color, isCompact);
        } else if (curr.duration === 'sixteenth') {
          drawNoteFlag(ctx, stemX, tipY, curr.isStemDown, 2, curr.color, isCompact);
        }

        i++;
      }
    });

    // 2. Draw ledger lines per note
    notes.forEach(note => {
      ctx.globalAlpha = 1.0;
      const yBase = note.clef === 'treble' ? 0 : BASS_OFFSET;
      const y = yBase + getNoteY(note.displayPitch, note.clef, STAFF_PADDING, LINE_SPACING);

      ctx.strokeStyle = ledgerLineColor;
      ctx.lineWidth = isCompact ? 1.4 : 1.8;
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

    // 3. Draw noteheads, augmentation dots, and accidentals on top
    notes.forEach(note => {
      const isHit = !!note.isHit;
      const isGreen = Boolean(isListeningMode && isHit);
      const currentNoteColor = isGreen ? hitGreenColor : primaryNoteColor;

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

      const dur = note.duration || 'quarter';
      const isHollow = dur === 'whole' || dur === 'half';
      const headW = dur === 'whole' ? (isCompact ? 10.5 : 15) : (isCompact ? 9 : 13);
      const headH = dur === 'whole' ? (isCompact ? 6.5 : 9.5) : (isCompact ? 6 : 9);
      const tilt = dur === 'whole' ? -Math.PI / 14 : -Math.PI / 6;

      ctx.save();
      ctx.fillStyle = currentNoteColor;
      ctx.strokeStyle = currentNoteColor;

      ctx.beginPath();
      ctx.ellipse(note.x, y, headW, headH, tilt, 0, Math.PI * 2);

      if (isHollow) {
        ctx.lineWidth = isCompact ? 2.2 : 3.2;
        ctx.stroke();
      } else {
        ctx.fill();
      }

      // Augmentation dot (shifted slightly off staff lines so it sits inside a space)
      if (note.dotted) {
        const relToStaff = Math.round((y - (yBase + STAFF_PADDING)) / STEP_SPACING);
        const isOnLine = ((relToStaff % 2) + 2) % 2 === 0;
        const dotY = isOnLine ? y - STEP_SPACING * 0.48 : y;
        const dotX = note.x + headW + (isCompact ? 5.5 : 8);
        ctx.beginPath();
        ctx.arc(dotX, dotY, isCompact ? 2.3 : 3.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Accidental sign
      if (note.accidental) {
        ctx.fillStyle = currentNoteColor;
        ctx.font = `bold ${isCompact ? 34 : 52}px serif`;
        ctx.fillText(note.accidental, note.x - (isCompact ? 32 : 48), y + (isCompact ? 12 : 18));
      }
      ctx.restore();
    });
  }, [
    notes,
    rests,
    hasExplicitRests,
    timeSignature,
    currentBeat,
    isCompact,
    keySignature,
    LINE_SPACING,
    STEP_SPACING,
    STAFF_PADDING,
    BASS_OFFSET,
    isDarkMode,
    isListeningMode,
    maxNotes,
  ]);

  return (
    <div className={`w-full h-full flex items-center justify-center transition-colors duration-500 rounded-xl shadow-inner overflow-hidden border relative ${isDarkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}`}>
      <canvas
        ref={bgCanvasRef}
        width={1000}
        height={canvasHeight}
        className={`absolute inset-0 w-full h-full ${expandToFill ? '' : 'max-w-[1000px] max-h-[690px]'} m-auto object-contain pointer-events-none`}
      />
      {children}
      <canvas
        ref={fgCanvasRef}
        width={1000}
        height={canvasHeight}
        className={`absolute inset-0 w-full h-full ${expandToFill ? '' : 'max-w-[1000px] max-h-[690px]'} m-auto object-contain pointer-events-none z-10`}
      />
    </div>
  );
});
