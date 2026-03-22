import { BaseView } from "../base-view.js";
import { directionLabel, lifeSliderValue, quantizedLabel } from "../utils.js";

export class EmitterView extends BaseView {
    static markup(index) {
        const slotClass = index === 0 ? "slot-title slot-title-a" : "slot-title slot-title-b";
        return `
      <div class="card emitter-panel module-card span-2" data-view="emitter-${index}">
        <div class="slot-header">
          <h2 class="${slotClass}">Slot ${index + 1}</h2>
          <span id="val-emit-${index}-dir" class="slot-dir">↘</span>
        </div>

        <div class="control-group">
          <div class="label-row"><span>Position</span><span id="val-emit-${index}-pos">0, 0</span></div>
          <div class="axis-grid">
            <button id="emit-${index}-x-dec" class="tiny-button">-</button>
            <div class="axis-label">X</div>
            <button id="emit-${index}-x-inc" class="tiny-button">+</button>
            <button id="emit-${index}-y-dec" class="tiny-button">-</button>
            <div class="axis-label">Y</div>
            <button id="emit-${index}-y-inc" class="tiny-button">+</button>
          </div>
        </div>

        <div class="control-group">
          <div class="label-row"><span>Direction</span><span id="val-emit-${index}-vector">↘</span></div>
          <div class="dir-grid">
            <button id="emit-${index}-dir-dr" class="tiny-button">↘</button>
            <button id="emit-${index}-dir-dl" class="tiny-button">↙</button>
            <button id="emit-${index}-dir-ur" class="tiny-button">↗</button>
            <button id="emit-${index}-dir-ul" class="tiny-button">↖</button>
          </div>
        </div>

        <div class="control-group">
          <div class="label-row"><span>Spawn</span><span id="val-emit-${index}-freq">1/2</span></div>
          <div class="module-section-copy" id="val-emit-${index}-grid">1/2 GRID</div>
          <div class="mini-grid">
            <div class="dial-box compact-box">
              <span class="mini-label">NUM</span>
              <div class="stepper-row">
                <button id="emit-${index}-num-dec" class="tiny-button">-</button>
                <div id="val-emit-${index}-num" class="stepper-value">1</div>
                <button id="emit-${index}-num-inc" class="tiny-button">+</button>
              </div>
            </div>
            <div class="dial-box compact-box">
              <span class="mini-label">DEN</span>
              <div class="stepper-row">
                <button id="emit-${index}-den-dec" class="tiny-button">-</button>
                <div id="val-emit-${index}-den" class="stepper-value">2</div>
                <button id="emit-${index}-den-inc" class="tiny-button">+</button>
              </div>
            </div>
          </div>
        </div>

        <div class="control-group compact-last">
          <div class="label-row"><span>Collision Loss</span><span id="val-emit-${index}-life">Med</span></div>
          <input type="range" id="emit-${index}-life" min="1" max="100" value="50">
        </div>
      </div>`;
    }

    constructor(root, actions, index) {
        super(root, actions);
        this.index = index;
        this.refs = {
            pos: root.querySelector(`#val-emit-${index}-pos`),
            dir: root.querySelector(`#val-emit-${index}-dir`),
            vector: root.querySelector(`#val-emit-${index}-vector`),
            freq: root.querySelector(`#val-emit-${index}-freq`),
            grid: root.querySelector(`#val-emit-${index}-grid`),
            num: root.querySelector(`#val-emit-${index}-num`),
            den: root.querySelector(`#val-emit-${index}-den`),
            life: root.querySelector(`#emit-${index}-life`),
            lifeLabel: root.querySelector(`#val-emit-${index}-life`),
            dirButtons: {
                dr: root.querySelector(`#emit-${index}-dir-dr`),
                dl: root.querySelector(`#emit-${index}-dir-dl`),
                ur: root.querySelector(`#emit-${index}-dir-ur`),
                ul: root.querySelector(`#emit-${index}-dir-ul`)
            }
        };
    }

    bind() {
        this.root.querySelector(`#emit-${this.index}-x-inc`).addEventListener("click", () => this.actions.onEmitterChange(this.index, { axis: "x", delta: 1 }));
        this.root.querySelector(`#emit-${this.index}-x-dec`).addEventListener("click", () => this.actions.onEmitterChange(this.index, { axis: "x", delta: -1 }));
        this.root.querySelector(`#emit-${this.index}-y-inc`).addEventListener("click", () => this.actions.onEmitterChange(this.index, { axis: "y", delta: 1 }));
        this.root.querySelector(`#emit-${this.index}-y-dec`).addEventListener("click", () => this.actions.onEmitterChange(this.index, { axis: "y", delta: -1 }));
        this.root.querySelector(`#emit-${this.index}-num-inc`).addEventListener("click", () => this.actions.onEmitterChange(this.index, { axis: "spawnNum", delta: 1 }));
        this.root.querySelector(`#emit-${this.index}-num-dec`).addEventListener("click", () => this.actions.onEmitterChange(this.index, { axis: "spawnNum", delta: -1 }));
        this.root.querySelector(`#emit-${this.index}-den-inc`).addEventListener("click", () => this.actions.onEmitterChange(this.index, { axis: "spawnDen", delta: 1 }));
        this.root.querySelector(`#emit-${this.index}-den-dec`).addEventListener("click", () => this.actions.onEmitterChange(this.index, { axis: "spawnDen", delta: -1 }));
        this.refs.life.addEventListener("input", (event) => this.actions.onEmitterLife(this.index, event.target.value));

        this.refs.dirButtons.dr.addEventListener("click", () => this.actions.onEmitterDirection(this.index, { dx: 1, dy: 1 }));
        this.refs.dirButtons.dl.addEventListener("click", () => this.actions.onEmitterDirection(this.index, { dx: -1, dy: 1 }));
        this.refs.dirButtons.ur.addEventListener("click", () => this.actions.onEmitterDirection(this.index, { dx: 1, dy: -1 }));
        this.refs.dirButtons.ul.addEventListener("click", () => this.actions.onEmitterDirection(this.index, { dx: -1, dy: -1 }));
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
        this.refs.life.value = String(lifeSliderValue(emitter.decayRate));
        this.refs.lifeLabel.textContent = emitter.decayRate > 0.1 ? "Short" : emitter.decayRate < 0.01 ? "Long" : "Med";

        this.refs.dirButtons.dr.classList.toggle("active", emitter.dx > 0 && emitter.dy > 0);
        this.refs.dirButtons.dl.classList.toggle("active", emitter.dx < 0 && emitter.dy > 0);
        this.refs.dirButtons.ur.classList.toggle("active", emitter.dx > 0 && emitter.dy < 0);
        this.refs.dirButtons.ul.classList.toggle("active", emitter.dx < 0 && emitter.dy < 0);
    }
}
