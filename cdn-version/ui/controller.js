import { BaseView } from "./base-view.js";
import { clampInput } from "./utils.js";
import { TransportView } from "./views/transport-view.js";
import { GridLayoutView } from "./views/grid-layout-view.js";
import { MidiClockView } from "./views/midi-clock-view.js";
import { ChannelsView } from "./views/channels-view.js";
import { EmitterView } from "./views/emitter-view.js";
import { ScaleView } from "./views/scale-view.js";
import { NoteMappingView } from "./views/note-mapping-view.js";
import { VelocityView } from "./views/velocity-view.js";
import { ToolsView } from "./views/tools-view.js";
import { ExpressionView } from "./views/expression-view.js";

export class UIController extends BaseView {
    constructor(root, actions) {
        super(root, actions);
        this.prevState = null;
        this.views = [];
        this.mount();
    }

    mount() {
        this.root.innerHTML = `
      <div class="app-row row-top">
        ${TransportView.markup()}
        ${GridLayoutView.markup()}
        ${MidiClockView.markup()}
        ${ChannelsView.markup()}
      </div>

      <div class="app-row row-center">
        ${EmitterView.markup(0)}
        <div class="canvas-wrapper module-card span-8" data-view="canvas">
          <canvas id="main-canvas" width="960" height="640"></canvas>
        </div>
        ${EmitterView.markup(1)}
      </div>

      <div class="app-row row-bottom">
        ${ScaleView.markup()}
        ${NoteMappingView.markup()}
        ${VelocityView.markup()}
        ${ToolsView.markup()}
        ${ExpressionView.markup()}
      </div>
    `;

        this.views = [
            new TransportView(this.root.querySelector('[data-view="transport"]'), this.actions),
            new GridLayoutView(this.root.querySelector('[data-view="grid-layout"]'), this.actions),
            new MidiClockView(this.root.querySelector('[data-view="midi-clock"]'), this.actions),
            new ChannelsView(this.root.querySelector('[data-view="channels"]'), this.actions),
            new EmitterView(this.root.querySelector('[data-view="emitter-0"]'), this.actions, 0),
            new EmitterView(this.root.querySelector('[data-view="emitter-1"]'), this.actions, 1),
            new ScaleView(this.root.querySelector('[data-view="scale"]'), this.actions),
            new NoteMappingView(this.root.querySelector('[data-view="note-mapping"]'), this.actions),
            new VelocityView(this.root.querySelector('[data-view="velocity"]'), this.actions),
            new ToolsView(this.root.querySelector('[data-view="tools"]'), this.actions),
            new ExpressionView(this.root.querySelector('[data-view="expression"]'), this.actions)
        ];
    }

    bind() {
        this.views.forEach((view) => view.bind());
    }

    render(state) {
        // Only take a deep snapshot of state if at least one view explicitly
        // opts into using the previous state to avoid unnecessary cloning.
        const needsPrevState = this.views.some((view) => view.usesPrevState);

        this.views.forEach((view) => {
            if (view.shouldUpdate(state, this.prevState)) {
                view.render(state, this.prevState);
            }
        });

        this.prevState = needsPrevState ? structuredClone(state) : null;
    }

    getCanvas() {
        return this.root.querySelector("#main-canvas");
    }

    readGridInputs() {
        const view = this.views.find((entry) => entry instanceof GridLayoutView);
        const inputs = view.getInputs();
        return {
            cols: clampInput(inputs.cols, 24),
            rows: clampInput(inputs.rows, 16),
            offV: clampInput(inputs.offV, 4),
            offH: clampInput(inputs.offH, 2)
        };
    }
}
