import { clamp } from "./midi-logic.js";

export const EXPRESSION_CONTROLS = {
    strings: {
        resonance: {
            label: "Resonance",
            min: 0.1,
            max: 0.99,
            step: 0.01,
            defaultValue: 0.98,
            format(value) {
                return Number(value).toFixed(2);
            }
        },
        dampening: {
            label: "Dampening",
            min: 100,
            max: 10000,
            step: 100,
            defaultValue: 4000,
            format(value) {
                return String(Math.round(Number(value)));
            }
        },
        pluck: {
            label: "Pluck",
            min: 0.1,
            max: 20,
            step: 0.1,
            defaultValue: 1,
            format(value) {
                return Number(value).toFixed(1);
            }
        }
    },
    dots: {
        attack: {
            label: "Attack",
            min: 0.001,
            max: 0.25,
            step: 0.001,
            defaultValue: 0.01,
            format(value) {
                return `${Number(value).toFixed(3)}s`;
            }
        },
        decay: {
            label: "Decay",
            min: 0.02,
            max: 2.5,
            step: 0.01,
            defaultValue: 0.3,
            format(value) {
                return `${Number(value).toFixed(2)}s`;
            }
        }
    }
};

export function listExpressionEntries() {
    return Object.entries(EXPRESSION_CONTROLS).flatMap(([family, controls]) =>
        Object.entries(controls).map(([parameter, spec]) => ({ family, parameter, spec }))
    );
}

export function expressionValueToMidi(family, parameter, value) {
    const spec = EXPRESSION_CONTROLS?.[family]?.[parameter];
    if (!spec) return null;

    const numericValue = Number(value);
    const normalized = (numericValue - spec.min) / (spec.max - spec.min);
    return Math.round(clamp(normalized, 0, 1) * 127);
}

export function formatExpressionValue(family, parameter, value) {
    const spec = EXPRESSION_CONTROLS?.[family]?.[parameter];
    if (!spec) return String(value ?? "");
    return spec.format(value);
}
