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

    // Entropy
    public life: number = 1.0;
    public decay: number = 0.0; // 0 for immortal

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
    public freq: number = 8; // Ticks per spawn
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
    private emitters: Emitter[] = []; // Fixed slots

    public isPlaying: boolean = false;
    private timeAccumulator: number = 0;
    private tickInterval: number = 120;
    private tickCount: number = 0;

    private audio: AudioEngine;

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
        this.emitters[0].color = '#7dcfff'; // Blue
        this.emitters[1].color = '#bb9af7'; // Purple

        this.resize(24, 16);
    }

    public resize(cols: number, rows: number) {
        this.cols = Math.max(8, Math.min(32, cols));
        this.rows = Math.max(8, Math.min(32, rows));

        const cellW = this.width / this.cols;
        const cellH = this.height / this.rows;
        this.cellSize = Math.min(cellW, cellH);

        this.createGrid();
        this.travelers = []; // Clear old travelers on resize
    }

    // Emitter Control API
    public getEmitter(index: number) { return this.emitters[index]; }

    public updateEmitter(index: number, params: {
        x?: number, y?: number, dx?: number, dy?: number,
        freq?: number, decay?: number
    }) {
        const e = this.emitters[index];
        if (!e) return;

        console.log('SEQ: Update Emitter', index, params);

        if (params.x !== undefined) e.x = Math.max(0, Math.min(this.cols - 1, params.x));
        if (params.y !== undefined) e.y = Math.max(0, Math.min(this.rows - 1, params.y));
        if (params.dx !== undefined) e.dx = params.dx;
        if (params.dy !== undefined) e.dy = params.dy;
        if (params.freq !== undefined) e.freq = params.freq;
        if (params.decay !== undefined) e.decayRate = params.decay;
    }

    public setOffsets(v: number, h: number) {
        this.offsetV = Math.max(1, Math.min(Math.floor(this.cols / 2) - 1, v));
        this.offsetH = Math.max(1, Math.min(Math.floor(this.rows / 2) - 1, h));
        this.initPattern();
    }

    public setMuteGap(val: number) { this.muteGap = val; }
    public setSpeed(ms: number) { this.tickInterval = ms; }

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

    // NEW: "Reset All" (Kill travelers + Clear Grid)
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

    public update(dt: number) {
        if (!this.isPlaying) return;

        this.timeAccumulator += dt;
        if (this.timeAccumulator >= this.tickInterval) {
            this.tick();
            this.timeAccumulator -= this.tickInterval;
        }
    }

    private tick() {
        this.tickCount++;
        let microTimeOffset = 0;

        // 1. Spawning
        this.emitters.forEach(e => {
            if (!e.active) return;
            e.countdown--;
            if (e.countdown <= 0) {
                this.travelers.push(new Traveler(e.x, e.y, e.dx, e.dy, e.color, e.decayRate));
                e.countdown = e.freq;
            }
        });

        // 2. Movement & Collision
        this.travelers = this.travelers.filter(t => t.life > 0.05);

        this.travelers.forEach(t => {
            t.life -= t.decay;

            // Dramatic Fade: Square the life for velocity
            const dynamicVol = t.life * t.life;

            let nextX = t.x + t.dx;
            let nextY = t.y + t.dy;
            let hitWall = false;

            if (nextX < 0 || nextX >= this.cols) {
                t.dx *= -1;
                nextX = t.x + t.dx;
                // Kick fades with Life (Squared)
                this.audio.trigger('kick', microTimeOffset, { velocity: dynamicVol });
                microTimeOffset += 0.005;
                hitWall = true;
            }
            if (nextY < 0 || nextY >= this.rows) {
                t.dy *= -1;
                nextY = t.y + t.dy;
                // Kick fades with Life (Squared)
                this.audio.trigger('kick', microTimeOffset, { velocity: dynamicVol });
                microTimeOffset += 0.005;
                hitWall = true;
            }

            t.x = nextX;
            t.y = nextY;
            if (hitWall) t.flash = 6;

            if (t.x >= 0 && t.x < this.cols && t.y >= 0 && t.y < this.rows) {
                const cell = this.grid[t.x][t.y];

                if (cell === 1) {
                    // HIT DOT - Fades with life
                    let isMuted = false;
                    if (this.muteGap > 1) {
                        if ((t.x % this.muteGap === 0) || (t.y % this.muteGap === 0)) isMuted = true;
                    }

                    this.audio.trigger('dot', microTimeOffset, {
                        dx: t.dx,
                        dy: t.dy,
                        isMuted: isMuted,
                        velocity: dynamicVol
                    });

                    microTimeOffset += 0.005;
                    this.grid[t.x][t.y] = 0;
                    t.flash = 4;
                } else if (cell === 2) {
                    // HIT CROSS (String) - Fades with life
                    this.audio.trigger('snare', microTimeOffset, {
                        dx: t.dx,
                        dy: t.dy,
                        velocity: dynamicVol
                    });
                    microTimeOffset += 0.005;
                    this.grid[t.x][t.y] = 0;
                    t.flash = 8;
                }
            }
        });
    }

    public clickGrid(clientX: number, clientY: number, btn: 'left' | 'right', isShift: boolean) {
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

    public draw() {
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

            this.ctx.fillStyle = '#fff';
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, this.cellSize * 0.1, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.globalAlpha = 1.0;
        });
    }
}
