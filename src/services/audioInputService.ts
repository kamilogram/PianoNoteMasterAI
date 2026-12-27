/**
 * Audio Input Service
 * Supports:
 * 1. Web MIDI API for digital keyboards/pianos connected via USB (full polyphony)
 * 2. Microphone Pitch Detection combining fast YIN (monophonic) and
 *    16384-point FFT Spectral Harmonic Matching Pursuit (polyphonic chords)
 *    with persistent acoustic calibration & 2-second ambient noise auto-calibration.
 */

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const MIC_CALIBRATION_STORAGE_KEY = 'piano_mic_calibration';

export interface LearnedInstrumentProfile {
  calibratedAt: string;
  stepsCompleted: number;
  bassHarmonicRatios: number[] | null; // [H2/H1, H3/H1, H4/H1, H5/H1]
  midHarmonicRatios: number[] | null;  // [H2/H1, H3/H1, H4/H1, H5/H1]
  bassReferenceDb: number | null;
  midReferenceDb: number | null;
  bassSensitivityOffsetDb: number;     // 0 .. 18 extra dB allowance for bass
  chordSampleCount: number;
}

export interface SpectralPeakFeature {
  freqHz: number;
  relWeight: number;
}

export interface CustomSoundBinding {
  id: string;
  targetPitch: string;
  detectedRawPitch: string | null;
  peaks: SpectralPeakFeature[];
  rms: number;
  peakDb: number;
  createdAt: string;
}

export interface MicCalibrationConfig {
  noiseGateRms: number;        // 0.0012 .. 0.025
  minPeakDb: number;           // -85 .. -40
  minSnrDb: number;            // 7 .. 20
  secondaryVoiceRatio: number; // 0.03 .. 0.30 (lower = hears softer chord voices)
  octaveSuppression: number;   // 0 .. 1 (lower = easier octave pairs C3+C4; higher = stricter overtone rejection)
  bassBoostDb: number;         // 0 .. 15
  lastNoiseCalibrationRms: number | null;
  lastNoiseCalibrationDb: number | null;
  learnedProfile: LearnedInstrumentProfile | null;
  soundBindings: CustomSoundBinding[];
}

export const DEFAULT_MIC_CALIBRATION: MicCalibrationConfig = {
  noiseGateRms: 0.0048,
  minPeakDb: -63,
  minSnrDb: 12.5,
  secondaryVoiceRatio: 0.16,
  octaveSuppression: 0.56,
  bassBoostDb: 6.5,
  lastNoiseCalibrationRms: null,
  lastNoiseCalibrationDb: null,
  learnedProfile: null,
  soundBindings: []
};

export interface MicCalibrationPreset {
  id: string;
  label: string;
  description: string;
  patch: Partial<MicCalibrationConfig>;
}

export const MIC_CALIBRATION_PRESETS: MicCalibrationPreset[] = [
  {
    id: 'standard',
    label: 'Standard',
    description: 'Zbalansowane ustawienie do cichego pokoju i większości instrumentów',
    patch: {
      noiseGateRms: DEFAULT_MIC_CALIBRATION.noiseGateRms,
      minPeakDb: DEFAULT_MIC_CALIBRATION.minPeakDb,
      minSnrDb: DEFAULT_MIC_CALIBRATION.minSnrDb,
      secondaryVoiceRatio: DEFAULT_MIC_CALIBRATION.secondaryVoiceRatio,
      octaveSuppression: DEFAULT_MIC_CALIBRATION.octaveSuppression,
      bassBoostDb: DEFAULT_MIC_CALIBRATION.bassBoostDb
    }
  },
  {
    id: 'sensitive_chords',
    label: 'Czuły akordy',
    description: 'Wyłapuje cichsze nuty w wielodźwiękach i oktawach',
    patch: {
      noiseGateRms: 0.0028,
      minPeakDb: -72,
      minSnrDb: 10.5,
      secondaryVoiceRatio: 0.12,
      octaveSuppression: 0.42,
      bassBoostDb: 7.5
    }
  },
  {
    id: 'acoustic_bass',
    label: 'Pianino / Bas',
    description: 'Wzmacnia dolny rejestr (C2–G3) przy grze akustycznej',
    patch: {
      noiseGateRms: 0.0030,
      minPeakDb: -70,
      minSnrDb: 10.5,
      secondaryVoiceRatio: 0.14,
      octaveSuppression: 0.46,
      bassBoostDb: 10.5
    }
  },
  {
    id: 'noisy_room',
    label: 'Głośny pokój',
    description: 'Silniejsze odcięcie szumów wentylatora, rozmów i pogłosu',
    patch: {
      noiseGateRms: 0.0090,
      minPeakDb: -56,
      minSnrDb: 13.5,
      secondaryVoiceRatio: 0.14,
      octaveSuppression: 0.55,
      bassBoostDb: 4.5
    }
  }
];

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function sanitizeHarmonicRatios(arr: unknown): number[] | null {
  if (!Array.isArray(arr) || arr.length < 4) return null;
  return [
    clamp(Number(arr[0]), 0.12, 1.35),
    clamp(Number(arr[1]), 0.06, 0.95),
    clamp(Number(arr[2]), 0.03, 0.65),
    clamp(Number(arr[3]), 0.02, 0.45)
  ];
}

function sanitizeLearnedProfile(
  input: LearnedInstrumentProfile | null | undefined,
  base: LearnedInstrumentProfile | null | undefined
): LearnedInstrumentProfile | null {
  if (input === null) return null;
  const src = input ?? base;
  if (!src) return null;
  return {
    calibratedAt: typeof src.calibratedAt === 'string' ? src.calibratedAt : new Date().toISOString(),
    stepsCompleted: Math.max(0, Math.round(Number(src.stepsCompleted) || 0)),
    bassHarmonicRatios: sanitizeHarmonicRatios(src.bassHarmonicRatios),
    midHarmonicRatios: sanitizeHarmonicRatios(src.midHarmonicRatios),
    bassReferenceDb: typeof src.bassReferenceDb === 'number' && Number.isFinite(src.bassReferenceDb) ? src.bassReferenceDb : null,
    midReferenceDb: typeof src.midReferenceDb === 'number' && Number.isFinite(src.midReferenceDb) ? src.midReferenceDb : null,
    bassSensitivityOffsetDb: Math.round(clamp(Number(src.bassSensitivityOffsetDb) || 0, 0, 18) * 10) / 10,
    chordSampleCount: Math.max(0, Math.round(Number(src.chordSampleCount) || 0))
  };
}

function sanitizeSoundBindings(arr: unknown, base: CustomSoundBinding[] = []): CustomSoundBinding[] {
  if (!Array.isArray(arr)) return base;
  const cleaned: CustomSoundBinding[] = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<CustomSoundBinding>;
    if (typeof obj.targetPitch !== 'string' || !/^[A-G]#?-?\d+$/.test(obj.targetPitch)) continue;
    if (!Array.isArray(obj.peaks) || obj.peaks.length === 0) continue;
    const peaks: SpectralPeakFeature[] = obj.peaks
      .filter(p => p && typeof p.freqHz === 'number' && Number.isFinite(p.freqHz) && p.freqHz >= 25 && p.freqHz <= 4200 && typeof p.relWeight === 'number' && Number.isFinite(p.relWeight) && p.relWeight > 0)
      .slice(0, 12)
      .map(p => ({ freqHz: p.freqHz, relWeight: p.relWeight }));
    if (peaks.length === 0) continue;
    const norm = Math.sqrt(peaks.reduce((sum, p) => sum + p.relWeight * p.relWeight, 0));
    if (norm <= 0) continue;
    for (const p of peaks) {
      p.relWeight = p.relWeight / norm;
    }
    cleaned.push({
      id: typeof obj.id === 'string' && obj.id ? obj.id : `${obj.targetPitch}_${Date.now()}`,
      targetPitch: obj.targetPitch,
      detectedRawPitch: typeof obj.detectedRawPitch === 'string' ? obj.detectedRawPitch : null,
      peaks,
      rms: clamp(Number(obj.rms) || 0.004, 0.0012, 0.2),
      peakDb: clamp(Number(obj.peakDb) || -64, -90, -10),
      createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString()
    });
  }
  return cleaned;
}

function sanitizeCalibration(input: Partial<MicCalibrationConfig>, base: MicCalibrationConfig = DEFAULT_MIC_CALIBRATION): MicCalibrationConfig {
  return {
    noiseGateRms: clamp(input.noiseGateRms ?? base.noiseGateRms, 0.0012, 0.025),
    minPeakDb: Math.round(clamp(input.minPeakDb ?? base.minPeakDb, -85, -40)),
    minSnrDb: Math.round(clamp(input.minSnrDb ?? base.minSnrDb, 7.0, 20.0) * 2) / 2,
    secondaryVoiceRatio: Math.round(clamp(input.secondaryVoiceRatio ?? base.secondaryVoiceRatio, 0.03, 0.30) * 100) / 100,
    octaveSuppression: Math.round(clamp(input.octaveSuppression ?? base.octaveSuppression, 0.0, 1.0) * 100) / 100,
    bassBoostDb: Math.round(clamp(input.bassBoostDb ?? base.bassBoostDb, 0, 15) * 2) / 2,
    lastNoiseCalibrationRms:
      input.lastNoiseCalibrationRms !== undefined
        ? input.lastNoiseCalibrationRms
        : base.lastNoiseCalibrationRms,
    lastNoiseCalibrationDb:
      input.lastNoiseCalibrationDb !== undefined
        ? input.lastNoiseCalibrationDb
        : base.lastNoiseCalibrationDb,
    learnedProfile:
      input.learnedProfile !== undefined
        ? sanitizeLearnedProfile(input.learnedProfile, base.learnedProfile)
        : base.learnedProfile,
    soundBindings:
      input.soundBindings !== undefined
        ? sanitizeSoundBindings(input.soundBindings, base.soundBindings)
        : base.soundBindings
  };
}

export interface AudioInputStatus {
  isMidiConnected: boolean;
  midiDeviceName: string | null;
  isMicActive: boolean;
  detectedPitch: string | null;
  detectedPitches: string[];
  detectedFrequency: number | null;
  volumeLevel: number; // 0 to 1
  currentRms: number;
  currentPeakDb: number;
  isCalibratingNoise: boolean;
  calibrationProgress: number; // 0 to 1
  isCapturingSample: boolean;
  captureStage: 'idle' | 'waiting_sound' | 'recording';
  captureProgress: number; // 0 to 1
  micError: string | null;
}

export interface AmbientCalibrationResult {
  rmsP95: number;
  peakDbP90: number;
  config: MicCalibrationConfig;
}

export interface CapturedSpectrumSample {
  avgFreqDb: Float32Array;
  sampleRate: number;
  avgRms: number;
  peakDb: number;
}

export interface LearnCalibrationReport {
  expectedPitches: string[];
  detectedBefore: string[];
  detectedAfter: string[];
  matchedAllAfter: boolean;
  measuredNoteLevels: Array<{ pitch: string; db: number; snr: number; strengthRatio: number }>;
  adjustmentsSummary: string[];
  config: MicCalibrationConfig;
}

export type AudioInputSource = 'mic' | 'midi';
export type PitchCallback = (pitch: string, strokeId?: number, isNewAttack?: boolean, source?: AudioInputSource) => void;
type StatusCallback = (status: AudioInputStatus) => void;
type CalibrationCallback = (config: MicCalibrationConfig) => void;

interface TrackedPitchState {
  stableCount: number;
  missingFrames: number;
  firstMissingTime: number | null;
  lastTriggeredTime: number;
  armed: boolean;
  wasReleased: boolean;
  minPitchMagSinceTrigger: number;
  lastPitchMag: number;
}

class AudioInputService {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaStream: MediaStream | null = null;
  private animFrameId: number | null = null;

  private midiAccess: MIDIAccess | null = null;
  private onPitchCallback: PitchCallback | null = null;
  private onStatusCallback: StatusCallback | null = null;
  private onCalibrationCallback: CalibrationCallback | null = null;

  private strokeCounter: number = 0;
  private pitchStates: Map<string, TrackedPitchState> = new Map();
  private silenceStartedTime: number | null = null;
  private expectedBeatPitches: string[] = [];
  private expectedBeatKey: string = '';
  private chordWindowStartTime: number = 0;

  private calibration: MicCalibrationConfig = this.loadCalibration();

  // Ambient silence calibration session state
  private noiseCalibActive: boolean = false;
  private noiseCalibStartTime: number = 0;
  private noiseCalibDurationMs: number = 2000;
  private noiseCalibRmsSamples: number[] = [];
  private noiseCalibPeakDbSamples: number[] = [];
  private noiseCalibResolve: ((res: AmbientCalibrationResult | null) => void) | null = null;

  // Guided note / chord spectrum capture state
  private sampleCaptureActive: boolean = false;
  private sampleCaptureStage: 'idle' | 'waiting_sound' | 'recording' = 'idle';
  private sampleCaptureWaitStart: number = 0;
  private sampleCaptureWaitTimeoutMs: number = 9000;
  private sampleCaptureRecordStart: number = 0;
  private sampleCaptureDurationMs: number = 1100;
  private sampleWaitHotFrames: number = 0;
  private sampleWaitBaselineRmsSum: number = 0;
  private sampleWaitBaselineDbSum: number = 0;
  private sampleWaitBaselineCount: number = 0;
  private sampleQuietSince: number | null = null;
  private sampleSumMag: Float32Array | null = null;
  private sampleFrameCount: number = 0;
  private sampleRmsSum: number = 0;
  private sampleRmsCount: number = 0;
  private samplePeakDbMax: number = -100;
  private sampleCaptureResolve: ((res: CapturedSpectrumSample | null) => void) | null = null;

  // Reusable DSP buffers
  private timeBuffer: Float32Array<ArrayBuffer> | null = null;
  private freqDbBuffer: Float32Array<ArrayBuffer> | null = null;
  private noiseFloorBuffer: Float32Array | null = null;
  private excessMagBuffer: Float32Array | null = null;
  private residualMagBuffer: Float32Array | null = null;
  private snrDbBuffer: Float32Array | null = null;
  private isLocalPeakBuffer: Uint8Array | null = null;

  private highpassFilter: BiquadFilterNode | null = null;
  private bassBoostFilter: BiquadFilterNode | null = null;
  private lowpassFilter: BiquadFilterNode | null = null;

  private status: AudioInputStatus = {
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
  };

  private loadCalibration(): MicCalibrationConfig {
    try {
      if (typeof localStorage === 'undefined') {
        return { ...DEFAULT_MIC_CALIBRATION };
      }
      const raw = localStorage.getItem(MIC_CALIBRATION_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_MIC_CALIBRATION };
      const parsed = JSON.parse(raw) as Partial<MicCalibrationConfig>;
      const hasBindings = Array.isArray(parsed.soundBindings) && parsed.soundBindings.length > 0;
      // Upgrade untouched factory defaults when no user calibration/profile/bindings exist
      if (
        !parsed.lastNoiseCalibrationRms &&
        !parsed.learnedProfile &&
        !hasBindings &&
        (
          (parsed.noiseGateRms !== undefined && parsed.noiseGateRms <= 0.0035 && parsed.minPeakDb !== undefined && parsed.minPeakDb <= -66) ||
          (parsed.noiseGateRms === 0.0065 && parsed.minPeakDb === -58 && parsed.bassBoostDb === 5.0)
        )
      ) {
        return { ...DEFAULT_MIC_CALIBRATION };
      }
      return sanitizeCalibration(parsed, DEFAULT_MIC_CALIBRATION);
    } catch {
      return { ...DEFAULT_MIC_CALIBRATION };
    }
  }

  private saveCalibration() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MIC_CALIBRATION_STORAGE_KEY, JSON.stringify(this.calibration));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  public getMicCalibration(): MicCalibrationConfig {
    return {
      ...this.calibration,
      soundBindings: [...(this.calibration.soundBindings || [])]
    };
  }

  public setMicCalibration(patch: Partial<MicCalibrationConfig>): MicCalibrationConfig {
    this.calibration = sanitizeCalibration(patch, this.calibration);
    if (this.bassBoostFilter) {
      this.bassBoostFilter.gain.value = this.calibration.bassBoostDb;
    }
    this.saveCalibration();
    if (this.onCalibrationCallback) {
      this.onCalibrationCallback(this.getMicCalibration());
    }
    return this.getMicCalibration();
  }

  public resetMicCalibration(): MicCalibrationConfig {
    this.calibration = { ...DEFAULT_MIC_CALIBRATION, soundBindings: [] };
    if (this.bassBoostFilter) {
      this.bassBoostFilter.gain.value = this.calibration.bassBoostDb;
    }
    this.saveCalibration();
    if (this.onCalibrationCallback) {
      this.onCalibrationCallback(this.getMicCalibration());
    }
    return this.getMicCalibration();
  }

  public removeSoundBinding(idOrTargetPitch: string): MicCalibrationConfig {
    const nextBindings = (this.calibration.soundBindings || []).filter(
      b => b.id !== idOrTargetPitch && b.targetPitch !== idOrTargetPitch
    );
    return this.setMicCalibration({ soundBindings: nextBindings });
  }

  public clearSoundBindings(): MicCalibrationConfig {
    return this.setMicCalibration({ soundBindings: [] });
  }

  public setExpectedBeatPitches(pitches: string[]) {
    const clean = Array.from(new Set(pitches.filter(p => this.pitchNameToMidi(p) !== null)));
    clean.sort((a, b) => (this.pitchNameToMidi(a) ?? 0) - (this.pitchNameToMidi(b) ?? 0));
    const nextKey = clean.join(',');
    if (nextKey !== this.expectedBeatKey) {
      this.expectedBeatPitches = clean;
      this.expectedBeatKey = nextKey;
      this.chordWindowStartTime = 0;
    }
  }

  public setCallbacks(
    onPitch: PitchCallback,
    onStatus?: StatusCallback,
    onCalibration?: CalibrationCallback
  ) {
    this.onPitchCallback = onPitch;
    this.onStatusCallback = onStatus;
    this.onCalibrationCallback = onCalibration;
    this.notifyStatus();
    if (this.onCalibrationCallback) {
      this.onCalibrationCallback(this.getMicCalibration());
    }
  }

  private notifyStatus() {
    if (this.onStatusCallback) {
      this.onStatusCallback({
        ...this.status,
        detectedPitches: [...this.status.detectedPitches]
      });
    }
  }

  // --- WEBMIDI INTEGRATION ---
  public async initMidi(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.requestMIDIAccess) {
      return false;
    }

    try {
      this.midiAccess = await navigator.requestMIDIAccess();
      this.setupMidiInputs();

      this.midiAccess.onstatechange = () => {
        this.setupMidiInputs();
      };
      return this.status.isMidiConnected;
    } catch (err) {
      console.warn('MIDI access rejected or failed:', err);
      return false;
    }
  }

  private setupMidiInputs() {
    if (!this.midiAccess) return;

    let connected = false;
    let deviceName: string | null = null;

    const inputs = this.midiAccess.inputs.values();
    for (const input of inputs) {
      connected = true;
      deviceName = input.name || 'USB MIDI Device';
      input.onmidimessage = this.handleMidiMessage.bind(this);
    }

    this.status.isMidiConnected = connected;
    this.status.midiDeviceName = deviceName;
    this.notifyStatus();
  }

  private handleMidiMessage(event: MIDIMessageEvent) {
    const data = event.data;
    if (!data || data.length < 3) return;

    const command = data[0] >> 4;
    const note = data[1];
    const velocity = data[2];

    // Command 9 = Note On (velocity > 0)
    if (command === 9 && velocity > 0) {
      const pitchName = NOTE_NAMES[note % 12];
      const octave = Math.floor(note / 12) - 1;
      const pitch = `${pitchName}${octave}`;

      this.strokeCounter++;
      if (this.onPitchCallback) {
        this.onPitchCallback(pitch, this.strokeCounter, true, 'midi');
      }
    }
  }

  // --- MICROPHONE PITCH DETECTION ---
  public async startMicrophone(): Promise<boolean> {
    this.stopMicrophone();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });

      this.mediaStream = stream;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioContext = new AudioCtx();

      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      const source = this.audioContext.createMediaStreamSource(stream);

      // Low-cut filter to eliminate sub-bass DC / desk rumble < 32 Hz (preserves C2 = 65.41 Hz cleanly)
      this.highpassFilter = this.audioContext.createBiquadFilter();
      this.highpassFilter.type = 'highpass';
      this.highpassFilter.frequency.value = 32;

      // Low-shelf boost to amplify fundamental frequencies (60Hz - 220Hz) of low piano notes
      this.bassBoostFilter = this.audioContext.createBiquadFilter();
      this.bassBoostFilter.type = 'lowshelf';
      this.bassBoostFilter.frequency.value = 220;
      this.bassBoostFilter.gain.value = this.calibration.bassBoostDb;

      // High-cut filter to eliminate excessive hiss while preserving harmonics up to 4500 Hz
      this.lowpassFilter = this.audioContext.createBiquadFilter();
      this.lowpassFilter.type = 'lowpass';
      this.lowpassFilter.frequency.value = 4500;

      this.analyser = this.audioContext.createAnalyser();
      // 16384 FFT resolves closely spaced intervals in chords (~2.93 Hz/bin at 48kHz),
      // while YIN still slices only the most recent 4096 samples for fast single-note latency.
      this.analyser.fftSize = 16384;
      this.analyser.smoothingTimeConstant = 0.45;

      this.timeBuffer = new Float32Array(this.analyser.fftSize);
      this.freqDbBuffer = new Float32Array(this.analyser.frequencyBinCount);
      this.noiseFloorBuffer = new Float32Array(this.analyser.frequencyBinCount);
      this.excessMagBuffer = new Float32Array(this.analyser.frequencyBinCount);
      this.residualMagBuffer = new Float32Array(this.analyser.frequencyBinCount);
      this.snrDbBuffer = new Float32Array(this.analyser.frequencyBinCount);
      this.isLocalPeakBuffer = new Uint8Array(this.analyser.frequencyBinCount);

      source.connect(this.highpassFilter);
      this.highpassFilter.connect(this.bassBoostFilter);
      this.bassBoostFilter.connect(this.lowpassFilter);
      this.lowpassFilter.connect(this.analyser);

      this.status.isMicActive = true;
      this.status.micError = null;
      this.notifyStatus();

      this.detectPitchLoop();
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Dostęp do mikrofonu został odrzucony.';
      this.status.isMicActive = false;
      this.status.micError = msg;
      this.notifyStatus();
      return false;
    }
  }

  public stopMicrophone() {
    if (this.noiseCalibActive) {
      this.noiseCalibActive = false;
      this.noiseCalibRmsSamples = [];
      this.noiseCalibPeakDbSamples = [];
      if (this.noiseCalibResolve) {
        const resolve = this.noiseCalibResolve;
        this.noiseCalibResolve = null;
        resolve(null);
      }
    }

    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    if (this.highpassFilter) {
      try { this.highpassFilter.disconnect(); } catch (e) {}
      this.highpassFilter = null;
    }

    if (this.bassBoostFilter) {
      try { this.bassBoostFilter.disconnect(); } catch (e) {}
      this.bassBoostFilter = null;
    }

    if (this.lowpassFilter) {
      try { this.lowpassFilter.disconnect(); } catch (e) {}
      this.lowpassFilter = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }

    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }

    this.analyser = null;
    this.timeBuffer = null;
    this.freqDbBuffer = null;
    this.noiseFloorBuffer = null;
    this.excessMagBuffer = null;
    this.residualMagBuffer = null;
    this.snrDbBuffer = null;
    this.isLocalPeakBuffer = null;
    this.pitchStates.clear();
    this.silenceStartedTime = null;
    this.chordWindowStartTime = 0;

    this.cancelSampleCapture();

    this.status.isMicActive = false;
    this.status.detectedPitch = null;
    this.status.detectedPitches = [];
    this.status.detectedFrequency = null;
    this.status.volumeLevel = 0;
    this.status.currentRms = 0;
    this.status.currentPeakDb = -100;
    this.status.isCalibratingNoise = false;
    this.status.calibrationProgress = 0;
    this.status.isCapturingSample = false;
    this.status.captureStage = 'idle';
    this.status.captureProgress = 0;
    this.notifyStatus();
  }

  /**
   * Measures ambient room silence for `durationMs` (default 2000ms) without triggering notes,
   * and sets noiseGateRms & minPeakDb safely above the measured room noise floor.
   */
  public async calibrateAmbientSilence(durationMs = 2000): Promise<AmbientCalibrationResult | null> {
    this.cancelSampleCapture();
    if (!this.status.isMicActive) {
      const ok = await this.startMicrophone();
      if (!ok) return null;
    }

    if (this.noiseCalibActive && this.noiseCalibResolve) {
      const prevResolve = this.noiseCalibResolve;
      this.noiseCalibResolve = null;
      prevResolve(null);
    }

    return new Promise((resolve) => {
      this.noiseCalibActive = true;
      this.noiseCalibStartTime = performance.now();
      this.noiseCalibDurationMs = Math.max(500, durationMs);
      this.noiseCalibRmsSamples = [];
      this.noiseCalibPeakDbSamples = [];
      this.noiseCalibResolve = resolve;
      this.pitchStates.clear();

      this.status.isCalibratingNoise = true;
      this.status.calibrationProgress = 0;
      this.status.detectedPitch = null;
      this.status.detectedPitches = [];
      this.notifyStatus();
    });
  }

  /**
   * Waits for the user to strike a requested note or chord, captures ~1.1s of averaged FFT spectrum
   * without triggering game hits, and resolves with the captured spectrum sample.
   */
  public async captureSpectrumSample(durationMs = 1100, waitTimeoutMs = 9000): Promise<CapturedSpectrumSample | null> {
    if (!this.status.isMicActive) {
      const ok = await this.startMicrophone();
      if (!ok) return null;
    }

    this.cancelSampleCapture();

    return new Promise((resolve) => {
      this.sampleCaptureActive = true;
      this.sampleCaptureStage = 'waiting_sound';
      this.sampleCaptureWaitStart = performance.now();
      this.sampleCaptureWaitTimeoutMs = Math.max(2000, waitTimeoutMs);
      this.sampleCaptureRecordStart = 0;
      this.sampleCaptureDurationMs = Math.max(500, durationMs);
      this.sampleWaitHotFrames = 0;
      this.sampleWaitBaselineRmsSum = 0;
      this.sampleWaitBaselineDbSum = 0;
      this.sampleWaitBaselineCount = 0;
      this.sampleQuietSince = null;
      this.sampleSumMag = this.freqDbBuffer ? new Float32Array(this.freqDbBuffer.length) : null;
      this.sampleFrameCount = 0;
      this.sampleRmsSum = 0;
      this.sampleRmsCount = 0;
      this.samplePeakDbMax = -100;
      this.sampleCaptureResolve = resolve;
      this.pitchStates.clear();

      this.status.isCapturingSample = true;
      this.status.captureStage = 'waiting_sound';
      this.status.captureProgress = 0;
      this.status.detectedPitch = null;
      this.status.detectedPitches = [];
      this.status.detectedFrequency = null;
      this.notifyStatus();
    });
  }

  public cancelSampleCapture() {
    this.sampleCaptureActive = false;
    this.sampleCaptureStage = 'idle';
    this.sampleSumMag = null;
    this.sampleFrameCount = 0;
    this.sampleRmsSum = 0;
    this.sampleRmsCount = 0;
    this.sampleWaitHotFrames = 0;
    this.sampleWaitBaselineRmsSum = 0;
    this.sampleWaitBaselineDbSum = 0;
    this.sampleWaitBaselineCount = 0;
    this.sampleQuietSince = null;
    this.status.isCapturingSample = false;
    this.status.captureStage = 'idle';
    this.status.captureProgress = 0;
    if (this.sampleCaptureResolve) {
      const resolve = this.sampleCaptureResolve;
      this.sampleCaptureResolve = null;
      resolve(null);
    }
    if (this.status.isMicActive) {
      this.notifyStatus();
    }
  }

  private lastNotifyTime: number = 0;

  private midiToPitchName(midiNum: number): string {
    const pitchName = NOTE_NAMES[midiNum % 12];
    const octave = Math.floor(midiNum / 12) - 1;
    return `${pitchName}${octave}`;
  }

  private detectPitchLoop = () => {
    if (!this.analyser || !this.status.isMicActive || !this.timeBuffer || !this.freqDbBuffer) return;

    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {});
    }

    this.analyser.getFloatTimeDomainData(this.timeBuffer);
    this.analyser.getFloatFrequencyData(this.freqDbBuffer);

    // Compute RMS over the most recent 4096 samples for snappy transient/onset response
    const yinWindow = this.timeBuffer.subarray(this.timeBuffer.length - 4096);
    let sumSquare = 0;
    for (let i = 0; i < yinWindow.length; i++) {
      sumSquare += yinWindow[i] * yinWindow[i];
    }
    const rms = Math.sqrt(sumSquare / yinWindow.length);
    const newVolumeLevel = Math.min(1, rms * 14);

    const now = performance.now();
    const sampleRate = this.audioContext?.sampleRate || 44100;

    // Measure current peak dB inside piano fundamental/harmonic band (40Hz..4300Hz)
    const binHz = sampleRate / (this.freqDbBuffer.length * 2);
    const minBandBin = Math.max(2, Math.floor(40 / binHz));
    const maxBandBin = Math.min(this.freqDbBuffer.length - 2, Math.ceil(4300 / binHz));
    let framePeakDb = -100;
    for (let i = minBandBin; i <= maxBandBin; i++) {
      const db = this.freqDbBuffer[i];
      if (Number.isFinite(db) && db > framePeakDb) {
        framePeakDb = db;
      }
    }

    // Handle 2-second ambient noise auto-calibration without triggering gameplay notes
    if (this.noiseCalibActive) {
      this.noiseCalibRmsSamples.push(rms);
      if (framePeakDb > -120) {
        this.noiseCalibPeakDbSamples.push(framePeakDb);
      }
      const elapsed = now - this.noiseCalibStartTime;
      const progress = Math.min(1, elapsed / this.noiseCalibDurationMs);

      this.status.volumeLevel = newVolumeLevel;
      this.status.currentRms = rms;
      this.status.currentPeakDb = Math.round(framePeakDb * 10) / 10;
      this.status.isCalibratingNoise = true;
      this.status.calibrationProgress = progress;
      this.status.detectedPitch = null;
      this.status.detectedPitches = [];
      this.status.detectedFrequency = null;

      if (elapsed >= this.noiseCalibDurationMs) {
        const sortedRms = [...this.noiseCalibRmsSamples].sort((a, b) => a - b);
        const sortedDb = [...this.noiseCalibPeakDbSamples].sort((a, b) => a - b);

        const rmsP95 = sortedRms.length > 0
          ? sortedRms[Math.min(sortedRms.length - 1, Math.floor(sortedRms.length * 0.95))]
          : 0.003;
        const peakDbP90 = sortedDb.length > 0
          ? sortedDb[Math.min(sortedDb.length - 1, Math.floor(sortedDb.length * 0.90))]
          : -72;

        // Place gate safely above the 95th percentile room noise RMS and 90th percentile spectral peak
        const nextNoiseGate = clamp(Math.round(rmsP95 * 1.85 * 10000) / 10000, 0.0040, 0.025);
        const nextMinPeakDb = clamp(Math.round(peakDbP90 + 6.5), -74, -42);

        const updated = this.setMicCalibration({
          noiseGateRms: nextNoiseGate,
          minPeakDb: nextMinPeakDb,
          lastNoiseCalibrationRms: rmsP95,
          lastNoiseCalibrationDb: Math.round(peakDbP90 * 10) / 10
        });

        this.noiseCalibActive = false;
        this.noiseCalibRmsSamples = [];
        this.noiseCalibPeakDbSamples = [];
        this.status.isCalibratingNoise = false;
        this.status.calibrationProgress = 1;
        this.lastNotifyTime = now;
        this.notifyStatus();

        if (this.noiseCalibResolve) {
          const resolve = this.noiseCalibResolve;
          this.noiseCalibResolve = null;
          resolve({
            rmsP95,
            peakDbP90: Math.round(peakDbP90 * 10) / 10,
            config: updated
          });
        }
      } else if (now - this.lastNotifyTime > 50) {
        this.lastNotifyTime = now;
        this.notifyStatus();
      }

      this.silenceStartedTime = null;
      this.animFrameId = requestAnimationFrame(this.detectPitchLoop);
      return;
    }

    // Handle guided instrument/chord sample capture without triggering gameplay hits
    if (this.sampleCaptureActive) {
      if (!this.sampleSumMag || this.sampleSumMag.length !== this.freqDbBuffer.length) {
        this.sampleSumMag = new Float32Array(this.freqDbBuffer.length);
      }
      this.status.volumeLevel = newVolumeLevel;
      this.status.currentRms = rms;
      this.status.currentPeakDb = Math.round(framePeakDb * 10) / 10;
      this.status.isCapturingSample = true;
      this.status.detectedPitch = null;
      this.status.detectedPitches = [];
      this.status.detectedFrequency = null;

      if (this.sampleCaptureStage === 'waiting_sound') {
        const waitElapsed = now - this.sampleCaptureWaitStart;
        if (waitElapsed < 140 || this.sampleWaitBaselineCount < 6) {
          this.sampleWaitBaselineRmsSum += rms;
          if (framePeakDb > -120) {
            this.sampleWaitBaselineDbSum += framePeakDb;
          } else {
            this.sampleWaitBaselineDbSum += -95;
          }
          this.sampleWaitBaselineCount++;
        } else {
          const baseRms = this.sampleWaitBaselineRmsSum / Math.max(1, this.sampleWaitBaselineCount);
          const baseDb = this.sampleWaitBaselineDbSum / Math.max(1, this.sampleWaitBaselineCount);
          const isSoundPresent =
            rms > Math.max(0.0020, baseRms * 1.55) ||
            (framePeakDb >= Math.max(-76, baseDb + 5.5) && rms >= 0.0014);
          if (isSoundPresent) {
            this.sampleWaitHotFrames++;
            if (this.sampleWaitHotFrames >= 2) {
              this.sampleCaptureStage = 'recording';
              this.sampleCaptureRecordStart = now;
              this.sampleQuietSince = null;
              this.status.captureStage = 'recording';
              this.status.captureProgress = 0;
              this.notifyStatus();
            }
          } else {
            this.sampleWaitHotFrames = 0;
          }
        }

        if (waitElapsed >= this.sampleCaptureWaitTimeoutMs) {
          this.cancelSampleCapture();
        } else if (now - this.lastNotifyTime > 60) {
          this.lastNotifyTime = now;
          this.notifyStatus();
        }
      } else if (this.sampleCaptureStage === 'recording') {
        const recElapsed = now - this.sampleCaptureRecordStart;
        const recProgress = Math.min(1, recElapsed / this.sampleCaptureDurationMs);
        this.status.captureStage = 'recording';
        this.status.captureProgress = recProgress;

        // Skip initial 50ms hammer transient, then accumulate clean spectrum energy while sound is present
        if (recElapsed >= 50) {
          const isSustained = rms > 0.0012 || framePeakDb > -80;
          if (isSustained) {
            this.sampleQuietSince = null;
            for (let i = 0; i < this.freqDbBuffer.length; i++) {
              const db = Number.isFinite(this.freqDbBuffer[i]) ? this.freqDbBuffer[i] : -140;
              this.sampleSumMag[i] += Math.pow(10, db / 20);
            }
            this.sampleFrameCount++;
            this.sampleRmsSum += rms;
            this.sampleRmsCount++;
            if (framePeakDb > this.samplePeakDbMax) {
              this.samplePeakDbMax = framePeakDb;
            }
          } else if (this.sampleFrameCount >= 8) {
            if (this.sampleQuietSince === null) {
              this.sampleQuietSince = now;
            }
          }
        }

        const endedEarly = this.sampleQuietSince !== null && (now - this.sampleQuietSince >= 260) && this.sampleFrameCount >= 8;
        if (recElapsed >= this.sampleCaptureDurationMs || endedEarly) {
          const avgFreqDb = new Float32Array(this.freqDbBuffer.length);
          if (this.sampleFrameCount > 0) {
            for (let i = 0; i < avgFreqDb.length; i++) {
              const meanMag = this.sampleSumMag[i] / this.sampleFrameCount;
              avgFreqDb[i] = 20 * Math.log10(Math.max(1e-7, meanMag));
            }
          } else {
            avgFreqDb.set(this.freqDbBuffer);
          }

          const result: CapturedSpectrumSample = {
            avgFreqDb,
            sampleRate,
            avgRms: this.sampleRmsCount > 0 ? this.sampleRmsSum / this.sampleRmsCount : rms,
            peakDb: this.samplePeakDbMax > -99 ? this.samplePeakDbMax : framePeakDb
          };

          const resolve = this.sampleCaptureResolve;
          this.sampleCaptureResolve = null;
          this.sampleCaptureActive = false;
          this.sampleCaptureStage = 'idle';
          this.sampleSumMag = null;
          this.status.isCapturingSample = false;
          this.status.captureStage = 'idle';
          this.status.captureProgress = 1;
          this.lastNotifyTime = now;
          this.notifyStatus();

          if (resolve) resolve(result);
        } else if (now - this.lastNotifyTime > 50) {
          this.lastNotifyTime = now;
          this.notifyStatus();
        }
      }

      this.silenceStartedTime = null;
      this.animFrameId = requestAnimationFrame(this.detectPitchLoop);
      return;
    }

    let framePitches: string[] = [];
    let primaryFreq: number | null = null;
    const cfg = this.calibration;

    const expectedSet = new Set(this.expectedBeatPitches);
    const hasExpectedChord = this.expectedBeatPitches.length >= 2;
    const hasBindings = Boolean(cfg.soundBindings && cfg.soundBindings.length > 0);
    const minBindingRmsFloor = cfg.lastNoiseCalibrationRms !== null ? cfg.lastNoiseCalibrationRms * 1.25 : 0.0020;
    const gateEntryRms = hasBindings
      ? Math.min(cfg.noiseGateRms * 0.70, Math.max(minBindingRmsFloor, 0.0022))
      : cfg.noiseGateRms * 0.72;
    const gateEntryDb = hasBindings
      ? Math.min(cfg.minPeakDb - 5, -75)
      : cfg.minPeakDb - 6;

    if (rms > gateEntryRms && framePeakDb >= gateEntryDb) {
      this.silenceStartedTime = null;

      const passesMainGate = rms > cfg.noiseGateRms && framePeakDb >= cfg.minPeakDb - 2;
      if (hasExpectedChord && passesMainGate && this.chordWindowStartTime === 0) {
        this.chordWindowStartTime = now;
      }
      const inChordCollectionWindow =
        hasExpectedChord &&
        this.chordWindowStartTime > 0 &&
        now - this.chordWindowStartTime <= 220;

      const yinFreq = passesMainGate ? this.detectPitchYin(yinWindow, sampleRate) : -1;
      let yinPitch: string | null = null;
      let yinMidi: number | null = null;
      if (yinFreq !== -1) {
        yinMidi = Math.round(12 * Math.log2(yinFreq / 440) + 69);
        yinPitch = this.midiToPitchName(yinMidi);
      }

      const effectivePolyCfg = inChordCollectionWindow
        ? {
            ...cfg,
            secondaryVoiceRatio: Math.max(cfg.secondaryVoiceRatio, 0.14),
            minSnrDb: Math.max(cfg.minSnrDb, 10.5),
            octaveSuppression: Math.max(cfg.octaveSuppression, 0.48)
          }
        : cfg;

      // Allow quiet-RMS tonal bass notes through polyphonic FFT only when SNR is clearly tonal
      const polyPitches = (passesMainGate || framePeakDb >= cfg.minPeakDb - 3)
        ? this.detectPolyphonicPitches(
            this.freqDbBuffer,
            sampleRate,
            passesMainGate ? effectivePolyCfg : { ...effectivePolyCfg, minSnrDb: Math.min(19, effectivePolyCfg.minSnrDb + 2.5) },
            passesMainGate && hasExpectedChord ? this.expectedBeatPitches : undefined
          )
        : [];

      const bindingMatch = hasBindings
        ? this.matchCustomSoundBinding(this.freqDbBuffer, sampleRate, rms, framePeakDb, cfg)
        : null;

      if (polyPitches.length >= 2) {
        // Multiple simultaneous notes detected via harmonic spectrum (+ bass custom binding if undetected)
        framePitches = [...polyPitches];
        if (bindingMatch && !framePitches.includes(bindingMatch.pitch) && bindingMatch.cosineSim >= 0.74) {
          const bMidi = this.pitchNameToMidi(bindingMatch.pitch);
          if (bMidi !== null && bMidi <= 55) {
            framePitches.push(bindingMatch.pitch);
            framePitches.sort((a, b) => (this.pitchNameToMidi(a) ?? 0) - (this.pitchNameToMidi(b) ?? 0));
          }
        }
        if (yinFreq !== -1 && yinPitch && framePitches.includes(yinPitch)) {
          primaryFreq = Math.round(yinFreq * 10) / 10;
        } else {
          const firstMidi = this.pitchNameToMidi(framePitches[0]);
          if (firstMidi !== null) {
            primaryFreq = Math.round(440 * Math.pow(2, (firstMidi - 69) / 12) * 10) / 10;
          }
        }
      } else if (bindingMatch && (polyPitches.length === 0 || bindingMatch.cosineSim >= 0.76)) {
        // User-trained sound fingerprint override/recognition (ideal for deep bass keys)
        const bMidi = this.pitchNameToMidi(bindingMatch.pitch);
        if (polyPitches.length === 1 && bMidi !== null && bMidi <= 55) {
          const pMidi = this.pitchNameToMidi(polyPitches[0]);
          if (pMidi !== null && pMidi - bMidi >= 7 && pMidi - bMidi !== 12 && pMidi - bMidi !== 19 && pMidi - bMidi !== 24) {
            framePitches = [bindingMatch.pitch, polyPitches[0]];
          } else {
            framePitches = [bindingMatch.pitch];
          }
        } else {
          framePitches = [bindingMatch.pitch];
        }
        if (bMidi !== null) {
          primaryFreq = Math.round(440 * Math.pow(2, (bMidi - 69) / 12) * 10) / 10;
        }
      } else if (polyPitches.length === 1 && yinPitch && yinMidi !== null) {
        const polyMidi = this.pitchNameToMidi(polyPitches[0]);
        if (polyMidi !== null && polyMidi !== yinMidi) {
          const diff = Math.abs(yinMidi - polyMidi);
          const isHarmonicMultiple = diff === 12 || diff === 19 || diff === 24 || diff === 28;
          if (polyMidi <= 55 && yinMidi > polyMidi && isHarmonicMultiple) {
            // Trust 16384-pt FFT over 4096-pt YIN when YIN locks onto an upper harmonic of a bass note
            framePitches = polyPitches;
            primaryFreq = Math.round(440 * Math.pow(2, (polyMidi - 69) / 12) * 10) / 10;
          } else if (yinMidi <= 55 && polyMidi > yinMidi && isHarmonicMultiple) {
            if (framePeakDb >= cfg.minPeakDb && this.hasSpectralPitchSupport(this.freqDbBuffer, sampleRate, yinPitch, cfg)) {
              framePitches = [yinPitch];
              primaryFreq = Math.round(yinFreq * 10) / 10;
            } else {
              framePitches = polyPitches;
              primaryFreq = Math.round(440 * Math.pow(2, (polyMidi - 69) / 12) * 10) / 10;
            }
          } else {
            // Never fabricate a 2-note chord when monophonic YIN disagrees with the 16384-pt FFT detector.
            // Pick whichever single pitch has stronger spectral fundamental energy.
            const polyMag = this.getPitchEnergyMag(this.freqDbBuffer, sampleRate, polyPitches[0]);
            const yinMag = this.getPitchEnergyMag(this.freqDbBuffer, sampleRate, yinPitch);
            const yinSupported = framePeakDb >= cfg.minPeakDb && this.hasSpectralPitchSupport(this.freqDbBuffer, sampleRate, yinPitch, cfg);
            if (yinSupported && yinMag >= polyMag * 1.15) {
              framePitches = [yinPitch];
              primaryFreq = Math.round(yinFreq * 10) / 10;
            } else {
              framePitches = polyPitches;
              primaryFreq = Math.round(440 * Math.pow(2, (polyMidi - 69) / 12) * 10) / 10;
            }
          }
        } else {
          framePitches = [yinPitch];
          primaryFreq = Math.round(yinFreq * 10) / 10;
        }
      } else if (yinPitch && framePeakDb >= cfg.minPeakDb && this.hasSpectralPitchSupport(this.freqDbBuffer, sampleRate, yinPitch, cfg)) {
        // Fast monophonic YIN lock, gated by spectral tonal support so room hum never bypasses minPeakDb/SNR
        framePitches = [yinPitch];
        primaryFreq = Math.round(yinFreq * 10) / 10;
      } else if (polyPitches.length === 1) {
        // Fallback for soft/bass single notes where YIN didn't lock in 4096 samples
        framePitches = polyPitches;
        const firstMidi = this.pitchNameToMidi(polyPitches[0]);
        if (firstMidi !== null) {
          primaryFreq = Math.round(440 * Math.pow(2, (firstMidi - 69) / 12) * 10) / 10;
        }
      }

      const activeSet = new Set(framePitches);
      const pitchesToTrigger: string[] = [];

      for (const pitch of framePitches) {
        const pitchMag = this.getPitchEnergyMag(this.freqDbBuffer, sampleRate, pitch);
        let state = this.pitchStates.get(pitch);
        if (!state) {
          state = {
            stableCount: 0,
            missingFrames: 0,
            firstMissingTime: null,
            lastTriggeredTime: 0,
            armed: true,
            wasReleased: true,
            minPitchMagSinceTrigger: pitchMag,
            lastPitchMag: pitchMag,
          };
          this.pitchStates.set(pitch, state);
        }

        state.missingFrames = 0;
        state.firstMissingTime = null;
        state.stableCount++;
        if (pitchMag < state.minPitchMagSinceTrigger) {
          state.minPitchMagSinceTrigger = pitchMag;
        }

        // Per-pitch onset attack detection for legato repeated notes:
        // Only re-arm if THIS pitch's own spectral energy surges sharply (+5.8 dB),
        // preventing global RMS jumps from *other* newly played notes from re-triggering sustained notes.
        if (!state.armed && now - state.lastTriggeredTime > 220) {
          const magRatio = state.minPitchMagSinceTrigger > 0 ? pitchMag / state.minPitchMagSinceTrigger : 1;
          const stepRatio = state.lastPitchMag > 0 ? pitchMag / state.lastPitchMag : 1;
          if (magRatio >= 1.95 && stepRatio >= 1.15) {
            state.armed = true;
          }
        }
        state.lastPitchMag = pitchMag;

        // Uniform stability window so expected chord notes cannot trigger faster on hammer transients
        const requiredFramesForPitch = 3;
        if (state.stableCount >= requiredFramesForPitch && state.armed) {
          const minInterval = state.wasReleased ? 80 : 220;
          if (now - state.lastTriggeredTime > minInterval) {
            pitchesToTrigger.push(pitch);
          }
        }
      }

      if (pitchesToTrigger.length > 0) {
        this.strokeCounter++;
        const strokeId = this.strokeCounter;
        for (const pitch of pitchesToTrigger) {
          const state = this.pitchStates.get(pitch);
          if (state) {
            state.lastTriggeredTime = now;
            state.armed = false;
            state.wasReleased = false;
            state.minPitchMagSinceTrigger = state.lastPitchMag;
          }
          if (this.onPitchCallback) {
            this.onPitchCallback(pitch, strokeId, true, 'mic');
          }
        }
      }

      // Time-based release tracking for pitches not present on this frame (refresh-rate independent)
      for (const [pitch, state] of this.pitchStates.entries()) {
        if (!activeSet.has(pitch)) {
          state.stableCount = 0;
          state.missingFrames++;
          if (state.firstMissingTime === null) {
            state.firstMissingTime = now;
          }
          if (now - state.firstMissingTime >= 160) {
            state.armed = true;
            state.wasReleased = true;
            state.minPitchMagSinceTrigger = Infinity;
          }
          if (now - state.firstMissingTime >= 1500) {
            this.pitchStates.delete(pitch);
          }
        }
      }
    } else {
      // Genuine acoustic silence below noise gate
      this.chordWindowStartTime = 0;
      if (this.silenceStartedTime === null) {
        this.silenceStartedTime = now;
      }
      const silenceElapsed = now - this.silenceStartedTime;
      for (const [pitch, state] of this.pitchStates.entries()) {
        state.stableCount = 0;
        state.missingFrames++;
        if (state.firstMissingTime === null) {
          state.firstMissingTime = now;
        }
        if (silenceElapsed >= 140 || now - state.firstMissingTime >= 160) {
          state.armed = true;
          state.wasReleased = true;
          state.minPitchMagSinceTrigger = Infinity;
        }
        if (now - state.firstMissingTime >= 1500) {
          this.pitchStates.delete(pitch);
        }
      }
    }

    // Only surface pitches in UI once stabilized (prevents 1-2 frame noise flickers)
    const stablePitches = framePitches.filter(p => (this.pitchStates.get(p)?.stableCount ?? 0) >= 3);
    const displayPitches = stablePitches.length > 0 ? stablePitches : [];
    const primaryPitch = displayPitches[0] ?? null;

    const pitchChanged =
      this.status.detectedPitch !== primaryPitch ||
      this.status.detectedPitches.length !== displayPitches.length ||
      this.status.detectedPitches.some((p, idx) => p !== displayPitches[idx]);
    const volumeChanged = Math.abs(this.status.volumeLevel - newVolumeLevel) > 0.03;
    const timeElapsed = now - this.lastNotifyTime > 60;

    this.status.volumeLevel = newVolumeLevel;
    this.status.currentRms = rms;
    this.status.currentPeakDb = Math.round(framePeakDb * 10) / 10;
    this.status.isCalibratingNoise = false;
    this.status.calibrationProgress = 0;
    this.status.detectedFrequency = primaryPitch ? primaryFreq : null;
    this.status.detectedPitch = primaryPitch;
    this.status.detectedPitches = displayPitches;

    if (pitchChanged || (volumeChanged && timeElapsed) || timeElapsed) {
      this.lastNotifyTime = now;
      this.notifyStatus();
    }

    this.animFrameId = requestAnimationFrame(this.detectPitchLoop);
  };

  private pitchNameToMidi(pitch: string): number | null {
    const match = pitch.match(/^([A-G]#?)(-?\d+)$/);
    if (!match) return null;
    const idx = NOTE_NAMES.indexOf(match[1]);
    if (idx === -1) return null;
    return (parseInt(match[2], 10) + 1) * 12 + idx;
  }

  private getPitchEnergyMag(freqDb: Float32Array, sampleRate: number, pitch: string): number {
    const midi = this.pitchNameToMidi(pitch);
    if (midi === null) return 0;
    const f0 = 440 * Math.pow(2, (midi - 69) / 12);
    const binHz = sampleRate / (freqDb.length * 2);
    const tolRatio = Math.pow(2, 36 / 1200);
    const maxBin = freqDb.length - 2;

    const bandMaxMag = (hz: number): number => {
      const lo = Math.max(2, Math.floor((hz / tolRatio) / binHz));
      const hi = Math.min(maxBin, Math.ceil((hz * tolRatio) / binHz));
      let bestDb = -140;
      for (let i = lo; i <= hi; i++) {
        if (Number.isFinite(freqDb[i]) && freqDb[i] > bestDb) {
          bestDb = freqDb[i];
        }
      }
      return bestDb > -120 ? Math.pow(10, bestDb / 20) : 0;
    };

    const m1 = bandMaxMag(f0);
    // For deep bass notes, also blend H2 energy in case small mics roll off f0
    if (midi < 48) {
      return Math.max(m1, bandMaxMag(f0 * 2) * 0.7);
    }
    return m1;
  }

  private hasSpectralPitchSupport(
    freqDb: Float32Array,
    sampleRate: number,
    pitch: string,
    cfg: MicCalibrationConfig
  ): boolean {
    const midi = this.pitchNameToMidi(pitch);
    if (midi === null) return false;
    const f0 = 440 * Math.pow(2, (midi - 69) / 12);
    const binHz = sampleRate / (freqDb.length * 2);
    const tolRatio = Math.pow(2, 36 / 1200);
    const maxBin = freqDb.length - 2;

    const bandPeakAndFloor = (hz: number): { peakDb: number; floorDb: number } => {
      if (hz < 25 || hz > 4200) return { peakDb: -140, floorDb: -140 };
      const lo = Math.max(2, Math.floor((hz / tolRatio) / binHz));
      const hi = Math.min(maxBin, Math.ceil((hz * tolRatio) / binHz));
      let bestDb = -140;
      for (let i = lo; i <= hi; i++) {
        if (Number.isFinite(freqDb[i]) && freqDb[i] > bestDb) {
          bestDb = freqDb[i];
        }
      }
      const winLo = Math.max(2, lo - 12);
      const winHi = Math.min(maxBin, hi + 12);
      const vals: number[] = [];
      for (let i = winLo; i <= winHi; i++) {
        vals.push(Number.isFinite(freqDb[i]) ? freqDb[i] : -140);
      }
      vals.sort((a, b) => a - b);
      const floorDb = vals.length > 0 ? vals[Math.floor(vals.length * 0.45)] : -140;
      return { peakDb: bestDb, floorDb };
    };

    const h1 = bandPeakAndFloor(f0);
    const h2 = bandPeakAndFloor(f0 * 2);
    const bestDb = Math.max(h1.peakDb, midi < 48 ? h2.peakDb : -140);
    const bestSnr = Math.max(h1.peakDb - h1.floorDb, midi < 48 ? h2.peakDb - h2.floorDb : 0);
    const minReqDb = midi < 48 ? Math.max(-72, cfg.minPeakDb - 4) : cfg.minPeakDb - 2;
    return bestDb >= minReqDb && bestSnr >= Math.max(9.0, cfg.minSnrDb - 1.5);
  }

  /**
   * Polyphonic pitch detector using 16384-point FFT Spectral Harmonic Matching Pursuit.
   * Detects 1-6 simultaneous notes (C2..C7) respecting user calibration settings.
   */
  public detectPolyphonicPitches(
    freqDb: Float32Array,
    sampleRate: number,
    calibrationOverride?: MicCalibrationConfig,
    expectedChordPitches?: string[]
  ): string[] {
    const binCount = freqDb.length;
    if (
      !this.noiseFloorBuffer ||
      this.noiseFloorBuffer.length !== binCount
    ) {
      this.noiseFloorBuffer = new Float32Array(binCount);
      this.excessMagBuffer = new Float32Array(binCount);
      this.residualMagBuffer = new Float32Array(binCount);
      this.snrDbBuffer = new Float32Array(binCount);
      this.isLocalPeakBuffer = new Uint8Array(binCount);
    }

    if (
      !this.noiseFloorBuffer ||
      !this.excessMagBuffer ||
      !this.residualMagBuffer ||
      !this.snrDbBuffer ||
      !this.isLocalPeakBuffer
    ) {
      return [];
    }

    const cfg = calibrationOverride ?? this.calibration;
    const fftSize = binCount * 2;
    const binHz = sampleRate / fftSize;
    const maxBin = Math.min(binCount - 3, Math.ceil(4300 / binHz));
    if (maxBin < 40) return [];

    const noiseFloor = this.noiseFloorBuffer;
    const excessMag = this.excessMagBuffer;
    const residual = this.residualMagBuffer;
    const snrDb = this.snrDbBuffer;
    const isLocalPeak = this.isLocalPeakBuffer;

    // 1. Estimate local broadband noise floor via 45th percentile over 24-bin (~70Hz) windows
    const scratch: number[] = [];
    const blockFloors: number[] = [];

    let b = 2;
    while (b <= maxBin) {
      const blockSize = 24;
      const end = Math.min(maxBin + 1, b + blockSize);
      scratch.length = 0;
      for (let i = b; i < end; i++) {
        const v = freqDb[i];
        scratch.push(Number.isFinite(v) ? v : -140);
      }
      scratch.sort((a, c) => a - c);
      const pctIdx = Math.min(scratch.length - 1, Math.floor(scratch.length * 0.45));
      const floorVal = scratch[pctIdx];
      blockFloors.push(floorVal);
      for (let i = b; i < end; i++) {
        noiseFloor[i] = floorVal;
      }
      b = end;
    }

    // Lightly smooth transitions between adjacent floor blocks
    for (let i = 3; i < maxBin; i++) {
      noiseFloor[i] = Math.min(noiseFloor[i], (noiseFloor[i - 1] + noiseFloor[i + 1]) * 0.5 + 1.5);
    }

    // Global tonal prominence gate: in silence / room noise, peaks stay below calibrated threshold
    blockFloors.sort((a, c) => a - c);
    const globalMedianFloorDb = blockFloors.length > 0 ? blockFloors[Math.floor(blockFloors.length * 0.5)] : -100;
    const minTonalPeakDb = Math.max(cfg.minPeakDb, globalMedianFloorDb + Math.max(11.0, cfg.minSnrDb + 1.5));
    const binKeepSnr = Math.max(5.0, cfg.minSnrDb - 3.5);
    const binKeepDb = cfg.minPeakDb - 14;

    // 2. Build excess linear magnitude above noise floor + local peak mask
    let globalMaxExcess = 0;
    let globalMaxPeakSnr = 0;
    let globalMaxPeakDb = -140;
    for (let i = 2; i <= maxBin; i++) {
      const db = Number.isFinite(freqDb[i]) ? freqDb[i] : -140;
      const prevDb = Number.isFinite(freqDb[i - 1]) ? freqDb[i - 1] : -140;
      const nextDb = Number.isFinite(freqDb[i + 1]) ? freqDb[i + 1] : -140;
      isLocalPeak[i] = db >= prevDb && db >= nextDb ? 1 : 0;

      const snr = db - noiseFloor[i];
      if (snr > binKeepSnr && db > binKeepDb) {
        const mag = Math.pow(10, db / 20) - Math.pow(10, (noiseFloor[i] + 4.5) / 20);
        const posMag = mag > 0 ? mag : 0;
        excessMag[i] = posMag;
        residual[i] = posMag;
        snrDb[i] = snr;
        if (posMag > globalMaxExcess) {
          globalMaxExcess = posMag;
        }
        if (isLocalPeak[i] && snr > globalMaxPeakSnr) {
          globalMaxPeakSnr = snr;
        }
        if (isLocalPeak[i] && db > globalMaxPeakDb) {
          globalMaxPeakDb = db;
        }
      } else {
        excessMag[i] = 0;
        residual[i] = 0;
        snrDb[i] = 0;
      }
    }

    // Reject frames that lack clear tonal prominence (broadband room noise / hum)
    if (globalMaxExcess <= 0 || globalMaxPeakSnr < cfg.minSnrDb + 1.5 || globalMaxPeakDb < minTonalPeakDb) {
      return [];
    }

    const tolRatio = Math.pow(2, 36 / 1200); // ±36 cents

    const findBestPeak = (
      buf: Float32Array,
      targetHz: number,
      requireLocalPeak: boolean
    ): { bin: number; mag: number; snr: number } => {
      if (targetHz > 4200 || targetHz < 25) return { bin: -1, mag: 0, snr: 0 };
      const lo = Math.max(2, Math.floor((targetHz / tolRatio) / binHz));
      const hi = Math.min(maxBin, Math.ceil((targetHz * tolRatio) / binHz));
      let bestBin = -1;
      let bestMag = 0;
      let bestSnr = 0;

      for (let idx = lo; idx <= hi; idx++) {
        if (requireLocalPeak && !isLocalPeak[idx]) continue;
        const m = buf[idx];
        if (m > bestMag) {
          bestMag = m;
          bestBin = idx;
          bestSnr = snrDb[idx];
        }
      }

      // Fallback for extreme sub-bass bins where ±36 cents is <1 bin
      if (bestBin === -1 && !requireLocalPeak) {
        const center = Math.round(targetHz / binHz);
        if (center >= 2 && center <= maxBin && buf[center] > 0) {
          return { bin: center, mag: buf[center], snr: snrDb[center] };
        }
      }

      return { bin: bestBin, mag: bestMag, snr: bestSnr };
    };

    const harmonicWeights = [1.0, 0.65, 0.42, 0.25, 0.14];
    const effectiveOctaveSup = Math.max(cfg.octaveSuppression, 0.50);
    const detectedMidis: number[] = [];
    const detectedSet = new Set<number>();

    let topScore = 0;
    let topFundamentalMag = 0;

    // 3. Greedy Iterative Harmonic Matching Pursuit (up to 6 simultaneous chord voices)
    for (let iter = 0; iter < 6; iter++) {
      let bestMidi = -1;
      let bestScore = 0;
      let bestF1Mag = 0;
      let bestF0 = 0;

      // Do not lower SNR below calibrated threshold on secondary voices; tighten slightly for higher voices
      const voiceMinSnr = iter <= 1
        ? cfg.minSnrDb
        : cfg.minSnrDb + (iter - 1) * 0.5;

      for (let midi = 28; midi <= 96; midi++) {
        if (detectedSet.has(midi)) continue;

        const f0 = 440 * Math.pow(2, (midi - 69) / 12);
        const p1 = findBestPeak(residual, f0, midi >= 43);

        // Bass mic roll-off compensation (bassBoostFilter already adds gain below 220Hz before FFT)
        const learnedBassOffset = cfg.learnedProfile?.bassSensitivityOffsetDb ?? 0;
        const baseBassAllowance = midi < 48 ? 4.0 : midi <= 55 ? 2.0 : 0;
        const bassDbAllowance = midi <= 55
          ? Math.max(baseBassAllowance, Math.min(9, learnedBassOffset * (midi < 48 ? 0.6 : 0.4)))
          : 0;
        const localMinPeakDb = Math.max(-72, cfg.minPeakDb - bassDbAllowance);

        let usedBassHarmonicStack = false;
        if (midi >= 50) {
          if (p1.mag <= 0 || p1.snr < voiceMinSnr || freqDb[p1.bin] < localMinPeakDb) continue;
        } else if (midi >= 43) {
          // Low bass G2..C#3 (98..139 Hz): accept strong fundamental OR clear H2+H3+H4 harmonic stack with real fundamental hint
          const hasFund = p1.mag > 0 && p1.snr >= Math.max(8.5, voiceMinSnr - 1.5) && freqDb[p1.bin] >= localMinPeakDb;
          if (!hasFund) {
            const p2 = findBestPeak(residual, f0 * 2, true);
            const p3 = findBestPeak(residual, f0 * 3, true);
            const p4 = findBestPeak(residual, f0 * 4, true);
            const bestBassPeakDb = Math.max(
              p2.bin > 0 ? freqDb[p2.bin] : -140,
              p3.bin > 0 ? freqDb[p3.bin] : -140
            );
            const hasStack =
              p1.snr >= 4.0 &&
              bestBassPeakDb >= localMinPeakDb &&
              p2.snr >= voiceMinSnr &&
              p3.snr >= voiceMinSnr &&
              p3.mag >= p2.mag * 0.20 &&
              p4.snr >= Math.max(7.5, voiceMinSnr - 1.5);
            if (!hasStack) continue;
            usedBassHarmonicStack = true;
          }
        } else {
          // Deep bass E1..F#2 (41..92 Hz): mics often attenuate <120 Hz heavily, rely on H2+H3+H4+H5 signature
          const p2 = findBestPeak(residual, f0 * 2, true);
          const p3 = findBestPeak(residual, f0 * 3, true);
          const p4 = findBestPeak(residual, f0 * 4, true);
          const p5 = findBestPeak(residual, f0 * 5, true);
          const hasSubFundamental =
            p1.mag > 0 &&
            p1.snr >= Math.max(8.0, voiceMinSnr - 2.0) &&
            p1.bin > 0 &&
            freqDb[p1.bin] >= localMinPeakDb;
          const bestBassPeakDb = Math.max(
            p2.bin > 0 ? freqDb[p2.bin] : -140,
            p3.bin > 0 ? freqDb[p3.bin] : -140
          );
          const hasBassStack =
            bestBassPeakDb >= localMinPeakDb &&
            p2.snr >= voiceMinSnr &&
            p3.snr >= voiceMinSnr &&
            p3.mag >= p2.mag * 0.20 &&
            (p1.snr >= 3.5 || (p4.snr >= voiceMinSnr && p5.snr >= Math.max(7.5, voiceMinSnr - 2.0)));
          if (!hasSubFundamental && !hasBassStack) continue;
          if (!hasSubFundamental) usedBassHarmonicStack = true;
        }

        let score = 0;
        let matchedHarmonics = 0;
        let positiveHarmonics = 0;
        let ownH2Mag = 0;
        let ownH2Snr = 0;
        let ownH3Mag = 0;
        let ownH3Snr = 0;
        const harmonicCountSnr = Math.max(7.0, voiceMinSnr - 2.5);

        for (let h = 1; h <= 5; h++) {
          const fh = f0 * h;
          if (fh > 4200) break;
          const pk = h === 1 ? p1 : findBestPeak(residual, fh, true);
          if (pk.mag > 0) {
            positiveHarmonics++;
            score += harmonicWeights[h - 1] * pk.mag;
            if (pk.snr >= harmonicCountSnr) {
              matchedHarmonics++;
            }
            if (h === 2) {
              ownH2Mag = pk.mag;
              ownH2Snr = pk.snr;
            }
            if (h === 3) {
              ownH3Mag = pk.mag;
              ownH3Snr = pk.snr;
            }
          }
        }

        if (usedBassHarmonicStack) {
          score *= 1.12;
        }

        // High notes (> C6) may only fit 1 harmonic below 4200 Hz
        const minHarmonicsNeeded = f0 * 2 > 4200 ? 1 : 2;
        if (matchedHarmonics < minHarmonicsNeeded) {
          // Allow a solo fundamental ONLY when it is genuinely prominent (never weak overtone scraps)
          const soloRef = iter >= 1 ? Math.max(globalMaxExcess, topFundamentalMag) : globalMaxExcess;
          const strongSoloFundamental =
            positiveHarmonics >= 1 &&
            p1.snr >= voiceMinSnr + 7.5 &&
            p1.mag >= soloRef * (iter >= 1 ? 0.35 : 0.25);
          if (!strongSoloFundamental) continue;
        }
        if (minHarmonicsNeeded === 1 && p1.snr < voiceMinSnr + 3.0) continue;

        // Overtone-multiple protection against ALL already-detected lower notes (+12, +19, +24, +28)
        let blockedAsOvertone = false;
        for (const lowerMidi of detectedMidis) {
          if (lowerMidi >= midi) continue;
          const diff = midi - lowerMidi;
          if (diff !== 12 && diff !== 19 && diff !== 24 && diff !== 28) continue;

          const lowerF0 = 440 * Math.pow(2, (lowerMidi - 69) / 12);
          const lowerPeak = findBestPeak(excessMag, lowerF0, lowerMidi >= 43);
          const lowerH2 = lowerMidi <= 55 ? findBestPeak(excessMag, lowerF0 * 2, true) : { bin: -1, mag: 0, snr: 0 };
          const refLowerMag = Math.max(topFundamentalMag * 0.65, lowerPeak.mag, lowerH2.mag * 0.72);

          if (diff === 12) {
            // Octave (H2 of lowerMidi): require strong residual fundamental AND independent H3 (H6 of lowerMidi)
            const minOctaveSnr = Math.max(voiceMinSnr, 8.0 + effectiveOctaveSup * 8.0);
            const minOctaveMagRatio = 0.04 + effectiveOctaveSup * 0.44;
            const minH3Snr = 4.0 + effectiveOctaveSup * 10.0;
            const h3FallbackRatio = 0.20 + effectiveOctaveSup * 0.65;
            if (p1.snr < minOctaveSnr || p1.mag < refLowerMag * minOctaveMagRatio) {
              blockedAsOvertone = true;
              break;
            }
            const hasIndependentH3 = ownH3Snr >= minH3Snr && ownH3Mag >= refLowerMag * 0.08;
            if (!hasIndependentH3 && p1.mag < refLowerMag * h3FallbackRatio) {
              blockedAsOvertone = true;
              break;
            }
          } else {
            // Twelfth (+19 = H3), double octave (+24 = H4), major 17th (+28 = H5):
            // Their fundamental sits directly on a strong upper harmonic of lowerMidi, while their own H2
            // sits on H6/H8/H10 of lowerMidi (very weak for a single struck note).
            const minOvertoneSnr = Math.max(voiceMinSnr + 0.5, 11.5);
            const minMagRatio = diff === 19
              ? 0.20 + effectiveOctaveSup * 0.22
              : 0.16 + effectiveOctaveSup * 0.20;
            if (p1.snr < minOvertoneSnr || p1.mag < refLowerMag * minMagRatio) {
              blockedAsOvertone = true;
              break;
            }
            const hasIndependentH2 =
              ownH2Snr >= Math.max(8.5, voiceMinSnr - 1.5) &&
              ownH2Mag >= p1.mag * 0.18 &&
              ownH2Mag >= refLowerMag * 0.08;
            if (!hasIndependentH2 && p1.mag < refLowerMag * (0.42 + effectiveOctaveSup * 0.28)) {
              blockedAsOvertone = true;
              break;
            }
          }
        }
        if (blockedAsOvertone) continue;

        // If sub-octave (midi - 12) has NOT been picked yet and shows either a strong fundamental OR strong bass odd-harmonic H3 (3*f0_sub), favor the lower root!
        const subMidi = midi - 12;
        if (!detectedSet.has(subMidi) && subMidi >= 36) {
          const subF0 = f0 * 0.5;
          const subPk = findBestPeak(residual, subF0, subMidi >= 43);
          if (subPk.snr >= cfg.minSnrDb && subPk.mag > p1.mag * 0.42) {
            score *= 0.80;
          } else if (subMidi <= 55) {
            const subH3 = findBestPeak(residual, subF0 * 3, true);
            if (subH3.snr >= cfg.minSnrDb && subH3.mag >= p1.mag * 0.22 && (subPk.snr >= 2.5 || subMidi < 48)) {
              score *= 0.58;
            }
          }
        }

        if (score > bestScore) {
          bestScore = score;
          bestMidi = midi;
          bestF1Mag = p1.mag;
          bestF0 = f0;
        }
      }

      if (bestMidi === -1 || bestScore <= 0) break;

      if (iter === 0) {
        topScore = bestScore;
        topFundamentalMag = Math.max(bestF1Mag, globalMaxExcess * 0.15);
      } else {
        // Prevent weak harmonic residuals from masquerading as extra chord voices
        const effectiveSecondaryRatio = Math.max(
          cfg.secondaryVoiceRatio,
          iter === 1 ? 0.16 : 0.22
        );
        if (bestScore < topScore * effectiveSecondaryRatio) break;
      }

      detectedMidis.push(bestMidi);
      detectedSet.add(bestMidi);

      // Subtract matched harmonic template from residual spectrum
      // Stronger default subtraction reduces phantom H2/H3/H4/H5 residuals on single struck piano notes
      const p2Est = findBestPeak(residual, bestF0 * 2, true);
      const p3Est = findBestPeak(residual, bestF0 * 3, true);
      const refMag = bestF1Mag > 0 ? bestF1Mag : p2Est.mag * 0.9;
      // Only treat elevated H2 as mic bass roll-off when f1 is missing OR H3 is also elevated relative to f1;
      // in real octave chords (e.g. C3+C4, G3+G4), the upper note boosts H2 without elevating H3 of the lower note.
      const isMicAttenuatedBass =
        bestF1Mag <= 0 ||
        (bestMidi <= 55 && p2Est.mag > refMag * 1.25 && p3Est.mag >= refMag * 0.80);
      const refHarmonicMag = isMicAttenuatedBass
        ? Math.max(refMag, p2Est.mag * 1.05)
        : refMag;
      const baseCurve = isMicAttenuatedBass
        ? [1.0, 0.88, 0.66, 0.42, 0.26, 0.15]
        : [1.0, 0.72, 0.52, 0.32, 0.20, 0.10];
      const learnedRatios = bestMidi < 48
        ? cfg.learnedProfile?.bassHarmonicRatios
        : bestMidi <= 55
          ? (cfg.learnedProfile?.midHarmonicRatios ?? cfg.learnedProfile?.bassHarmonicRatios)
          : cfg.learnedProfile?.midHarmonicRatios;
      const h2MaxSub = isMicAttenuatedBass ? 0.92 : 0.78;
      const overtoneSubCurve = learnedRatios && learnedRatios.length >= 4
        ? [
            1.0,
            clamp(baseCurve[1] * 0.45 + learnedRatios[0] * 0.55, 0.38, h2MaxSub),
            clamp(baseCurve[2] * 0.45 + learnedRatios[1] * 0.55, 0.24, 0.74),
            clamp(baseCurve[3] * 0.45 + learnedRatios[2] * 0.55, 0.14, 0.50),
            clamp(baseCurve[4] * 0.45 + learnedRatios[3] * 0.55, 0.08, 0.34),
            baseCurve[5]
          ]
        : baseCurve;

      for (let h = 1; h <= 6; h++) {
        const fh = bestF0 * h;
        if (fh > 4200) break;
        const pk = findBestPeak(residual, fh, bestMidi >= 43 || h > 1);
        if (pk.bin > 0) {
          const baseRef = h === 1 ? refMag : refHarmonicMag;
          const subAmp = baseRef * overtoneSubCurve[h - 1];
          const centerDb = freqDb[pk.bin];
          for (let offset = -2; offset <= 2; offset++) {
            const idx = pk.bin + offset;
            if (idx < 2 || idx > maxBin) continue;
            // Only cancel bins belonging to the same peak lobe (preserve separate adjacent semitone peaks)
            if (offset !== 0 && freqDb[idx] > centerDb) continue;
            const lobeScale = offset === 0 ? 1.0 : Math.abs(offset) === 1 ? 0.85 : 0.48;
            residual[idx] = Math.max(0, residual[idx] - subAmp * lobeScale);
          }
        }
      }
    }

    // 4. Conservative Residual-Only Target-Guided Chord Verification:
    // Only rescues slightly masked expected voices when:
    // - At least one expected chord note was ALREADY cleanly detected blindly.
    // - ZERO unexpected (wrong) notes were detected blindly (wrong keys immediately abort rescue).
    // - The candidate voice still has strong independent energy in the RESIDUAL spectrum
    //   (never unsubtracted excessMag, so a single struck note's overtones cannot rescue expected notes).
    if (expectedChordPitches && expectedChordPitches.length >= 2 && detectedMidis.length >= 1) {
      const expectedMidis = Array.from(
        new Set(
          expectedChordPitches
            .map(p => this.pitchNameToMidi(p))
            .filter((m): m is number => m !== null && m >= 21 && m <= 108)
        )
      ).sort((a, b) => a - b);

      if (expectedMidis.length >= 2) {
        const expectedMidiSet = new Set(expectedMidis);
        const detectedExpectedCount = detectedMidis.filter(m => expectedMidiSet.has(m)).length;

        // Only allow harmonic octave/twelfth artifact exemptions for bass notes that were ACTUALLY detected
        const isArtifactOfDetectedExpectedBass = (midi: number): boolean => {
          for (const dm of detectedMidis) {
            if (expectedMidiSet.has(dm) && dm <= 55 && (midi === dm + 12 || midi === dm + 19)) {
              return true;
            }
          }
          return false;
        };

        const foreignBlindMidis = detectedMidis.filter(
          m => !expectedMidiSet.has(m) && !isArtifactOfDetectedExpectedBass(m)
        );

        // Strict guard: never rescue expected chord notes if blind MP heard a wrong note OR missed the whole chord
        if (detectedExpectedCount >= 1 && foreignBlindMidis.length === 0) {
          const verifiedCandidates: Array<{ midi: number; mag: number }> = [];

          for (const em of expectedMidis) {
            if (detectedSet.has(em)) continue;

            const ef0 = 440 * Math.pow(2, (em - 69) / 12);
            const p1 = findBestPeak(residual, ef0, em >= 43);
            const p2 = findBestPeak(residual, ef0 * 2, true);
            const p3 = findBestPeak(residual, ef0 * 3, true);

            const learnedBassOffset = cfg.learnedProfile?.bassSensitivityOffsetDb ?? 0;
            const baseBassAllowance = em < 48 ? 4.0 : em <= 55 ? 2.0 : 0;
            const bassDbAllowance = em <= 55
              ? Math.max(baseBassAllowance, Math.min(9, learnedBassOffset * 0.6))
              : 0;
            const localMinPeakDb = Math.max(-72, cfg.minPeakDb - bassDbAllowance);
            const rescueMinSnr = Math.max(10.0, cfg.minSnrDb - 1.0);

            let hasSupport = false;
            if (em >= 50) {
              const hasFund =
                p1.mag > 0 &&
                p1.bin > 0 &&
                freqDb[p1.bin] >= localMinPeakDb &&
                p1.snr >= rescueMinSnr &&
                p1.mag >= topFundamentalMag * 0.16;
              const hasOvertones = p2.snr >= 6.5 || p3.snr >= 6.5;
              hasSupport = hasFund && hasOvertones;
            } else {
              const hasFund =
                p1.mag > 0 &&
                p1.bin > 0 &&
                freqDb[p1.bin] >= localMinPeakDb &&
                p1.snr >= Math.max(9.0, rescueMinSnr - 1.0) &&
                p1.mag >= topFundamentalMag * 0.14 &&
                (p2.snr >= 6.5 || p3.snr >= 6.5);
              hasSupport = hasFund;
            }

            // Overtone-multiple guard against all already-detected lower notes
            if (hasSupport) {
              for (const dm of detectedMidis) {
                if (dm >= em) continue;
                const diff = em - dm;
                if (diff !== 12 && diff !== 19 && diff !== 24 && diff !== 28) continue;
                const lowerF0 = 440 * Math.pow(2, (dm - 69) / 12);
                const lowerP1 = findBestPeak(excessMag, lowerF0, dm >= 43);
                const lowerH2 = dm <= 55 ? findBestPeak(excessMag, lowerF0 * 2, true) : { bin: -1, mag: 0, snr: 0 };
                const lowerRef = Math.max(topFundamentalMag * 0.65, lowerP1.mag, lowerH2.mag * 0.72);
                const hasIndependentUpper =
                  diff === 12
                    ? p1.snr >= Math.max(rescueMinSnr, 11.5) && (p1.mag >= lowerRef * 0.36 || (p3.snr >= 8.5 && p1.mag >= lowerRef * 0.24))
                    : p1.snr >= Math.max(rescueMinSnr + 0.5, 12.0) && p2.snr >= 8.0 && p2.mag >= p1.mag * 0.18 && p1.mag >= lowerRef * 0.28;
                if (!hasIndependentUpper) {
                  hasSupport = false;
                  break;
                }
              }
            }

            if (hasSupport) {
              verifiedCandidates.push({ midi: em, mag: p1.mag });
            }
          }

          // Cap rescued voices so blind confirmation always anchors the chord
          const maxRescues = Math.min(2, detectedExpectedCount);
          verifiedCandidates.sort((a, b) => b.mag - a.mag);
          for (const cand of verifiedCandidates.slice(0, maxRescues)) {
            if (!detectedSet.has(cand.midi)) {
              detectedMidis.push(cand.midi);
              detectedSet.add(cand.midi);
            }
          }
        }
      }
    }

    detectedMidis.sort((a, b) => a - b);
    return detectedMidis.map(m => this.midiToPitchName(m));
  }

  /**
   * Learns microphone/instrument acoustic parameters from a captured spectrum sample
   * where the user played a known target note or set of simultaneous notes (`expectedPitches`).
   */
  public learnFromTargetNotes(
    expectedPitches: string[],
    sample: CapturedSpectrumSample
  ): LearnCalibrationReport {
    const cleanExpected = Array.from(new Set(expectedPitches.filter(p => this.pitchNameToMidi(p) !== null)));
    cleanExpected.sort((a, b) => (this.pitchNameToMidi(a) ?? 0) - (this.pitchNameToMidi(b) ?? 0));

    const prevCfg = this.getMicCalibration();
    const detectedBefore = this.detectPolyphonicPitches(sample.avgFreqDb, sample.sampleRate, prevCfg);

    const freqDb = sample.avgFreqDb;
    const binCount = freqDb.length;
    const fftSize = binCount * 2;
    const binHz = sample.sampleRate / fftSize;
    const maxBin = Math.min(binCount - 3, Math.ceil(4300 / binHz));
    const tolRatio = Math.pow(2, 36 / 1200);

    // Local 45th-percentile noise floor estimation matching detectPolyphonicPitches
    const noiseFloor = new Float32Array(binCount);
    const scratch: number[] = [];
    let b = 2;
    while (b <= maxBin) {
      const end = Math.min(maxBin + 1, b + 24);
      scratch.length = 0;
      for (let i = b; i < end; i++) {
        scratch.push(Number.isFinite(freqDb[i]) ? freqDb[i] : -140);
      }
      scratch.sort((x, y) => x - y);
      const val = scratch[Math.min(scratch.length - 1, Math.floor(scratch.length * 0.45))];
      for (let i = b; i < end; i++) noiseFloor[i] = val;
      b = end;
    }

    const measureBand = (hz: number): { db: number; snr: number; mag: number } => {
      if (hz < 25 || hz > 4200 || maxBin < 40) return { db: -140, snr: 0, mag: 0 };
      const lo = Math.max(2, Math.floor((hz / tolRatio) / binHz));
      const hi = Math.min(maxBin, Math.ceil((hz * tolRatio) / binHz));
      let bestDb = -140;
      let bestSnr = 0;
      for (let i = lo; i <= hi; i++) {
        const db = Number.isFinite(freqDb[i]) ? freqDb[i] : -140;
        const snr = db - noiseFloor[i];
        if (db > bestDb) {
          bestDb = db;
          bestSnr = snr;
        }
      }
      const mag = bestDb > -120 ? Math.pow(10, bestDb / 20) : 0;
      return { db: bestDb, snr: bestSnr, mag };
    };

    const harmonicWeights = [1.0, 0.65, 0.42, 0.25, 0.14];
    const measuredRaw = cleanExpected.map((pitch) => {
      const midi = this.pitchNameToMidi(pitch) ?? 60;
      const f0 = 440 * Math.pow(2, (midi - 69) / 12);
      const h1 = measureBand(f0);
      const h2 = measureBand(f0 * 2);
      const h3 = measureBand(f0 * 3);
      const h4 = measureBand(f0 * 4);
      const h5 = measureBand(f0 * 5);

      const voiceScore =
        harmonicWeights[0] * h1.mag +
        harmonicWeights[1] * h2.mag +
        harmonicWeights[2] * h3.mag +
        harmonicWeights[3] * h4.mag +
        harmonicWeights[4] * h5.mag;

      return { pitch, midi, f0, h1, h2, h3, h4, h5, voiceScore };
    });

    const maxScore = Math.max(1e-9, ...measuredRaw.map(m => m.voiceScore));
    const measuredNoteLevels = measuredRaw.map((m) => ({
      pitch: m.pitch,
      db: Math.round(m.h1.db * 10) / 10,
      snr: Math.round(m.h1.snr * 10) / 10,
      strengthRatio: Math.round((m.voiceScore / maxScore) * 100) / 100
    }));

    const existingProfile: LearnedInstrumentProfile = prevCfg.learnedProfile
      ? { ...prevCfg.learnedProfile }
      : {
          calibratedAt: new Date().toISOString(),
          stepsCompleted: 0,
          bassHarmonicRatios: null,
          midHarmonicRatios: null,
          bassReferenceDb: null,
          midReferenceDb: null,
          bassSensitivityOffsetDb: 0,
          chordSampleCount: 0
        };

    const nextCfg: MicCalibrationConfig = {
      ...prevCfg,
      learnedProfile: existingProfile
    };
    const adjustmentsSummary: string[] = [];
    const safeMinFloorDb = prevCfg.lastNoiseCalibrationDb !== null
      ? Math.max(-74, Math.round(prevCfg.lastNoiseCalibrationDb + 4.5))
      : -74;

    // 1. Single-note calibration: measure true instrument harmonic curve & bass vs mid sensitivity
    if (measuredRaw.length === 1) {
      const m = measuredRaw[0];
      const baseMag = Math.max(1e-6, m.h1.mag);
      const ratios = [
        clamp(m.h2.mag / baseMag, 0.12, 1.35),
        clamp(m.h3.mag / baseMag, 0.06, 0.95),
        clamp(m.h4.mag / baseMag, 0.03, 0.65),
        clamp(m.h5.mag / baseMag, 0.02, 0.45)
      ];

      if (m.midi <= 55) {
        existingProfile.bassHarmonicRatios = ratios;
        existingProfile.bassReferenceDb = Math.round(m.h1.db * 10) / 10;
        adjustmentsSummary.push(`Zapisano profil harmoniczny basu (${m.pitch}: ${m.h1.db.toFixed(0)} dB, SNR ${m.h1.snr.toFixed(1)} dB).`);
      } else {
        existingProfile.midHarmonicRatios = ratios;
        existingProfile.midReferenceDb = Math.round(m.h1.db * 10) / 10;
        adjustmentsSummary.push(`Zapisano profil harmoniczny środka skali (${m.pitch}: ${m.h1.db.toFixed(0)} dB, SNR ${m.h1.snr.toFixed(1)} dB).`);
      }

      if (existingProfile.bassReferenceDb !== null && existingProfile.midReferenceDb !== null) {
        const diff = clamp(existingProfile.midReferenceDb - existingProfile.bassReferenceDb, 0, 18);
        existingProfile.bassSensitivityOffsetDb = Math.round(diff * 10) / 10;
        const targetBassBoost = clamp(Math.round((5.5 + diff * 0.55) * 2) / 2, 4.0, 15.0);
        if (Math.abs(targetBassBoost - nextCfg.bassBoostDb) >= 0.5) {
          nextCfg.bassBoostDb = targetBassBoost;
          adjustmentsSummary.push(`Dopasowano wzmocnienie basu do +${targetBassBoost.toFixed(1)} dB (różnica bas/środek ${diff.toFixed(1)} dB).`);
        }
      }

      if (m.h1.db > -95 && m.h1.db < nextCfg.minPeakDb + 3) {
        const targetDb = clamp(Math.floor(m.h1.db - 4), safeMinFloorDb, -42);
        if (targetDb < nextCfg.minPeakDb) {
          nextCfg.minPeakDb = targetDb;
          adjustmentsSummary.push(`Obniżono minimalny próg głośności do ${targetDb} dB, aby pewnie słyszeć tę nutę.`);
        }
      }

      const safeRmsFloor = prevCfg.lastNoiseCalibrationRms !== null ? prevCfg.lastNoiseCalibrationRms * 1.22 : 0.0016;
      if (sample.avgRms > 0.0012 && sample.avgRms * 0.72 < nextCfg.noiseGateRms) {
        const targetGate = clamp(Math.round(Math.max(safeRmsFloor, sample.avgRms * 0.70) * 10000) / 10000, 0.0014, 0.020);
        if (targetGate < nextCfg.noiseGateRms) {
          nextCfg.noiseGateRms = targetGate;
          adjustmentsSummary.push(`Dostosowano Noise Gate RMS do ${targetGate.toFixed(4)} dla cichych dźwięków.`);
        }
      }
    }

    // 2. Multi-note chord calibration: optimize dynamic range, SNR, and octave handling for sets of notes
    if (measuredRaw.length >= 2) {
      existingProfile.chordSampleCount += 1;

      const validScores = measuredRaw.map(m => m.voiceScore).filter(s => s > 0);
      const weakestRatio = validScores.length > 0 ? Math.min(...validScores) / maxScore : 0.08;
      const targetVoiceRatio = clamp(Math.round(weakestRatio * 0.65 * 100) / 100, 0.03, 0.22);

      if (targetVoiceRatio < nextCfg.secondaryVoiceRatio) {
        nextCfg.secondaryVoiceRatio = targetVoiceRatio;
        adjustmentsSummary.push(
          `Dostosowano czułość cichych składowych w akordzie do ${Math.round(targetVoiceRatio * 100)}% (najsłabsza składowa miała ${Math.round(weakestRatio * 100)}%).`
        );
      }

      const minObservedDb = Math.min(...measuredRaw.map(m => m.h1.db).filter(d => d > -110));
      if (Number.isFinite(minObservedDb) && minObservedDb < nextCfg.minPeakDb + 3) {
        const targetDb = clamp(Math.floor(minObservedDb - 3), safeMinFloorDb, -42);
        if (targetDb < nextCfg.minPeakDb) {
          nextCfg.minPeakDb = targetDb;
          adjustmentsSummary.push(`Obniżono próg głośności do ${targetDb} dB pod cichsze dźwięki w zestawie.`);
        }
      }

      const minObservedSnr = Math.min(...measuredRaw.map(m => m.h1.snr).filter(s => s > 1));
      if (Number.isFinite(minObservedSnr) && minObservedSnr < nextCfg.minSnrDb + 1.5) {
        const targetSnr = clamp(Math.round((minObservedSnr - 1.5) * 2) / 2, 7.5, 16.0);
        if (targetSnr < nextCfg.minSnrDb) {
          nextCfg.minSnrDb = targetSnr;
          adjustmentsSummary.push(`Obniżono wymagany kontrast SNR do ${targetSnr.toFixed(1)} dB.`);
        }
      }

      // Check if expected chord contains octave pairs (midi & midi - 12)
      const expectedMidiSet = new Set(measuredRaw.map(m => m.midi));
      const hasOctavePair = measuredRaw.some(m => expectedMidiSet.has(m.midi - 12));
      if (hasOctavePair) {
        const octaveLevelsToTry = [nextCfg.octaveSuppression, 0.32, 0.22, 0.14, 0.06].filter(
          (v, idx, arr) => v <= nextCfg.octaveSuppression && arr.indexOf(v) === idx
        );
        for (const octSup of octaveLevelsToTry) {
          const probeCfg = { ...nextCfg, octaveSuppression: octSup };
          const probeDetected = this.detectPolyphonicPitches(sample.avgFreqDb, sample.sampleRate, probeCfg);
          const allOctavesHit = cleanExpected.every(p => probeDetected.includes(p));
          nextCfg.octaveSuppression = octSup;
          if (allOctavesHit) break;
        }
        if (nextCfg.octaveSuppression < prevCfg.octaveSuppression) {
          adjustmentsSummary.push(`Zmniejszono tłumienie oktawowe do ${Math.round(nextCfg.octaveSuppression * 100)}%, aby łapać oktawy w zestawie.`);
        }
      }
    }

    // Closed-loop verification: verify detection after adjustments and fine-tune once more if any expected note is still missing
    let detectedAfter = this.detectPolyphonicPitches(sample.avgFreqDb, sample.sampleRate, nextCfg);
    let missingAfter = cleanExpected.filter(p => !detectedAfter.includes(p));

    if (missingAfter.length > 0) {
      const relaxedCfg: MicCalibrationConfig = {
        ...nextCfg,
        secondaryVoiceRatio: clamp(Math.min(nextCfg.secondaryVoiceRatio, 0.06), 0.05, 0.25),
        minSnrDb: clamp(Math.min(nextCfg.minSnrDb, 9.5), 9.0, 18.0),
        minPeakDb: clamp(Math.min(nextCfg.minPeakDb, safeMinFloorDb), -74, -42),
        octaveSuppression: measuredRaw.some(m => cleanExpected.some(other => (this.pitchNameToMidi(other) ?? 0) === m.midi - 12))
          ? Math.min(nextCfg.octaveSuppression, 0.18)
          : nextCfg.octaveSuppression
      };
      const relaxedDetected = this.detectPolyphonicPitches(sample.avgFreqDb, sample.sampleRate, relaxedCfg);
      const relaxedMissing = cleanExpected.filter(p => !relaxedDetected.includes(p));
      if (relaxedMissing.length < missingAfter.length) {
        nextCfg.secondaryVoiceRatio = relaxedCfg.secondaryVoiceRatio;
        nextCfg.minSnrDb = relaxedCfg.minSnrDb;
        nextCfg.minPeakDb = relaxedCfg.minPeakDb;
        nextCfg.octaveSuppression = relaxedCfg.octaveSuppression;
        detectedAfter = relaxedDetected;
        missingAfter = relaxedMissing;
        adjustmentsSummary.push('Zastosowano dodatkową czułość w pętli weryfikacyjnej dla pełnego zestawu nut.');
      }
    }

    existingProfile.calibratedAt = new Date().toISOString();
    existingProfile.stepsCompleted = Math.min(10, existingProfile.stepsCompleted + 1);

    const savedCfg = this.setMicCalibration(nextCfg);
    const matchedAllAfter = cleanExpected.length > 0 && missingAfter.length === 0;

    if (adjustmentsSummary.length === 0) {
      adjustmentsSummary.push(
        matchedAllAfter
          ? 'Aktualne ustawienia już wzorowo rozpoznają ten zestaw — zapisano profil instrumentu.'
          : 'Zapisano pomiar widma; spróbuj zagrać ciszej/głośniej lub bliżej mikrofonu.'
      );
    }

    return {
      expectedPitches: cleanExpected,
      detectedBefore,
      detectedAfter,
      matchedAllAfter,
      measuredNoteLevels,
      adjustmentsSummary,
      config: savedCfg
    };
  }

  /**
   * Learns a custom acoustic fingerprint from a user-played piano sample and binds it
   * directly to `targetPitch` (e.g. A1, C2, F2), enabling reliable detection of deep bass or idiosyncratic keys.
   */
  public learnSoundBindingFromSample(
    targetPitch: string,
    sample: CapturedSpectrumSample
  ): { binding: CustomSoundBinding; config: MicCalibrationConfig } | null {
    if (this.pitchNameToMidi(targetPitch) === null) return null;

    const freqDb = sample.avgFreqDb;
    const binCount = freqDb.length;
    const fftSize = binCount * 2;
    const binHz = sample.sampleRate / fftSize;
    const maxBin = Math.min(binCount - 3, Math.ceil(3600 / binHz));
    if (maxBin < 30) return null;

    const noiseFloor = new Float32Array(binCount);
    const scratch: number[] = [];
    let b = 2;
    while (b <= maxBin) {
      const end = Math.min(maxBin + 1, b + 24);
      scratch.length = 0;
      for (let i = b; i < end; i++) {
        scratch.push(Number.isFinite(freqDb[i]) ? freqDb[i] : -140);
      }
      scratch.sort((x, y) => x - y);
      const val = scratch[Math.min(scratch.length - 1, Math.floor(scratch.length * 0.45))];
      for (let i = b; i < end; i++) noiseFloor[i] = val;
      b = end;
    }

    const candidates: Array<{ freqHz: number; mag: number; snr: number; db: number }> = [];
    for (let i = 2; i <= maxBin; i++) {
      const db = Number.isFinite(freqDb[i]) ? freqDb[i] : -140;
      const prevDb = Number.isFinite(freqDb[i - 1]) ? freqDb[i - 1] : -140;
      const nextDb = Number.isFinite(freqDb[i + 1]) ? freqDb[i + 1] : -140;
      if (db < prevDb || db < nextDb) continue;
      const snr = db - noiseFloor[i];
      if (snr >= 5.0 && db >= -88) {
        const excess = Math.pow(10, db / 20) - Math.pow(10, (noiseFloor[i] + 3.0) / 20);
        if (excess > 0) {
          candidates.push({ freqHz: i * binHz, mag: excess, snr, db });
        }
      }
    }

    // Fallback if signal was very faint
    if (candidates.length === 0) {
      for (let i = 2; i <= maxBin; i++) {
        const db = Number.isFinite(freqDb[i]) ? freqDb[i] : -140;
        const prevDb = Number.isFinite(freqDb[i - 1]) ? freqDb[i - 1] : -140;
        const nextDb = Number.isFinite(freqDb[i + 1]) ? freqDb[i + 1] : -140;
        if (db < prevDb || db < nextDb || db < -92) continue;
        candidates.push({ freqHz: i * binHz, mag: Math.pow(10, db / 20), snr: db - noiseFloor[i], db });
      }
    }

    candidates.sort((a, c) => c.mag - a.mag);

    const mergedPeaks: Array<{ freqHz: number; mag: number }> = [];
    const mergeRatio = Math.pow(2, 28 / 1200);
    for (const cand of candidates) {
      const tooClose = mergedPeaks.some(
        p => cand.freqHz >= p.freqHz / mergeRatio && cand.freqHz <= p.freqHz * mergeRatio
      );
      if (tooClose) continue;
      mergedPeaks.push({ freqHz: cand.freqHz, mag: cand.mag });
      if (mergedPeaks.length >= 10) break;
    }

    if (mergedPeaks.length === 0) return null;

    const norm = Math.sqrt(mergedPeaks.reduce((sum, p) => sum + p.mag * p.mag, 0));
    const peaks: SpectralPeakFeature[] = mergedPeaks.map(p => ({
      freqHz: Math.round(p.freqHz * 100) / 100,
      relWeight: p.mag / Math.max(1e-9, norm)
    }));

    const detectedList = this.detectPolyphonicPitches(sample.avgFreqDb, sample.sampleRate);
    const detectedRawPitch = detectedList[0] ?? null;

    const binding: CustomSoundBinding = {
      id: `${targetPitch}_${Date.now()}`,
      targetPitch,
      detectedRawPitch,
      peaks,
      rms: Math.round(clamp(sample.avgRms, 0.0012, 0.2) * 10000) / 10000,
      peakDb: Math.round(clamp(sample.peakDb, -90, -10) * 10) / 10,
      createdAt: new Date().toISOString()
    };

    const prevBindings = this.calibration.soundBindings || [];
    const nextBindings = [
      ...prevBindings.filter(item => item.targetPitch !== targetPitch),
      binding
    ];
    const config = this.setMicCalibration({ soundBindings: nextBindings });
    return { binding, config };
  }

  private matchCustomSoundBinding(
    freqDb: Float32Array,
    sampleRate: number,
    rms: number,
    framePeakDb: number,
    cfg: MicCalibrationConfig
  ): { pitch: string; cosineSim: number } | null {
    const bindings = cfg.soundBindings;
    if (!bindings || bindings.length === 0) return null;

    const binCount = freqDb.length;
    const fftSize = binCount * 2;
    const binHz = sampleRate / fftSize;
    const maxBin = Math.min(binCount - 3, Math.ceil(3600 / binHz));
    if (maxBin < 30) return null;

    if (!this.noiseFloorBuffer || this.noiseFloorBuffer.length !== binCount) {
      this.noiseFloorBuffer = new Float32Array(binCount);
    }
    const noiseFloor = this.noiseFloorBuffer;
    const scratch: number[] = [];
    let b = 2;
    while (b <= maxBin) {
      const end = Math.min(maxBin + 1, b + 24);
      scratch.length = 0;
      for (let i = b; i < end; i++) {
        scratch.push(Number.isFinite(freqDb[i]) ? freqDb[i] : -140);
      }
      scratch.sort((x, y) => x - y);
      const val = scratch[Math.min(scratch.length - 1, Math.floor(scratch.length * 0.45))];
      for (let i = b; i < end; i++) noiseFloor[i] = val;
      b = end;
    }

    // Pre-collect live local tonal peaks once for fast denominator energy check across bindings
    const liveLocalPeaks: Array<{ bin: number; freqHz: number; mag: number; snr: number }> = [];
    for (let i = 2; i <= maxBin; i++) {
      const db = Number.isFinite(freqDb[i]) ? freqDb[i] : -140;
      const prevDb = Number.isFinite(freqDb[i - 1]) ? freqDb[i - 1] : -140;
      const nextDb = Number.isFinite(freqDb[i + 1]) ? freqDb[i + 1] : -140;
      if (db < prevDb || db < nextDb) continue;
      const snr = db - noiseFloor[i];
      if (snr >= 5.5 && db >= -82) {
        const mag = Math.pow(10, db / 20) - Math.pow(10, (noiseFloor[i] + 3.0) / 20);
        if (mag > 0) {
          liveLocalPeaks.push({ bin: i, freqHz: i * binHz, mag, snr });
        }
      }
    }

    if (liveLocalPeaks.length === 0) return null;

    const tolRatio = Math.pow(2, 40 / 1200);
    let bestPitch: string | null = null;
    let bestSim = 0;

    for (const binding of bindings) {
      const minReqRms = Math.max(
        cfg.lastNoiseCalibrationRms !== null ? cfg.lastNoiseCalibrationRms * 1.25 : 0.0020,
        Math.min(cfg.noiseGateRms * 0.70, binding.rms * 0.45)
      );
      const minReqDb = Math.max(
        cfg.lastNoiseCalibrationDb !== null ? cfg.lastNoiseCalibrationDb + 3.0 : -76,
        Math.min(cfg.minPeakDb - 2, binding.peakDb - 10)
      );
      if (rms < minReqRms || framePeakDb < minReqDb) continue;

      let dot = 0;
      let matchedCount = 0;
      let bestMatchedSnr = 0;
      const matchedLiveIndices = new Set<number>();

      for (const pk of binding.peaks) {
        const loHz = pk.freqHz / tolRatio;
        const hiHz = pk.freqHz * tolRatio;
        let peakMag = 0;
        let peakSnr = 0;
        let peakIdx = -1;

        for (let idx = 0; idx < liveLocalPeaks.length; idx++) {
          const lp = liveLocalPeaks[idx];
          if (lp.freqHz >= loHz && lp.freqHz <= hiHz && lp.mag > peakMag) {
            peakMag = lp.mag;
            peakSnr = lp.snr;
            peakIdx = idx;
          }
        }

        if (peakIdx !== -1) {
          matchedLiveIndices.add(peakIdx);
          dot += peakMag * pk.relWeight;
          if (peakSnr >= 7.0) {
            matchedCount++;
          }
          if (peakSnr > bestMatchedSnr) {
            bestMatchedSnr = peakSnr;
          }
        }
      }

      const minNeeded = binding.peaks.length >= 3 ? 2 : 1;
      if (matchedCount < minNeeded || bestMatchedSnr < 8.5) continue;

      let totalLiveNormSq = 0;
      for (let idx = 0; idx < liveLocalPeaks.length; idx++) {
        const lp = liveLocalPeaks[idx];
        if (matchedLiveIndices.has(idx) || lp.snr >= 6.5) {
          totalLiveNormSq += lp.mag * lp.mag;
        }
      }

      if (totalLiveNormSq <= 0) continue;
      const cosineSim = dot / Math.sqrt(totalLiveNormSq);

      if (cosineSim >= 0.72 && cosineSim > bestSim) {
        bestSim = cosineSim;
        bestPitch = binding.targetPitch;
      }
    }

    return bestPitch ? { pitch: bestPitch, cosineSim: bestSim } : null;
  }

  /**
   * Enhanced YIN pitch detection algorithm with harmonic verification
   * Resolves octave doubling / halving (reliably distinguishing B2-D#3 ~120-160Hz from B3-D#4 ~240-320Hz).
   */
  private detectPitchYin(buffer: Float32Array, sampleRate: number): number {
    const bufferSize = buffer.length;
    const yinBufferSize = Math.floor(bufferSize / 2);
    const yinBuffer = new Float32Array(yinBufferSize);

    // Min/Max period (tau) range for piano: ~28 Hz (A0/C1) to ~2200 Hz (C7)
    const minTau = Math.max(4, Math.floor(sampleRate / 2200));
    const maxTau = Math.min(yinBufferSize - 2, Math.floor(sampleRate / 28));

    // Step 1: Difference Function
    for (let tau = 1; tau <= maxTau; tau++) {
      let diff = 0;
      for (let i = 0; i < yinBufferSize; i++) {
        const delta = buffer[i] - buffer[i + tau];
        diff += delta * delta;
      }
      yinBuffer[tau] = diff;
    }

    // Step 2: Cumulative Mean Normalized Difference Function (CMNDF)
    yinBuffer[0] = 1;
    let runningSum = 0;
    for (let tau = 1; tau <= maxTau; tau++) {
      runningSum += yinBuffer[tau];
      yinBuffer[tau] = runningSum > 0 ? (yinBuffer[tau] * tau) / runningSum : 1;
    }

    // Step 3: Find all local minima in CMNDF
    interface LocalMin {
      tau: number;
      val: number;
    }
    const localMinima: LocalMin[] = [];
    let globalMinTau = -1;
    let globalMinVal = Infinity;

    for (let tau = minTau + 1; tau < maxTau - 1; tau++) {
      if (yinBuffer[tau] < yinBuffer[tau - 1] && yinBuffer[tau] <= yinBuffer[tau + 1]) {
        const val = yinBuffer[tau];
        localMinima.push({ tau, val });
        if (val < globalMinVal) {
          globalMinVal = val;
          globalMinTau = tau;
        }
      }
    }

    // Reject unvoiced/silent/excessively noisy frames
    if (localMinima.length === 0 || globalMinVal > 0.24) {
      return -1;
    }

    // Step 4: Intelligent Fundamental Selection (resolves octave doubling on B2-D#3)
    let chosenTau = globalMinTau;

    // Filter candidate minima that have low periodicity difference (wider for deep bass notes)
    const candidates = localMinima.filter(m => m.val < 0.26);
    if (candidates.length > 0) {
      candidates.sort((a, b) => a.tau - b.tau);

      for (const cand of candidates) {
        let hasDeeperFundamental = false;

        for (const other of localMinima) {
          // Check 2x period (octave lower, e.g. C2 vs C3, B2 vs B3)
          if (other.tau >= cand.tau * 1.85 && other.tau <= cand.tau * 2.15) {
            if (other.val < cand.val * 1.05 || (other.val < 0.16 && cand.val > 0.05)) {
              hasDeeperFundamental = true;
              break;
            }
          }
          // Check 3x period (compound fifth lower)
          if (other.tau >= cand.tau * 2.80 && other.tau <= cand.tau * 3.20) {
            if (other.val < cand.val * 0.90) {
              hasDeeperFundamental = true;
              break;
            }
          }
        }

        if (!hasDeeperFundamental) {
          chosenTau = cand.tau;
          break;
        }
      }
    }

    if (chosenTau <= 0 || chosenTau >= maxTau) {
      return -1;
    }

    // Step 5: Parabolic Interpolation for sub-sample accuracy
    let refinedTau = chosenTau;
    const x0 = yinBuffer[chosenTau - 1];
    const x1 = yinBuffer[chosenTau];
    const x2 = yinBuffer[chosenTau + 1];

    const denominator = 2 * (2 * x1 - x2 - x0);
    if (Math.abs(denominator) > 1e-6) {
      const delta = (x2 - x0) / denominator;
      refinedTau = chosenTau + delta;
    }

    if (refinedTau <= 0) return -1;

    const frequency = sampleRate / refinedTau;

    if (frequency >= 28 && frequency <= 2200) {
      return frequency;
    }

    return -1;
  }
}

export const audioInputService = new AudioInputService();
