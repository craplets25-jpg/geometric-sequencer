import * as Tone from 'tone';
import { Scale } from 'tonal';

export class AudioEngine {
    private kickSynth: Tone.MembraneSynth;
    
    // Crosses - Polyphonic simple sine synth
    private snareSynth: Tone.PolySynth<Tone.Synth>;
    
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
    private snareBaseDb: number = -5;
    private snareAttack: number = 0.005;
    private snareDecay: number = 0.12;
    private snareSustain: number = 0;
    private snareRelease: number = 0.08;
    private snareOctaveOffset: number = 0;
    private dotAttack: number = 0.01;
    private dotDecay: number = 0.3;
    private pendingEvents: Map<string, {
        instrument: 'kick' | 'snare' | 'hat' | 'synth',
        time: number,
        note: string,
        velocity: number,
        synthIndex?: number
    }> = new Map();
    private isFlushScheduled: boolean = false;

    constructor() {
        this.limiter = new Tone.Limiter(-1).toDestination();
        this.reverb = new Tone.Reverb({ decay: 2, wet: 0.3 }).connect(this.limiter);
        this.delay = new Tone.PingPongDelay("8n.", 0.2).connect(this.reverb);

        // Drums
        this.kickSynth = new Tone.MembraneSynth().connect(this.limiter);
        
        // 1. Crosses: polyphonic simple sine synth
        this.snareSynth = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: "sine" },
            envelope: {
                attack: this.snareAttack,
                decay: this.snareDecay,
                sustain: this.snareSustain,
                release: this.snareRelease
            }
        }).connect(this.reverb);
        this.snareSynth.volume.value = this.snareBaseDb;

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
                    attack: this.dotAttack, 
                    decay: this.dotDecay,    // Percussive decay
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
        // Vital: Reverb is asynchronous (impulse generation)
        await this.reverb.ready;
        this.isReady = true;
        console.log("Audio Engine Ready (Sine Quadrant & Strings)");
    }

    setVolume(inst: 'kick'|'snare'|'hat'|'synth', db: number) {
        if(inst === 'kick') this.kickSynth.volume.value = db;
        if(inst === 'snare') {
            this.snareBaseDb = db;
            this.snareSynth.volume.value = db;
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

    setSnareAttack(seconds: number) {
        this.snareAttack = Math.max(0.001, Math.min(0.25, seconds));
        this.applySnareEnvelope();
    }

    setSnareDecay(seconds: number) {
        this.snareDecay = Math.max(0.01, Math.min(1.2, seconds));
        this.applySnareEnvelope();
    }

    setSnareSustain(value: number) {
        this.snareSustain = Math.max(0, Math.min(1, value));
        this.applySnareEnvelope();
    }

    setSnareRelease(seconds: number) {
        this.snareRelease = Math.max(0.01, Math.min(3, seconds));
        this.applySnareEnvelope();
    }

    setSnareOctaveOffset(octaves: number) {
        this.snareOctaveOffset = Math.max(-3, Math.min(3, Math.round(octaves)));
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

    trigger(type: 'kick'|'snare'|'hat'|'dot', time: number, context?: {dx: number, dy: number, isMuted?: boolean, velocity?: number, wallType?: 'short' | 'long'}) {
        if(!this.isReady) return;
        const velocity = (context?.velocity !== undefined) ? context.velocity : 1.0;

        switch(type) {
            case 'kick': 
                // Long Walls (Top/Bottom) = C1 (Deep), Short Walls (Sides) = G1 (Punchy)
                const note = (context?.wallType === 'long') ? "C1" : "G1";
                this.queueEvent({
                    instrument: 'kick',
                    note,
                    time,
                    velocity
                });
                break;
                
            case 'snare': // Crosses (Strings) - Now Directional!
                if(context) {
                    const { degree } = this.getDirectionInfo(context.dx, context.dy);
                    const baseNote = this.currentScale[degree % this.currentScale.length] || "A2";
                    const note = Tone.Frequency(baseNote)
                        .transpose(this.snareOctaveOffset * 12)
                        .toNote();
                    this.queueEvent({
                        instrument: 'snare',
                        note,
                        time,
                        velocity
                    });
                }
                break;
                
            case 'hat': // Noise Layer
                this.queueEvent({
                    instrument: 'hat',
                    note: "C4",
                    time,
                    velocity: (0.4 + Math.random()*0.4) * velocity
                });
                break; 
                
            case 'dot':  // Sine Layer
                 // Trigger Hat (Fixed note) + Synth
                 if (context && !context.isMuted) {
                     this.queueEvent({
                        instrument: 'hat',
                        note: "C4",
                        time,
                        velocity: (0.3 + Math.random()*0.2) * velocity
                     });
                     this.queueSynthEvent(context.dx, context.dy, time, velocity);
                 } else if (!context) {
                     this.queueEvent({
                        instrument: 'hat',
                        note: "C4",
                        time,
                        velocity: 0.3
                     });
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

    private applySnareEnvelope() {
        this.snareSynth.set({
            envelope: {
                attack: this.snareAttack,
                decay: this.snareDecay,
                sustain: this.snareSustain,
                release: this.snareRelease
            }
        });
    }
    
    private queueSynthEvent(dx: number, dy: number, time: number, velocity: number) {
        const { idx, degree } = this.getDirectionInfo(dx, dy);
        const noteName = this.currentScale[degree % this.currentScale.length];

        if (!noteName || !this.dotSynths[idx]) return;
        this.queueEvent({
            instrument: 'synth',
            note: noteName,
            time,
            velocity,
            synthIndex: idx
        });
    }

    private queueEvent(event: {
        instrument: 'kick' | 'snare' | 'hat' | 'synth',
        time: number,
        note: string,
        velocity: number,
        synthIndex?: number
    }) {
        const clampedVelocity = Math.min(1, Math.max(0.001, event.velocity));
        const timeKey = event.time.toFixed(6);

        // Kick/hat stay monophonic per-time.
        // Snare is polyphonic and merges only exact note+time duplicates.
        // Synth keeps per-direction voice separation and merges only identical notes.
        let key = `${event.instrument}:${timeKey}`;
        if (event.instrument === 'snare') {
            key = `snare:${event.note}:${timeKey}`;
        } else if (event.instrument === 'synth') {
            key = `synth:${event.synthIndex}:${event.note}:${timeKey}`;
        }

        const existing = this.pendingEvents.get(key);
        if (existing) {
            if (clampedVelocity > existing.velocity) {
                existing.velocity = clampedVelocity;
                existing.note = event.note;
                if (event.synthIndex !== undefined) existing.synthIndex = event.synthIndex;
            }
        } else {
            this.pendingEvents.set(key, {
                ...event,
                velocity: clampedVelocity
            });
        }

        if (!this.isFlushScheduled) {
            this.isFlushScheduled = true;
            Promise.resolve().then(() => this.flushPendingEvents());
        }
    }

    private flushPendingEvents() {
        this.isFlushScheduled = false;
        const events = Array.from(this.pendingEvents.values());
        this.pendingEvents.clear();

        events.sort((a, b) => a.time - b.time);

        events.forEach(event => {
            if (event.instrument === 'kick') {
                this.kickSynth.triggerAttackRelease(event.note, "8n", event.time, event.velocity);
                return;
            }
            if (event.instrument === 'hat') {
                this.hatSynth.triggerAttackRelease(event.note, "32n", event.time, event.velocity);
                return;
            }
            if (event.instrument === 'snare') {
                this.snareSynth.triggerAttackRelease(event.note, "16n", event.time, event.velocity);
                return;
            }
            if (event.instrument === 'synth' && event.synthIndex !== undefined) {
                const synth = this.dotSynths[event.synthIndex];
                if (synth) synth.triggerAttackRelease(event.note, "16n", event.time, event.velocity);
            }
        });
    }
}
