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

        this.cellSize = this.width / this.cols;
        this.grid = [];
        this.createGrid();
        this.resetTravelers();
    }

    private createGrid() {
        this.grid = [];
        for (let i = 0; i < this.cols; i++) {
            this.grid[i] = [];
            for (let j = 0; j < this.rows; j++) {
                this.grid[i][j] = 0;
            }
        }
        this.fillGrid();
        this.initPattern();
    }

    private initPattern() {
        for (let i = 3; i < this.cols; i += 4) {
            for (let j = 0; j < this.rows; j++) this.grid[i][j] = 2;
        }
        for (let j = 3; j < this.rows; j += 4) {
            for (let i = 0; i < this.cols; i++) this.grid[i][j] = 2;
        }
    }

    public resetTravelers() {
        this.travelers = [
            new Traveler(2, 2, 1, 1, '#f7768e'),
            new Traveler(this.cols - 3, 2, -1, 1, '#7aa2f7')
        ];
        this.isPlaying = false;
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

            // Boundaries (Kick)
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

            // Update Position
            t.x = nextX;
            t.y = nextY;

            if (hitWall) t.flash = 6;

            // Interaction
            if (t.x >= 0 && t.x < this.cols && t.y >= 0 && t.y < this.rows) {
                const cell = this.grid[t.x][t.y];

                if (cell === 1) {
                    this.audio.trigger('hat', microTimeOffset);
                    microTimeOffset += 0.005;
                    this.grid[t.x][t.y] = 0;
                    t.flash = 4;
                } else if (cell === 2) {
                    this.audio.trigger('snare', microTimeOffset);
                    microTimeOffset += 0.005;
                    t.flash = 8;
                }
            }
        });
    }

    public clickGrid(clientX: number, clientY: number, btn: 'left' | 'right', isShift: boolean) {
        const rect = this.ctx.canvas.getBoundingClientRect();
        const scaleX = this.width / rect.width;
        const scaleY = this.height / rect.height;

        const gx = Math.floor((clientX - rect.left) * scaleX / this.cellSize);
        const gy = Math.floor((clientY - rect.top) * scaleY / this.cellSize);

        if (gx < 0 || gx >= this.cols || gy < 0 || gy >= this.rows) return;

        if (isShift) {
            if (this.travelers[0]) {
                this.travelers[0].x = gx;
                this.travelers[0].y = gy;
                this.travelers[0].dx = 1;
                this.travelers[0].dy = 1;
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
            empty: '#24283b'
        };

        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                const cx = i * this.cellSize + this.cellSize / 2;
                const cy = j * this.cellSize + this.cellSize / 2;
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
            const cx = t.x * this.cellSize + this.cellSize / 2;
            const cy = t.y * this.cellSize + this.cellSize / 2;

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
