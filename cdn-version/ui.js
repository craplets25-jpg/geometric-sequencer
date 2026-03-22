import { getQuantizedStepTiming } from "./physics.js";

function syncSelectOptions(select, items, selectedId, emptyLabel) {
    const signature = items.map((item) => `${item.id}:${item.name}`).join("|");
    if (select.dataset.optionSignature !== signature) {
        const options = [];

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

function setToggleState(button, enabled, onText, offText) {
    button.textContent = enabled ? onText : offText;
    button.classList.toggle("is-enabled", enabled);
}

function directionLabel(emitter) {
    if (emitter.dx > 0 && emitter.dy > 0) return "↘";
    if (emitter.dx < 0 && emitter.dy > 0) return "↙";
    if (emitter.dx > 0 && emitter.dy < 0) return "↗";
    return "↖";
}

function lifeSliderValue(decayRate) {
    const minDecay = 0.001;
    const maxDecay = 0.2;
    const ratio = Math.max(minDecay, Math.min(maxDecay, decayRate)) / maxDecay;
    const t = Math.log(ratio) / Math.log(minDecay / maxDecay);
    return Math.round(t * 99) + 1;
}

function clampInput(value, fallback) {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function quantizedLabel(num, den) {
    const timing = getQuantizedStepTiming(num, den);
    if (!timing) return "OFF";

    const gridLabel = `${timing.gridNum}/${timing.gridDen}`;
    if (timing.isExact) {
        return `${gridLabel} GRID`;
    }

    return `${gridLabel} GRID • ${timing.stepInterval} STEPS`;
}

function stepperMarkup(id, label, value) {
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

function emitterMarkup(index) {
    const slotClass = index === 0 ? "slot-title slot-title-a" : "slot-title slot-title-b";
    return `
      <div class="card emitter-panel module-card span-2">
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
          <div class="label-row"><span>Lifetime</span><span id="val-emit-${index}-life">Med</span></div>
          <input type="range" id="emit-${index}-life" min="1" max="100" value="50">
        </div>
      </div>
    `;
}

export function mountApp(root) {
    root.innerHTML = `
      <div class="app-row row-top">
        <div class="card transport-card module-card span-3">
          <div class="transport-actions">
            <button id="play-btn" class="compact-button fill-button">RUN SEQUENCER</button>
          </div>
        </div>

        <div class="card module-card grid-layout-card span-3">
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
        </div>

        <div class="card module-card span-3">
          <h2>MIDI + Clock</h2>
          <div class="module-stack">
            <div class="module-section">
              <div class="control-grid cols-2">
                <div class="control-group control-span-all">
                  <div class="label-row"><span>Output Port</span><span id="val-midi-port">-</span></div>
                  <select id="midi-port-select"></select>
                </div>
                <div class="control-group control-span-all">
                  <div class="label-row"><span>Tempo</span><span id="val-speed">120 BPM</span></div>
                  <input type="range" id="slider-speed" min="20" max="240" step="1" value="120">
                </div>
                <div class="control-group row-action">
                  <span>Send Clock</span>
                  <button id="btn-clock-send" class="compact-button">OFF</button>
                </div>
                <div class="control-group row-action">
                  <span>Receive Clock</span>
                  <button id="btn-clock-recv" class="compact-button">OFF</button>
                </div>
                <div class="control-group control-span-all compact-last" id="clock-input-group">
                  <div class="label-row"><span>Clock Input</span><span id="val-clock-input">-</span></div>
                  <select id="midi-clock-input-select"></select>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="card module-card span-3">
          <h2>Channels</h2>
          <div class="module-stack">
            <div class="module-section">
              <div class="control-grid cols-2">
                ${stepperMarkup("ch-kick", "KICK CH", 10)}
                ${stepperMarkup("ch-hat", "HAT CH", 10)}
                ${stepperMarkup("ch-strings", "STR CH", 1)}
                ${stepperMarkup("ch-dots", "DOT CH", 2)}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="app-row row-center">
        ${emitterMarkup(0)}
        <div class="canvas-wrapper module-card span-8">
          <canvas id="main-canvas" width="960" height="640"></canvas>
        </div>
        ${emitterMarkup(1)}
      </div>

      <div class="app-row row-bottom">
        <div class="card module-card span-3">
          <h2>Scale</h2>
          <div class="module-stack">
            <div class="module-section control-group">
              <div class="label-row"><span>Mode</span><span id="val-scale">Minor</span></div>
              <div class="button-strip button-strip-3">
                <button id="btn-scale-min" class="compact-button fill-button">MIN</button>
                <button id="btn-scale-maj" class="compact-button fill-button">MAJ</button>
                <button id="btn-scale-pen" class="compact-button fill-button">PEN</button>
              </div>
            </div>
            <div class="module-section control-group">
              <div class="label-row"><span>Octave Offset</span><span id="val-str-octave">0 oct</span></div>
              <input type="range" id="str-octave" min="-3" max="3" step="1" value="0">
            </div>
            <div class="module-section control-group compact-last">
              <div class="label-row"><span>Direction Map</span></div>
              <div class="control-grid cols-2">
                ${stepperMarkup("note-dr", "↘ DR", 0)}
                ${stepperMarkup("note-dl", "↙ DL", 2)}
                ${stepperMarkup("note-ur", "↗ UR", 4)}
                ${stepperMarkup("note-ul", "↖ UL", 6)}
              </div>
            </div>
          </div>
        </div>

        <div class="card module-card note-mapping-card span-3">
          <h2>Note Mapping</h2>
          <div class="module-stack">
          <div class="module-section control-group">
            <div class="control-grid cols-2">
              ${stepperMarkup("map-kick", "KICK NOTE", 36)}
              ${stepperMarkup("map-hat", "HAT NOTE", 42)}
            </div>
          </div>
          <div class="module-section control-group compact-last">
            <div class="module-section-header">
              <span class="module-section-title">Mute Mask</span>
              <span id="val-mute">OFF</span>
            </div>
            <div class="module-section-copy">Creates an inset silent border.</div>
            <input type="range" id="slider-mute" min="0" max="8" value="0">
          </div>
          <div class="module-section control-group compact-last">
            <div class="module-section-header">
              <span class="module-section-title">Static Crosses</span>
              <span id="val-cross-mode-copy">Hold barriers</span>
            </div>
            <button id="btn-cross-mode" class="compact-button">STATIC OFF</button>
          </div>
          </div>
        </div>

        <div class="card module-card span-3">
          <h2>Velocities</h2>
          <div class="module-stack">
            <div class="module-section control-group"><div class="label-row"><span>Kick</span><span id="val-vel-kick">100</span></div><input type="range" id="vel-kick" min="1" max="127" value="100"></div>
            <div class="module-section control-group"><div class="label-row"><span>Hat</span><span id="val-vel-hat">70</span></div><input type="range" id="vel-hat" min="1" max="127" value="70"></div>
            <div class="module-section control-group"><div class="label-row"><span>Strings</span><span id="val-vel-strings">90</span></div><input type="range" id="vel-strings" min="1" max="127" value="90"></div>
            <div class="module-section control-group compact-last"><div class="label-row"><span>Dots</span><span id="val-vel-dots">90</span></div><input type="range" id="vel-dots" min="1" max="127" value="90"></div>
          </div>
        </div>

        <div class="card module-card tools-card span-3">
          <h2>Tools</h2>
          <div class="module-stack">
          <div class="control-grid cols-1">
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Regrowth</span>
                <span id="val-regrowth-display">1 / 1</span>
              </div>
              <div class="module-section-copy">Refills cleared dots on a step-locked interval.</div>
              <button id="btn-regrowth-toggle" class="compact-button">REGROWTH OFF</button>
                <div class="module-section-copy" id="val-regrowth-grid">1/1 GRID</div>
              <div class="control-grid cols-2">
                ${stepperMarkup("regrowth-num", "NUM", 0)}
                ${stepperMarkup("regrowth-den", "DEN", 4)}
              </div>
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Mono Test</span>
                <span id="val-mono-state">OFF</span>
              </div>
              <div class="module-section-copy">Steals the previous note before each new trigger.</div>
              <button id="btn-mono-toggle" class="compact-button">MONO OFF</button>
            </div>
            <div class="module-section control-group compact-last">
              <div class="button-row cols-2">
                <button id="btn-clear" class="compact-button">RESET ALL</button>
                <button id="btn-fill" class="compact-button">FILL DOTS</button>
              </div>
            </div>
          </div>
          </div>
          <div class="legend legend-spaced module-footer">
            <span class="legend-key legend-key-accent">Right Click</span>: Toggle Barrier (Strings)<br>
            <span class="legend-key legend-key-text">Left Click</span>: Toggle Dot (Hat + Dots)
          </div>
        </div>
      </div>
    `;
}

export function renderUI(appState, _uiState, engine) {
    const selectedOutput = appState.midi.availableOutputs.find((item) => item.id === appState.midi.selectedOutputId);
    const selectedInput = appState.midi.availableInputs.find((item) => item.id === appState.midi.clock.receiveInputId);

    document.getElementById("val-cols").textContent = String(appState.grid.cols);
    document.getElementById("val-rows").textContent = String(appState.grid.rows);
    document.getElementById("val-offv").textContent = String(appState.grid.offV);
    document.getElementById("val-offh").textContent = String(appState.grid.offH);
    document.getElementById("val-midi-port").textContent = selectedOutput ? selectedOutput.name : "—";
    document.getElementById("val-clock-input").textContent = selectedInput ? selectedInput.name : "—";
    document.getElementById("val-speed").textContent = `${appState.bpm} BPM`;
    document.getElementById("val-mute").textContent = appState.muteGap === 0 ? "OFF" : `Inset ${appState.muteGap}`;
    document.getElementById("val-scale").textContent = appState.scaleParams.scaleType.charAt(0).toUpperCase() + appState.scaleParams.scaleType.slice(1);
    document.getElementById("val-str-octave").textContent = `${appState.scaleParams.octaveOffset} oct`;

    document.getElementById("val-vel-kick").textContent = String(appState.midi.velocities.kick);
    document.getElementById("val-vel-hat").textContent = String(appState.midi.velocities.hat);
    document.getElementById("val-vel-strings").textContent = String(appState.midi.velocities.strings);
    document.getElementById("val-vel-dots").textContent = String(appState.midi.velocities.dots);

    document.getElementById("slider-cols").value = String(appState.grid.cols);
    document.getElementById("slider-rows").value = String(appState.grid.rows);
    document.getElementById("slider-offv").value = String(appState.grid.offV);
    document.getElementById("slider-offh").value = String(appState.grid.offH);
    document.getElementById("slider-speed").value = String(appState.bpm);
    document.getElementById("slider-mute").value = String(appState.muteGap);
    document.getElementById("str-octave").value = String(appState.scaleParams.octaveOffset);
    document.getElementById("val-map-kick").textContent = String(appState.midi.noteMap.kick);
    document.getElementById("val-map-hat").textContent = String(appState.midi.noteMap.hat);
    document.getElementById("val-regrowth-num").textContent = String(appState.regrowthNum);
    document.getElementById("val-regrowth-den").textContent = String(appState.regrowthDen);
    document.getElementById("val-regrowth-display").textContent =
      appState.regrowthNum > 0 ? `${appState.regrowthNum} / ${appState.regrowthDen}` : "OFF";
    document.getElementById("val-mono-state").textContent = appState.midi.monophonic ? "ON" : "OFF";
    document.getElementById("btn-mono-toggle").textContent = appState.midi.monophonic ? "MONO ON" : "MONO OFF";
    const regrowthGrid = document.getElementById("val-regrowth-grid");
    regrowthGrid.textContent = appState.regrowthNum > 0 ? quantizedLabel(appState.regrowthNum, appState.regrowthDen) : "";
    regrowthGrid.classList.toggle("is-hidden", appState.regrowthNum <= 0);

    document.getElementById("val-note-dr").textContent = String(appState.scaleParams.directionMap[0] || 0);
    document.getElementById("val-note-dl").textContent = String(appState.scaleParams.directionMap[1] || 0);
    document.getElementById("val-note-ur").textContent = String(appState.scaleParams.directionMap[2] || 0);
    document.getElementById("val-note-ul").textContent = String(appState.scaleParams.directionMap[3] || 0);

    document.getElementById("val-ch-kick").textContent = String((appState.midi.channels.kick || 0) + 1);
    document.getElementById("val-ch-hat").textContent = String((appState.midi.channels.hat || 0) + 1);
    document.getElementById("val-ch-strings").textContent = String((appState.midi.channels.strings || 0) + 1);
    document.getElementById("val-ch-dots").textContent = String((appState.midi.channels.dots || 0) + 1);

    document.getElementById("vel-kick").value = String(appState.midi.velocities.kick);
    document.getElementById("vel-hat").value = String(appState.midi.velocities.hat);
    document.getElementById("vel-strings").value = String(appState.midi.velocities.strings);
    document.getElementById("vel-dots").value = String(appState.midi.velocities.dots);

    syncSelectOptions(
        document.getElementById("midi-port-select"),
        appState.midi.availableOutputs,
        appState.midi.selectedOutputId,
        "No MIDI outputs"
    );
    syncSelectOptions(
        document.getElementById("midi-clock-input-select"),
        appState.midi.availableInputs,
        appState.midi.clock.receiveInputId,
        "No MIDI inputs"
    );

    const sliderOffV = document.getElementById("slider-offv");
    const sliderOffH = document.getElementById("slider-offh");
    sliderOffV.max = String(Math.max(1, Math.floor(appState.grid.cols / 2) - 1));
    sliderOffH.max = String(Math.max(1, Math.floor(appState.grid.rows / 2) - 1));

    appState.emitters.forEach((emitter, index) => {
        document.getElementById(`val-emit-${index}-pos`).textContent = `${emitter.x}, ${emitter.y}`;
        document.getElementById(`val-emit-${index}-dir`).textContent = directionLabel(emitter);
        document.getElementById(`val-emit-${index}-vector`).textContent = directionLabel(emitter);
        document.getElementById(`val-emit-${index}-freq`).textContent = `${emitter.spawnNum}/${emitter.spawnDen}`;
        document.getElementById(`val-emit-${index}-grid`).textContent = quantizedLabel(emitter.spawnNum, emitter.spawnDen);
        document.getElementById(`val-emit-${index}-num`).textContent = String(emitter.spawnNum);
        document.getElementById(`val-emit-${index}-den`).textContent = String(emitter.spawnDen);
        document.getElementById(`emit-${index}-life`).value = String(lifeSliderValue(emitter.decayRate));
        document.getElementById(`val-emit-${index}-life`).textContent =
            emitter.decayRate > 0.1 ? "Short" : emitter.decayRate < 0.01 ? "Long" : "Med";

        [
            [`emit-${index}-dir-dr`, emitter.dx > 0 && emitter.dy > 0],
            [`emit-${index}-dir-dl`, emitter.dx < 0 && emitter.dy > 0],
            [`emit-${index}-dir-ur`, emitter.dx > 0 && emitter.dy < 0],
            [`emit-${index}-dir-ul`, emitter.dx < 0 && emitter.dy < 0]
        ].forEach(([id, active]) => {
            document.getElementById(id).classList.toggle("active", active);
        });
    });

    document.getElementById("btn-scale-min").classList.toggle("primary", appState.scaleParams.scaleType === "minor");
    document.getElementById("btn-scale-maj").classList.toggle("primary", appState.scaleParams.scaleType === "major");
    document.getElementById("btn-scale-pen").classList.toggle("primary", appState.scaleParams.scaleType === "pentatonic");

    const crossButton = document.getElementById("btn-cross-mode");
    setToggleState(crossButton, appState.permanentCrosses, "STATIC ON", "STATIC OFF");

    const sendButton = document.getElementById("btn-clock-send");
    setToggleState(sendButton, appState.midi.clock.sendEnabled, "ON", "OFF");

    const recvButton = document.getElementById("btn-clock-recv");
    setToggleState(recvButton, appState.midi.clock.receiveEnabled, "ON", "OFF");

    const regrowthButton = document.getElementById("btn-regrowth-toggle");
    setToggleState(regrowthButton, appState.regrowthNum > 0, "REGROWTH ON", "REGROWTH OFF");

    const playButton = document.getElementById("play-btn");
    if (appState.midi.clock.receiveEnabled && !appState.midi.clock.receiveInputId) {
        playButton.textContent = "SELECT CLOCK INPUT";
    } else if (appState.waitingForExternalClock) {
        playButton.textContent = "STOP WAITING";
    } else {
        playButton.textContent = appState.playing ? "STOP SEQUENCER" : "RUN SEQUENCER";
    }
    playButton.classList.toggle("is-playing", appState.playing);
    playButton.disabled = appState.midi.clock.receiveEnabled && !appState.midi.clock.receiveInputId;

    const bpmSlider = document.getElementById("slider-speed");
    bpmSlider.disabled = appState.midi.clock.receiveEnabled;
    bpmSlider.classList.toggle("is-disabled-visual", appState.midi.clock.receiveEnabled);

    const inputGroup = document.getElementById("clock-input-group");
    inputGroup.classList.toggle("is-hidden", !appState.midi.clock.receiveEnabled);
}

export function readIntInput(id, fallback) {
    return clampInput(document.getElementById(id).value, fallback);
}
