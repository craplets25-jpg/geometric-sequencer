import { BaseView } from "../base-view.js";

export class GridLayoutView extends BaseView {
    static markup() {
        return `
        <div class="card module-card grid-layout-card span-3" data-view="grid-layout">
          <h2>Grid Layout</h2>
          <div class="module-stack">
            <div class="module-section control-group">
              <div class="label-row"><span>Width</span><span id="val-cols">24</span></div>
              <input type="range" id="slider-cols" min="8" max="32" value="24">
            </div>
            <div class="module-section control-group">
              <div class="label-row"><span>Height</span><span id="val-rows">16</span></div>
              <input type="range" id="slider-rows" min="8" max="32" value="16">
            </div>
            <div class="module-section control-group compact-last">
              <div class="label-row"><span>Vertical / Horizontal</span><span><span id="val-offv">4</span> / <span id="val-offh">2</span></span></div>
              <input type="range" id="slider-offv" min="1" max="15" value="4">
              <input type="range" id="slider-offh" class="stacked-range" min="1" max="15" value="2">
            </div>
          </div>
        </div>`;
    }

    constructor(root, actions) {
        super(root, actions);
        this.refs = {
            valCols: root.querySelector("#val-cols"),
            valRows: root.querySelector("#val-rows"),
            valOffV: root.querySelector("#val-offv"),
            valOffH: root.querySelector("#val-offh"),
            cols: root.querySelector("#slider-cols"),
            rows: root.querySelector("#slider-rows"),
            offV: root.querySelector("#slider-offv"),
            offH: root.querySelector("#slider-offh")
        };
    }

    bind() {
        ["cols", "rows", "offV", "offH"].forEach((key) => {
            this.refs[key].addEventListener("input", () => this.actions.onGridInput());
        });
    }

    getInputs() {
        return {
            cols: this.refs.cols.value,
            rows: this.refs.rows.value,
            offV: this.refs.offV.value,
            offH: this.refs.offH.value
        };
    }

    render(state) {
        this.refs.valCols.textContent = String(state.grid.cols);
        this.refs.valRows.textContent = String(state.grid.rows);
        this.refs.valOffV.textContent = String(state.grid.offV);
        this.refs.valOffH.textContent = String(state.grid.offH);
        this.refs.cols.value = String(state.grid.cols);
        this.refs.rows.value = String(state.grid.rows);
        this.refs.offV.value = String(state.grid.offV);
        this.refs.offH.value = String(state.grid.offH);
        this.refs.offV.max = String(Math.max(1, Math.floor(state.grid.cols / 2) - 1));
        this.refs.offH.max = String(Math.max(1, Math.floor(state.grid.rows / 2) - 1));
    }
}
