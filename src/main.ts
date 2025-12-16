import './style.css';
import { AudioEngine } from './audio';
import { Sequencer } from './sequencer';

// Setup DOM
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div class="sidebar">
    <div class="card">
      <h2>Geometric Audio</h2>
      <button id="audio-start" class="primary">Start Audio Engine</button>
      <div class="legend" style="margin-top: 10px;">
        <span style="color:red">●</span> Kick (Walls)<br/>
        <span style="color:orange">✕</span> Snare (Cross)<br/>
        <span style="color:white">●</span> Hat (Dot)
      </div>
    </div>

    <div class="card">
      <h2>Transport</h2>
      <button id="play-btn">Play / Pause</button>
      
      <div class="control-group" style="margin-top: 20px;">
        <div class="label-row">
            <span>Speed</span> <span id="val-speed" class="value">120ms</span>
        </div>
        <input type="range" id="slider-speed" min="50" max="300" value="120" style="direction: RTL">
      </div>
    </div>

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
          <div class="label-row"><span>Hats</span></div>
          <input type="range" id="vol-hat" min="-40" max="0" value="-12">
       </div>
       <div class="control-group">
          <div class="label-row"><span>Reverb</span></div>
          <input type="range" id="vol-reverb" min="0" max="100" value="20">
       </div>
    </div>
    
    <div class="card">
       <h2>Tools</h2>
       <div class="btn-row">
         <button id="btn-clear" class="danger">Clear</button>
         <button id="btn-fill">Fill</button>
       </div>
       <div class="legend" style="margin-top: 10px;">
         <span class="key">Left Click</span>: Dot<br/>
         <span class="key">Right Click</span>: Cross<br/>
         <span class="key">Shift + Click</span>: Move Ball
       </div>
    </div>
  </div>

  <div class="canvas-wrapper">
    <canvas id="main-canvas" width="960" height="640"></canvas>
    <div class="overlay">Tokyo Night Sequencer v2.0</div>
  </div>
`;

// Initialize App
const canvas = document.getElementById('main-canvas') as HTMLCanvasElement;
const audio = new AudioEngine();
const seq = new Sequencer(canvas, audio);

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

// Event Listeners
const btnStart = document.getElementById('audio-start') as HTMLButtonElement;
const btnPlay = document.getElementById('play-btn') as HTMLButtonElement;

btnStart.addEventListener('click', async () => {
    await audio.init();
    btnStart.textContent = "Audio Active";
    btnStart.classList.add('active');
    btnStart.classList.remove('primary');
});

btnPlay.addEventListener('click', () => {
    seq.isPlaying = !seq.isPlaying;
    btnPlay.textContent = seq.isPlaying ? "STOP" : "PLAY";
    btnPlay.classList.toggle('active');
});

// Knobs
document.getElementById('slider-speed')?.addEventListener('input', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value);
    document.getElementById('val-speed')!.textContent = v + 'ms';
    seq.setSpeed(v);
});

// Mixer
document.getElementById('vol-kick')?.addEventListener('input', (e) =>
    audio.setVolume('kick', parseInt((e.target as HTMLInputElement).value)));

document.getElementById('vol-snare')?.addEventListener('input', (e) =>
    audio.setVolume('snare', parseInt((e.target as HTMLInputElement).value)));

document.getElementById('vol-hat')?.addEventListener('input', (e) =>
    audio.setVolume('hat', parseInt((e.target as HTMLInputElement).value)));

document.getElementById('vol-reverb')?.addEventListener('input', (e) =>
    audio.setReverb(parseInt((e.target as HTMLInputElement).value) / 100));

// Tools
document.getElementById('btn-clear')?.addEventListener('click', () => seq.clearGrid());
document.getElementById('btn-fill')?.addEventListener('click', () => seq.fillGrid());

// Canvas Inputs
canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const btn = e.button === 2 ? 'right' : 'left';
    seq.clickGrid(e.clientX, e.clientY, btn, e.shiftKey);
});

canvas.addEventListener('contextmenu', e => e.preventDefault());
