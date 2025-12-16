import * as Tone from 'tone';
import { Scale } from 'tonal';

export class AudioEngine {
    private kickSynth: Tone.MembraneSynth;
    
    // Strings (Crosses) - Manual Voice Pool for polyphony & stability
    private snarePool: Tone.PluckSynth[] = [];
    private snarePoolIndex: number = 0;
    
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
    
    // Music Theory State
    private currentScale: string[] = []; 
    private rootNote: string = "C3";
    private scaleType: string = "minor";
    
    // Direction Mappings (Scale Degrees 0-indexed)
    public directionMap = [0, 2, 4, 6]; 

    constructor() {
        this.limiter = new Tone.Limiter(-1).toDestination();
        this.reverb = new Tone.Reverb({ decay: 2, wet: 0.3 }).connect(this.limiter);
        this.delay = new Tone.PingPongDelay("8n.", 0.2).connect(this.reverb);

        // Drums
        this.kickSynth = new Tone.MembraneSynth().connect(this.limiter);
        
        // 1. "String Theory" (Crosses) - Manual Polyphony
        for(let i=0; i<6; i++) { // Increased pool size for safety
            const s = new Tone.PluckSynth({
                attackNoise: 1,
                dampening: 4000,
                resonance: 0.7
            }).connect(this.reverb);
            s.volume.value = -5;
            this.snarePool.push(s);
        }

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
            const s = new Tone.PolySynth(Tone.Synth, {
                oscillator: { type: "sine" }, // Pure Sine
                envelope: { 
                    attack: 0.01, 
                    decay: 0.3,    // Percussive decay
                    sustain: 0, 
                    release: 0.1 
                }
            }).connect(this.delay);
            s.volume.value = -8;
            this.dotSynths.push(s);
        }

        this.updateScale();
    }
    
    async init() {
        await Tone.start();
        this.isReady = true;
        console.log("Audio Engine Ready (Sine Quadrant & Strings)");
    }

    setVolume(inst: 'kick'|'snare'|'hat'|'synth', db: number) {
        if(inst === 'kick') this.kickSynth.volume.value = db;
        if(inst === 'snare') {
            this.snarePool.forEach(s => s.volume.value = db);
        }
        if(inst === 'hat') this.hatSynth.volume.value = db;
        
        // Master Synth Volume controls all 4 quadrants
        if(inst === 'synth') {
            this.dotSynths.forEach(s => s.volume.value = db);
        }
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

    /*
      Trigger now accepts 'velocity' (0.0 - 1.0)
    */
    trigger(type: 'kick'|'snare'|'hat'|'dot', timeOffset: number=0, context?: {dx: number, dy: number, isMuted?: boolean, velocity?: number}) {
        if(!this.isReady) return;
        const now = Tone.now() + timeOffset;
        const velocity = (context?.velocity !== undefined) ? context.velocity : 1.0;

        switch(type) {
            case 'kick': 
                this.kickSynth.triggerAttackRelease("C1", "8n", now, velocity);
                break;
                
            case 'snare': // Crosses (Strings) - Now Directional!
                if(context) {
                    // Map direction to Note using the SAME map as dots (for consistency)
                    // or we could have a separate "Cross Map" later. For now, use directionMap.
                    const { idx, degree } = this.getDirectionInfo(context.dx, context.dy);
                    let note = this.currentScale[degree % this.currentScale.length] || "A2";
                    
                    // Drop octave for strings to sound heavy?
                    // note = Tone.Frequency(note).transpose(-12).toNote(); 
                    // Tonal.js notes are strings, we rely on Tone to parse, but let's just use raw for now.
                    
                    const voice = this.snarePool[this.snarePoolIndex];
                    voice.triggerAttack(note, now, velocity); // Pluck with velocity
                    
                    this.snarePoolIndex = (this.snarePoolIndex + 1) % this.snarePool.length;
                }
                break;
                
            case 'hat': // Noise Layer
                this.hatSynth.triggerAttackRelease("32n", now, (0.4 + Math.random()*0.4) * velocity);
                break; // Hat is a separate trigger usually?
                
            case 'dot':  // Sine Layer
                 // Trigger Hat + Synth
                 this.hatSynth.triggerAttackRelease("32n", now, (0.3 + Math.random()*0.2) * velocity);
                
                if (context && !context.isMuted) {
                   this.triggerSynth(context.dx, context.dy, now, velocity);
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
    
    private triggerSynth(dx: number, dy: number, time: number, velocity: number) {
        const { idx, degree } = this.getDirectionInfo(dx, dy);
        const noteName = this.currentScale[degree % this.currentScale.length];
        
        // Trigger the specific synth for this direction (Quadrant Architecture)
        const synth = this.dotSynths[idx];
        
        if (noteName && synth) {
            synth.triggerAttackRelease(noteName, "16n", time, velocity);
        }
    }
}
