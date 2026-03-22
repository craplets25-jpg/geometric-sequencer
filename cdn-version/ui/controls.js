export function StepperControl(id, label, value) {
    return `
      <div class="dial-box compact-box">
        <span class="mini-label">${label}</span>
        <div class="stepper-row">
          <button id="${id}-dec" class="tiny-button">-</button>
          <div id="val-${id}" class="stepper-value">${value}</div>
          <button id="${id}-inc" class="tiny-button">+</button>
        </div>
      </div>
    `;
}

export function ToggleControl(id, label, text = "OFF") {
    return `
      <div class="control-group row-action">
        <span>${label}</span>
        <button id="${id}" class="compact-button">${text}</button>
      </div>
    `;
}

export function SliderRow(id, label, value, min, max, extra = "") {
    return `
      <div class="module-section control-group ${extra}">
        <div class="label-row"><span>${label}</span><span id="val-${id}">${value}</span></div>
        <input type="range" id="${id}" min="${min}" max="${max}" value="${value}">
      </div>
    `;
}

export function SelectRow(id, label, valueId) {
    return `
      <div class="control-group control-span-all">
        <div class="label-row"><span>${label}</span><span id="${valueId}">-</span></div>
        <select id="${id}"></select>
      </div>
    `;
}
