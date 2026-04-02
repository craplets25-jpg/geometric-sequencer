function hexToRgb(hex) {
    const normalized = hex.replace("#", "");
    const value = Number.parseInt(normalized, 16);
    return {
        r: (value >> 16) & 255,
        g: (value >> 8) & 255,
        b: value & 255
    };
}

function withAlpha(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function impactColor(type) {
    if (type === "kick") return "#7aa2f7";
    if (type === "strings") return "#e0af68";
    return "#7dcfff";
}

export class CanvasRenderer {
    constructor(canvas, engine, state) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.engine = engine;
        this.state = state;
        this.colors = {
            background: "#1a1b26",
            empty: "#24283b",
            dot: "#a9b1d6",
            cross: "#e0af68",
            mute: "#2a2e45",
            guide: "#565f89"
        };
        this.staticLayer = null;
        this.staticLayerCtx = null;
        this.staticLayerKey = "";
    }

    getLayoutMetrics() {
        const cellSize = Math.min(this.canvas.width / this.engine.cols, this.canvas.height / this.engine.rows);
        const gridW = this.engine.cols * cellSize;
        const gridH = this.engine.rows * cellSize;

        return {
            cellSize,
            gridW,
            gridH,
            offX: (this.canvas.width - gridW) / 2,
            offY: (this.canvas.height - gridH) / 2
        };
    }

    ensureStaticLayer() {
        const needsNewLayer =
            !this.staticLayer ||
            this.staticLayer.width !== this.canvas.width ||
            this.staticLayer.height !== this.canvas.height;

        if (!needsNewLayer) {
            return;
        }

        if (typeof OffscreenCanvas !== "undefined") {
            this.staticLayer = new OffscreenCanvas(this.canvas.width, this.canvas.height);
        } else {
            this.staticLayer = document.createElement("canvas");
            this.staticLayer.width = this.canvas.width;
            this.staticLayer.height = this.canvas.height;
        }

        this.staticLayerCtx = this.staticLayer.getContext("2d");
        this.staticLayerKey = "";
    }

    renderStaticLayer(metrics) {
        const ctx = this.staticLayerCtx;
        const engine = this.engine;
        const { background, empty, dot, cross, mute, guide } = this.colors;
        const { cellSize, gridW, gridH, offX, offY } = metrics;

        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        for (let x = 0; x < engine.cols; x++) {
            for (let y = 0; y < engine.rows; y++) {
                const cx = offX + x * cellSize + cellSize / 2;
                const cy = offY + y * cellSize + cellSize / 2;

                if (engine.muteGap > 1) {
                    const inset = engine.muteGap;
                    const minX = inset;
                    const maxX = engine.cols - 1 - inset;
                    const minY = inset;
                    const maxY = engine.rows - 1 - inset;
                    const onVertical = (x === minX || x === maxX) && (y >= minY && y <= maxY);
                    const onHorizontal = (y === minY || y === maxY) && (x >= minX && x <= maxX);
                    if (onVertical || onHorizontal) {
                        ctx.fillStyle = mute;
                        ctx.fillRect(cx - cellSize / 2 + 1, cy - cellSize / 2 + 1, cellSize - 2, cellSize - 2);
                    }
                }

                const value = engine.getCell(x, y);
                if (value === 1) {
                    ctx.fillStyle = withAlpha(dot, 0.78);
                    ctx.beginPath();
                    ctx.arc(cx, cy, cellSize * 0.12, 0, Math.PI * 2);
                    ctx.fill();
                } else if (value === 2) {
                    ctx.strokeStyle = withAlpha(cross, 0.8);
                    ctx.lineWidth = Math.max(1.5, cellSize * 0.075);
                    const span = cellSize * 0.22;
                    ctx.beginPath();
                    ctx.moveTo(cx - span, cy - span);
                    ctx.lineTo(cx + span, cy + span);
                    ctx.moveTo(cx + span, cy - span);
                    ctx.lineTo(cx - span, cy + span);
                    ctx.stroke();
                } else {
                    ctx.fillStyle = withAlpha(empty, 0.95);
                    ctx.beginPath();
                    ctx.arc(cx, cy, Math.max(1.2, cellSize * 0.035), 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        ctx.strokeStyle = withAlpha(guide, 0.14);
        ctx.lineWidth = 1;
        ctx.strokeRect(offX, offY, gridW, gridH);
    }

    drawStaticLayer(metrics) {
        this.ensureStaticLayer();

        const layerKey = [
            this.canvas.width,
            this.canvas.height,
            this.engine.cols,
            this.engine.rows,
            this.engine.muteGap,
            this.engine.gridVersion
        ].join(":");

        if (layerKey !== this.staticLayerKey) {
            this.renderStaticLayer(metrics);
            this.staticLayerKey = layerKey;
        }

        this.ctx.drawImage(this.staticLayer, 0, 0);
    }

    draw() {
        const ctx = this.ctx;
        const engine = this.engine;
        const { cellSize, offX, offY } = this.getLayoutMetrics();

        this.drawStaticLayer(this.getLayoutMetrics());

        engine.emitters.forEach((emitter) => {
            const cx = offX + emitter.x * cellSize + cellSize / 2;
            const cy = offY + emitter.y * cellSize + cellSize / 2;
            ctx.strokeStyle = withAlpha(emitter.color, 0.8);
            ctx.lineWidth = Math.max(1.5, cellSize * 0.08);
            ctx.beginPath();
            ctx.arc(cx, cy, cellSize * 0.34, 0, Math.PI * 2);
            ctx.stroke();

            const span = cellSize * 0.32;
            ctx.strokeStyle = withAlpha(emitter.color, 0.65);
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + emitter.dx * span, cy + emitter.dy * span);
            ctx.stroke();
        });

        engine.travelers.forEach((traveler) => {
            if (!traveler.isActive) return;

            const cx = offX + traveler.x * cellSize + cellSize / 2;
            const cy = offY + traveler.y * cellSize + cellSize / 2;
            const alpha = Math.max(0.04, traveler.life * 0.72);

            ctx.globalAlpha = alpha;
            ctx.fillStyle = traveler.color;
            ctx.beginPath();
            ctx.arc(cx, cy, cellSize * 0.22, 0, Math.PI * 2);
            ctx.fill();

            if (!traveler.hasDampingStarted) {
                ctx.strokeStyle = withAlpha(traveler.color, 0.5);
                ctx.lineWidth = Math.max(1, cellSize * 0.05);
                ctx.beginPath();
                ctx.arc(cx, cy, cellSize * 0.28, 0, Math.PI * 2);
                ctx.stroke();
            }

            if (traveler.impactAge > 0 && traveler.impactType) {
                const tint = impactColor(traveler.impactType);
                const impactAlpha = (traveler.impactAge / 7) * 0.45;
                ctx.globalAlpha = impactAlpha;
                ctx.fillStyle = tint;
                const size = Math.max(2, cellSize * 0.12);
                ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
            }

            ctx.globalAlpha = 1;
        });
    }
}
