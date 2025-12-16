import * as Tone from 'tone';
import { Scale } from 'tonal';

export class AudioEngine {
    private kickSynth: Tone.MembraneSynth;
    private snareSynth: Tone.NoiseSynth;
    private hatSynth: Tone.MetalSynth;
    private chordSynth: Tone.PolySynth; // New PolySynth

    // Effects
    private reverb: Tone.Reverb;
    private limiter: Tone.Limiter;

    // State
    public isReady: boolean = false;

    // Music Theory State
    private currentScale: string[] = []; // e.g. ["C3", "D3", "Eb3"...]
    private rootNote: string = "C3";
    private scaleType: string = "minor";

    // Direction Mappings (Scale Degrees 0-indexed)
    // 0: DR, 1: DL, 2: UR, 3: UL (Arbitrary mapping, can be changed via UI)
    public directionMap = [0, 2, 4, 6]; // Default: Root, 3rd, 5th, 7th

    constructor() {
        this.limiter = new Tone.Limiter(-1).toDestination();
        this.reverb = new Tone.Reverb(0.5).connect(this.limiter);

        // Drums
        this.kickSynth = new Tone.MembraneSynth().connect(this.limiter);
        this.snareSynth = new Tone.NoiseSynth({
            noise: { type: 'pink' },
            envelope: { attack: 0.005, decay: 0.1, sustain: 0 }
        }).connect(this.reverb);
        this.hatSynth = new Tone.MetalSynth({
            envelope: { attack: 0.001, decay: 0.05, release: 0.01 },
            harmonicity: 5.1,
            modulationIndex: 32,
            resonance: 4000,
            octaves: 1.5
        }).connect(this.reverb);

        // Synth
        this.chordSynth = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: "triangle" },
            envelope: { attack: 0.02, decay: 0.1, sustain: 0.1, release: 1 }
        }).connect(this.reverb);
        this.chordSynth.volume.value = -10;

        this.updateScale();
    }

    // ... init() and setVolume() remain same ...
    async init() {
        await Tone.start();
        this.isReady = true;
        console.log("Audio Engine Ready");
    }

    setVolume(inst: 'kick' | 'snare' | 'hat' | 'synth', db: number) {
        if (inst === 'kick') this.kickSynth.volume.value = db;
        if (inst === 'snare') this.snareSynth.volume.value = db;
        if (inst === 'hat') this.hatSynth.volume.value = db;
        if (inst === 'synth') this.chordSynth.volume.value = db;
    }

    // Tuning Controls
    updateScaleParam(root: string, type: string) {
        this.rootNote = root;
        this.scaleType = type;
        this.updateScale();
    }

    setDirectionNote(dirIndex: number, degree: number) {
        // dirIndex: 0=DR, 1=DL, 2=UR, 3=UL
        this.directionMap[dirIndex] = degree;
    }

    private updateScale() {
        // Generate scale notes for 2 octaves to ensure we have enough range
        const s = Scale.get(`${this.rootNote} ${this.scaleType}`).notes;
        // Simple mapping: duplicate notes to ensure we have an array
        // We might want to construct a full pool of notes (C3...C5)
        // For now, let's just grab the notes and assume the user picks index 0-6
        this.currentScale = s;
        // Extend scale to upper octave for higher degree indices if needed?
        // Let's keep it simple: Map index to scale array.
    }

    /*
      Params:
      - type: Instrument type
      - offset: Micro-timing offset
      - context: { dx, dy, isMuted } for synth logic
    */
    trigger(type: 'kick' | 'snare' | 'hat' | 'dot', timeOffset: number = 0, context?: { dx: number, dy: number, isMuted?: boolean }) {
        if (!this.isReady) return;
        const now = Tone.now() + timeOffset;

        switch (type) {
            case 'kick':
                this.kickSynth.triggerAttackRelease("C1", "8n", now);
                break;
            case 'snare':
                this.snareSynth.triggerAttackRelease("8n", now);
                break;
            case 'hat':
            case 'dot': // Both trigger hat noise? Or separate?
                // The prompt says "Noise generation like it is BUT add another sound source"
                // So WHITE DOTS = Hat Noise + Synth (if not muted)

                // 1. Play Noise (Legacy Hat)
                // Random velocity for texture
                this.hatSynth.triggerAttackRelease("32n", now, 0.5 + Math.random() * 0.5);

                // 2. Play Synth (If not muted)
                if (type === 'dot' && context && !context.isMuted) {
                    this.triggerSynth(context.dx, context.dy, now);
                }
                break;
        }
    }

    private triggerSynth(dx: number, dy: number, time: number) {
        // Map Direction to Index (0-3)
        // DR (1, 1) -> 0
        // DL (-1, 1) -> 1
        // UR (1, -1) -> 2
        // UL (-1, -1) -> 3
        let idx = 0;
        if (dx > 0 && dy > 0) idx = 0;
        else if (dx < 0 && dy > 0) idx = 1;
        else if (dx > 0 && dy < 0) idx = 2;
        else idx = 3;

        // Get Degree from Map
        const degree = this.directionMap[idx] || 0;

        // Get Note from Scale
        // Handle wrap around? Scale usually has 7 notes (0-6).
        // If degree > 6, maybe go up an octave?
        const noteName = this.currentScale[degree % this.currentScale.length];

        // Simple octave shift for higher degrees?
        // For now, raw note.
        if (noteName) {
            this.chordSynth.triggerAttackRelease(noteName, "16n", time);
        }
    }
}
