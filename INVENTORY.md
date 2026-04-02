# Geometric Sequencer — Concept Inventory & Technical Audit

> **Purpose**: Complete inventory of every idea in this instrument — what it is, what it's supposed to do, 
> how it's currently implemented, what's wrong with the implementation, and how it should be implemented 
> following best practices from Tone.js and analog/modular synthesizer design.
>
> **Metaphor**: This instrument is an **analog computer** that generates music. The grid is its memory, 
> travelers are signals, obstacles are logic gates, and the Transport is its master clock.

---

## 1. THE MASTER CLOCK (Transport)

### Concept
In analog sequencers, everything derives from a single master clock oscillator. All subdivisions 
(half notes, triplets, bars) are produced by **clock dividers** — flip-flop circuits that output 
a pulse every N input pulses. The clock is the heartbeat; nothing moves without it.

### What it should do
- Drive ALL time-dependent behavior: spawning, physics steps, decay
- Provide musical precision regardless of visual frame rate
- Continue running when the browser tab is in the background
- Allow BPM changes to affect everything proportionally

### Current implementation
```typescript
// sequencer.ts line 207
this.loopId = Tone.Transport.scheduleRepeat((time) => {
    this.tick(time);
}, "16n");
```
A single `scheduleRepeat` at 16th-note resolution drives all physics.

### What's WRONG
1. **Single monolithic tick**: Everything (spawning, movement, collision, decay) runs at the same 
   resolution. In analog terms, this is like having only one clock output — no dividers.
2. **Spawn rate is a counter, not a clock divider**: The emitter uses `e.countdown--` to count 
   ticks, then fires when countdown hits zero. This is a software counter, not a true clock divider.
   It means spawn timing drifts relative to musical subdivisions.
3. **The `time` parameter is received but not passed to audio triggers**: The `tick(time)` receives 
   the precise scheduled time from Transport, but then calls `this.audio.trigger('kick', 0, ...)` 
   with `timeOffset: 0`, meaning it uses `Tone.now()` instead of the scheduled `time`. This 
   defeats the entire purpose of Transport-driven timing.
4. **No `Tone.Draw` for visual sync**: Visual events (flash) are set in the tick callback but 
   rendered in `requestAnimationFrame`. There's no synchronization between them.

### How it SHOULD work (best practice)
```
MASTER CLOCK (Tone.Transport @ BPM)
  ├── Emitter 1: scheduleRepeat(..., "4n")    ← its own clock divider
  ├── Emitter 2: scheduleRepeat(..., "8T")    ← independent divider
  └── Physics:   scheduleRepeat(..., "16n")   ← highest resolution tick
```
Each emitter should have its OWN `scheduleRepeat` using Tone.js time notation strings 
(`"16n"`, `"8n"`, `"4n"`, `"8T"`, `"1m"`, etc.) — not countdown counters. When the user 
changes spawn rate, we `.dispose()` the old loop and create a new `scheduleRepeat` with 
the new subdivision string. This is the direct digital equivalent of swapping a clock divider 
module in a modular synth.

---

## 2. THE GRID (Memory / Topology)

### Concept
The grid is the instrument's **memory**. Each cell stores a value (Empty, Dot, Cross). When a 
traveler reads a cell, it executes an action (trigger sound, change direction, consume the cell). 
This is analogous to a **read-destructive memory** — like a one-shot gate that fires and then 
resets to zero.

### The Three Collision Layers
The instrument has exactly **three** collision types, each producing a different sound:

```
┌───────────────────────────────┐  ← LAYER 1: OUTER BOUNDARY (walls)
│  ·  ·  ·  ·  ·  ·  ·  ·  ·  │     Sound: KICK (MembraneSynth)
│  ·  ╳──╳──╳──╳──╳──╳  ·  ·  │     Permanent. Never consumed.
│  ·  ╳  ·  ·  ·  ·  ╳  ·  ·  │
│  ·  ╳  ·  ·  ·  ·  ╳  ·  ·  │  ← LAYER 2: INNER RECTANGLE (crosses)
│  ·  ╳  ·  ·  ·  ·  ╳  ·  ·  │     Sound: STRING/PLUCK (PluckSynth)
│  ·  ╳──╳──╳──╳──╳──╳  ·  ·  │     System-generated. Consumable.
│  ·  ·  ·  ·  ·  ·  ·  ·  ·  │     Inset distance parameterized.
│  ·  ·  ·  ·  ·  ·  ·  ·  ·  │  ← LAYER 3: DOT FIELD (white dots)
└───────────────────────────────┘     Sound: SINE QUADRANT (4× PolySynth)
                                      User-placed (left-click). Consumable.
```

**IMPORTANT**: Users can ONLY place/remove Dots (left-click toggle).
There is NO user-placed Cross functionality. Crosses exist ONLY as the 
system-generated inner rectangle.

### What it should do
- Store the state of each cell (Empty=0, Dot=1, Cross=2)
- Left-click: Toggle Dot at position
- Right-click: **REMOVED** — no user-placed crosses
- "Fill": Populate all empty cells with Dots
- "Clear": Reset everything
- Dots are consumed on traveler collision (read-destructive)
- Crosses (inner rectangle) are consumed on collision (breakable barrier)

### Current implementation
```typescript
private grid: CellType[][]; // 2D array, 0|1|2
```

### What's RIGHT
- Simple, clean data structure
- Consumption logic works (cell resets to 0 on hit)
- Fill/Clear operations work

### What's WRONG
1. **Right-click places Crosses** — This should NOT exist. The `clickGrid` handler for 
   `btn === 'right'` should be removed entirely.
2. **No distinction between layers** — After `initPattern()` runs, inner rectangle Crosses 
   are stored as plain `2` values, indistinguishable from (incorrectly existing) user Crosses.

---

## 3. THE INNER RECTANGLE (Structural Barrier / Percussion Layer)

### Concept
The inner rectangle is a **smaller version of the outer boundary**, inset by a configurable 
number of grid units. It forms the ONLY source of Cross cells in the entire instrument. 
Think of it as a **breakable containment wall** — a fence inside the field.

In analog terms: a **one-shot gate array** arranged in a rectangle. Each gate fires once 
(triggering a plucked string sound) then opens permanently, letting subsequent signals through.

### Musical Purpose
1. **Initial containment**: Travelers start inside (or outside) the rectangle and bounce between 
   the outer wall and the inner rectangle, creating dense rhythmic-melodic activity
2. **Breakthrough**: As travelers consume crosses, they punch holes in the rectangle
3. **Opening up**: Once holes appear, travelers escape into new zones, discovering fresh dots 
   and creating wider harmonic movement
4. **The inset parameter controls density**: A small inset (rectangle close to walls) means 
   narrow corridors → very dense, rapid-fire collisions. A large inset (rectangle near center) 
   means wide open zones → sparser, more spacious patterns.

### What it should do
- Draw a rectangle of Cross cells, mirrored on all sides
- The rectangle's distance from the outer wall is controlled by TWO parameters:
  - **V-Inset**: How many cells from left/right edges
  - **H-Inset**: How many cells from top/bottom edges
- All Crosses are consumable (break on traveler impact)
- Adjusting the inset parameters regenerates the rectangle
- This is the SOLE mechanism for placing Crosses — no manual placement

### Current implementation
```typescript
// sequencer.ts: initPattern()
const v1 = this.offsetV;
const v2 = this.cols - 1 - this.offsetV;
for(let j=0; j<this.rows; j++) {
    this.grid[v1][j] = 2;  // Left vertical line
    this.grid[v2][j] = 2;  // Right vertical line
}
const h1 = this.offsetH;
const h2 = this.rows - 1 - this.offsetH;
for(let i=0; i<this.cols; i++) {
    this.grid[i][h1] = 2;  // Top horizontal line
    this.grid[i][h2] = 2;  // Bottom horizontal line
}
```

### What's RIGHT
- Mirrored positioning creates a proper rectangle
- Two independent parameters (V and H inset) allow non-square inner rectangles
- Consumable on impact — correct behavior
- `fillGrid()` fills empty cells with Dots, leaving the rectangle intact

### What's WRONG
1. **`initPattern()` clears ALL Crosses first** — This is actually fine now that we understand 
   Crosses should ONLY come from the inner rectangle. But it destroys the rectangle and 
   re-draws it, which means adjusting the slider mid-performance resets all consumed crosses 
   (the rectangle heals). This could be a feature or a bug depending on intent.
2. **No visual distinction from dots**: The orange X rendering is correct, but there's no 
   visual "frame" or outline showing where the rectangle IS once crosses get consumed.

### Future consideration
- **Regeneration on clock cycle**: Instead of being permanent until consumed, the rectangle 
  could refill on a slow clock divider (e.g., every 4 bars). This creates cyclical compositions: 
  dense → breakthrough → open → refill → repeat.

---

## 4. EMITTERS (Signal Source / Oscillator)

### Concept
Emitters are the **signal generators** of the analog computer. Like VCOs (voltage-controlled 
oscillators) in a modular synth, they produce a steady stream of output (travelers) at a 
controllable rate. Each emitter has its own:
- **Position** (where on the grid it injects signals)
- **Direction** (initial vector of the signal)
- **Rate** (clock division — how often it fires)
- **Decay Rate** (how much energy each particle carries)

### What it should do
- Fire a new traveler every N clock divisions
- Each emitter operates independently (different rates, positions, colors)
- 2 slots (Blue=Cyan, Purple)
- Rate should be a proper clock divider using Tone.js subdivision notation

### Current implementation
```typescript
class Emitter {
    freq: number = 8;        // "Transport Ticks per spawn"
    countdown: number = 0;   // Software counter
    decayRate: number = 0.005;
}

// In tick():
e.countdown--;
if(e.countdown <= 0) {
    this.travelers.push(new Traveler(...));
    e.countdown = e.freq;
}
```

### What's WRONG
1. **Not a real clock divider**: Uses a manual countdown counter instead of Tone.js `scheduleRepeat`. 
   This means:
   - The spawn moment is quantized to the physics tick (16n), not to the intended musical subdivision
   - A "4th note" spawn rate is approximated as "every 4 ticks" rather than being precisely scheduled
   - No triplet/dotted support natively — would need fractional counters
2. **`CLOCK_RATES` is just tick counts**: `[1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64]` — 
   these are integer multiples of the base 16n tick. This works mathematically but misses the 
   Tone.js notation system entirely.
3. **No `.dispose()` lifecycle**: When rate changes, the counter just resets. If we switch to 
   `scheduleRepeat`, we need proper disposal of the old loop.

### How it SHOULD work
Each emitter gets its OWN `Tone.Transport.scheduleRepeat`:
```
const SPAWN_RATES = ["16n", "8n", "8T", "4n", "4n.", "2n", "1m", "2m"];
// When user changes rate:
emitter.loop.dispose();
emitter.loop = Tone.Transport.scheduleRepeat((time) => {
    this.spawnTraveler(emitterIndex, time);
}, SPAWN_RATES[sliderValue]);
```

---

## 5. TRAVELERS (Signal / Particle)

### Concept
Travelers are **propagating signals** — like a pulse traveling down a wire in a digital circuit. 
They carry energy (life), move at a fixed velocity, and interact with everything they touch. 
They are the "read head" scanning across the grid memory.

### Properties
| Property | Analog Equivalent | Description |
|----------|-------------------|-------------|
| `x, y` | Signal position on bus | Grid coordinates |
| `dx, dy` | Propagation direction | Always ±1 (diagonal movement) |
| `life` | Signal amplitude | 0.0 to 1.0, controls volume + opacity |
| `decay` | RC discharge rate | How fast life drains after first interaction |
| `hasInteracted` | Gate state (flip-flop) | Latched HIGH after first collision |
| `age` | Watchdog timer | Safety counter to prevent immortal particles |
| `flash` | Transient indicator | Visual burst on collision |
| `color` | Source identifier | Inherited from parent emitter |

### What's RIGHT
- Clean property model
- Quadratic velocity (`life * life`) creates dramatic, musical dynamics
- Color inheritance from emitter is good for visual tracking

### What's WRONG
1. **Movement is purely diagonal**: Travelers can only move at 45° angles (dx=±1, dy=±1). 
   No horizontal or vertical movement. This limits the geometric patterns severely.
   (Note: this may be intentional for the "billiard ball" aesthetic, but it's a constraint 
   worth documenting.)
2. **No sub-step interpolation**: Because physics runs at 16n, travelers "jump" 1 cell per tick. 
   At low BPMs this looks fine, but at high BPMs the visual is choppy. The `tone_research_plan.md` 
   identified this but it was never addressed.

---

## 6. IMPACT-BASED DECAY (Flip-Flop Gate)

### Concept
This is the core innovation. In analog terms, each traveler contains a **SR flip-flop** 
(set-reset latch):
- **Initial state**: Q=LOW (not interacted). Life does not decay. Signal at full amplitude.
- **Set trigger**: First collision with Dot or Cross. Q=HIGH. Decay begins.
- **Wall bounces do NOT trigger the flip-flop.** They're passive reflections.

This creates the "evolving composition" effect: early travelers die quickly (they hit dense 
obstacles), clearing paths for later travelers that cruise at full volume through empty space.

### Current implementation
```typescript
// sequencer.ts line 258-261
if (t.hasInteracted) {
    t.life -= t.decay;
}
```

### What's RIGHT
- Simple, elegant boolean gate
- Wall bounces correctly excluded (they don't set `hasInteracted`)
- Creates genuine emergent musical behavior

### What's WRONG / WHAT DRIFTED
The previous agent added an "ambient decay" (`t.life -= t.decay * 0.1`) for pre-interaction 
particles. **The current code on disk does NOT have this** — it's the pure version (no decay 
before interaction). This is actually correct per the original concept, but worth documenting 
that the "ambient decay" idea was tried and abandoned.

The failsafe age is 400 ticks (~12.5 seconds at 120 BPM / 16n). This is a hard safety kill, 
not a musical feature.

---

## 7. SOUND SOURCES (Instrument Voices)

### Concept
Four distinct synthesis engines, mapped to collision types. In analog terms, these are 
**tone generators** triggered by different gate signals:

### 7.1 Kick — Membrane Synth (Wall Bounce)
- **Analog equivalent**: Bass drum oscillator triggered by boundary detection
- **Synthesis**: `Tone.MembraneSynth` — pitched resonant membrane
- **Pitch**: Fixed C1 (low, felt more than heard)
- **Role**: Rhythmic foundation. Walls are permanent, so kicks provide a steady pulse 
  determined by the room geometry (grid dimensions).

**Current status**: ✅ Working correctly. Direct to limiter.

### 7.2 Sine Quadrant — 4× PolySynth (Dot Collision)
- **Analog equivalent**: 4 independent VCOs, each assigned to a direction
- **Synthesis**: 4 separate `Tone.PolySynth(Tone.Synth, { oscillator: "sine" })`
- **Envelope**: Percussive — `{ attack: 0.01, decay: 0.3, sustain: 0, release: 0.1 }`
- **Pitch**: Direction-mapped scale degree (see §8)
- **Architecture**: **Quadrant System** — each diagonal direction (↘↙↗↖) has its OWN synth. 
  This means the 4 directions produce 4 independent melodic streams.
- **Signal chain**: PolySynth → PingPongDelay → Reverb → Limiter → Out

**Current status**: ✅ Architecture is correct and clever. The "4 independent synths per 
direction" is a genuine design innovation.

### 7.3 String Theory — 6× PluckSynth (Cross Collision)
- **Analog equivalent**: Karplus-Strong physical modeling (plucked string)
- **Synthesis**: 6-voice pool of `Tone.PluckSynth` with round-robin allocation
- **Character**: Metallic, percussive attack with natural harmonic decay
- **Dampening**: 4000 Hz (controls brightness/sustain of the pluck)
- **Pitch**: Direction-mapped (same scale, same directionMap as dots)
- **Signal chain**: PluckSynth → Reverb → Limiter → Out

**Current status**: ✅ Working. Round-robin prevents voice stealing.

### 7.4 MetalSynth Hat — Transient Layer (Dot Collision)
- **Analog equivalent**: Noise/metallic percussion module
- **Synthesis**: `Tone.MetalSynth` — NOT a simple noise burst. It's a multi-oscillator 
  metallic sound with harmonicity control.
- **Parameters**: `harmonicity: 5.1, modulationIndex: 32, resonance: 4000`
- **Key behavior**: Fires on EVERY dot collision as a percussive "tick" alongside the sine. 
  Also fires solo on `hat` type trigger.
- **Signal chain**: MetalSynth → Reverb → Limiter → Out

**Current status**: ⚠️ The PRD completely mischaracterized this as a "noise burst". 
It's actually a rich metallic percussion layer.

### What's WRONG with audio overall
1. **`time` not forwarded**: The `tick(time)` callback receives precise Transport time but 
   passes `timeOffset: 0` to all triggers, which then uses `Tone.now()`. This means audio 
   events are scheduled at "now" rather than at the Transport-scheduled time, introducing 
   latency jitter. EVERY trigger should use the `time` from the callback.
2. **Signal chain inconsistency**: Kick bypasses reverb (goes direct to limiter), which is 
   intentional and correct. But the dot synths go through delay → reverb → limiter while 
   strings go reverb → limiter. This asymmetry is musically interesting but should be 
   documented as a design choice.

---

## 8. DIRECTION MAP (Parameter Routing Matrix)

### Concept
In modular synthesis, a **matrix mixer** routes signals to different outputs. The Direction Map 
is a 4-slot routing matrix that assigns parameters to each diagonal direction. When a traveler 
hits a dot/cross, the parameters of the triggered sound depend on which direction the traveler 
was moving.

### Original Vision (Broader than Current Implementation)
The direction should NOT just map to pitch. It should create **timbral variations** of the 
same sound source. Each direction = a subtly different "voice":

```
↘ DR → Variation A (e.g., shorter decay, brighter, open hat)
↙ DL → Variation B (e.g., longer decay, darker, closed hat)
↗ UR → Variation C (e.g., different pitch, more resonance)
↖ UL → Variation D (e.g., another pitch, different attack)
```

Think of it like hitting a drum from 4 different angles — same instrument, different timbre.
The direction should be **mappable to any parameter on the sound source**: pitch, decay, filter 
cutoff, attack, resonance, etc.

### Current implementation (pitch-only)
```typescript
// audio.ts
public directionMap = [0, 2, 4, 6]; // Scale degrees 0-7

private getDirectionInfo(dx, dy) {
    let idx = 0;
    if (dx > 0 && dy > 0) idx = 0; // DR
    else if (dx < 0 && dy > 0) idx = 1; // DL
    else if (dx > 0 && dy < 0) idx = 2; // UR
    else idx = 3; // UL
    const degree = this.directionMap[idx] || 0;
    return { idx, degree };
}
```

### What's RIGHT
- 4 independent number inputs in the UI (0-7)
- Shared between Dot synths and String synths
- Creates harmonic relationships from geometric trajectories
- Each direction already has its OWN PolySynth (Sine Quadrant), so per-direction 
  parameter mapping is architecturally possible

### What's LIMITED
- **Only maps to pitch (scale degree)** — The original idea was to map direction to ANY 
  synthesis parameter: decay length, filter cutoff, attack time, hat openness, etc.
- Scale degree wrapping (degree 6 in a 5-note pentatonic wraps to degree 1) is confusing.
- No visual feedback of which note each direction maps to.

### How it SHOULD work (expanded)
Each direction should expose a **parameter set**, not just a pitch:
```
Direction ↘ DR:
  - Pitch: Scale degree 0
  - Sine decay: 0.3s
  - Hat velocity: 0.8
  - String dampening: 4000 Hz

Direction ↙ DL:
  - Pitch: Scale degree 2
  - Sine decay: 0.5s  ← longer, more sustained
  - Hat velocity: 0.4  ← softer transient
  - String dampening: 2000 Hz  ← warmer
```
This turns each direction into a unique "voice character" and makes the geometry directly 
audible as timbral variation — you can HEAR which direction a particle was traveling.

---

## 9. MUTE MASK (Logic Gate Array)

### Concept
An **AND gate** applied to the grid. When active, every Nth row/column becomes a "mute zone" — 
dots in those positions still get consumed but play with drastically reduced volume (0.1× velocity) 
and shortened duration. The mute mask is an invisible overlay that creates rhythmic patterns 
through selective silencing.

In analog terms: a **gate sequencer** that blocks certain outputs based on position.

### Current implementation
```typescript
// sequencer.ts tick()
let isMuted = false;
if (this.muteGap > 1) {
    if ((t.x % this.muteGap === 0) || (t.y % this.muteGap === 0)) isMuted = true;
}
// audio.ts
if (context.isMuted) {
    // Dot: No sine trigger, only MetalSynth transient at low velocity
}
```

### What's RIGHT
- Creates interesting rhythmic patterns from geometric positions
- "Every 3" creates a 3-based grid, "Every 4" creates a 4-based grid
- Visual feedback: muted zones have a darker background color

### What could be BETTER
- Currently only supports regular intervals. In a modular system you'd want 
  **Euclidean rhythms** or arbitrary mask patterns.
- The mask applies to position, not time — so it's spatial, not temporal. 
  This is actually unique and interesting, but it should be understood as 
  "position-based gating" not "time-based muting".

---

## 10. SCALE ENGINE (Quantizer)

### Concept
In modular synthesis, a **quantizer** takes a continuous voltage and snaps it to the nearest 
note in a scale. Our scale engine defines which notes are available:

### Current implementation
```typescript
// audio.ts
private rootNote: string = "C3";
private scaleType: string = "minor";
// Uses tonal.js: Scale.get(`${rootNote} ${scaleType}`).notes
```

### Options
- Minor, Major, Pentatonic (3 buttons in UI)
- Root is fixed at C3 (no UI control, but the API supports any root)

### What could be BETTER
- Expose root note control in the UI
- Add more scale types: Dorian, Phrygian, Whole Tone, Chromatic, Blues
- In analog terms, different scales = different quantizer modules

---

## 11. EFFECTS CHAIN (Signal Processing)

### Current signal routing
```
Kick (MembraneSynth) ────────────────────────────────→ Limiter → Output
Strings (PluckSynth ×6) ──→ Reverb (2s, 30% wet) ──→ Limiter → Output
Sines (PolySynth ×4) ─→ PingPongDelay ("8n.", 20%) → Reverb → Limiter → Output
Hat (MetalSynth) ──────→ Reverb ─────────────────────→ Limiter → Output
```

### What's RIGHT
- Kick is dry (punchy, direct)
- Sines get delay + reverb (creates shimmering, evolving textures)
- Limiter prevents clipping at high particle density

### What could be BETTER
- Reverb/delay parameters are hardcoded. Could be user-controllable.
- No filter (no LP/HP). In analog synths, the filter is as important as the oscillator.

---

## 12. MIXER (Gain Stage)

### Current implementation
4 independent volume faders:
- Kick: -40 to 0 dB
- Snare (Strings): -40 to 0 dB  
- Hat: -40 to 0 dB
- Synth (all 4 Sine Quadrants): -40 to 0 dB

### What's RIGHT
- Clean separation of layers
- "Synth" fader controls all 4 quadrant synths as a group

---

## 13. VISUAL DESIGN (The "Screen")

### Concept
The canvas is an oscilloscope/CRT display. Dark background, precise geometric rendering, 
retro-hardware aesthetic (Tokyo Night color scheme).

### Current implementation
- Grid cells: White dots (type 1), Orange X's (type 2), Dark dots (empty)
- Travelers: Colored circles with white center, opacity = life
- Emitters: Colored circle outline with direction arrow
- Flash: White burst on collision (decays over frames)

### What DRIFTED
The previous agent added "glow" effects and different rendering for pre/post interaction 
travelers. The code on disk does NOT have this — it was lost in a file overwrite. The current 
rendering treats all travelers the same visually (just opacity changes with life).

---

## 14. LEGACY CODE — THE ORIGINAL DESIGN (legacy_src/src/index.html)

The legacy code reveals the **original, simpler design** before the concept evolved. Understanding 
it is critical because several features were changed or lost during the rewrite.

### Original Architecture (Legacy)
- **Two fixed travelers** — NOT emitters. Just two balls (Red + Blue) that bounce forever.
  No spawning, no death, no decay. They live until you press Stop.
- **Timing**: Pure `requestAnimationFrame` with a `tickInterval` in milliseconds. No Tone.Transport.
- **Single-file HTML** with inline JavaScript and CSS.

### Original Sound Mapping
| Collision | Sound | Synth | Consumed? |
|-----------|-------|-------|-----------|
| **Dot** (white) | Hi-Hat | `MetalSynth` (random pitch C6/D6/E6/G6) | ✅ Yes |
| **Cross** (orange) | Snare | `NoiseSynth` (white noise burst) | ❌ **NO — Permanent!** |
| **Wall** (both sides) | Kick | `MembraneSynth` (C1) | N/A |

#### KEY DIFFERENCE: Crosses were PERMANENT BUMPERS
```javascript
// Legacy line 330-333:
else if (cell === 2) {
    triggerSound('snare');
    this.flash = 8;
    // Do not remove cross (bumpers are permanent)
}
```
In the original, crosses NEVER get consumed. They act as permanent redirectors — the 
travelers bounce off them forever. Only dots disappear.

### Original Cross Pattern (Grid, not Rectangle)
```javascript
// Every 4th column and row = crosses
for (let i = 3; i < cols; i += 4) {
    for (let j = 0; j < rows; j++) grid[i][j] = 2;
}
for (let j = 3; j < rows; j += 4) {
    for (let i = 0; i < cols; i++) grid[i][j] = 2;
}
```
This created a **grid of rooms** (3×3 pattern), not a single inner rectangle. 
The design EVOLVED from "grid of permanent walls" to "single breakable rectangle."

### What Changed in the Evolution (Legacy → Current)
| Feature | Legacy | Current | Notes |
|---------|--------|---------|-------|
| Travelers | 2 fixed, immortal | Spawned by emitters, mortal | Major change |
| Crosses consumed? | NO (permanent) | YES (breakable) | Design evolution |
| Cross pattern | Grid every 4 cells | Inner rectangle | Changed |
| Snare sound | NoiseSynth (noise burst) | PluckSynth (Karplus-Strong) | Different timbre |
| Dot sound | MetalSynth hat only | MetalSynth hat + Sine Quadrant | Added melodic layer |
| Timing | requestAnimationFrame | Tone.Transport.scheduleRepeat | Better (but buggy) |
| Decay/trail | None | hasInteracted + life drain | Added later |
| Direction→pitch | Random hat pitch | Scale degree mapping | Added later |
| Wall sounds | Both walls = same C1 kick | Both walls = same C1 kick | Unchanged |

### The Wall Sound Insight (From User)
The original vision was that the **long sides** (horizontal walls) and **short sides** 
(vertical walls) should produce kicks at **different pitches**. Both are kicks, but 
differentiated by which wall type was hit. This was never implemented in either version —
both legacy and current trigger the same C1 kick for all walls.

### The "Good Version" (recursivep5/generative-sequencer)
Found in `../recursivep5/generative-sequencer`, this version bridges the gap and contains 
concepts the user remembers fondly:

1.  **Nice Fading Logic (Found!)**:
    - **POTENTIAL State**: Before first hit, particles decay very slowly (`0.001`/frame) and 
      have a visual **white halo**.
    - **ACTIVE State**: After first hit, particles lose the halo and decay 10x faster (`0.01`/frame).
    - **Volume**: Mapped quadratically (`life * life`).

2.  **Permanent Crosses**:
    - Confirmed again: Crosses pulsate but create *permanent* redirection.
    - **Contradiction**: The S1-S6 images show *consumable* crosses (breakthrough). The 
      "permanent" version is likely an earlier, safer prototype.

3.  **Invisible Grid Control**:
    - This version had a **Grid Density Slider** (8-64), which resized the entire grid. 
    - This effectively "moved" the invisible grid lines by changing the cell size/spacing.

4.  **Sound mapping**:
    - **Dots**: Melodic PolySynth (Sine) + Consumed.
    - **Crosses**: String PluckSynth (Permanent).
    - **Direction→Pitch**: Implemented using `atan2` (8 directions).

---

## 15. IDEAS THAT WERE DISCUSSED BUT NEVER IMPLEMENTED

From the conversation history and PRD:

1. **Gravity/Vector Fields**: Curve particle trajectories (mentioned in PRD §10)
2. **Particle Types**: Heavy particles that punch through multiple obstacles
3. **Grid Automation**: Obstacles spawn/despawn on clock cycles
4. **Multi-Layer Grids**: Stacked grids with different instruments
5. **MIDI Output**: Route collision events to external hardware
6. **Pattern Recording**: Capture and loop grid/particle states
7. **Conditional Routing**: "If a particle hits a blue dot, it splits into 2 particles"
8. **Ambient Decay**: Slow pre-interaction decay (implemented then removed)
9. **Visual Glow for Pre-Impact State**: Implemented then lost in overwrite
10. **Euclidean Mute Mask**: Non-regular muting patterns
11. **AND/OR Gate Cells**: New cell types that perform logic operations on travelers:
    - **AND Gate**: Only triggers if 2+ travelers arrive simultaneously
    - **OR Gate**: Splits a traveler into multiple directions
    - **NOT Gate**: Inverts a traveler's direction without consuming the cell

---

## 15. PRIORITY FIXES (Technical Debt)

### Critical (Breaks Musical Integrity)
1. **Forward `time` to audio triggers** — Currently defeats Transport precision
2. **Replace countdown spawning with `scheduleRepeat` per emitter** — True clock dividers
3. **Use Tone.js subdivision strings** — `"16n"`, `"8T"`, `"4n"`, `"1m"` instead of tick counts
4. **Remove right-click cross placement** — Users should NOT be able to place crosses manually. 
   Remove `btn === 'right'` handler from `clickGrid` and remove the legend text about right-click.

### Important (Quality of Life)
5. **Visual hint for inner rectangle footprint** — Show a faint outline where the rectangle 
   WAS even after crosses are consumed, so the user understands the topology
6. **Add visual interpolation** — Smooth traveler movement between ticks

### Nice to Have (Feature Expansion)
7. **Root note selector in UI**
8. **More scales** (Dorian, Phrygian, Whole Tone)
9. **Reverb/Delay controls exposed**
10. **Structural grid regeneration on clock cycle** (cyclical composition)

---

## 16. ANALOG THINKING — FUTURE ARCHITECTURE

The ultimate vision: each concept maps to an analog computing primitive.

| Instrument Concept | Analog Primitive | Status |
|--------------------|------------------|--------|
| Master Clock | Crystal oscillator | ✅ (Transport) |
| Emitter Spawn Rate | Clock Divider (÷N) | ❌ (countdown counter) |
| Traveler Movement | Signal Propagation | ✅ |
| Dot Collision | One-Shot Gate (monostable) | ✅ |
| Cross Collision | One-Shot Gate (monostable) | ✅ |
| Wall Bounce | Passive Reflection | ✅ |
| Impact Decay | SR Flip-Flop | ✅ |
| Life Decay | RC Discharge | ✅ |
| Direction Map | Matrix Mixer / Routing | ⚠️ (pitch-only, should be multi-parameter) |
| Mute Mask | AND Gate Array | ✅ |
| Scale Engine | Quantizer | ✅ |
| Grid | Read-Destructive Memory | ✅ |
| Inner Rectangle | Breakable Containment Wall | ✅ (correct concept) |
| Particle Splitting | OR Gate | ❌ (not implemented) |
| Conditional Logic | AND/OR/NOT Gates | ❌ (not implemented) |
| Grid Regeneration | Retriggerable Gate | ❌ (not implemented) |
| Direction→Parameter | Multi-Output Matrix Mixer | ❌ (pitch-only currently) |

---

## APPENDIX A: REFERENCE IMAGES — The Visual Story

The original reference images (`examples_images/S1.jpg` through `S6.jpg`) tell the complete 
story of a performance progression:

### S1 — Fresh Grid (Initial State)
- **Full dot field**: Every cell is a white dot
- **Inner rectangle clearly visible**: Orange crosses form a complete rectangle
- **Two red emitters** in the bottom corners
- The grid is at maximum density — audibly, this would be a wall of sine activations

### S2 — Early Stage (First Contact)
- **Diagonal consumption trails** appear — you can see 45° paths carved through the dots
- **Inner rectangle being breached** — some crosses consumed on the left/right sides
- **Two pink travelers** visible near the inner rectangle edges
- The emitters appear to be placed ON or near the inner rectangle line

### S4 — Breakthrough (Mid-Performance)
- **Large empty zones** in the upper quadrants — particles have eaten through completely
- Inner rectangle significantly broken — whole sections gone
- **Remaining dots form diamond/triangle shapes** — the geometry of diagonal travel paths 
  sculpts the remaining dot field into emergent visual patterns
- Two pink travelers still active inside the rectangle zone

### S5 — Late Stage (Blue Travelers)
- **Blue emitters/travelers** — different color, possibly different emitter slot
- Upper zones almost completely empty
- Inner rectangle nearly consumed (fragments only)
- The **remaining dot triangle** in the center reveals areas diagonal paths haven't reached

### S6 — Very Late / Endgame (Green Travelers)
- **Green emitters/travelers** — another color variant
- Grid is mostly consumed — huge empty zones
- Remaining dots form a **perfect pyramid/triangle** in center-bottom
- The instrument has generated its own visual art through physics

### Key Findings from Images
1. **Emitter placement ON the rectangle line** is musically significant — it determines 
   whether particles first encounter dots or crosses
2. **Diagonal paths create diamond geometry** — the 45° movement carves predictable but 
   beautiful patterns into the dot field
3. **The performance has a natural arc**: dense → consuming → breakthrough → sparse → geometric
4. **Emitter colors varied** (red, pink, blue, green) across screenshots — color may be tied 
   to direction, emitter slot, or be a configurable aesthetic parameter
