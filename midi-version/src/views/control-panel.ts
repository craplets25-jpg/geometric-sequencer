import { View } from './base-view';
import { hub, GlobalState } from '../hub';
import * as Tone from 'tone';

export class ControlPanel extends View {
    private currentEmitterIdx = 0;

    constructor(domElement: string | HTMLElement) {
        super(domElement);
        this.bindEvents();
    }

    private bindEvents() {
        // Power Switch (MIDI / Audio Init)
        document.getElementById('btn-power')?.addEventListener('click', () => {
            // In Magenta, often power just enables the context
            Tone.start();
            console.log('Audio Context Started');
        });

        // Transport
        document.getElementById('play-btn')?.addEventListener('click', () => {
            hub.set({ playing: !hub.state.playing });
        });
        
        // Speed (BPM)
        const sliderSpeed = document.getElementById('slider-speed') as HTMLInputElement;
        sliderSpeed?.addEventListener('input', (e) => {
            const v = parseInt((e.target as HTMLInputElement).value);
            document.getElementById('val-speed')!.textContent = v + ' BPM';
            hub.setDeep('bpm', v);
        });

        // Emitter Selectors
        document.getElementById('emit-sel-1')?.addEventListener('click', () => { 
            this.currentEmitterIdx = 0; 
            this.updateEmitterUI(); 
        });
        document.getElementById('emit-sel-2')?.addEventListener('click', () => { 
            this.currentEmitterIdx = 1; 
            this.updateEmitterUI(); 
        });

        // Emitter Modifiers
        const updateEmitterPath = (prop: string, delta: number | ((val: number) => number)) => {
            const emitters = [ ...hub.state.emitters ];
            const curr = emitters[this.currentEmitterIdx] as any;
            curr[prop] = typeof delta === 'function' ? delta(curr[prop]) : curr[prop] + delta;
            hub.setDeep(`emitters`, emitters);
        };

        document.getElementById('emit-x-inc')?.addEventListener('click', () => updateEmitterPath('x', 1));
        document.getElementById('emit-x-dec')?.addEventListener('click', () => updateEmitterPath('x', -1));
        document.getElementById('emit-y-inc')?.addEventListener('click', () => updateEmitterPath('y', 1));
        document.getElementById('emit-y-dec')?.addEventListener('click', () => updateEmitterPath('y', -1));

        document.getElementById('emit-num-inc')?.addEventListener('click', () => updateEmitterPath('spawnNum', (v) => Math.min(16, v + 1)));
        document.getElementById('emit-num-dec')?.addEventListener('click', () => updateEmitterPath('spawnNum', (v) => Math.max(1, v - 1)));
        document.getElementById('emit-den-inc')?.addEventListener('click', () => updateEmitterPath('spawnDen', (v) => Math.min(16, v + 1)));
        document.getElementById('emit-den-dec')?.addEventListener('click', () => updateEmitterPath('spawnDen', (v) => Math.max(1, v - 1)));

        // Decay Rate (Emit Life)
        const MIN_DECAY = 0.001; const MAX_DECAY = 0.2;
        const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
        const sliderToDecay = (value: number) => { const t = clamp((value - 1) / 99, 0, 1); return MAX_DECAY * Math.pow(MIN_DECAY / MAX_DECAY, t); };
        const inputEmitLife = document.getElementById('emit-life') as HTMLInputElement;
        inputEmitLife?.addEventListener('input', (e) => {
            const decay = sliderToDecay(parseInt((e.target as HTMLInputElement).value));
            updateEmitterPath('decayRate', () => decay);
        });

        // Grid modifications
        const inputCols = document.getElementById('slider-cols') as HTMLInputElement;
        const inputRows = document.getElementById('slider-rows') as HTMLInputElement;
        const handleResize = () => {
            hub.setDeep('grid.cols', parseInt(inputCols.value));
            hub.setDeep('grid.rows', parseInt(inputRows.value));
        };
        inputCols?.addEventListener('input', handleResize);
        inputRows?.addEventListener('input', handleResize);

        const inputOffV = document.getElementById('slider-offv') as HTMLInputElement;
        const inputOffH = document.getElementById('slider-offh') as HTMLInputElement;
        const handleOffsets = () => {
            hub.setDeep('grid.offV', parseInt(inputOffV.value));
            hub.setDeep('grid.offH', parseInt(inputOffH.value));
        };
        inputOffV?.addEventListener('input', handleOffsets);
        inputOffH?.addEventListener('input', handleOffsets);

        // MIDI Inputs
        const portSelect = document.getElementById('midi-port-select') as HTMLSelectElement;
        portSelect?.addEventListener('change', () => {
            hub.setDeep('midi.selectedPortId', parseInt(portSelect.value));
        });

        const sliderDuration = document.getElementById('slider-duration') as HTMLInputElement;
        sliderDuration?.addEventListener('input', () => {
            hub.setDeep('midi.durationMs', parseInt(sliderDuration.value));
        });

        // Direction Map Inputs
        const mapInputs = ['note-dr', 'note-dl', 'note-ur', 'note-ul'];
        mapInputs.forEach((id, idx) => {
            document.getElementById(id)?.addEventListener('input', (e) => {
                const map = [...hub.state.scaleParams.directionMap];
                map[idx] = parseInt((e.target as HTMLInputElement).value);
                hub.setDeep('scaleParams.directionMap', map);
            });
        });
        
        document.getElementById('str-octave')?.addEventListener('input', (e) => {
            hub.setDeep('scaleParams.octaveOffset', parseInt((e.target as HTMLInputElement).value));
        });

        (['minor', 'major', 'pentatonic']).forEach(type => {
            document.getElementById(`btn-scale-${type.substring(0, 3)}`)?.addEventListener('click', () => {
                hub.setDeep('scaleParams.scaleType', type);
            });
        });

        // Mute Gap & Crosses
        document.getElementById('slider-mute')?.addEventListener('input', (e) => {
            hub.setDeep('muteGap', parseInt((e.target as HTMLInputElement).value));
        });

        document.getElementById('btn-cross-mode')?.addEventListener('click', () => {
            hub.setDeep('permanentCrosses', !hub.state.permanentCrosses);
        });

        document.getElementById('regrowth-num')?.addEventListener('input', (e) => { hub.setDeep('regrowthNum', parseInt((e.target as HTMLInputElement).value)); });
        document.getElementById('regrowth-den')?.addEventListener('input', (e) => { hub.setDeep('regrowthDen', parseInt((e.target as HTMLInputElement).value)); });

        // Velocities & Channels
        (['kick', 'hat', 'strings', 'dots'] as const).forEach(inst => {
            document.getElementById(`vel-${inst}`)?.addEventListener('input', (e) => {
                hub.setDeep(`midi.velocities.${inst}`, parseInt((e.target as HTMLInputElement).value));
            });
            document.getElementById(`ch-${inst}`)?.addEventListener('input', (e) => {
                hub.setDeep(`midi.channels.${inst}`, parseInt((e.target as HTMLInputElement).value) - 1); // 0-indexed
            });
        });

        // Direct Emitter Directions
        const dirs = ['dr', 'dl', 'ur', 'ul'];
        dirs.forEach((dir, idx) => {
            document.getElementById(`dir-${dir}`)?.addEventListener('click', () => {
                let dx = 1, dy = 1;
                if (idx === 1) { dx = -1; dy = 1; }
                if (idx === 2) { dx = 1; dy = -1; }
                if (idx === 3) { dx = -1; dy = -1; }
                updateEmitterPath('dx', () => dx);
                updateEmitterPath('dy', () => dy);
            });
        });
    }

    private updateEmitterUI() {
        this.render(hub.state, hub.lastState);
    }

    render(state: GlobalState, _lastState: GlobalState) {
        // UI Render logic: Updating labels and toggles based on current state.
        
        // Power/Transport button
        const sysOverlay = document.querySelector('.overlay');
        const btnPlay = document.getElementById('play-btn');
        if (btnPlay) {
            btnPlay.textContent = state.playing ? "STOP SEQUENCER" : "RUN SEQUENCER";
            btnPlay.style.color = state.playing ? "#f7768e" : "#a9b1d6";
        }
        
        const powerBtn = document.getElementById('led-power');
        if (powerBtn) {
            if (state.playing) powerBtn.classList.add('on');
            else powerBtn.classList.remove('on');
        }

        if (sysOverlay) {
            sysOverlay.textContent = state.playing ? "STATUS: RUNNING" : "STATUS: PAUSED";
        }

        // MIDI Port Sync
        const valMidiPort = document.getElementById('val-midi-port');
        const portSelect = document.getElementById('midi-port-select') as HTMLSelectElement;

        if (portSelect && state.midi.availablePorts !== _lastState.midi.availablePorts) {
            const currentSelected = state.midi.selectedPortId;
            if (state.midi.availablePorts.length === 0) {
                portSelect.innerHTML = '<option value="-1">No MIDI outputs</option>';
            } else {
                portSelect.innerHTML = state.midi.availablePorts
                    .map(p => `<option value="${p.id}" ${Number(p.id) === currentSelected ? 'selected' : ''}>${p.name}</option>`)
                    .join('');
            }
        }

        if (valMidiPort && state.midi.selectedPortId !== _lastState.midi.selectedPortId) {
            const selectedIdx = state.midi.selectedPortId;
            const port = state.midi.availablePorts.find(p => p.id === selectedIdx);
            valMidiPort.textContent = port ? port.name : '—';
        }

        // Labels
        if (state.midi.durationMs !== _lastState.midi.durationMs) {
            document.getElementById('val-duration')!.textContent = `${state.midi.durationMs}ms`;
        }

        if (state.muteGap !== _lastState.muteGap) {
            document.getElementById('val-mute')!.textContent = state.muteGap === 0 ? "OFF" : `Inset ${state.muteGap}`;
        }
        
        if (state.grid.cols !== _lastState.grid.cols) document.getElementById('val-cols')!.textContent = state.grid.cols.toString();
        if (state.grid.rows !== _lastState.grid.rows) document.getElementById('val-rows')!.textContent = state.grid.rows.toString();
        if (state.grid.offV !== _lastState.grid.offV) document.getElementById('val-offv')!.textContent = state.grid.offV.toString();
        if (state.grid.offH !== _lastState.grid.offH) document.getElementById('val-offh')!.textContent = state.grid.offH.toString();

        if (state.scaleParams.octaveOffset !== _lastState.scaleParams.octaveOffset) {
            document.getElementById('val-str-octave')!.textContent = `${state.scaleParams.octaveOffset} oct`;
        }
        
        if (state.scaleParams.scaleType !== _lastState.scaleParams.scaleType) {
            document.getElementById('val-scale')!.textContent = state.scaleParams.scaleType.charAt(0).toUpperCase() + state.scaleParams.scaleType.slice(1);
        }

        // Cross mode
        if (state.permanentCrosses !== _lastState.permanentCrosses) {
            const btnCrossMode = document.getElementById('btn-cross-mode') as HTMLButtonElement;
            btnCrossMode.textContent = state.permanentCrosses ? "STATIC ON" : "STATIC OFF";
            btnCrossMode.style.color = state.permanentCrosses ? "#9ece6a" : "#a9b1d6";
            if (sysOverlay && !state.playing) sysOverlay.textContent = state.permanentCrosses ? "CROSSES: STATIC" : "CROSSES: BREAKABLE";
        }

        // Velocity Labels
        (['kick', 'hat', 'strings', 'dots'] as const).forEach(inst => {
            if (state.midi.velocities[inst] !== _lastState.midi.velocities[inst]) {
                document.getElementById(`val-vel-${inst}`)!.textContent = state.midi.velocities[inst].toString();
            }
        });

        // Emitter Unit Sync
        const emitter = state.emitters[this.currentEmitterIdx];
        if (emitter) {
            document.getElementById('val-emit-pos')!.textContent = `${emitter.x}, ${emitter.y}`;
            
            let dirChar = "↘";
            if (emitter.dx < 0 && emitter.dy > 0) dirChar = "↙";
            else if (emitter.dx > 0 && emitter.dy < 0) dirChar = "↗";
            else if (emitter.dx < 0 && emitter.dy < 0) dirChar = "↖";
            document.getElementById('val-emit-dir')!.textContent = dirChar;

            document.getElementById('val-emit-num')!.textContent = emitter.spawnNum.toString();
            document.getElementById('val-emit-den')!.textContent = emitter.spawnDen.toString();
            
            const lifeLabel = emitter.decayRate > 0.1 ? "Short" : (emitter.decayRate < 0.01 ? "Long" : "Med");
            document.getElementById('val-emit-life')!.textContent = lifeLabel;

            // Slot Button Active States
            document.getElementById('emit-sel-1')?.classList.toggle('primary', this.currentEmitterIdx === 0);
            document.getElementById('emit-sel-1')?.style.setProperty('background', this.currentEmitterIdx === 0 ? '' : '#24283b');
            document.getElementById('emit-sel-2')?.classList.toggle('primary', this.currentEmitterIdx === 1);
            document.getElementById('emit-sel-2')?.style.setProperty('background', this.currentEmitterIdx === 1 ? '' : '#24283b');

            // Direction Button Active States
            const dirs = ['dr', 'dl', 'ur', 'ul'];
            dirs.forEach((d, idx) => {
                let active = false;
                if (idx === 0) active = emitter.dx > 0 && emitter.dy > 0;
                if (idx === 1) active = emitter.dx < 0 && emitter.dy > 0;
                if (idx === 2) active = emitter.dx > 0 && emitter.dy < 0;
                if (idx === 3) active = emitter.dx < 0 && emitter.dy < 0;
                document.getElementById(`dir-${d}`)?.classList.toggle('active', active);
            });
        }
        
        return this;
    }
}
