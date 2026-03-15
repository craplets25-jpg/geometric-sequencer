import './style.css';
import * as Tone from 'tone';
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
            <div class="label-row"><span>Spawn Signature</span> <span id="val-emit-freq">1/2</span></div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                <div class="dial-box">
                    <span style="font-size:9px; color:#565f89">NUM</span>
                    <div style="display:flex; gap:4px;">
                        <button id="emit-num-dec" style="flex:1">-</button>
                        <div id="val-emit-num" style="flex:1; text-align:center; font-size:11px; padding-top:3px;">1</div>
                        <button id="emit-num-inc" style="flex:1">+</button>
                    </div>
                </div>
                <div class="dial-box">
                    <span style="font-size:9px; color:#565f89">DEN</span>
                    <div style="display:flex; gap:4px;">
                        <button id="emit-den-dec" style="flex:1">-</button>
                        <div id="val-emit-den" style="flex:1; text-align:center; font-size:11px; padding-top:3px;">2</div>
                        <button id="emit-den-inc" style="flex:1">+</button>
                    </div>
                </div>
            </div>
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
            <div class="label-row"><span>Sine Attack</span> <span id="val-synth-attack">0.010s</span></div>
            <input type="range" id="synth-attack" min="0.001" max="0.25" step="0.001" value="0.01">
        </div>
        <div class="control-group">
            <div class="label-row"><span>Sine Decay</span> <span id="val-synth-decay">0.30s</span></div>
            <input type="range" id="synth-decay" min="0.02" max="2.5" step="0.01" value="0.30">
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
	          <div class="label-row"><span>Strings</span></div>
	          <input type="range" id="vol-strings" min="-40" max="0" value="-8">
	       </div>
           <div class="control-group">
              <div class="label-row"><span>Strings Resonance</span> <span id="val-str-res">0.98</span></div>
              <input type="range" id="str-res" min="0.1" max="0.99" step="0.01" value="0.98">
           </div>
           <div class="control-group">
              <div class="label-row"><span>Strings Dampening</span> <span id="val-str-damp">4000</span></div>
              <input type="range" id="str-damp" min="100" max="10000" step="100" value="4000">
           </div>
           <div class="control-group">
              <div class="label-row"><span>Strings Pluck</span> <span id="val-str-noise">1.0</span></div>
              <input type="range" id="str-noise" min="0.1" max="20" step="0.1" value="1.0">
           </div>
           <div class="control-group">
              <div class="label-row"><span>Strings Octave Offset</span> <span id="val-str-octave">0 oct</span></div>
              <input type="range" id="str-octave" min="-3" max="3" step="1" value="0">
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
         <span style="color:var(--accent-color)">Right Click</span>: Toggle Barrier (Strings)<br/>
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
          <span>Static Crosses</span>
          <button id="btn-cross-mode" style="min-width:120px; font-size:10px;">STATIC OFF</button>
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
let animFrameId: number;
function loop() {
    seq.draw();
    animFrameId = requestAnimationFrame(loop);
}
animFrameId = requestAnimationFrame(loop);

// Webpack/Vite Hot Module Replacement Cleanup
if ((import.meta as any).hot) {
    (import.meta as any).hot.dispose(() => {
        cancelAnimationFrame(animFrameId);
        seq.stop();
        Tone.getTransport().cancel();
    });
}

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
const valEmitNum = document.getElementById('val-emit-num')!;
const valEmitDen = document.getElementById('val-emit-den')!;
const valEmitLife = document.getElementById('val-emit-life')!;

const inputEmitLife = document.getElementById('emit-life') as HTMLInputElement;

const EMIT_SIG_MIN = 1;
const EMIT_SIG_MAX = 16;
const MIN_DECAY = 0.001;
const MAX_DECAY = 0.2;

function clamp(value: number, min: number, max: number) {
    return Math.max(min, Math.min(max, value));
}

function sliderToDecay(value: number) {
    const t = clamp((value - 1) / 99, 0, 1);
    return MAX_DECAY * Math.pow(MIN_DECAY / MAX_DECAY, t);
}

function decayToSlider(decay: number) {
    const clamped = clamp(decay, MIN_DECAY, MAX_DECAY);
    const t = Math.log(clamped / MAX_DECAY) / Math.log(MIN_DECAY / MAX_DECAY);
    return Math.round(1 + clamp(t, 0, 1) * 99);
}

function formatSpawnSignature(num: number, den: number) {
    const bars = num / den;
    const barText = bars === 1 ? 'bar' : 'bars';
    return `${num}/${den} (${bars.toFixed(2)} ${barText})`;
}

function formatLifeLabel(decay: number) {
    const ticks = Math.max(1, Math.round(0.95 / decay));
    if (ticks <= 16) return `Short (~${ticks}t)`;
    if (ticks >= 64) return `Long (~${ticks}t)`;
    return `Med (~${ticks}t)`;
}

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
    valEmitNum.textContent = e.spawnNum.toString();
    valEmitDen.textContent = e.spawnDen.toString();
    valEmitFreq.textContent = formatSpawnSignature(e.spawnNum, e.spawnDen);
    valEmitLife.textContent = formatLifeLabel(e.decayRate);
    inputEmitLife.value = decayToSlider(e.decayRate).toString();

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
function bumpEmitterSignature(numDelta: number, denDelta: number) {
    const e = seq.getEmitter(currentEmitterIdx);
    const spawnNum = clamp(e.spawnNum + numDelta, EMIT_SIG_MIN, EMIT_SIG_MAX);
    const spawnDen = clamp(e.spawnDen + denDelta, EMIT_SIG_MIN, EMIT_SIG_MAX);
    seq.updateEmitter(currentEmitterIdx, { spawnNum, spawnDen });
    updateEmitterUI();
}

document.getElementById('emit-num-inc')?.addEventListener('click', () => bumpEmitterSignature(1, 0));
document.getElementById('emit-num-dec')?.addEventListener('click', () => bumpEmitterSignature(-1, 0));
document.getElementById('emit-den-inc')?.addEventListener('click', () => bumpEmitterSignature(0, 1));
document.getElementById('emit-den-dec')?.addEventListener('click', () => bumpEmitterSignature(0, -1));

inputEmitLife.addEventListener('input', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value);
    const decay = sliderToDecay(v);
    valEmitLife.textContent = formatLifeLabel(decay);
    seq.updateEmitter(currentEmitterIdx, { decay });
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
const inputSynthAttack = document.getElementById('synth-attack') as HTMLInputElement;
const inputSynthDecay = document.getElementById('synth-decay') as HTMLInputElement;
const valSynthAttack = document.getElementById('val-synth-attack')!;
const valSynthDecay = document.getElementById('val-synth-decay')!;

function updateDotEnvUI() {
    valSynthAttack.textContent = `${parseFloat(inputSynthAttack.value).toFixed(3)}s`;
    valSynthDecay.textContent = `${parseFloat(inputSynthDecay.value).toFixed(2)}s`;
}

inputSynthAttack.addEventListener('input', (e) => {
    const v = parseFloat((e.target as HTMLInputElement).value);
    audio.setDotAttack(v);
    valSynthAttack.textContent = `${v.toFixed(3)}s`;
});

inputSynthDecay.addEventListener('input', (e) => {
    const v = parseFloat((e.target as HTMLInputElement).value);
    audio.setDotDecay(v);
    valSynthDecay.textContent = `${v.toFixed(2)}s`;
});

sliderMute.addEventListener('input', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value);
    document.getElementById('val-mute')!.textContent = v === 0 ? "OFF" : `Inset ${v}`;
    seq.setMuteGap(v);
});

document.getElementById('vol-synth')?.addEventListener('input', (e) =>
    audio.setVolume('synth', parseInt((e.target as HTMLInputElement).value)));
audio.setDotAttack(parseFloat(inputSynthAttack.value));
audio.setDotDecay(parseFloat(inputSynthDecay.value));
updateDotEnvUI();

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

document.getElementById('vol-strings')?.addEventListener('input', (e) =>
    audio.setVolume('strings', parseInt((e.target as HTMLInputElement).value)));

document.getElementById('vol-hat')?.addEventListener('input', (e) =>
    audio.setVolume('hat', parseInt((e.target as HTMLInputElement).value)));

const inputStrRes = document.getElementById('str-res') as HTMLInputElement;
const inputStrDamp = document.getElementById('str-damp') as HTMLInputElement;
const inputStrNoise = document.getElementById('str-noise') as HTMLInputElement;
const inputStrOctave = document.getElementById('str-octave') as HTMLInputElement;
const valStrRes = document.getElementById('val-str-res')!;
const valStrDamp = document.getElementById('val-str-damp')!;
const valStrNoise = document.getElementById('val-str-noise')!;
const valStrOctave = document.getElementById('val-str-octave')!;

function updateStringTimbreUI() {
    valStrRes.textContent = parseFloat(inputStrRes.value).toFixed(2);
    valStrDamp.textContent = inputStrDamp.value;
    valStrNoise.textContent = parseFloat(inputStrNoise.value).toFixed(1);
    valStrOctave.textContent = `${parseInt(inputStrOctave.value)} oct`;
}

inputStrRes.addEventListener('input', (e) => {
    const value = parseFloat((e.target as HTMLInputElement).value);
    audio.setStringResonance(value);
    valStrRes.textContent = value.toFixed(2);
});

inputStrDamp.addEventListener('input', (e) => {
    const value = parseInt((e.target as HTMLInputElement).value);
    audio.setStringDampening(value);
    valStrDamp.textContent = value.toString();
});

inputStrNoise.addEventListener('input', (e) => {
    const value = parseFloat((e.target as HTMLInputElement).value);
    audio.setStringAttackNoise(value);
    valStrNoise.textContent = value.toFixed(1);
});

inputStrOctave.addEventListener('input', (e) => {
    const value = parseInt((e.target as HTMLInputElement).value);
    audio.setStringOctaveOffset(value);
    valStrOctave.textContent = `${value} oct`;
});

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
const btnCrossMode = document.getElementById('btn-cross-mode') as HTMLButtonElement;

inputRegrowthNum.addEventListener('input', () => {
    seq.regrowthNum = parseInt(inputRegrowthNum.value);
    console.log(`UI: Regrowth Num ${seq.regrowthNum}`);
});
inputRegrowthDen.addEventListener('input', () => {
    seq.regrowthDen = parseInt(inputRegrowthDen.value);
    console.log(`UI: Regrowth Den ${seq.regrowthDen}`);
});
function updateCrossModeUI() {
    btnCrossMode.textContent = seq.permanentCrosses ? "STATIC ON" : "STATIC OFF";
    btnCrossMode.style.color = seq.permanentCrosses ? "#9ece6a" : "#a9b1d6";
}
btnCrossMode.addEventListener('click', () => {
    seq.permanentCrosses = !seq.permanentCrosses;
    updateCrossModeUI();
    sysOverlay.textContent = seq.permanentCrosses ? "CROSSES: STATIC" : "CROSSES: BREAKABLE";
    console.log(`UI: Perm Crosses ${seq.permanentCrosses}`);
});
updateCrossModeUI();


// 6. Canvas Interaction
canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const btn = e.button === 2 ? 'right' : 'left';
    seq.clickGrid(e.clientX, e.clientY, btn, e.shiftKey);
});
canvas.addEventListener('contextmenu', e => e.preventDefault());

// --- Manual Initialization Synchronization ---
// This ensures that all HTML sliders apply their state to the underlying classes
// rather than relying only on user interaction events.
function syncStateWithUI() {
    // Emitter Settings
    seq.updateEmitter(0, { decay: sliderToDecay(parseInt((document.getElementById('emit-life') as HTMLInputElement).value)) });
    seq.updateEmitter(1, { decay: sliderToDecay(parseInt((document.getElementById('emit-life') as HTMLInputElement).value)) });
    
    // Synth Settings
    audio.setDotAttack(parseFloat((document.getElementById('synth-attack') as HTMLInputElement).value));
    audio.setDotDecay(parseFloat((document.getElementById('synth-decay') as HTMLInputElement).value));
    seq.setMuteGap(parseInt((document.getElementById('slider-mute') as HTMLInputElement).value));
    
    // String Settings
    audio.setStringResonance(parseFloat(inputStrRes.value));
    audio.setStringDampening(parseInt(inputStrDamp.value));
    audio.setStringAttackNoise(parseFloat(inputStrNoise.value));
    audio.setStringOctaveOffset(parseInt(inputStrOctave.value));

    // Master Volumes
    audio.setVolume('kick', parseInt((document.getElementById('vol-kick') as HTMLInputElement).value));
    audio.setVolume('strings', parseInt((document.getElementById('vol-strings') as HTMLInputElement).value));
    audio.setVolume('hat', parseInt((document.getElementById('vol-hat') as HTMLInputElement).value));
    audio.setVolume('synth', parseInt((document.getElementById('vol-synth') as HTMLInputElement).value));

    // Master Tempo
    seq.setSpeed(parseInt((document.getElementById('slider-speed') as HTMLInputElement).value));
    updateStringTimbreUI();
}

// Call on startup
syncStateWithUI();
