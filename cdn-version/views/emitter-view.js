import { BaseView } from "./base-view.js";
import { directionLabel, lifeSliderValue, quantizedLabel, readInt } from "./helpers.js";

export class EmitterView extends BaseView {
    constructor(root, index, callbacks) {
        super(root, callbacks);
        this.index = index;
        this.refs = {
            pos: this.query(`#val-emit-${index}-pos`),
            dir: this.query(`#val-emit-${index}-dir`),
            vector: this.query(`#val-emit-${index}-vector`),
            freq: this.query(`#val-emit-${index}-freq`),
            grid: this.query(`#val-emit-${index}-grid`),
            num: this.query(`#val-emit-${index}-num`),
            den: this.query(`#val-emit-${index}-den`),
            lifeLabel: this.query(`#val-emit-${index}-life`),
            lifeSlider: this.query(`#emit-${index}-life`),
            xInc: this.query(`#emit-${index}-x-inc`),
            xDec: this.query(`#emit-${index}-x-dec`),
            yInc: this.query(`#emit-${index}-y-inc`),
            yDec: this.query(`#emit-${index}-y-dec`),
            numInc: this.query(`#emit-${index}-num-inc`),
            numDec: this.query(`#emit-${index}-num-dec`),
            denInc: this.query(`#emit-${index}-den-inc`),
            denDec: this.query(`#emit-${index}-den-dec`),
            dirButtons: {
                dr: this.query(`#emit-${index}-dir-dr`),
                dl: this.query(`#emit-${index}-dir-dl`),
                ur: this.query(`#emit-${index}-dir-ur`),
                ul: this.query(`#emit-${index}-dir-ul`)
            }
        };
    }

    bind() {
        this.refs.xInc.addEventListener("click", () => this.callbacks.onEmitterPatch(this.index, { xDelta: 1 }));
        this.refs.xDec.addEventListener("click", () => this.callbacks.onEmitterPatch(this.index, { xDelta: -1 }));
        this.refs.yInc.addEventListener("click", () => this.callbacks.onEmitterPatch(this.index, { yDelta: 1 }));
        this.refs.yDec.addEventListener("click", () => this.callbacks.onEmitterPatch(this.index, { yDelta: -1 }));
        this.refs.numInc.addEventListener("click", () => this.callbacks.onEmitterPatch(this.index, { spawnNumDelta: 1 }));
        this.refs.numDec.addEventListener("click", () => this.callbacks.onEmitterPatch(this.index, { spawnNumDelta: -1 }));
        this.refs.denInc.addEventListener("click", () => this.callbacks.onEmitterPatch(this.index, { spawnDenDelta: 1 }));
        this.refs.denDec.addEventListener("click", () => this.callbacks.onEmitterPatch(this.index, { spawnDenDelta: -1 }));
        this.refs.lifeSlider.addEventListener("input", (event) => {
            this.callbacks.onEmitterLifeChange(this.index, readInt(event.target.value, 50));
        });

        this.refs.dirButtons.dr.addEventListener("click", () => this.callbacks.onEmitterPatch(this.index, { dx: 1, dy: 1 }));
        this.refs.dirButtons.dl.addEventListener("click", () => this.callbacks.onEmitterPatch(this.index, { dx: -1, dy: 1 }));
        this.refs.dirButtons.ur.addEventListener("click", () => this.callbacks.onEmitterPatch(this.index, { dx: 1, dy: -1 }));
        this.refs.dirButtons.ul.addEventListener("click", () => this.callbacks.onEmitterPatch(this.index, { dx: -1, dy: -1 }));
    }

    shouldUpdate(state, prevState) {
        if (!prevState) return true;
        const current = state.emitters[this.index];
        const previous = prevState.emitters[this.index];
        return current.x !== previous.x ||
            current.y !== previous.y ||
            current.dx !== previous.dx ||
            current.dy !== previous.dy ||
            current.spawnNum !== previous.spawnNum ||
            current.spawnDen !== previous.spawnDen ||
            current.decayRate !== previous.decayRate;
    }

    render(state) {
        const emitter = state.emitters[this.index];
        this.refs.pos.textContent = `${emitter.x}, ${emitter.y}`;
        this.refs.dir.textContent = directionLabel(emitter);
        this.refs.vector.textContent = directionLabel(emitter);
        this.refs.freq.textContent = `${emitter.spawnNum}/${emitter.spawnDen}`;
        this.refs.grid.textContent = quantizedLabel(emitter.spawnNum, emitter.spawnDen);
        this.refs.num.textContent = String(emitter.spawnNum);
        this.refs.den.textContent = String(emitter.spawnDen);
        this.refs.lifeSlider.value = String(lifeSliderValue(emitter.decayRate));
        this.refs.lifeLabel.textContent = emitter.decayRate > 0.1 ? "Short" : emitter.decayRate < 0.01 ? "Long" : "Med";

        this.refs.dirButtons.dr.classList.toggle("active", emitter.dx > 0 && emitter.dy > 0);
        this.refs.dirButtons.dl.classList.toggle("active", emitter.dx < 0 && emitter.dy > 0);
        this.refs.dirButtons.ur.classList.toggle("active", emitter.dx > 0 && emitter.dy < 0);
        this.refs.dirButtons.ul.classList.toggle("active", emitter.dx < 0 && emitter.dy < 0);
    }
}
