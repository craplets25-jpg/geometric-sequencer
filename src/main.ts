import './style.css';
import { AudioEngine } from './audio';
import { Sequencer } from './sequencer';

// Setup DOM
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div class="sidebar">
    
    <!-- Power / Transport -->
    <div class="card p-0">
       <div class="power-switch">
          <div style="display:flex; align-items:center; gap:8px">
             <div id="led-power" class="led"></div>
             <span style="font-size:10px; font-weight:bold; color:#fff">POWER</span>
          </div>
          <button id="btn-power" class="switch-btn">I / O</button>
       </div>
       <div style="padding: 10px; display:flex; gap:10px;">
          <button id="play-btn" style="flex:1">Running</button>
       </div>
    </div>

    <!-- Grid Layout Controls -->
    <div class="card">
      <h2>Grid Layout</h2>
      <div class="control-group">
        <div class="label-row">
            <span>Width</span> <span id="val-cols">24</span>
        </div>
        <input type="range" id="slider-cols" min="8" max="32" value="24">
      </div>
      <div class="control-group">
        <div class="label-row">
            <span>Height</span> <span id="val-rows">16</span>
        </div>
        <input type="range" id="slider-rows" min="8" max="32" value="16">
      </div>
      
      <div style="height:1px; background:#24283b; margin:12px 0;"></div>
      
      <div class="control-group">
         <div class="label-row">
            <span>V-Line Pos</span> <span id="val-offv">4</span>
         </div>
         <input type="range" id="slider-offv" min="1" max="15" value="4">
      </div>
      <div class="control-group">
         <div class="label-row">
            <span>H-Line Pos</span> <span id="val-offh">2</span>
         </div>
         <input type="range" id="slider-offh" min="1" max="15" value="2">
      </div>
    </div>
    
    <!-- Emitter Control Unit -->
    <div class="card">
        <h2>Emitter Unit</h2>
        <div style="display:flex; gap:8px; margin-bottom:12px;">
            <button id="emit-sel-1" class="primary" style="flex:1; font-size:10px;">SLOT 1</button>
            <button id="emit-sel-2" style="flex:1; font-size:10px; background:#24283b;">SLOT 2</button>
        </div>
        
        <!-- Position Steppers -->
        <div class="control-group">
            <div class="label-row"><span>Position (X / Y)</span> <span id="val-emit-pos">2, 2</span></div>
            <div style="display:flex; gap:4px; margin-bottom:4px;">
                <button id="emit-x-dec" style="flex:1">-</button>
                <div style="flex:2; text-align:center; padding-top:4px; font-size:10px; color:#565f89">X AXIS</div>
                <button id="emit-x-inc" style="flex:1">+</button>
            </div>
             <div style="display:flex; gap:4px;">
                <button id="emit-y-dec" style="flex:1">-</button>
                <div style="flex:2; text-align:center; padding-top:4px; font-size:10px; color:#565f89">Y AXIS</div>
                <button id="emit-y-inc" style="flex:1">+</button>
            </div>
        </div>
        
        <div class="control-group">
             <div class="label-row"><span>Direction</span> <span id="val-emit-dir">↘</span></div>
             <div style="display:grid; grid-template-columns: 1fr 1fr; gap:4px;">
                <button id="dir-dr" class="dir-btn active" style="font-size:10px">↘</button>
                <button id="dir-dl" class="dir-btn" style="font-size:10px">↙</button>
                <button id="dir-ur" class="dir-btn" style="font-size:10px">↗</button>
                <button id="dir-ul" class="dir-btn" style="font-size:10px">↖</button>
             </div>
        </div>

        <div class="control-group">
            <div class="label-row"><span>Spawn Rate</span> <span id="val-emit-freq">Med</span></div>
            <!-- Range set dynamically by CLOCK_RATES -->
            <input type="range" id="emit-freq" min="0" max="10" value="5" style="direction:LTR">
        </div>
        
        <div class="control-group">
            <div class="label-row"><span>Lifetime</span> <span id="val-emit-life">Med</span></div>
            <input type="range" id="emit-life" min="1" max="100" value="50">
        </div>
    </div>

    <!-- Synth & Filter -->
    <div class="card">
        <h2>Synth Core</h2>
        <div class="control-group">
            <div class="label-row"><span>Sine Quadrants (4x)</span></div>
            <input type="range" id="vol-synth" min="-40" max="0" value="-10">
        </div>
        <div class="control-group">
            <div class="label-row">
                <span>Mute Mask</span> <span id="val-mute">OFF</span>
            </div>
            <!-- 0 = Off, 2-8 = Gap -->
            <input type="range" id="slider-mute" min="0" max="8" value="0">
        </div>
        
        <div style="height:1px; background:#24283b; margin:12px 0;"></div>
        
        <div class="control-group">
            <div class="label-row"><span>Scale</span> <span id="val-scale">Minor</span></div>
            <div style="display:flex; gap:4px">
                <button id="btn-scale-min" style="flex:1; font-size:10px;">Min</button>
                <button id="btn-scale-maj" style="flex:1; font-size:10px;">Maj</button>
                <button id="btn-scale-pen" style="flex:1; font-size:10px;">Pen</button>
            </div>
        </div>

        <div class="control-group">
             <div class="label-row"><span>Direction Map</span></div>
             <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
                 <div class="dial-box">
                    <span style="font-size:9px; color:#565f89">↘ DR</span>
                    <input type="number" id="note-dr" value="0" min="0" max="7" style="width:100%; background:#101014; border:1px solid #24283b; color:#fff; font-family:inherit;">
                 </div>
                 <div class="dial-box">
                    <span style="font-size:9px; color:#565f89">↙ DL</span>
                    <input type="number" id="note-dl" value="2" min="0" max="7" style="width:100%; background:#101014; border:1px solid #24283b; color:#fff; font-family:inherit;">
                 </div>
                 <div class="dial-box">
                    <span style="font-size:9px; color:#565f89">↗ UR</span>
                    <input type="number" id="note-ur" value="4" min="0" max="7" style="width:100%; background:#101014; border:1px solid #24283b; color:#fff; font-family:inherit;">
                 </div>
                 <div class="dial-box">
                    <span style="font-size:9px; color:#565f89">↖ UL</span>
                    <input type="number" id="note-ul" value="6" min="0" max="7" style="width:100%; background:#101014; border:1px solid #24283b; color:#fff; font-family:inherit;">
                 </div>
             </div>
        </div>
    </div>

    <!-- Mixer -->
    <div class="card">
       <h2>Mixer</h2>
       <div class="control-group">
          <div class="label-row"><span>Kick</span></div>
          <input type="range" id="vol-kick" min="-40" max="0" value="-6">
       </div>
       <div class="control-group">
          <div class="label-row"><span>Snare</span></div>
          <input type="range" id="vol-snare" min="-40" max="0" value="-8">
       </div>
       <div class="control-group">
          <div class="label-row"><span>Hat</span></div>
          <input type="range" id="vol-hat" min="-40" max="0" value="-12">
       </div>
        <div class="control-group">
          <div class="label-row"><span>Speed (BPM)</span> <span id="val-speed">120 BPM</span></div>
          <input type="range" id="slider-speed" min="60" max="240" value="120" style="direction: LTR">
       </div>
    </div>
    
    <!-- Tools -->
    <div class="card" style="border:none; background:transparent; padding:0; box-shadow:none;">
       <div style="display:flex; gap:10px;">
         <button id="btn-clear" style="flex:1">Reset All</button>
         <button id="btn-fill" style="flex:1">Fill Dots</button>
       </div>
       <div class="legend" style="margin-top: 16px; opacity: 0.6; font-size:10px;">
         <span style="color:var(--accent-color)">Right Click</span>: Toggle Barrier (Snare)<br/>
         <span style="color:#fff">Left Click</span>: Toggle Dot (Hat)<br/>
       </div>
      </div>
       <div class="control-group" style="margin-top:10px; border-top:1px solid #2a2e45; padding-top:10px;">
          <div class="label-row"><span>Regrowth (Bars)</span></div>
          <div style="display:flex; gap:5px; align-items:center;">
             <input type="number" id="regrowth-num" min="0" max="16" value="0" style="flex:1; background:#1a1b26; border:1px solid #414868; color:#fff; text-align:center;">
             <span>/</span>
             <input type="number" id="regrowth-den" min="1" max="16" value="4" style="flex:1; background:#1a1b26; border:1px solid #414868; color:#fff; text-align:center;">
          </div>
       </div>
       <div class="control-group" style="flex-direction:row; justify-content:space-between; align-items:center;">
          <span>Perm. Crosses</span>
          <input type="checkbox" id="check-perm-cross">
       </div>
    </div>
  </div>

  <!-- The "Screen" -->
  <div class="canvas-wrapper">
    <canvas id="main-canvas" width="960" height="640"></canvas>
    <div class="overlay">SYSTEM: READY</div>
  </div>
`;

// Initialize App
const canvas = document.getElementById('main-canvas') as HTMLCanvasElement;
const audio = new AudioEngine();
const seq = new Sequencer(canvas, audio);
const sysOverlay = document.querySelector('.overlay')!;

// Loop
// NEW: Visuals Loop Only (Logic is in Tone.Transport)
function loop() {
    seq.draw();
    requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// --- Event Listeners ---

// 1. Power Switch
const btnPower = document.getElementById('btn-power')!;
const ledPower = document.getElementById('led-power')!;
let isPowered = false;

btnPower.addEventListener('click', async () => {
    if (!isPowered) {
        await audio.init();
        isPowered = true;
        ledPower.classList.add('on');
        sysOverlay.textContent = "AUDIO ENGINE: ONLINE";
    } else {
        // Ideally we would suspend context, but for now just visual
        // Tone.context.suspend(); 
        isPowered = false;
        ledPower.classList.remove('on');
        sysOverlay.textContent = "AUDIO ENGINE: OFFLINE";
        if (seq.isPlaying) seq.togglePlay(); // Stop Transport
        updatePlayBtn();
    }
});

// 2. Transport
const btnPlay = document.getElementById('play-btn')!;
function updatePlayBtn() {
    btnPlay.textContent = seq.isPlaying ? "STOP SEQUENCER" : "RUN SEQUENCER";
    btnPlay.style.color = seq.isPlaying ? "#f7768e" : "#a9b1d6";
}
btnPlay.addEventListener('click', () => {
    if (!isPowered) {
        sysOverlay.textContent = "ERROR: POWER REQUIRED";
        return;
    }
    seq.togglePlay(); // Calls Transport.start()
    updatePlayBtn();
    sysOverlay.textContent = seq.isPlaying ? "STATUS: RUNNING" : "STATUS: PAUSED";
});

// 3. Grid Controls
const inputCols = document.getElementById('slider-cols') as HTMLInputElement;
const inputRows = document.getElementById('slider-rows') as HTMLInputElement;
const valCols = document.getElementById('val-cols')!;
const valRows = document.getElementById('val-rows')!;

function handleResize() {
    const c = parseInt(inputCols.value);
    const r = parseInt(inputRows.value);
    valCols.textContent = c.toString();
    valRows.textContent = r.toString();
    seq.resize(c, r);
}

inputCols.addEventListener('input', handleResize);
inputRows.addEventListener('input', handleResize);

const inputOffV = document.getElementById('slider-offv') as HTMLInputElement;
const inputOffH = document.getElementById('slider-offh') as HTMLInputElement;
const valOffV = document.getElementById('val-offv')!;
const valOffH = document.getElementById('val-offh')!;

function handleOffsets() {
    const v = parseInt(inputOffV.value);
    const h = parseInt(inputOffH.value);
    valOffV.textContent = v.toString();
    valOffH.textContent = h.toString();
    seq.setOffsets(v, h);
}

inputOffV.addEventListener('input', handleOffsets);
inputOffH.addEventListener('input', handleOffsets);

// --- Emitter Controls ---
let currentEmitterIdx = 0;
const btnEmit1 = document.getElementById('emit-sel-1')!;
const btnEmit2 = document.getElementById('emit-sel-2')!;
const valEmitPos = document.getElementById('val-emit-pos')!;
const valEmitFreq = document.getElementById('val-emit-freq')!;
const valEmitLife = document.getElementById('val-emit-life')!;

const inputEmitFreq = document.getElementById('emit-freq') as HTMLInputElement;
const inputEmitLife = document.getElementById('emit-life') as HTMLInputElement;

// NEW: Clock Divider Rates (Ticks @ 16n)
// 1=16th, 2=8th, 4=4th, 16=1Bar
const CLOCK_RATES = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64];
const CLOCK_LABELS: { [key: number]: string } = {
    1: '16th', 2: '8th', 3: '16th.', 4: '4th',
    6: '4th.', 8: 'Half', 12: 'Half.', 16: '1 Bar',
    24: '1.5 Bars', 32: '2 Bars', 48: '3 Bars', 64: '4 Bars'
};
// Set Slider Range Dynamically
inputEmitFreq.max = (CLOCK_RATES.length - 1).toString();

// Direction Buttons
const dirs = ['dr', 'dl', 'ur', 'ul'];
const dirBtns = dirs.map(d => document.getElementById('dir-' + d)!);

function updateEmitterUI() {
    const e = seq.getEmitter(currentEmitterIdx);
    if (!e) return;

    // Select Button Active State
    if (currentEmitterIdx === 0) {
        btnEmit1.classList.add('primary'); btnEmit1.style.background = '#7dcfff'; btnEmit1.style.color = '#1a1b26';
        btnEmit2.classList.remove('primary'); btnEmit2.style.background = '#24283b'; btnEmit2.style.color = '#fff';
    } else {
        btnEmit2.classList.add('primary'); btnEmit2.style.background = '#bb9af7'; btnEmit2.style.color = '#1a1b26';
        btnEmit1.classList.remove('primary'); btnEmit1.style.background = '#24283b'; btnEmit1.style.color = '#fff';
    }

    // Values
    valEmitPos.textContent = `${e.x}, ${e.y}`;

    // Safe Label Lookup
    let label = CLOCK_LABELS[e.freq];
    if (!label) label = `${e.freq} ticks`;
    valEmitFreq.textContent = label;

    valEmitLife.textContent = (e.decayRate < 0.01) ? "Long" : (e.decayRate > 0.03) ? "Short" : "Med";

    // Sync Inputs: Reverse Map frequency to slider index
    let closestIdx = 0;
    let minDiff = 999;
    CLOCK_RATES.forEach((r, i) => {
        const diff = Math.abs(r - e.freq);
        if (diff < minDiff) { minDiff = diff; closestIdx = i; }
    });
    inputEmitFreq.value = closestIdx.toString();

    // Life
    const lifeSlider = Math.floor(1 + ((0.2 - e.decayRate) / 0.199) * 99);
    inputEmitLife.value = lifeSlider.toString();

    // Direction
    dirBtns.forEach(b => b.classList.remove('active'));
    let dIdx = 0; // DR
    if (e.dx < 0 && e.dy > 0) dIdx = 1; // DL
    else if (e.dx > 0 && e.dy < 0) dIdx = 2; // UR
    else if (e.dx < 0 && e.dy < 0) dIdx = 3; // UL

    const activeBtn = document.getElementById(`dir-${dirs[dIdx]}`);
    if (activeBtn) activeBtn.classList.add('active'); // CSS for active needed
    if (activeBtn) activeBtn.style.color = currentEmitterIdx === 0 ? '#7dcfff' : '#bb9af7';
}

btnEmit1.addEventListener('click', () => { currentEmitterIdx = 0; updateEmitterUI(); });
btnEmit2.addEventListener('click', () => { currentEmitterIdx = 1; updateEmitterUI(); });

// Position Steppers
document.getElementById('emit-x-inc')?.addEventListener('click', () => {
    const e = seq.getEmitter(currentEmitterIdx);
    seq.updateEmitter(currentEmitterIdx, { x: e.x + 1 });
    updateEmitterUI();
});
document.getElementById('emit-x-dec')?.addEventListener('click', () => {
    const e = seq.getEmitter(currentEmitterIdx);
    seq.updateEmitter(currentEmitterIdx, { x: e.x - 1 });
    updateEmitterUI();
});
document.getElementById('emit-y-inc')?.addEventListener('click', () => {
    const e = seq.getEmitter(currentEmitterIdx);
    seq.updateEmitter(currentEmitterIdx, { y: e.y + 1 });
    updateEmitterUI();
});
document.getElementById('emit-y-dec')?.addEventListener('click', () => {
    const e = seq.getEmitter(currentEmitterIdx);
    seq.updateEmitter(currentEmitterIdx, { y: e.y - 1 });
    updateEmitterUI();
});

// Param Inputs
inputEmitFreq.addEventListener('input', (e) => {
    const idx = parseInt((e.target as HTMLInputElement).value);
    // Map index to Rate
    const interval = CLOCK_RATES[idx];

    // Direct UI Update (No Fighting)
    let label = CLOCK_LABELS[interval];
    if (!label) label = `${interval} ticks`;
    valEmitFreq.textContent = label;

    console.log('UI: Freq Input', idx, 'Interval', interval);
    seq.updateEmitter(currentEmitterIdx, { freq: interval });
});

inputEmitLife.addEventListener('input', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value);

    const decay = 0.2 - ((v - 1) / 99) * 0.199;

    // Direct UI Update (No Fighting)
    valEmitLife.textContent = (decay < 0.01) ? "Long" : (decay > 0.03) ? "Short" : "Med";

    console.log('UI: Life Input', v, 'Decay', decay);
    seq.updateEmitter(currentEmitterIdx, { decay: decay });
});

// Directions
dirBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
        // idx 0=DR(1,1), 1=DL(-1,1), 2=UR(1,-1), 3=UL(-1,-1)
        let dx = 1, dy = 1;
        if (idx === 1) { dx = -1; dy = 1; }
        if (idx === 2) { dx = 1; dy = -1; }
        if (idx === 3) { dx = -1; dy = -1; }
        seq.updateEmitter(currentEmitterIdx, { dx, dy });
        updateEmitterUI();
    });
});
// Init UI
updateEmitterUI();


// --- Synth Controls ---
const sliderMute = document.getElementById('slider-mute') as HTMLInputElement;
sliderMute.addEventListener('input', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value);
    document.getElementById('val-mute')!.textContent = v === 0 ? "OFF" : `Inset ${v}`;
    seq.setMuteGap(v);
});

document.getElementById('vol-synth')?.addEventListener('input', (e) =>
    audio.setVolume('synth', parseInt((e.target as HTMLInputElement).value)));

// Scale Buttons
const updateScale = (type: string) => {
    audio.updateScaleParam("C3", type);
    document.getElementById('val-scale')!.textContent = type.charAt(0).toUpperCase() + type.slice(1);
}
document.getElementById('btn-scale-min')?.addEventListener('click', () => updateScale('minor'));
document.getElementById('btn-scale-maj')?.addEventListener('click', () => updateScale('major'));
document.getElementById('btn-scale-pen')?.addEventListener('click', () => updateScale('pentatonic'));

// Direction Mapping
const mapInputs = ['note-dr', 'note-dl', 'note-ur', 'note-ul'];
mapInputs.forEach((id, idx) => {
    document.getElementById(id)?.addEventListener('input', (e) => {
        const val = parseInt((e.target as HTMLInputElement).value);
        audio.setDirectionNote(idx, val);
    });
});


// 4. Mixer & Speed
document.getElementById('slider-speed')?.addEventListener('input', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value);
    document.getElementById('val-speed')!.textContent = v + ' BPM';
    seq.setSpeed(v); // Update BPM
});

document.getElementById('vol-kick')?.addEventListener('input', (e) =>
    audio.setVolume('kick', parseInt((e.target as HTMLInputElement).value)));

document.getElementById('vol-snare')?.addEventListener('input', (e) =>
    audio.setVolume('snare', parseInt((e.target as HTMLInputElement).value)));

document.getElementById('vol-hat')?.addEventListener('input', (e) =>
    audio.setVolume('hat', parseInt((e.target as HTMLInputElement).value)));

// 5. Tools
// UPDATED: Calls resetSystem()
document.getElementById('btn-clear')?.addEventListener('click', () => {
    seq.resetSystem(); // Kill travelers + Grid
    sysOverlay.textContent = "SYSTEM RESET";
});

document.getElementById('btn-fill')?.addEventListener('click', () => {
    seq.fillGrid();
    sysOverlay.textContent = "GRID FILLED";
});

// --- New Features: Regrowth & Permanence ---
const inputRegrowthNum = document.getElementById('regrowth-num') as HTMLInputElement;
const inputRegrowthDen = document.getElementById('regrowth-den') as HTMLInputElement;
const checkPermCross = document.getElementById('check-perm-cross') as HTMLInputElement;

inputRegrowthNum.addEventListener('input', () => {
    seq.regrowthNum = parseInt(inputRegrowthNum.value);
    console.log(`UI: Regrowth Num ${seq.regrowthNum}`);
});
inputRegrowthDen.addEventListener('input', () => {
    seq.regrowthDen = parseInt(inputRegrowthDen.value);
    console.log(`UI: Regrowth Den ${seq.regrowthDen}`);
});
checkPermCross.addEventListener('change', () => {
    seq.permanentCrosses = checkPermCross.checked;
    console.log(`UI: Perm Crosses ${seq.permanentCrosses}`);
});


// 6. Canvas Interaction
canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const btn = e.button === 2 ? 'right' : 'left';
    seq.clickGrid(e.clientX, e.clientY, btn, e.shiftKey);
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
