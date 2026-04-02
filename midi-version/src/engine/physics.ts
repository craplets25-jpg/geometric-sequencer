import * as Tone from 'tone';
import { hub } from '../hub';
import { View } from '../views/base-view';

export class Traveler {
    public x: number;
    public y: number;
    public dx: number;
    public dy: number;
    public color: string;
    public state: 'POTENTIAL' | 'ACTIVE' = 'POTENTIAL';
    public life: number = 1.0;
    public decay: number = 0.0;
    public age: number = 0;
    public flash: number = 0; // Visual decay
    public hasInteracted: boolean = false;

    constructor(x: number, y: number, dx: number, dy: number, color: string, decay: number) {
        this.x = x; this.y = y; this.dx = dx; this.dy = dy;
        this.color = color; this.decay = decay;
    }
}

export class PhysicsEngine extends View {
    public travelers: Traveler[] = [];
    private loopId: number = -1;
    private pulseCount: number = 0;

    constructor() {
        super(null as any);
        this.clear();
        Tone.getTransport().bpm.value = hub.state.bpm;
    }

    render(state: any, lastState: any) {
        if (state.playing !== lastState.playing) {
            if (state.playing) this.start();
            else this.stop();
        }
        if (state.bpm !== lastState.bpm) {
            Tone.getTransport().bpm.value = state.bpm;
        }
        // Re-init grid if dimensions or offsets change
        if (state.grid.cols !== lastState.grid.cols || 
            state.grid.rows !== lastState.grid.rows ||
            state.grid.offV !== lastState.grid.offV ||
            state.grid.offH !== lastState.grid.offH) {
            this.resetSystem();
        }
        return this;
    }

    public clear() {
        this.travelers = [];
        this.pulseCount = 0;
    }

    public start() {
        this.loopId = Tone.getTransport().scheduleRepeat((time) => {
            this.tick(time);
        }, "16n");
        Tone.getTransport().start();
    }

    public stop() {
        Tone.getTransport().clear(this.loopId);
        Tone.getTransport().stop();
        this.clear();
    }

    private tick(time: number) {
        const state = hub.state;
        this.pulseCount++;

        // 1. Regrowth Logic
        if (state.regrowthNum > 0 && state.regrowthDen > 0) {
            const interval = Math.floor((state.regrowthNum / state.regrowthDen) * 16);
            if (interval > 0 && this.pulseCount % interval === 0) {
                this.fillGridDots();
            }
        }

        // 2. Prevent Memory Leaks
        while (this.travelers.length > 150) {
            this.travelers.shift();
        }

        // 3. Spawning
        const updatedEmitters = [...state.emitters];
        let emittersChanged = false;

        updatedEmitters.forEach((e, idx) => {
            const interval = Math.max(1, (e.spawnNum / e.spawnDen) * 16);
            
            // e.countdown might not exist in state initially
            const currentCountdown = (e as any).countdown || 0;
            let nextCountdown = currentCountdown - 1;

            if (nextCountdown <= 0) {
                this.travelers.push(new Traveler(e.x, e.y, e.dx, e.dy, idx === 0 ? '#7dcfff' : '#bb9af7', e.decayRate));
                nextCountdown += interval;
                if (nextCountdown <= 0) nextCountdown = interval;
            }
            
            if (currentCountdown !== nextCountdown) {
                (e as any).countdown = nextCountdown;
                emittersChanged = true;
            }
        });

        // 4. Movement & Collision
        this.travelers = this.travelers.filter(t => t.life > 0.05);
        const collisions: any[] = [];
        const newDots = { ...state.gridData.dots };
        const newCrosses = { ...state.gridData.crosses };
        let gridChanged = false;

        this.travelers.forEach(t => {
            t.age++;
            if (t.age > 400) { t.life = 0; return; }

            if (t.state === 'POTENTIAL') {
                t.life -= Math.max(0.002, t.decay * 0.1);
            } else {
                t.life -= t.decay;
            }

            const dynamicVol = t.life * t.life;

            let nextX = t.x + t.dx;
            let nextY = t.y + t.dy;
            let hitWall = false;

            if (nextX < 0 || nextX >= state.grid.cols) {
                t.dx *= -1;
                nextX = t.x + t.dx;
                collisions.push({ type: 'kick', baseVelocity: dynamicVol * 127, chDelay: Math.max(0, time - Tone.now()), noteMode: 'short' });
                hitWall = true;
            }
            if (nextY < 0 || nextY >= state.grid.rows) {
                t.dy *= -1;
                nextY = t.y + t.dy;
                collisions.push({ type: 'kick', baseVelocity: dynamicVol * 127, chDelay: Math.max(0, time - Tone.now()), noteMode: 'long' });
                hitWall = true;
            }

            t.x = nextX;
            t.y = nextY;
            if (hitWall) t.flash = 6;

            if (t.x >= 0 && t.x < state.grid.cols && t.y >= 0 && t.y < state.grid.rows) {
                const key = `${t.x},${t.y}`;
                
                if (newDots[key]) {
                    t.hasInteracted = true;
                    if (t.state === 'POTENTIAL') t.state = 'ACTIVE';

                    let isMuted = false;
                    if (state.muteGap > 1) {
                        const inset = state.muteGap;
                        const minX = inset, maxX = state.grid.cols - 1 - inset;
                        const minY = inset, maxY = state.grid.rows - 1 - inset;
                        const onVertical = (t.x === minX || t.x === maxX) && (t.y >= minY && t.y <= maxY);
                        const onHorizontal = (t.y === minY || t.y === maxY) && (t.x >= minX && t.x <= maxX);
                        if (onVertical || onHorizontal) isMuted = true;
                    }

                    if (!isMuted) {
                        collisions.push({ type: 'dots', baseVelocity: dynamicVol * 127, chDelay: Math.max(0, time - Tone.now()), noteMode: { dx: t.dx, dy: t.dy } });
                    }
                    
                    delete newDots[key];
                    gridChanged = true;
                    t.flash = 4;
                } else if (newCrosses[key]) {
                    t.hasInteracted = true;
                    if (t.state === 'POTENTIAL') t.state = 'ACTIVE';
                    
                    collisions.push({ type: 'strings', baseVelocity: dynamicVol * 127, chDelay: Math.max(0, time - Tone.now()), noteMode: Math.abs(t.x + t.y) % 7 }); // Arbitrary noteMode for scale

                    if (!state.permanentCrosses) {
                        delete newCrosses[key];
                        gridChanged = true;
                    }
                    t.flash = 8;
                }
            }
        });

        // 5. Commit All Changes to Hub
        // We use setDeep for objects/arrays to ensure REPLACEMENT instead of merging (avoids persistent deleted dots)
        if (emittersChanged) {
            hub.setDeep('emitters', updatedEmitters);
        }
        
        if (gridChanged) {
            hub.setDeep('gridData.dots', newDots);
            hub.setDeep('gridData.crosses', newCrosses);
        }

        hub.set({ activeCollisions: collisions, tickCount: state.tickCount + 1 });

        // SYNC TRIGGER: Bypass Hub render loop for high-precision timing
        if (collisions.length > 0) {
            hub.views.forEach(v => {
                if (typeof v.trigger === 'function') {
                    collisions.forEach(col => v.trigger(col.type, time, col));
                }
            });
        }
    }

    public initPattern() {
        const state = hub.state;
        const crosses: Record<string, boolean> = {};
        const v1 = state.grid.offV;
        const v2 = state.grid.cols - 1 - state.grid.offV;
        for (let j = 0; j < state.grid.rows; j++) {
            crosses[`${v1},${j}`] = true;
            crosses[`${v2},${j}`] = true;
        }
        const h1 = state.grid.offH;
        const h2 = state.grid.rows - 1 - state.grid.offH;
        for (let i = 0; i < state.grid.cols; i++) {
            crosses[`${i},${h1}`] = true;
            crosses[`${i},${h2}`] = true;
        }
        hub.setDeep('gridData.crosses', crosses);
    }

    public resetSystem() {
        this.clear();
        hub.setDeep('gridData.dots', {});
        this.initPattern();
    }

    public fillGridDots() {
        const dots: Record<string, boolean> = {};
        const state = hub.state;
        for (let i = 0; i < state.grid.cols; i++) {
            for (let j = 0; j < state.grid.rows; j++) {
                const key = `${i},${j}`;
                if (!state.gridData.crosses[key]) dots[key] = true;
            }
        }
        hub.setDeep('gridData.dots', dots);
    }
}

export const physicsEngine = new PhysicsEngine();
