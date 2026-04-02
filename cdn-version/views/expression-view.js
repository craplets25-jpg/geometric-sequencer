import { BaseView } from "./base-view.js";
import { EXPRESSION_CONTROLS, formatExpressionValue } from "../expression-config.js";

function populateAssignmentSelect(select) {
    if (!select) return;
    const options = [new Option("CC OFF", "")];
    for (let cc = 0; cc <= 127; cc++) {
        options.push(new Option(`CC ${cc}`, String(cc)));
    }
    select.replaceChildren(...options);
}

export class ExpressionView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = {};

        Object.entries(EXPRESSION_CONTROLS).forEach(([family, controls]) => {
            this.refs[family] = {};
            Object.keys(controls).forEach((parameter) => {
                this.refs[family][parameter] = {
                    value: this.query(`#val-cc-${family}-${parameter}`),
                    slider: this.query(`#cc-${family}-${parameter}`),
                    assignment: this.query(`#cc-assign-${family}-${parameter}`)
                };
            });
        });
    }

    bind() {
        Object.entries(this.refs).forEach(([family, controls]) => {
            Object.entries(controls).forEach(([parameter, refs]) => {
                if (!refs.value || !refs.slider || !refs.assignment) {
                    return;
                }
                populateAssignmentSelect(refs.assignment);
                refs.slider.addEventListener("input", (event) => {
                    this.callbacks.onExpressionValueChange(family, parameter, event.target.value);
                });
                refs.assignment.addEventListener("change", (event) => {
                    this.callbacks.onExpressionAssignmentChange(
                        family,
                        parameter,
                        event.target.value === "" ? null : Number.parseInt(event.target.value, 10)
                    );
                });
            });
        });
    }

    shouldUpdate(state, prevState) {
        if (!prevState) return true;

        return Object.keys(EXPRESSION_CONTROLS).some((family) =>
            Object.keys(EXPRESSION_CONTROLS[family]).some((parameter) =>
                state.midi.ccAssignments[family][parameter] !== prevState.midi.ccAssignments[family][parameter] ||
                state.midi.ccValues[family][parameter] !== prevState.midi.ccValues[family][parameter]
            )
        );
    }

    render(state) {
        Object.keys(EXPRESSION_CONTROLS).forEach((family) => {
            Object.keys(EXPRESSION_CONTROLS[family]).forEach((parameter) => {
                const refs = this.refs[family][parameter];
                if (!refs.value || !refs.slider || !refs.assignment) {
                    return;
                }
                refs.value.textContent = formatExpressionValue(
                    family,
                    parameter,
                    state.midi.ccValues[family][parameter]
                );
                refs.slider.value = String(state.midi.ccValues[family][parameter]);
                refs.assignment.value = state.midi.ccAssignments[family][parameter] == null
                    ? ""
                    : String(state.midi.ccAssignments[family][parameter]);
            });
        });
    }
}
