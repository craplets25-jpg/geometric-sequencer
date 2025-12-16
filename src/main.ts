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
      <div class="control-group">
         <div class="label-row">
            <span>Snare Density</span> <span id="val-spacing">4</span>
         </div>
         <input type="range" id="slider-spacing" min="2" max="10" value="4">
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
          <div class="label-row"><span>Speed</span> <span id="val-speed">120ms</span></div>
          <input type="range" id="slider-speed" min="50" max="300" value="120" style="direction: RTL">
       </div>
    </div>
    
    <!-- Tools -->
    <div class="card" style="border:none; background:transparent; padding:0; box-shadow:none;">
       <div style="display:flex; gap:10px;">
         <button id="btn-clear" class="danger" style="flex:1">Clear</button>
         <button id="btn-fill" style="flex:1">Fill Dots</button>
       </div>
       <div class="legend" style="margin-top: 16px; opacity: 0.6; font-size:10px;">
         <span style="color:var(--accent-color)">Right Click</span>: Toggle Barrier (Snare)<br/>
         <span style="color:#fff">Left Click</span>: Toggle Dot (Hat)<br/>
         <span style="color:#f7768e">Shift+Click</span>: Teleport Ball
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
let lastTime = 0;
function loop(time: number) {
    const dt = time - lastTime;
    lastTime = time;

    seq.update(dt);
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
        seq.isPlaying = false; // Auto stop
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
    seq.isPlaying = !seq.isPlaying;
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

const inputSpacing = document.getElementById('slider-spacing') as HTMLInputElement;
const valSpacing = document.getElementById('val-spacing')!;
inputSpacing.addEventListener('input', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value);
    valSpacing.textContent = v.toString();
    seq.setCrossSpacing(v);
});


// 4. Mixer & Speed
document.getElementById('slider-speed')?.addEventListener('input', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value);
    document.getElementById('val-speed')!.textContent = v + 'ms';
    seq.setSpeed(v);
});

document.getElementById('vol-kick')?.addEventListener('input', (e) =>
    audio.setVolume('kick', parseInt((e.target as HTMLInputElement).value)));

document.getElementById('vol-snare')?.addEventListener('input', (e) =>
    audio.setVolume('snare', parseInt((e.target as HTMLInputElement).value)));

document.getElementById('vol-hat')?.addEventListener('input', (e) =>
    audio.setVolume('hat', parseInt((e.target as HTMLInputElement).value)));

// 5. Tools
document.getElementById('btn-clear')?.addEventListener('click', () => {
    seq.clearGrid();
    sysOverlay.textContent = "GRID CLEARED";
});
document.getElementById('btn-fill')?.addEventListener('click', () => {
    seq.fillGrid();
    sysOverlay.textContent = "GRID FILLED";
});

// 6. Canvas Interaction
canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const btn = e.button === 2 ? 'right' : 'left';
    seq.clickGrid(e.clientX, e.clientY, btn, e.shiftKey);
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
