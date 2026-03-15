import { View } from './base-view';
import { hub, GlobalState } from '../hub';
import { physicsEngine } from '../engine/physics';

export class CanvasGrid extends View {
    private ctx: CanvasRenderingContext2D;
    private width: number;
    private height: number;
    private cellSize: number = 0;
    private animFrameId: number = -1;

    constructor(domElement: string | HTMLCanvasElement) {
        super(domElement);
        const canvas = this.domElement as HTMLCanvasElement;
        this.ctx = canvas.getContext('2d')!;
        this.width = canvas.width;
        this.height = canvas.height;
        this.updateCellSize();
        this.bindEvents();
        this.loop();
    }

    private updateCellSize() {
        const state = hub.state;
        const cellW = this.width / state.grid.cols;
        const cellH = this.height / state.grid.rows;
        this.cellSize = Math.min(cellW, cellH);
    }

    private bindEvents() {
        const canvas = this.domElement as HTMLCanvasElement;
        canvas.addEventListener('mousedown', (e) => {
            e.preventDefault();
            const btn = e.button === 2 ? 'right' : 'left';
            this.handleGridClick(e.clientX, e.clientY, btn);
        });
        canvas.addEventListener('contextmenu', e => e.preventDefault());
    }

    private handleGridClick(clientX: number, clientY: number, btn: 'left' | 'right') {
        const state = hub.state;
        const gridW = state.grid.cols * this.cellSize;
        const gridH = state.grid.rows * this.cellSize;
        const offX = (this.width - gridW) / 2;
        const offY = (this.height - gridH) / 2;
        
        const rect = (this.domElement as HTMLCanvasElement).getBoundingClientRect();
        const mx = (clientX - rect.left) * (this.width / rect.width);
        const my = (clientY - rect.top) * (this.height / rect.height);
        
        const gx = Math.floor((mx - offX) / this.cellSize);
        const gy = Math.floor((my - offY) / this.cellSize);

        if (gx < 0 || gx >= state.grid.cols || gy < 0 || gy >= state.grid.rows) return;

        const key = `${gx},${gy}`;
        
        if (btn === 'right') {
            const crosses = { ...state.gridData.crosses };
            if (crosses[key]) delete crosses[key];
            else crosses[key] = true;
            hub.setDeep('gridData.crosses', crosses);
        } else {
            const dots = { ...state.gridData.dots };
            if (dots[key]) delete dots[key];
            else dots[key] = true;
            hub.setDeep('gridData.dots', dots);
        }
    }

    shouldComponentUpdate(state: GlobalState, lastState: GlobalState) {
        if (state.grid.cols !== lastState.grid.cols || state.grid.rows !== lastState.grid.rows) {
            this.updateCellSize();
        }
        return false; // Tells Hub NOT to run render() because CanvasGrid uses requestAnimationFrame exclusively over this view's instance.
    }

    private loop = () => {
        this.renderCanvas();
        this.animFrameId = requestAnimationFrame(this.loop);
    }

    private renderCanvas() {
        const state = hub.state;
        this.ctx.fillStyle = '#1a1b26';
        this.ctx.fillRect(0, 0, this.width, this.height);

        const colors = { dot: '#9ece6a', cross: '#ff9e64', empty: '#24283b', mute: '#2a2e45' };

        const gridW = state.grid.cols * this.cellSize;
        const gridH = state.grid.rows * this.cellSize;
        const offX = (this.width - gridW) / 2;
        const offY = (this.height - gridH) / 2;

        for (let i = 0; i < state.grid.cols; i++) {
            for (let j = 0; j < state.grid.rows; j++) {
                const cx = offX + i * this.cellSize + this.cellSize / 2;
                const cy = offY + j * this.cellSize + this.cellSize / 2;

                if (state.muteGap > 1 && ((i % state.muteGap === 0) || (j % state.muteGap === 0))) {
                    this.ctx.fillStyle = colors.mute;
                    this.ctx.fillRect(cx - this.cellSize / 2 + 1, cy - this.cellSize / 2 + 1, this.cellSize - 2, this.cellSize - 2);
                }

                const key = `${i},${j}`;
                
                if (state.gridData.dots[key]) {
                    this.ctx.fillStyle = '#ffffff';
                    this.ctx.beginPath();
                    this.ctx.arc(cx, cy, this.cellSize * 0.15, 0, Math.PI * 2);
                    this.ctx.fill();
                } else if (state.gridData.crosses[key]) {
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
        state.emitters.forEach((e, idx) => {
            const cx = offX + e.x * this.cellSize + this.cellSize / 2;
            const cy = offY + e.y * this.cellSize + this.cellSize / 2;
            this.ctx.strokeStyle = idx === 0 ? '#7dcfff' : '#bb9af7';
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
        physicsEngine.travelers.forEach(t => {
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

    remove() {
        super.remove();
        cancelAnimationFrame(this.animFrameId);
    }
}
