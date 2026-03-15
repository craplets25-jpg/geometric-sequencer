import './style.css';

// Setup DOM
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div class="sidebar">
    
    <!-- Power / Transport -->
    <div class="card p-0">
       <div class="power-switch">
          <div style="display:flex; align-items:center; gap:8px">
             <div id="led-power" class="led"></div>
             <span style="font-size:10px; font-weight:bold; color:#fff">MIDI</span>
          </div>
          <button id="btn-power" class="switch-btn">I / O</button>
       </div>
       <div style="padding: 10px; display:flex; gap:10px;">
          <button id="play-btn" style="flex:1">Running</button>
       </div>
    </div>

    <!-- MIDI Output -->
    <div class="card">
      <h2>MIDI Output</h2>
      <div class="control-group">
        <div class="label-row"><span>Port</span> <span id="val-midi-port">—</span></div>
        <select id="midi-port-select" style="width:100%; background:#101014; border:1px solid #24283b; color:#fff; font-family:inherit; padding:4px; border-radius:2px;">
          <option value="">No MIDI outputs</option>
        </select>
      </div>
      <div class="control-group">
        <div class="label-row"><span>Note Duration</span> <span id="val-duration">100ms</span></div>
        <input type="range" id="slider-duration" min="10" max="500" value="100">
      </div>
    </div>

    <!-- Channel Routing -->
    <div class="card">
      <h2>Channel Routing</h2>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
        <div class="dial-box">
          <span style="font-size:9px; color:#565f89">KICK</span>
          <input type="number" id="ch-kick" value="10" min="1" max="16" style="width:100%; background:#101014; border:1px solid #24283b; color:#fff; font-family:inherit;">
        </div>
        <div class="dial-box">
          <span style="font-size:9px; color:#565f89">HAT</span>
          <input type="number" id="ch-hat" value="10" min="1" max="16" style="width:100%; background:#101014; border:1px solid #24283b; color:#fff; font-family:inherit;">
        </div>
        <div class="dial-box">
          <span style="font-size:9px; color:#565f89">STRINGS</span>
          <input type="number" id="ch-strings" value="1" min="1" max="16" style="width:100%; background:#101014; border:1px solid #24283b; color:#fff; font-family:inherit;">
        </div>
        <div class="dial-box">
          <span style="font-size:9px; color:#565f89">DOTS</span>
          <input type="number" id="ch-dots" value="2" min="1" max="16" style="width:100%; background:#101014; border:1px solid #24283b; color:#fff; font-family:inherit;">
        </div>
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

    <!-- Music Theory -->
    <div class="card">
        <h2>Scale & Mapping</h2>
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

        <div class="control-group">
            <div class="label-row"><span>Octave Offset</span> <span id="val-str-octave">0 oct</span></div>
            <input type="range" id="str-octave" min="-3" max="3" step="1" value="0">
        </div>
    </div>

    <!-- Velocity Mixer -->
    <div class="card">
       <h2>Velocity</h2>
       <div class="control-group">
          <div class="label-row"><span>Kick</span> <span id="val-vel-kick">100</span></div>
          <input type="range" id="vel-kick" min="0" max="127" value="100">
       </div>
       <div class="control-group">
          <div class="label-row"><span>Strings</span> <span id="val-vel-strings">90</span></div>
          <input type="range" id="vel-strings" min="0" max="127" value="90">
       </div>
       <div class="control-group">
          <div class="label-row"><span>Hat</span> <span id="val-vel-hat">70</span></div>
          <input type="range" id="vel-hat" min="0" max="127" value="70">
       </div>
       <div class="control-group">
          <div class="label-row"><span>Dots</span> <span id="val-vel-dots">90</span></div>
          <input type="range" id="vel-dots" min="0" max="127" value="90">
       </div>
       <div class="control-group">
          <div class="label-row"><span>Mute Mask</span> <span id="val-mute">OFF</span></div>
          <input type="range" id="slider-mute" min="0" max="8" value="0">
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
         <span style="color:var(--accent-color)">Right Click</span>: Toggle Barrier (Strings)<br/>
         <span style="color:#fff">Left Click</span>: Toggle Dot<br/>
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
    <div class="overlay">MIDI: OFFLINE</div>
  </div>
`;

// =========================================================================
// Initialize App (Magenta Hub MVC Pattern)
// =========================================================================

import { hub } from './hub';
import { physicsEngine } from './engine/physics';
import { ControlPanel } from './views/control-panel';
import { CanvasGrid } from './views/canvas-grid';
import { MidiOutputView } from './views/midi-output-view';

// Initialize the grid state mathematically first using our Physics Engine
physicsEngine.initPattern();
physicsEngine.fillGridDots();
hub.setDeep('activeCollisions', []);

// Add our isolated Views to the central event Hub
hub.addView(new ControlPanel(document.body));
hub.addView(new CanvasGrid(document.getElementById('main-canvas') as HTMLCanvasElement));
hub.addView(new MidiOutputView());
hub.addView(physicsEngine);

(window as any).app = hub;

import animitter from 'animitter';

// ... (existing initializations)

// Setup the Hub Animation Loop (Magenta Architecture)
const loop = animitter()
    .on('start', () => hub.onStart())
    .on('update', () => hub.render())
    .on('stop', () => hub.onStop());

loop.start();

// HMR Cleanup
if ((import.meta as any).hot) {
    (import.meta as any).hot.dispose(() => {
        hub.state.playing = false; 
        physicsEngine.remove(); 
        loop.stop();
    });
}


