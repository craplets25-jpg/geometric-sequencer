import * as Tone from 'tone';
import { Scale } from 'tonal';

class PluckPool {
    private voices: Tone.PluckSynth[] = [];
    private index: number = 0;
    public volumeNode: Tone.Volume;

    constructor(numVoices: number, options: any) {
        this.volumeNode = new Tone.Volume(0);
        for (let i = 0; i < numVoices; i++) {
            this.voices.push(new Tone.PluckSynth(options).connect(this.volumeNode));
        }
    }

    get volume() { return this.volumeNode.volume; }

    connect(node: any) {
        this.volumeNode.connect(node);
        return this;
    }

    set(options: any) {
        this.voices.forEach(v => v.set(options));
    }

    triggerAttackRelease(note: any, _duration: any, time: any, _velocity: any) {
        const voice = this.voices[this.index];
        voice.triggerAttack(note, time);
        this.index = (this.index + 1) % this.voices.length;
    }
}

export class AudioEngine {
    private kickSynth: Tone.MembraneSynth;
    
    // Crosses - Polyphonic Karplus-Strong string synth
    private stringSynth: PluckPool;
    
    // Dots (Sine Waves) - 4 Independent PolySynths for the 4 Directions
    // Index 0: DR, 1: DL, 2: UR, 3: UL
    private dotSynths: Tone.PolySynth[] = [];
    
    private hatSynth: Tone.MetalSynth;
    
    // Effects
    private reverb: Tone.Reverb;
    private limiter: Tone.Limiter;
    private delay: Tone.PingPongDelay; 
    
    // State
    public isReady: boolean = false;
    private lastHatTime: number = -1;
    
    // Music Theory State
    private currentScale: string[] = []; 
    private rootNote: string = "C3";
    private scaleType: string = "minor";
    
    // Direction Mappings (Scale Degrees 0-indexed)
    public directionMap = [0, 2, 4, 6]; 
    private stringBaseDb: number = -8;
    private stringResonance: number = 0.98;
    private stringDampening: number = 4000;
    private stringAttackNoise: number = 1;
    private stringOctaveOffset: number = 0;
    private dotAttack: number = 0.01;
    private dotDecay: number = 0.3;

    constructor() {
        this.limiter = new Tone.Limiter(-1).toDestination();
        this.reverb = new Tone.Reverb({ decay: 2, wet: 0.3 }).connect(this.limiter);
        this.delay = new Tone.PingPongDelay("8n.", 0.2).connect(this.reverb);

        // Drums
        this.kickSynth = new Tone.MembraneSynth().connect(this.limiter);
        
        // 1. Crosses: polyphonic Karplus-Strong string synth
        this.stringSynth = new PluckPool(8, {
            attackNoise: this.stringAttackNoise,
            dampening: this.stringDampening,
            resonance: this.stringResonance
        }).connect(this.reverb);
        this.stringSynth.volume.value = this.stringBaseDb;

        // Hats (Noise Layer)
        this.hatSynth = new Tone.MetalSynth({
            envelope: { attack: 0.001, decay: 0.05, release: 0.01 },
            harmonicity: 5.1,
            modulationIndex: 32,
            resonance: 4000,
            octaves: 1.5
        }).connect(this.reverb);

        // 2. "Sine Quadrant" (Dots) - 4 Independent Synths
        for(let i=0; i<4; i++) {
            const s = new Tone.PolySynth({
                voice: Tone.Synth,
                maxPolyphony: 64,
                options: {
                    oscillator: { type: "sine" }, // Pure Sine
                    envelope: { 
                        attack: this.dotAttack, 
                        decay: this.dotDecay,    // Percussive decay
                        sustain: 0, 
                        release: 0.1 
                    }
                }
            } as any).connect(this.delay);
            s.volume.value = -8;
            this.dotSynths.push(s);
        }

        this.updateScale();
    }
    
    async init() {
        await Tone.start();
        // Vital: Reverb is asynchronous (impulse generation)
        await this.reverb.ready;
        this.isReady = true;
        console.log("Audio Engine Ready (Sine Quadrant & Strings)");
    }

    setVolume(inst: 'kick'|'strings'|'hat'|'synth', db: number) {
        if(inst === 'kick') this.kickSynth.volume.value = db;
        if(inst === 'strings') {
            this.stringBaseDb = db;
            this.stringSynth.volume.value = db;
        }
        if(inst === 'hat') this.hatSynth.volume.value = db;
        
        // Master Synth Volume controls all 4 quadrants
        if(inst === 'synth') {
            this.dotSynths.forEach(s => s.volume.value = db);
        }
    }

    setDotAttack(seconds: number) {
        this.dotAttack = Math.max(0.001, Math.min(0.25, seconds));
        this.applyDotEnvelope();
    }

    setDotDecay(seconds: number) {
        this.dotDecay = Math.max(0.02, Math.min(2.5, seconds));
        this.applyDotEnvelope();
    }

    setStringResonance(val: number) {
        this.stringResonance = Math.max(0.1, Math.min(0.99, val));
        this.applyStringParams();
    }

    setStringDampening(val: number) {
        this.stringDampening = Math.max(100, Math.min(10000, val));
        this.applyStringParams();
    }

    setStringAttackNoise(val: number) {
        this.stringAttackNoise = Math.max(0.1, Math.min(20, val));
        this.applyStringParams();
    }

    setStringOctaveOffset(octaves: number) {
        this.stringOctaveOffset = Math.max(-3, Math.min(3, Math.round(octaves)));
    }
    
    updateScaleParam(root: string, type: string) {
        this.rootNote = root;
        this.scaleType = type;
        this.updateScale();
    }
    
    setDirectionNote(dirIndex: number, degree: number) {
        this.directionMap[dirIndex] = degree;
    }

    private updateScale() {
        const s = Scale.get(`${this.rootNote} ${this.scaleType}`).notes;
        this.currentScale = s; 
    }

    trigger(type: 'kick'|'strings'|'hat'|'dot', time: number, context?: {dx: number, dy: number, isMuted?: boolean, velocity?: number, wallType?: 'short' | 'long'}) {
        if(!this.isReady) return;
        const velocity = (context?.velocity !== undefined) ? context.velocity : 1.0;

        switch(type) {
            case 'kick': 
                // Long Walls (Top/Bottom) = C1 (Deep), Short Walls (Sides) = G1 (Punchy)
                const note = (context?.wallType === 'long') ? "C1" : "G1";
                this.kickSynth.triggerAttackRelease(note, "8n", time, velocity);
                break;
                
            case 'strings': // Crosses (Strings) - Now Directional!
                if(context) {
                    const { degree } = this.getDirectionInfo(context.dx, context.dy);
                    const baseNote = this.currentScale[degree % this.currentScale.length] || "A2";
                    const stringNote = Tone.Frequency(baseNote)
                        .transpose(this.stringOctaveOffset * 12)
                        .toNote();
                    this.stringSynth.triggerAttackRelease(stringNote, "16n", time, velocity);
                }
                break;
                
            case 'hat': // Noise Layer
                this.safeHatTrigger(time, (0.4 + Math.random()*0.4) * velocity);
                break; 
                
            case 'dot':  // Sine Layer
                 // Trigger Hat (Fixed note) + Synth
                 if (context && !context.isMuted) {
                     this.safeHatTrigger(time, (0.3 + Math.random()*0.2) * velocity);
                     this.triggerSynthEvent(context.dx, context.dy, time, Math.min(1.0, velocity));
                 } else if (!context) {
                     this.safeHatTrigger(time, 0.3);
                 }
                break;
        }
    }
    
    private getDirectionInfo(dx: number, dy: number) {
        let idx = 0;
        if (dx > 0 && dy > 0) idx = 0; // DR
        else if (dx < 0 && dy > 0) idx = 1; // DL
        else if (dx > 0 && dy < 0) idx = 2; // UR
        else idx = 3; // UL

        const degree = this.directionMap[idx] || 0;
        return { idx, degree };
    }

    private applyDotEnvelope() {
        this.dotSynths.forEach(s => {
            s.set({
                envelope: {
                    attack: this.dotAttack,
                    decay: this.dotDecay,
                    sustain: 0,
                    release: 0.1
                }
            });
        });
    }

    private applyStringParams() {
        (this.stringSynth as any).set({
            attackNoise: this.stringAttackNoise,
            dampening: this.stringDampening,
            resonance: this.stringResonance
        });
    }
    
    // MetalSynth is monophonic — guard against multiple triggers at the exact same time
    private safeHatTrigger(time: number, velocity: number) {
        if (time <= this.lastHatTime) {
            time = this.lastHatTime + 0.001;
        }
        this.lastHatTime = time;
        this.hatSynth.triggerAttackRelease("C4", "32n", time, velocity);
    }
    
    private triggerSynthEvent(dx: number, dy: number, time: number, velocity: number) {
        const { idx, degree } = this.getDirectionInfo(dx, dy);
        const noteName = this.currentScale[degree % this.currentScale.length];

        if (!noteName || !this.dotSynths[idx]) return;
        this.dotSynths[idx].triggerAttackRelease(noteName, "16n", time, velocity);
    }
}
