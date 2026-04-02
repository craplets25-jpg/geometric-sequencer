import * as Tone from 'tone';
import { AudioEngine } from './audio';

// Types
type CellType = 0 | 1 | 2; // 0: Empty, 1: Dot, 2: Cross

class Traveler {
    public x: number;
    public y: number;
    public dx: number;
    public dy: number;
    public color: string;
    public flash: number = 0;

    // State: POTENTIAL (Halo) vs ACTIVE (Decaying)
    public state: 'POTENTIAL' | 'ACTIVE' = 'POTENTIAL';

    // Entropy
    public life: number = 1.0;
    public decay: number = 0.0;

    // Safety: Prevent infinite memory leaks
    public age: number = 0;

    // Feature: Impact-Based Decay
    public hasInteracted: boolean = false;

    constructor(x: number, y: number, dx: number, dy: number, color: string, decay: number = 0) {
        this.x = x;
        this.y = y;
        this.dx = dx;
        this.dy = dy;
        this.color = color;
        this.decay = decay;
    }
}

// Phase 2: Emitter
class Emitter {
    public x: number;
    public y: number;
    public dx: number;
    public dy: number;
    public spawnNum: number = 1; // Fractional bars: numerator
    public spawnDen: number = 2; // Fractional bars: denominator
    public countdown: number = 0;
    public decayRate: number = 0.005;
    public active: boolean = true;
    public color: string = '#7dcfff';

    constructor(x: number, y: number, dx: number, dy: number) {
        this.x = x;
        this.y = y;
        this.dx = dx;
        this.dy = dy;
    }
}

export class Sequencer {
    private ctx: CanvasRenderingContext2D;
    private width: number;
    private height: number;

    public cols: number = 24;
    public rows: number = 16;
    public offsetV: number = 4;
    public offsetH: number = 2;
    public muteGap: number = 0;

    private cellSize: number = 0;
    private grid: CellType[][];

    // Objects
    private travelers: Traveler[] = [];
    private emitters: Emitter[] = [];

    public isPlaying: boolean = false;
    private loopId: number = -1; // Tone.Transport event ID

    private audio: AudioEngine;

    // Regrowth & Permanence
    public permanentCrosses: boolean = false;
    public regrowthNum: number = 0; // 0 = OFF
    public regrowthDen: number = 4;
    private pulseCount: number = 0;

    constructor(canvas: HTMLCanvasElement, audio: AudioEngine) {
        this.ctx = canvas.getContext('2d')!;
        this.width = canvas.width;
        this.height = canvas.height;
        this.audio = audio;

        this.grid = [];

        // Init Emitters (2 Slots)
        this.emitters = [
            new Emitter(2, 2, 1, 1),
            new Emitter(21, 13, -1, -1)
        ];
        this.emitters[0].color = '#7dcfff';
        this.emitters[1].color = '#bb9af7';

        this.resize(24, 16);
    }

    public resize(cols: number, rows: number) {
        this.cols = Math.max(8, Math.min(32, cols));
        this.rows = Math.max(8, Math.min(32, rows));

        const cellW = this.width / this.cols;
        const cellH = this.height / this.rows;
        this.cellSize = Math.min(cellW, cellH);

        this.createGrid();
        this.travelers = [];

        // Re-clamp emitter positions to new grid bounds
        this.emitters.forEach(e => {
            e.x = Math.max(0, Math.min(this.cols - 1, e.x));
            e.y = Math.max(0, Math.min(this.rows - 1, e.y));
        });
    }

    // Emitter Control API
    public getEmitter(index: number) { return this.emitters[index]; }

    public updateEmitter(index: number, params: {
        x?: number, y?: number, dx?: number, dy?: number,
        spawnNum?: number, spawnDen?: number, decay?: number
    }) {
        const e = this.emitters[index];
        if (!e) return;

        console.log('SEQ: Update Emitter', index, params);

        if (params.x !== undefined) e.x = Math.max(0, Math.min(this.cols - 1, params.x));
        if (params.y !== undefined) e.y = Math.max(0, Math.min(this.rows - 1, params.y));
        if (params.dx !== undefined) e.dx = params.dx;
        if (params.dy !== undefined) e.dy = params.dy;
        if (params.spawnNum !== undefined) e.spawnNum = Math.max(1, Math.min(16, Math.round(params.spawnNum)));
        if (params.spawnDen !== undefined) e.spawnDen = Math.max(1, Math.min(16, Math.round(params.spawnDen)));
        if (params.decay !== undefined) e.decayRate = params.decay;

        // Apply spawn changes immediately on the next tick.
        if (params.spawnNum !== undefined || params.spawnDen !== undefined) e.countdown = 0;
    }

    public setOffsets(v: number, h: number) {
        this.offsetV = Math.max(1, Math.min(Math.floor(this.cols / 2) - 1, v));
        this.offsetH = Math.max(1, Math.min(Math.floor(this.rows / 2) - 1, h));
        this.initPattern();
    }

    public setMuteGap(val: number) { this.muteGap = val; }

    // Controlled by Tone.Transport now
    public setSpeed(bpm: number) {
        Tone.getTransport().bpm.value = bpm;
    }

    private createGrid() {
        this.grid = [];
        for (let i = 0; i < this.cols; i++) {
            this.grid[i] = [];
            for (let j = 0; j < this.rows; j++) this.grid[i][j] = 0;
        }
        this.initPattern();
        this.fillGrid();
    }

    private initPattern() {
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                if (this.grid[i][j] === 2) this.grid[i][j] = 0;
            }
        }
        const v1 = this.offsetV;
        const v2 = this.cols - 1 - this.offsetV;
        for (let j = 0; j < this.rows; j++) {
            this.grid[v1][j] = 2;
            this.grid[v2][j] = 2;
        }
        const h1 = this.offsetH;
        const h2 = this.rows - 1 - this.offsetH;
        for (let i = 0; i < this.cols; i++) {
            this.grid[i][h1] = 2;
            this.grid[i][h2] = 2;
        }
    }

    public clearGrid() {
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) this.grid[i][j] = 0;
        }
    }

    public resetSystem() {
        this.clearGrid();
        this.travelers = [];
    }

    public fillGrid() {
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                if (this.grid[i][j] === 0) this.grid[i][j] = 1;
            }
        }
    }

    // --- TRANSPORT ARCHITECTURE ---

    public togglePlay() {
        if (this.isPlaying) {
            this.stop();
        } else {
            this.start();
        }
    }

    public start() {
        if (this.isPlaying) return;
        this.isPlaying = true;

        const transport = Tone.getTransport();
        // Schedule the Loop
        // SAFETY: Reduced to 16n (approx 8 updates/sec at 120bpm)
        this.loopId = transport.scheduleRepeat((time) => {
            this.tick(time);
        }, "16n");

        transport.start();
    }

    // UPDATE: Reset Pulse on Stop
    public stop() {
        this.isPlaying = false;
        const transport = Tone.getTransport();
        transport.stop();
        transport.clear(this.loopId);
        this.travelers = [];
        this.pulseCount = 0;
    }

    // VISUAL ONLY RENDER
    public draw() {
        this.render();
    }

    // LOGIC TICK (Driven by Transport)
    private tick(time: number) {
        this.pulseCount++;

        // Regrowth Logic (Polyrhythmic Fill)
        if (this.regrowthNum > 0 && this.regrowthDen > 0) {
            // Interval in 16th notes (Assuming 1 Bar = 16 ticks)
            // (Num / Den) * 16
            const interval = Math.floor((this.regrowthNum / this.regrowthDen) * 16);
            if (interval > 0 && this.pulseCount % interval === 0) {
                this.fillGrid();
                // Visual Pulse?
            }
        }

        // SAFETY: Hard Limit on Particle Count
        // If we exceed 150 particles, remove the oldest ones to prevent crash.
        while (this.travelers.length > 150) {
            this.travelers.shift();
        }

        // 1. Spawning
        this.emitters.forEach(e => {
            if (!e.active) return;
            const interval = Math.max(1, (e.spawnNum / e.spawnDen) * 16);
            e.countdown -= 1;
            if (e.countdown <= 0) {
                this.travelers.push(new Traveler(e.x, e.y, e.dx, e.dy, e.color, e.decayRate));
                e.countdown += interval;
                if (e.countdown <= 0) e.countdown = interval;
            }
        });

        // 2. Movement & Collision
        this.travelers = this.travelers.filter(t => t.life > 0.05);

        this.travelers.forEach(t => {
            t.age++;
            // STRICT FAILSAFE: Kill after ~10s (400 ticks @ 16n)
            // This prevents "Immortal" particles from accumulating infinitely.
            if (t.age > 400) {
                t.life = 0;
                return;
            }

            // CRITICAL LOGIC: "Nice Fading"
            // POTENTIAL (Halo) State: Slow ambient decay (0.002)
            // ACTIVE State: Fast impact decay (t.decay)
            // ADJUSTED LIFETIME: POTENTIAL decays relatively to ACTIVE decay
            // If t.decay is 0.2 (Fast), potential is 0.02. If 0.005 (Slow), potential is 0.0005.
            if (t.state === 'POTENTIAL') {
                t.life -= Math.max(0.002, t.decay * 0.1); 
            } else {
                t.life -= t.decay;
            }

            // Dynamics
            const dynamicVol = t.life * t.life;

            let nextX = t.x + t.dx;
            let nextY = t.y + t.dy;
            let hitWall = false;

            if (nextX < 0 || nextX >= this.cols) {
                t.dx *= -1;
                nextX = t.x + t.dx;
                // Kick - Side Walls (Short)
                this.audio.trigger('kick', time, { dx: t.dx, dy: t.dy, velocity: dynamicVol, wallType: 'short' });
                hitWall = true;
            }
            if (nextY < 0 || nextY >= this.rows) {
                t.dy *= -1;
                nextY = t.y + t.dy;
                // Kick - Top/Bottom Walls (Long)
                this.audio.trigger('kick', time, { dx: t.dx, dy: t.dy, velocity: dynamicVol, wallType: 'long' });
                hitWall = true;
            }

            t.x = nextX;
            t.y = nextY;
            if (hitWall) t.flash = 6;

            if (t.x >= 0 && t.x < this.cols && t.y >= 0 && t.y < this.rows) {
                const cell = this.grid[t.x][t.y];

                if (cell === 1) {
                    // HIT DOT - INTERACTION START
                    t.hasInteracted = true;
                    if (t.state === 'POTENTIAL') t.state = 'ACTIVE';

                    let isMuted = false;
                    // Interpreting 'muteGap' as 'muteInset' to define an Invisible Silent Frame
                    if (this.muteGap > 1) {
                        const inset = this.muteGap;
                        const minX = inset;
                        const maxX = this.cols - 1 - inset;
                        const minY = inset;
                        const maxY = this.rows - 1 - inset;

                        // Check if current cell is ON the silent perimeter lines (Hollow Rectangle)
                        const onVertical = (t.x === minX || t.x === maxX) && (t.y >= minY && t.y <= maxY);
                        const onHorizontal = (t.y === minY || t.y === maxY) && (t.x >= minX && t.x <= maxX);

                        if (onVertical || onHorizontal) {
                            isMuted = true;
                        }
                    }

                    this.audio.trigger('dot', time, {
                        dx: t.dx,
                        dy: t.dy,
                        isMuted: isMuted,
                        velocity: dynamicVol
                    });

                    this.grid[t.x][t.y] = 0;
                    t.flash = 4;
                } else if (cell === 2) {
                    // HIT CROSS (String) - INTERACTION START
                    t.hasInteracted = true;
                    if (t.state === 'POTENTIAL') t.state = 'ACTIVE';

                    this.audio.trigger('strings', time, {
                        dx: t.dx,
                        dy: t.dy,
                        velocity: dynamicVol
                    });
                    if (!this.permanentCrosses) this.grid[t.x][t.y] = 0;
                    t.flash = 8;
                }
            }
        });
    }

    public clickGrid(clientX: number, clientY: number, btn: 'left' | 'right', _isShift: boolean) {
        const gridW = this.cols * this.cellSize;
        const gridH = this.rows * this.cellSize;
        const offX = (this.width - gridW) / 2;
        const offY = (this.height - gridH) / 2;
        const rect = this.ctx.canvas.getBoundingClientRect();
        const mx = (clientX - rect.left) * (this.width / rect.width);
        const my = (clientY - rect.top) * (this.height / rect.height);
        const gx = Math.floor((mx - offX) / this.cellSize);
        const gy = Math.floor((my - offY) / this.cellSize);

        if (gx < 0 || gx >= this.cols || gy < 0 || gy >= this.rows) return;

        const current = this.grid[gx][gy];
        if (btn === 'right') this.grid[gx][gy] = (current === 2) ? 0 : 2;
        else this.grid[gx][gy] = (current === 1) ? 0 : 1;
    }

    private render() {
        this.ctx.fillStyle = '#1a1b26';
        this.ctx.fillRect(0, 0, this.width, this.height);

        const colors = {
            dot: '#9ece6a',
            cross: '#ff9e64',
            empty: '#24283b',
            mute: '#2a2e45'
        };

        const gridW = this.cols * this.cellSize;
        const gridH = this.rows * this.cellSize;
        const offX = (this.width - gridW) / 2;
        const offY = (this.height - gridH) / 2;

        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                const cx = offX + i * this.cellSize + this.cellSize / 2;
                const cy = offY + j * this.cellSize + this.cellSize / 2;

                if (this.muteGap > 1 && ((i % this.muteGap === 0) || (j % this.muteGap === 0))) {
                    this.ctx.fillStyle = colors.mute;
                    this.ctx.fillRect(cx - this.cellSize / 2 + 1, cy - this.cellSize / 2 + 1, this.cellSize - 2, this.cellSize - 2);
                }

                const val = this.grid[i][j];
                if (val === 1) {
                    this.ctx.fillStyle = '#ffffff';
                    this.ctx.beginPath();
                    this.ctx.arc(cx, cy, this.cellSize * 0.15, 0, Math.PI * 2);
                    this.ctx.fill();
                } else if (val === 2) {
                    this.ctx.strokeStyle = colors.cross;
                    this.ctx.lineWidth = 3;
                    this.ctx.beginPath();
                    const s = this.cellSize * 0.25;
                    this.ctx.moveTo(cx - s, cy - s);
                    this.ctx.lineTo(cx + s, cy + s);
                    this.ctx.moveTo(cx + s, cy - s);
                    this.ctx.lineTo(cx - s, cy + s);
                    this.ctx.stroke();
                } else {
                    this.ctx.fillStyle = colors.empty;
                    this.ctx.beginPath();
                    this.ctx.arc(cx, cy, 2, 0, Math.PI * 2);
                    this.ctx.fill();
                }
            }
        }

        // Draw Emitters
        this.emitters.forEach(e => {
            const cx = offX + e.x * this.cellSize + this.cellSize / 2;
            const cy = offY + e.y * this.cellSize + this.cellSize / 2;

            this.ctx.strokeStyle = e.color;
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, this.cellSize * 0.4, 0, Math.PI * 2);
            this.ctx.stroke();

            const s = this.cellSize * 0.4;
            this.ctx.beginPath();
            this.ctx.moveTo(cx, cy);
            this.ctx.lineTo(cx + e.dx * s, cy + e.dy * s);
            this.ctx.stroke();
        });

        // Draw Travelers
        this.travelers.forEach(t => {
            const cx = offX + t.x * this.cellSize + this.cellSize / 2;
            const cy = offY + t.y * this.cellSize + this.cellSize / 2;

            if (t.flash > 0) {
                this.ctx.beginPath();
                this.ctx.arc(cx, cy, this.cellSize * 0.8, 0, Math.PI * 2);
                this.ctx.fillStyle = `rgba(255, 255, 255, ${t.flash * 0.15 * t.life})`;
                this.ctx.fill();
                t.flash--;
            }

            this.ctx.globalAlpha = Math.max(0.1, t.life);
            this.ctx.fillStyle = t.color;
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, this.cellSize * 0.35, 0, Math.PI * 2);
            this.ctx.fill();

            // Halo Effect for POTENTIAL state
            if (t.state === 'POTENTIAL') {
                this.ctx.strokeStyle = '#ffffff';
                this.ctx.lineWidth = 2;
                this.ctx.stroke();
            }

            this.ctx.fillStyle = '#fff';
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, this.cellSize * 0.1, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.globalAlpha = 1.0;
        });
    }
}
