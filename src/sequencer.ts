import { AudioEngine } from './audio';

// Types
type CellType = 0 | 1 | 2; // 0: Empty, 1: Dot (Hat), 2: Cross (Snare)

class Traveler {
    public x: number;
    public y: number;
    public dx: number;
    public dy: number;
    public color: string;
    public flash: number = 0;

    constructor(x: number, y: number, dx: number, dy: number, color: string) {
        this.x = x;
        this.y = y;
        this.dx = dx;
        this.dy = dy;
        this.color = color;
    }
}

export class Sequencer {
    private ctx: CanvasRenderingContext2D;
    private width: number;
    private height: number;

    // Grid
    public cols: number = 24;
    public rows: number = 16;

    // Logic: Mirrored Offsets
    public offsetV: number = 4;
    public offsetH: number = 2;

    // Logic: Mute Mask
    // 0 = Off, N = Every Nth cell is MUTED
    public muteGap: number = 0;

    private cellSize: number = 0;
    private grid: CellType[][];

    // Physics
    private travelers: Traveler[] = [];
    public isPlaying: boolean = false;
    private timeAccumulator: number = 0;
    private tickInterval: number = 120;

    // Deps
    private audio: AudioEngine;

    constructor(canvas: HTMLCanvasElement, audio: AudioEngine) {
        this.ctx = canvas.getContext('2d')!;
        this.width = canvas.width;
        this.height = canvas.height;
        this.audio = audio;

        this.grid = [];
        this.resize(24, 16);
    }

    public resize(cols: number, rows: number) {
        this.cols = Math.max(8, Math.min(32, cols));
        this.rows = Math.max(8, Math.min(32, rows));

        const cellW = this.width / this.cols;
        const cellH = this.height / this.rows;
        this.cellSize = Math.min(cellW, cellH);

        this.createGrid();
        this.resetTravelers();
    }

    public setOffsets(v: number, h: number) {
        this.offsetV = Math.max(1, Math.min(Math.floor(this.cols / 2) - 1, v));
        this.offsetH = Math.max(1, Math.min(Math.floor(this.rows / 2) - 1, h));
        this.initPattern();
    }

    public setMuteGap(val: number) {
        this.muteGap = val; // 1 means mute ALL? Maybe 1 should be forbidden in UI.
        // 0 = Off. 2 = Mute every 2nd.
    }

    private createGrid() {
        this.grid = [];
        for (let i = 0; i < this.cols; i++) {
            this.grid[i] = [];
            for (let j = 0; j < this.rows; j++) {
                this.grid[i][j] = 0;
            }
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

    public resetTravelers() {
        this.travelers = [
            new Traveler(1, 1, 1, 1, '#f7768e'),
            new Traveler(this.cols - 2, 1, -1, 1, '#7aa2f7')
        ];
    }

    public clearGrid() {
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) this.grid[i][j] = 0;
        }
    }

    public fillGrid() {
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                if (this.grid[i][j] === 0) this.grid[i][j] = 1;
            }
        }
    }

    public setSpeed(ms: number) {
        this.tickInterval = ms;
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
        let microTimeOffset = 0;

        this.travelers.forEach(t => {
            let nextX = t.x + t.dx;
            let nextY = t.y + t.dy;
            let hitWall = false;

            // Boundaries
            if (nextX < 0 || nextX >= this.cols) {
                t.dx *= -1;
                nextX = t.x + t.dx;
                this.audio.trigger('kick', microTimeOffset);
                microTimeOffset += 0.005;
                hitWall = true;
            }
            if (nextY < 0 || nextY >= this.rows) {
                t.dy *= -1;
                nextY = t.y + t.dy;
                this.audio.trigger('kick', microTimeOffset);
                microTimeOffset += 0.005;
                hitWall = true;
            }

            t.x = nextX;
            t.y = nextY;

            if (hitWall) t.flash = 6;

            // Interaction
            if (t.x >= 0 && t.x < this.cols && t.y >= 0 && t.y < this.rows) {
                const cell = this.grid[t.x][t.y];

                if (cell === 1) {
                    // HIT DOT
                    // Calc Mute mask
                    // "Mute lines parallel to walls" -> Same logic as cross lines?
                    // User said: "How many squares are being skipped... mute lines"
                    // Simple Modulo Logic:
                    let isMuted = false;
                    if (this.muteGap > 1) {
                        // Check if we are ON a mute line
                        // Horizontal Mute Lines every Gap rows?
                        // Vertical Mute Lines every Gap cols?
                        // Let's assume a grid of mute lines
                        if ((t.x % this.muteGap === 0) || (t.y % this.muteGap === 0)) {
                            isMuted = true;
                        }
                    }

                    this.audio.trigger('dot', microTimeOffset, {
                        dx: t.dx,
                        dy: t.dy,
                        isMuted: isMuted
                    });

                    microTimeOffset += 0.005;
                    this.grid[t.x][t.y] = 0;
                    t.flash = 4;
                } else if (cell === 2) {
                    // HIT CROSS
                    this.audio.trigger('snare', microTimeOffset);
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
        const scaleX = this.width / rect.width;
        const scaleY = this.height / rect.height;

        const mx = (clientX - rect.left) * scaleX;
        const my = (clientY - rect.top) * scaleY;

        const gx = Math.floor((mx - offX) / this.cellSize);
        const gy = Math.floor((my - offY) / this.cellSize);

        if (gx < 0 || gx >= this.cols || gy < 0 || gy >= this.rows) return;

        if (isShift) {
            if (this.travelers[0]) {
                const oldX = this.travelers[0].x;
                const oldY = this.travelers[0].y;
                // Just teleporting doesn't reset direction, which is good
                this.travelers[0].x = gx;
                this.travelers[0].y = gy;
                // If it was stuck in a wall loop, maybe reset D?
                // Nah, let them have chaos.
            }
            return;
        }

        const current = this.grid[gx][gy];

        if (btn === 'right') {
            this.grid[gx][gy] = (current === 2) ? 0 : 2;
        } else {
            if (current === 1) this.grid[gx][gy] = 0;
            else this.grid[gx][gy] = 1;
        }
    }

    public draw() {
        this.ctx.fillStyle = '#1a1b26';
        this.ctx.fillRect(0, 0, this.width, this.height);

        const colors = {
            dot: '#9ece6a',
            cross: '#ff9e64',
            empty: '#24283b',
            mute: '#2a2e45' // Slightly lighter background for mute lines?
        };

        const gridW = this.cols * this.cellSize;
        const gridH = this.rows * this.cellSize;
        const offX = (this.width - gridW) / 2;
        const offY = (this.height - gridH) / 2;

        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                const cx = offX + i * this.cellSize + this.cellSize / 2;
                const cy = offY + j * this.cellSize + this.cellSize / 2;

                // Draw Mute Line Indicator (Subtle)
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

        this.travelers.forEach(t => {
            const cx = offX + t.x * this.cellSize + this.cellSize / 2;
            const cy = offY + t.y * this.cellSize + this.cellSize / 2;

            if (t.flash > 0) {
                this.ctx.beginPath();
                this.ctx.arc(cx, cy, this.cellSize * 0.8, 0, Math.PI * 2);
                this.ctx.fillStyle = `rgba(255, 255, 255, ${t.flash * 0.15})`;
                this.ctx.fill();
                t.flash--;
            }

            this.ctx.fillStyle = t.color;
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, this.cellSize * 0.35, 0, Math.PI * 2);
            this.ctx.fill();

            this.ctx.fillStyle = '#fff';
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, this.cellSize * 0.1, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }
}
