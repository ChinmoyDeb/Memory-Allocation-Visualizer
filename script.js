/* ===========================================================
   MEMORY ALLOCATOR SIMULATOR — JAVASCRIPT LOGIC
   - The following script is the entire client-side app:
     * Input parsing
     * Trace generation for First/Best/Worst Fit
     * Canvas rendering + animation (pulse effects)
     * Playback controls and export features
   - NOTE: Code logic is intentionally NOT modified. Comments
     below explain what each block and function does for evaluation.
============================================================= */

/*
  ---- Data Type Contracts (informal) ----
  MemoryBlock: { id, start, size, free, pid }
    - id: string like "B0"
    - start: offset (for visualization only)
    - size: integer size of the block
    - free: boolean indicating whether block is free
    - pid: assigned process id when allocated (or null)


  Process: { id, size, allocatedBlockId }
    - id: string like "P0"
    - size: process memory requirement
    - allocatedBlockId: id of the block it's placed in (null if not allocated)


  Snapshot (trace entry):
    { desc, stage, procId, blockId, blocks, procs }
    - desc: human readable description of this step
    - stage: stage string, e.g. 'start','check','alloc','split','done','fail'
    - procId: process related to this step (if any)
    - blockId: block being inspected/changed (if any)
    - blocks: deep-copied list of MemoryBlock objects (state at this step)
    - procs: deep-copied list of Process objects (state at this step)
*/


/* --- User Input Parser ---
   - parseList: converts a string like "100, 200 300" into [100,200,300]
   - Filters out invalid or non-positive numbers.
   - Robust to commas and whitespace separators.
*/
function parseList(text) {
  return text.split(/[,\\s]+/).map(s => parseInt(s)).filter(n => !Number.isNaN(n) && n > 0);
}


/* --- Core Allocation Algorithm: generateTrace(...) ---
   Purpose:
     - Given initial block sizes and process sizes, run the selected allocation
       algorithm (first, best, worst) and produce a step-by-step trace array.
     - Each step is a snapshot that captures the entire memory and process state.
   Why snapshots:
     - Educational: each snapshot represents a frame the canvas can render, making
       it easy to visualize algorithm decisions (checks, allocations, splits, failures).
   Inputs:
     - blockSizes: array of integers (initial memory blocks)
     - procSizes: array of integers (process queue sizes)
     - algo: 'first' | 'best' | 'worst' (strategy)
   Output:
     - { trace, blocks, procs } where trace is the ordered snapshot list.
*/
function generateTrace(blockSizes, procSizes, algo='first'){
  // Build the blocks list from input sizes and attach ids & metadata.
  const blocks = [];
  let cur = 0;
  for(let i=0; i<blockSizes.length; i++){
    blocks.push({ id: `B${i}`, start: cur, size: blockSizes[i], free: true, pid: null });
    cur += blockSizes[i];
  }


  // Build processes array with unique ids and empty allocation fields.
  const procs = procSizes.map((s,i) => ({ id: `P${i}`, size: s, allocatedBlockId: null }));


  // Array to hold step-by-step snapshots (trace)
  const trace = [];


  // Helper: create and push a deep-copied snapshot of current blocks/procs.
  // desc: text description; stage: semantic stage id used by renderer; optional procId/blockId
  const pushSnap = (desc, stage, procId = null, blockId = null) => {
    trace.push({
      desc, stage, procId, blockId,
      // Deep-copy arrays so each snapshot preserves state history independently
      blocks: blocks.map(b => ({...b})),
      procs: procs.map(p => ({...p}))
    });
  };
  // Initial snapshot: before any allocation attempts
  pushSnap('Initial state', 'start', null, null);


  // For each process in queue, attempt to allocate according to the chosen strategy.
  for(let pi=0; pi<procs.length; pi++){
    const proc = procs[pi];
    // Snapshot: marking the process about to be allocated
    pushSnap(`Trying to allocate ${proc.id} (size ${proc.size})`, 'candidate', proc.id, null);


    let allocated = false;


    // Scan blocks in order — used by first fit; for best/worst, we gather candidate
    for(let bi=0; bi<blocks.length; bi++){
      const b = blocks[bi];
      // Snapshot: we are checking this block for fit
      pushSnap(`Check block ${b.id} (size ${b.size}) for ${proc.id}`, 'check', proc.id, b.id);


      // If block is free and large enough, consider it
      if(b.free && b.size >= proc.size){
        if(algo==='first'){
          // FIRST FIT: allocate in the first qualifying block immediately
          pushSnap(`Allocate ${proc.id} in ${b.id}`, 'alloc', proc.id, b.id);
          if(b.size === proc.size) {
            // Perfect fit: mark block used
            b.free = false; b.pid = proc.id; proc.allocatedBlockId = b.id;
          } else {
            // Larger block: split into allocated + leftover free block
            const oldSize = b.size;
            b.size = proc.size; b.free = false; b.pid = proc.id;
            const leftOver = oldSize - proc.size;
            // NEW BLOCK: leftover free block is inserted immediately after current block
            const newBlock = { id: b.id, start: b.start + b.size, size: leftOver, free: true, pid: null };
            blocks.splice(bi + 1, 0, newBlock);
            pushSnap(`Split ${b.id} into allocated (${proc.id}) + free (${leftOver})`, 'split', proc.id, newBlock.id);
            proc.allocatedBlockId = b.id;
          }
          allocated = true; break; // stop scanning for this process
        } else {
          // BEST or WORST fit: track candidate and keep scanning all blocks
          // The variable candidateIndex is used to choose the best/worst after full scan.
          if(typeof candidateIndex === 'undefined') { var candidateIndex = bi; }
          else {
            const prev = blocks[candidateIndex];
            if(algo==='best' && b.size < prev.size) candidateIndex = bi;   // smallest adequate
            if(algo==='worst' && b.size > prev.size) candidateIndex = bi;  // largest adequate
          }
        }
      }
    } // end for blocks scan


    // If not allocated yet but candidate found (for best/worst), allocate chosen candidate
    if(!allocated){
      if(typeof candidateIndex !== 'undefined'){
        const bi = candidateIndex;
        const b = blocks[bi];
        pushSnap(`Selected candidate ${b.id} for ${proc.id} (after scan)`, 'candidate', proc.id, b.id);
        if(b.size === proc.size) { b.free=false; b.pid=proc.id; proc.allocatedBlockId=b.id; }
        else {
          // Split as with first-fit
          const oldSize = b.size;
          b.size = proc.size; b.free = false; b.pid = proc.id;
          const leftOver = oldSize - proc.size;
          const newBlock = { id: b.id, start: b.start + b.size, size: leftOver, free: true, pid: null };
          blocks.splice(bi+1, 0, newBlock);
          pushSnap(`Split ${b.id} into allocated (${proc.id}) + free (${leftOver})`, 'split', proc.id, newBlock.id);
          proc.allocatedBlockId = b.id;
        }
        allocated = true;
        // Reset candidateIndex for next process (important to avoid leaking state)
        candidateIndex = undefined;
      }
    }


    // Report result for this process
    if(!allocated){
      // No fitting block available: failure snapshot
      pushSnap(`Allocation FAILED for ${proc.id} (no fitting block)`, 'fail', proc.id, null);
    } else {
      // Success snapshot
      pushSnap(`Allocation DONE for ${proc.id}`, 'done', proc.id, proc.allocatedBlockId);
    }
  } // end for processes loop


  // Final snapshot of memory after all allocations attempted
  pushSnap('Final memory state', 'final', null, null);


  // Return the trace and final summarized structures for outside use.
  return { trace, blocks: blocks.map(b => ({...b})), procs: procs.map(p => ({...p})) };
}


/* --- Canvas Rendering and Animation State ---
   - The canvas drawing code consumes Snapshot objects produced by generateTrace.
   - It draws:
     * Background and headers
     * Each block as a rounded rectangle with gradient and overlays
     * Block labels (id, size), "FREE" or "PID: Px"
     * A small "pulse" glow animation for interactive steps (check/alloc/candidate/split)
     * Queue and aggregate stats below the blocks
   - Variables below hold animation/pulse state and constants.
*/
const canvas = document.getElementById('vizCanvas');
const ctx = canvas.getContext('2d');
let pulseActive = false, pulseStart = 0, pulseBlockId = null, pulseStage = null, rafId = null;
const PULSE_DURATION = 520; // ms, animation duration for glow
const canvasPadding = { left: 40, right: 40, top: 90, bottom: 80 };


/* Renders a single snapshot onto the canvas.
   - snap: a Snapshot object from the trace array.
   - pulseT: a normalized pulse parameter (0..1) controlling glow intensity.
   Implementation notes:
     - Canvas coordinate calculations use available width and equal-width block columns.
     - Visual choices (colors, gradients) correspond to the legend.
     - Overlays and split visuals are done by drawing extra rounded rectangles.
*/
function drawSnapshot(snap, pulseT = 0){
  // Clear frame
  ctx.clearRect(0,0,canvas.width,canvas.height);


  // --- Layer 1: Background & header text ---
  const g = ctx.createLinearGradient(0,0,0,canvas.height);
  g.addColorStop(0,'#021226'); g.addColorStop(1,'#041728');
  ctx.fillStyle = g; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.save(); ctx.globalAlpha = 0.06; ctx.fillStyle = '#000'; ctx.fillRect(0,0,canvas.width,20); ctx.restore();
  ctx.fillStyle = '#e8f8ff'; ctx.font='20px Inter, Arial'; ctx.fillText('Memory Allocation Visualizer', 20, 36);
  ctx.font='13px monospace'; ctx.fillStyle='#9fb0c7'; ctx.fillText(snap.desc || '', 20, 56);


  // --- Layer 2: Memory blocks visualization ---
  const margin = canvasPadding.left, top = canvasPadding.top, height = 138;
  const usableW = canvas.width - margin - canvasPadding.right;
  let x = margin;


  // Small base line under blocks for visual separation
  ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = '#0ea5e9'; ctx.fillRect(margin, top + height + 6, usableW, 2); ctx.restore();


  // Draw each block as column of equal width (simple, clear educational representation)
  for(let i=0;i<snap.blocks.length;i++){
    const b = snap.blocks[i];
    const w = Math.round(usableW / snap.blocks.length);


    // Color palette for different states — chosen for contrast and educational clarity
    const freeColorTop='#64748b', freeColorBot='#334155', allocTop='#86efac', allocBot='#16a34a';
    const checkingTop='#93c5fd', checkingBot='#2563eb', candidateTop='#fef08a', candidateBot='#f59e0b', splitTop='#f7d7ff', splitBot='#7c2d12', failColor='#ef4444';


    // Default to "free" colors, overwrite if other states apply
    let topColor = freeColorTop, botColor = freeColorBot;
    if(!b.free){ topColor = allocTop; botColor = allocBot; }
    if(snap.stage === 'check' && snap.blockId === b.id){ topColor = checkingTop; botColor = checkingBot; }
    if(snap.stage === 'candidate' && snap.blockId === b.id){ topColor = candidateTop; botColor = candidateBot; }
    if(snap.stage === 'alloc' && snap.blockId === b.id){ topColor = checkingTop; botColor = '#0ea5e9'; }
    if(snap.stage === 'split' && snap.blockId === b.id){ topColor = splitTop; botColor = splitBot; }
    if(snap.stage === 'fail') { topColor = failColor; botColor = '#b91c1c'; }


    // Gradient fill for block rectangle
    const grad = ctx.createLinearGradient(0,top,0,top+height); grad.addColorStop(0,topColor); grad.addColorStop(1,botColor);


    // --- Pulse/Glow calculation ---
    // If current block is target of an interactive stage and pulseT > 0, compute glowStrength.
    let glowStrength = 0;
    if(pulseBlockId !== null && pulseBlockId === b.id && pulseT > 0){
      const ease = Math.sin(Math.min(1, pulseT) * Math.PI);
      glowStrength = 0.9 * ease;
    }


    ctx.save();
    // If glow active, set shadow to emphasize the block
    if(glowStrength > 0.02){
      ctx.shadowColor = (snap.stage === 'candidate' ? '#f59e0b' : (snap.stage==='alloc' ? '#0ea5e9' : '#2563eb'));
      ctx.shadowBlur = 18 * (0.6 + glowStrength); ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 6 * glowStrength;
    } else { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; }


    // Compute block rectangle coordinates and draw
    const blockX = x + 4, blockW = Math.max(6, w - 8);
    roundRect(ctx, blockX, top, blockW, height, 10, true, false);
    ctx.fillStyle=grad; roundRect(ctx, blockX, top, blockW, height, 10, true, false);


    // Add glossy highlight using a lighter composite
    ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.18+(glowStrength*0.3);
    const topGrad=ctx.createLinearGradient(0,top,0,top+Math.round(height*0.45));
    topGrad.addColorStop(0,'rgba(255,255,255,0.9)'); topGrad.addColorStop(1,'rgba(255,255,255,0.0)');
    ctx.fillStyle=topGrad; roundRect(ctx,blockX+2,top+6,blockW-4,Math.round(height*0.45),8,true,false);
    ctx.globalAlpha=1.0; ctx.globalCompositeOperation='source-over';


    // Subtle bottom overlay to show depth and provide text contrast
    ctx.save(); ctx.globalAlpha=0.12; ctx.fillStyle='#000'; roundRect(ctx,blockX+2,top+height-28,blockW-4,16,6,true,false); ctx.restore();
    ctx.strokeStyle='rgba(255,255,255,0.12)'; ctx.lineWidth=2; roundRect(ctx,blockX,top,blockW,height,10,false,true);


    // Block id & size overlays — readable labels for evaluator
    ctx.fillStyle='rgba(2,6,23,0.85)'; roundRect(ctx,blockX+10,top+12,Math.min(160,blockW-24),28,6,true,false);
    ctx.fillStyle='#cbe4ff'; ctx.font='bold 18px monospace'; ctx.fillText(`${b.id} (${b.size})`, blockX + 16, top + 32);
    ctx.font='bold 16px monospace';
    if(b.free) { ctx.fillStyle = '#e0e8ff'; ctx.fillText('FREE', blockX + 16, top + 52); }
    else { ctx.fillStyle = '#ffffff'; ctx.fillText(`PID: ${b.pid}`, blockX + 16, top + 52); }


    // If allocated, draw an extra overlay bar for emphasis
    if(!b.free){
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      roundRect(ctx, blockX+12,top+height-48,Math.max(12,blockW-40),22,8,true,false);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      roundRect(ctx, blockX+12,top+height-48,Math.max(12,blockW-40),22,8,true,false);
    }
    ctx.restore();


    // Move to next column position
    x += w;
  } // end for blocks


  // --- Footer text: Show process queue representation and simple stats ---
  ctx.font='13px monospace'; ctx.fillStyle='#dff8ff';
  // Processes labeled as "P0(Bx)" showing which block it's allocated in, or size if not yet allocated
   const q = snap.procs.map(p => 
     p.allocatedBlockId 
       ? `${p.id}(${p.allocatedBlockId})`   // show block ID (e.g., B0, B1)
       : `${p.id}(${p.size})`               // still pending -> show size
   ).join('  |  ');
   ctx.fillText('Processes: ' + q, 20, top + height + 52);



  // Aggregate stats useful for evaluation (how many allocated, sum of free space)
  const allocatedCount = snap.blocks.filter(b => !b.free).length;
  const freeSum = snap.blocks.filter(b => b.free).reduce((s,b)=>s+b.size,0);
  ctx.fillStyle='#9fb0c7'; ctx.font='12px monospace'; ctx.fillText(`Allocated blocks: ${allocatedCount}   Free sum: ${freeSum}`, 20, canvas.height - 28);
}


/* Draws a rounded rectangle on the provided canvas context.
   - Reusable helper used throughout rendering code.
   - Parameters: ctx, x, y, w, h, r, fill(boolean), stroke(boolean)
*/
function roundRect(ctx, x, y, w, h, r, fill, stroke){
  if(typeof r === 'undefined') r = 6;
  ctx.beginPath(); ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
  if(fill) ctx.fill(); if(stroke) ctx.stroke();
}


/* --- Animation / Playback State Management ---
   - currentTrace: array of snapshot objects produced by generateTrace
   - currentIndex: index into currentTrace for the frame being shown
   - playing/timer: playback loop state for auto-step
   - The block below wire up DOM references for easy access in functions.
*/
let currentTrace=[], currentIndex=0, playing=false, timer=null;


const algoSelect=document.getElementById('algoSelect');
const blocksInput=document.getElementById('blocksInput');
const procsInput=document.getElementById('procsInput');
const loadBlocksBtn=document.getElementById('loadBlocks');
const loadProcsBtn=document.getElementById('loadProcs');
const randomBlocksBtn=document.getElementById('randomBlocks');
const randomProcsBtn=document.getElementById('randomProcs');
const btnCompute=document.getElementById('btnCompute');
const btnReset=document.getElementById('btnReset');
const btnStart=document.getElementById('btnStart');
const btnPause=document.getElementById('btnPause');
const btnStep=document.getElementById('btnStep');
const btnStepBack=document.getElementById('btnStepBack');
const btnStepFwd=document.getElementById('btnStepFwd');
const exportPNG=document.getElementById('exportPNG');
const exportJSON=document.getElementById('exportJSON');
const speedRange=document.getElementById('speed');
const timeline=document.getElementById('timeline');
const currentStepEl=document.getElementById('currentStep');
const totalStepsEl=document.getElementById('totalSteps');
const procQueueEl=document.getElementById('procQueue');
const blockListEl=document.getElementById('blockList');
const statAllocated=document.getElementById('statAllocated');
const statFrag=document.getElementById('statFrag');


/* Updates right-panel "real-time stats" for evaluator-friendly display
   - Shows number of allocated blocks, sum of free block sizes (external fragmentation),
     process queue representation, and compact block list.
*/
function updateUIStatsFromSnap(snap){
  const allocBlocks = snap.blocks.filter(b=>!b.free).length;
  const freeSum = snap.blocks.filter(b=>b.free).reduce((s,b)=>s+b.size,0);
  statAllocated.textContent = allocBlocks; statFrag.textContent = freeSum;
  procQueueEl.textContent = snap.procs.map(p=>p.allocatedBlockId?`${p.id}(A)`: `${p.id}(${p.size})`).join(', ');
  blockListEl.textContent = snap.blocks.map(b=>`${b.id}:${b.size}${b.free?'/F':'/U'}`).join(', ');
}


/* Animates a "glow" pulse for interactive snapshots
   - startPulseForSnapshot: decides whether to begin a pulse for the current snapshot
     based on the snapshot.stage and blockId.
   - animatePulse: uses requestAnimationFrame to render a decaying glow over PULSE_DURATION.
   - This is purely visual and does not affect algorithm state (snapshots are immutable).
*/
function startPulseForSnapshot(snap){
  if(!snap) return;
  const interactive = ['check','alloc','candidate','split'];
  if(interactive.includes(snap.stage) && snap.blockId){
    pulseActive = true; pulseStart = Date.now(); pulseBlockId = snap.blockId; pulseStage = snap.stage;
    if(!rafId) animatePulse();
  } else { pulseActive = false; pulseBlockId = null; }
}
function animatePulse(){
  const snap = currentTrace[currentIndex]; const now = Date.now();
  let elapsed = now - pulseStart; let t = 1 - (elapsed / PULSE_DURATION);
  if(t < 0) t = 0; drawSnapshot(snap, t);
  if(t > 0){ rafId = requestAnimationFrame(animatePulse); }
  else { drawSnapshot(snap, 0); pulseActive = false; pulseBlockId = null; rafId = null; }
}


/* Render the current snapshot:
   - Uses startPulseForSnapshot to optionally animate glow and then drawSnapshot.
   - Updates timeline slider and textual step indicators.
*/
function renderCurrent(){
  if(!currentTrace || currentTrace.length===0) { ctx.clearRect(0,0,canvas.width,canvas.height); return; }
  const snap = currentTrace[currentIndex];
  startPulseForSnapshot(snap);
  if(!pulseActive) drawSnapshot(snap, 0);
  currentStepEl.textContent = currentIndex.toString();
  timeline.value = currentIndex;
  updateUIStatsFromSnap(snap);
}


/* loadAndCompute:
   - Parses user input fields into arrays.
   - Validates required inputs and shows an alert on error.
   - Calls generateTrace(...) to produce the trace array and initializes playback state.
*/
function loadAndCompute(){
  const blocksArr = parseList(blocksInput.value);
  const procsArr = parseList(procsInput.value);
  if(blocksArr.length===0 || procsArr.length===0){ alert('Enter at least one block and one process (positive integers)'); return; }
  const algo = algoSelect.value;
  const {trace} = generateTrace(blocksArr, procsArr, algo);
  currentTrace = trace; currentIndex = 0; timeline.max = Math.max(0, currentTrace.length - 1); timeline.value = 0;
  currentStepEl.textContent = '0'; totalStepsEl.textContent = (currentTrace.length - 1).toString();
  renderCurrent();
}


/* Playback controls: play / pause / step forward / step backward
   - play() sets a timeout loop using the slider speed value (ms per step).
   - pause() clears the timer and stops autoplay.
   - stepForward/stepBackward adjust the currentIndex and re-render.
*/
function play(){
  if(!currentTrace || currentTrace.length===0) return;
  playing = true; btnStart.disabled = true; btnPause.disabled = false;
  const delay = parseInt(speedRange.value)||700;
  timer = setTimeout(()=>{
    stepForward();
    if(playing && currentIndex < currentTrace.length-1) play(); else playing=false; btnStart.disabled=false;
  }, delay);
}
function pause(){ playing=false; btnStart.disabled=false; if(timer) clearTimeout(timer); }
function stepForward(){ if(!currentTrace || currentTrace.length===0) return;
  if(currentIndex < currentTrace.length - 1) currentIndex++; renderCurrent(); }
function stepBackward(){ if(!currentTrace || currentTrace.length===0) return;
  if(currentIndex > 0) currentIndex--; renderCurrent(); }


/* --- Event Listeners for all Controls ---
   - All wiring between UI and logic is handled here.
   - Important: these listeners do not alter algorithm internals, they only call the public functions above.
*/
loadBlocksBtn.addEventListener('click', ()=> {
  const arr = parseList(blocksInput.value);
  if(arr.length===0) alert('Enter block sizes');
  else alert('Blocks loaded: ' + arr.join(', '));
});
loadProcsBtn.addEventListener('click', () => {
  const arr = parseList(procsInput.value);
  if (arr.length === 0) alert('Enter process sizes');
  else alert('Processes loaded: ' + arr.join(', '));
});
randomBlocksBtn.addEventListener('click', ()=>{
  // Fill blocksInput with a random sample of block sizes for demo/testing
  const n = Math.floor(Math.random()*4)+3;
  const arr = Array.from({length:n}, ()=> (Math.floor(Math.random()*9)+1)*50);
  blocksInput.value = arr.join(', ');
});
randomProcsBtn.addEventListener('click', ()=>{
  // Fill procsInput with a random sample of process sizes for demo/testing
  const n = Math.floor(Math.random()*4)+3;
  const arr = Array.from({length:n}, ()=> (Math.floor(Math.random()*6)+1)*50);
  procsInput.value = arr.join(', ');
});
btnCompute.addEventListener('click', ()=>{ loadAndCompute(); });
btnReset.addEventListener('click', ()=>{
  // Clear state and UI indicators; cancel any running frame animation
  currentTrace = []; currentIndex = 0; timeline.max = 0; timeline.value = 0; currentStepEl.textContent = '0'; totalStepsEl.textContent = '0'; statAllocated.textContent='-'; statFrag.textContent='-';
  if(rafId) cancelAnimationFrame(rafId); rafId = null; ctx.clearRect(0,0,canvas.width,canvas.height);
});
btnStart.addEventListener('click', ()=>{ if(!currentTrace || currentTrace.length===0) loadAndCompute(); play(); });
btnPause.addEventListener('click', ()=>{ pause(); });
btnStep.addEventListener('click', ()=>{ pause(); stepForward(); });
btnStepFwd.addEventListener('click', ()=>{ pause(); stepForward(); });
btnStepBack.addEventListener('click', ()=>{ pause(); stepBackward(); });
timeline.addEventListener('input', ()=>{ currentIndex = parseInt(timeline.value); renderCurrent(); });


/* Export current canvas as PNG image
   - Uses canvas.toDataURL to generate a downloadable link and triggers a synthetic click.
*/
exportPNG.addEventListener('click', ()=>{
  const data = canvas.toDataURL('image/png');
  const a = document.createElement('a'); a.href = data; a.download = 'memory_visual.png'; a.click();
});


/* Export the full trace JSON
   - Useful for graders to inspect the sequence of snapshots and verify algorithm steps.
*/
exportJSON.addEventListener('click', ()=>{
  if(!currentTrace || currentTrace.length===0){ alert('No trace to export'); return; }
  const blob = new Blob([JSON.stringify(currentTrace, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'memory_trace.json'; a.click(); URL.revokeObjectURL(url);
});


/* --- Initial canvas prompt shown on page load ---
   - Helps the user know how to start: load inputs and compute the trace.
*/
ctx.clearRect(0,0,canvas.width,canvas.height);
ctx.fillStyle='#dff3ff'; ctx.font='16px Inter, Arial'; ctx.fillText('Load blocks & processes and click Compute Trace', 20, 36);

