import { getQuantizedStepTiming } from "../physics.js";

export function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

export function readInt(value, fallback = 0) {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) ? parsed : fallback;
}

export function syncSelectOptions(select, items, selectedId, emptyLabel, extraOptions = []) {
    const extraSignature = extraOptions.map((item) => `${item.id}:${item.name}`).join("|");
    const signature = `${extraSignature}::${items.map((item) => `${item.id}:${item.name}`).join("|")}`;
    if (select.dataset.optionSignature !== signature) {
        const options = [];

        extraOptions.forEach((item) => {
            const option = document.createElement("option");
            option.value = item.id;
            option.textContent = item.name;
            options.push(option);
        });

        if (!items.length) {
            const option = document.createElement("option");
            option.value = "";
            option.textContent = emptyLabel;
            options.push(option);
        } else {
            items.forEach((item) => {
                const option = document.createElement("option");
                option.value = item.id;
                option.textContent = item.name;
                options.push(option);
            });
        }

        select.replaceChildren(...options);
        select.dataset.optionSignature = signature;
    }

    select.value = selectedId || "";
}

export function setToggleState(button, enabled, onText, offText) {
    button.textContent = enabled ? onText : offText;
    button.classList.toggle("is-enabled", enabled);
}

export function directionLabel(emitter) {
    if (emitter.dx > 0 && emitter.dy > 0) return "↘";
    if (emitter.dx < 0 && emitter.dy > 0) return "↙";
    if (emitter.dx > 0 && emitter.dy < 0) return "↗";
    return "↖";
}

export function lifeSliderValue(decayRate) {
    const minDecay = 0.001;
    const maxDecay = 0.2;
    const ratio = Math.max(minDecay, Math.min(maxDecay, decayRate)) / maxDecay;
    const t = Math.log(ratio) / Math.log(minDecay / maxDecay);
    return Math.round(t * 99) + 1;
}

export function quantizedLabel(num, den) {
    const timing = getQuantizedStepTiming(num, den);
    if (!timing) return "OFF";

    const gridLabel = `${timing.gridNum}/${timing.gridDen}`;
    if (timing.isExact) {
        return `${gridLabel} GRID`;
    }

    return `${gridLabel} GRID • ${timing.stepInterval} STEPS`;
}

export function cloneState(state) {
    if (typeof structuredClone === "function") {
        return structuredClone(state);
    }
    return JSON.parse(JSON.stringify(state));
}

export function deviceListSignature(items = []) {
    return items.map((item) => `${item.id}:${item.name}`).join("|");
}
