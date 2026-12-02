/* =========================================================================
   STORYCODE — Five-Phase Adventure   (v3 · consistent 3D isometric edition)
   A complete five-chapter adventure game for the Little Computer Lab (LCL) host.
   No frameworks, no external assets. Everything is drawn with Canvas.

   "3D" approach: a true-3D-projected isometric engine on Canvas 2D.
   Every object is built from 3D boxes / prisms / spheres with real
   height, lit faces, cast shadows, depth sorting, a floating-island world,
   animated water, day/dusk lighting, glow lights and particles.

   Sections
     1  Utilities & 3D projection helpers
     2  Story / dialogue / challenge DATA (separate from engine logic)
     3  StoryManager · SaveManager · Sfx
     4  WorldManager (map, entities, solids, interactables)
     5  Drawing: sprites, characters, buildings, ground cache
     6  Systems: Collision · Player · Companion · Particles · Interaction
     7  DialogueSystem
     8  UIManager (HUD, dialogue, menus, journal)
     9  ChallengeEngine (typing + computing)
    10  GameEngine (loop, camera, lighting, orchestration)
    11  Five-area progression and LCL host registration
   ========================================================================= */
(function () {
  'use strict';

  if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      r = Math.min(r || 0, w / 2, h / 2);
      this.moveTo(x + r, y);
      this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
    };
  }

  /* ======================================================================
     1. UTILITIES & 3D PROJECTION
     World space: x,y in tiles, z = height in pixels. Viewer looks from +x,+y.
     ====================================================================== */
  const SAVE_KEY = 'storycode_save_v2';
  const TW = 64, TH = 32;                 // iso tile size
  const MAP_W = 22, MAP_H = 16;
  const WATER_Z = -9, ISLE_DEPTH = 46;
  const TAU = Math.PI * 2;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const approach = (v, t, s) => (v < t ? Math.min(t, v + s) : Math.max(t, v - s));
  const isoX = (x, y) => (x - y) * TW / 2;
  const isoY = (x, y, z) => (x + y) * TH / 2 - (z || 0);
  const P = (x, y, z) => [isoX(x, y), isoY(x, y, z)];
  const rnd = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + (s || 0) * 74.7) * 43758.5453; return n - Math.floor(n); };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (f < 1) { r *= f; g *= f; b *= f; } else { const k = f - 1; r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }
  function poly(c, pts, fill, stroke, lw) {
    c.beginPath();
    for (let i = 0; i < pts.length; i++) { if (i) c.lineTo(pts[i][0], pts[i][1]); else c.moveTo(pts[i][0], pts[i][1]); }
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
  }
  function ell(c, x, y, rx, ry, fill) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fillStyle = fill; c.fill(); }
  function rr(c, x, y, w, h, r, fill) { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } }
  function diamond(c, x, y, z, fill) { poly(c, [P(x, y, z), P(x + 1, y, z), P(x + 1, y + 1, z), P(x, y + 1, z)], fill); }

  /** Lit 3D box. Left face = +y plane (lit), right face = +x plane (shaded), top = brightest. */
  function box(c, x0, y0, x1, y1, z0, z1, col, o) {
    o = o || {};
    const L = o.l || shade(col, 1.0), R = o.r || shade(col, 0.74), T = o.t || shade(col, 1.18);
    poly(c, [P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0), P(x1, y0, z0)], R);
    poly(c, [P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0)], L);
    poly(c, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], T);
    if (o.edge) {
      c.strokeStyle = o.edge; c.lineWidth = 1.2; c.beginPath();
      let p = P(x0, y1, z1); c.moveTo(p[0], p[1]); p = P(x1, y1, z1); c.lineTo(p[0], p[1]); p = P(x1, y0, z1); c.lineTo(p[0], p[1]); c.stroke();
    }
  }
  function shadowRect(c, x0, y0, x1, y1, h) {
    const s = h / 46;
    poly(c, [P(x0, y0, 0), P(x1, y0, 0), P(x1 + s, y0 + s * 0.35, 0), P(x1 + s, y1 + s * 0.35, 0), P(x0 + s, y1 + s * 0.35, 0), P(x0, y1, 0)], 'rgba(20,30,70,.26)');
  }
  function shadowDot(c, x, y, r) { ell(c, isoX(x, y) + r * 0.3, isoY(x, y) + 2, r, r * 0.5, 'rgba(20,30,70,.28)'); }
  function glowDot(c, x, y, r, rgb, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  function depthBehind(a, b) { // true if a must be drawn before (behind) b
    const aLX = a.x1 <= b.x0, aLY = a.y1 <= b.y0, aMX = a.x0 >= b.x1, aMY = a.y0 >= b.y1;
    if ((aLX && !aMY) || (aLY && !aMX)) return true;
    if ((aMX && !aLY) || (aMY && !aLX)) return false;
    return (a.x0 + a.x1 + a.y0 + a.y1) <= (b.x0 + b.x1 + b.y0 + b.y1);
  }
  function depthSort(list) { // topological painter's sort for axis-aligned footprints
    const n = list.length, order = [], st = new Uint8Array(n), before = [];
    for (let i = 0; i < n; i++) before.push([]);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (depthBehind(list[i], list[j])) before[j].push(i); else before[i].push(j);
    }
    const visit = (i) => { if (st[i]) return; st[i] = 1; const b = before[i]; for (let k = 0; k < b.length; k++) visit(b[k]); order.push(list[i]); };
    for (let i = 0; i < n; i++) visit(i);
    return order;
  }

  /* ======================================================================
     2. DATA — speakers, story events, challenges (no engine logic here)
     ====================================================================== */
  const SPEAKERS = {
    pip: { name: 'Pip', color: '#14877d', portrait: 'pip' },
    machine: { name: 'Power Station', color: '#b86a08', portrait: 'machine' },
    gate: { name: 'Bridge Gate', color: '#6a4fd0', portrait: 'gate' },
    sign: { name: 'Signpost', color: '#7a5230', portrait: 'sign' },
    mail: { name: 'Letter', color: '#7a5230', portrait: 'mail' }
  };

  /* Story events: { speaker, lines[], choices[], if, start, set, action, next }
     line = string | { who, text, if }.  cond = { flag, notFlag, decision:[id,choice], fragments } */
  const STORY = {
    intro: {
      speaker: 'pip',
      lines: ['Hello, Explorer! Welcome to Codehaven.',
        'Our world is powered by something called the Story Core.',
        'But something has gone wrong! The power station has stopped working.',
        'Can you help me find out why? Walk with W, A, S and D. Press SPACE to talk to things.'],
      set: { flags: { metPip: true } }
    },
    hint_station: { speaker: 'pip', lines: ['Follow the glowing ring to the power station.', 'The terminal next to it needs your help. Take your time!'] },
    hint_gate: { speaker: 'pip', lines: ['The bridge gate has power now!', 'Walk to the gate in the east and press SPACE.'] },
    hint_exit: { speaker: 'pip', lines: ['The bridge is open! Follow the path east to the Pattern Forest.'] },
    hint_wish: { speaker: 'pip', lines: ['Before we cross, I have a question for you.'], next: 'wish_intro' },
    station_look_off: { speaker: 'machine', lines: ['SYS.ERR... instructions scrambled.', { who: 'pip', text: 'Use the terminal beside it to restart the machine.' }] },
    station_look_on: { speaker: 'machine', lines: ['All systems running. Thank you, Explorer!'] },
    terminal_intro: {
      speaker: 'machine',
      lines: ['SYS.ERR... my instructions are scrambled!', 'Please type the activation words to restart me.',
        { who: 'pip', text: "Let's do it together. There is no rush!" }],
      action: 'runTerminal'
    },
    terminal_done: { speaker: 'machine', lines: ['Restart complete. Thank you!'] },
    station_online: {
      speaker: 'machine',
      lines: ['RESTART COMPLETE. The lights are back on!', 'Searching memory... an old message was found.',
        { who: 'pip', text: 'It says: "Please help the village. Everyone is counting on you."' },
        { who: 'pip', text: 'What should we do first?' }],
      choices: [
        { text: 'Help the inventor repair the village bridge', set: { decision: ['village_help', 'bridge'] }, next: 'decision_ack' },
        { text: 'Help the villagers restore their homes', set: { decision: ['village_help', 'homes'] }, next: 'decision_ack' }
      ]
    },
    decision_ack: {
      speaker: 'pip',
      lines: [{ text: 'Great idea! The inventor will love a bridge that works.', if: { decision: ['village_help', 'bridge'] } },
        { text: 'Kind choice! The villagers will love their warm, bright homes.', if: { decision: ['village_help', 'homes'] } }],
      action: 'giveFragment'
    },
    fragment_ack: {
      speaker: 'pip',
      lines: ['You found a Story Core fragment! It was hiding inside the station.', 'Look! Power is flowing to the bridge gate. Let us go and try it.'],
      set: { flags: { gatePowered: true } }
    },
    gate_nopower: { speaker: 'gate', lines: ['LOCKED. No power is reaching me.', { who: 'pip', text: 'The power station might help. Find the terminal!' }] },
    gate_ready: { speaker: 'gate', lines: ['POWER OK. Before I open, I need a safety check.'], action: 'runGate' },
    bridge_open: {
      speaker: 'gate',
      start: { flags: { bridgeOpen: true } },
      lines: ['SAFETY CHECK PASSED. The bridge is open!',
        { who: 'pip', text: "Hooray! The inventor's bridge works again, thanks to you!", if: { decision: ['village_help', 'bridge'] } },
        { who: 'pip', text: 'Hooray! Now the villagers can visit each other again, thanks to you!', if: { decision: ['village_help', 'homes'] } }],
      next: 'wish_intro'
    },
    wish_intro: { speaker: 'pip', lines: ['One more thing before we cross.', 'What would you like to see in the restored village?'], action: 'runWish' },
    wish_ack: { speaker: 'pip', lines: ['What a wonderful idea! I will remember it.', 'Now follow the path over the bridge. The Pattern Forest is waiting.'], set: { flags: { wishDone: true } } },
    exit_hook: {
      speaker: 'pip',
      lines: ['Codehaven is beginning to wake up again.', 'But something strange is happening deep inside the Pattern Forest...'],
      action: 'finishPhase1'
    },
    sign: { speaker: 'sign', lines: ['Welcome to Codehaven!', 'Power Station: down the road. Bridge: to the east.'] },
    mailbox: { speaker: 'mail', lines: ['A letter: "Dear Explorer, the Story Core keeps every machine working. Please keep it safe."'] },

    forest_intro: { speaker: 'pip', lines: ['Welcome to the Pattern Forest!', 'The trees have forgotten their repeating patterns. The forest lights cannot find their colours.', 'Let us help the forest remember how its patterns work.'] },
    forest_console: { speaker: 'pip', lines: ['The Pattern Beacon is waiting for your help.', 'Solve its little puzzles and the forest colours will return.'], action: 'runForest' },
    forest_choice: { speaker: 'pip', lines: ['The colours are coming back!', 'What should we help first?'], choices: [
      { text: 'Help the little forest creatures find their homes', set: { decision: ['forest_help', 'creatures'] }, next: 'forest_ack' },
      { text: 'Repair the colourful paths for everyone', set: { decision: ['forest_help', 'paths'] }, next: 'forest_ack' }
    ] },
    forest_ack: { speaker: 'pip', lines: [
      { text: 'The forest friends will have safe, bright homes. Lovely thinking!', if: { decision: ['forest_help', 'creatures'] } },
      { text: 'Now everyone can follow the colourful paths. Great teamwork!', if: { decision: ['forest_help', 'paths'] } }
    ], action: 'finishForest' },
    forest_complete: { speaker: 'pip', lines: ['The forest patterns are shining again.', 'I can see a lighthouse blinking beyond the trees!'] },

    lighthouse_intro: { speaker: 'pip', lines: ['We made it to the Logic Lighthouse!', 'A storm scrambled its safety signals. Boats need a clear light to find the harbour.', 'We must check the steps and make the signal shine in the right order.'] },
    lighthouse_console: { speaker: 'pip', lines: ['The lighthouse controls are ready.', 'Use careful thinking to guide the light safely across the water.'], action: 'runLighthouse' },
    lighthouse_choice: { speaker: 'pip', lines: ['The beacon is shining!', 'How should the lighthouse send its message?'], choices: [
      { text: 'Use one steady, safe beam', set: { decision: ['lighthouse_plan', 'steady'] }, next: 'lighthouse_ack' },
      { text: 'Send a friendly pattern of light signals', set: { decision: ['lighthouse_plan', 'signals'] }, next: 'lighthouse_ack' }
    ] },
    lighthouse_ack: { speaker: 'pip', lines: [
      { text: 'A steady beam will help every boat see the way.', if: { decision: ['lighthouse_plan', 'steady'] } },
      { text: 'Those friendly signals will help the harbour understand.', if: { decision: ['lighthouse_plan', 'signals'] } }
    ], action: 'finishLighthouse' },
    lighthouse_complete: { speaker: 'pip', lines: ['The harbour lights are safe again.', 'A tiny signal is blinking from the Circuit Caves below us.'] },

    caves_intro: { speaker: 'pip', lines: ['These are the Circuit Caves!', 'The glowing crystals are connected by little pathways. Some wires have come loose.', 'We need to find the bugs and reconnect the right pieces.'] },
    caves_console: { speaker: 'pip', lines: ['The crystal control panel is waiting.', 'Look closely, check each step and help the energy flow again.'], action: 'runCaves' },
    caves_choice: { speaker: 'pip', lines: ['The crystals are glowing together again!', 'Which part should we rescue first?'], choices: [
      { text: 'Save the tiny night-light crystals', set: { decision: ['cave_rescue', 'lights'] }, next: 'caves_ack' },
      { text: 'Help the little cave creatures', set: { decision: ['cave_rescue', 'creatures'] }, next: 'caves_ack' }
    ] },
    caves_ack: { speaker: 'pip', lines: [
      { text: 'Those little lights will make the cave feel cosy.', if: { decision: ['cave_rescue', 'lights'] } },
      { text: 'The cave creatures will be so happy you helped.', if: { decision: ['cave_rescue', 'creatures'] } }
    ], action: 'finishCaves' },
    caves_complete: { speaker: 'pip', lines: ['The crystal circuits are connected.', 'The path to the Story Core Citadel is open. Our last adventure is ahead!'] },

    citadel_intro: { speaker: 'pip', lines: ['We have reached the Story Core Citadel!', 'All the fragments we found belong here. The Core can bring Codehaven back to life.', 'Let us put the instructions in order and wake it up together.'] },
    citadel_console: { speaker: 'pip', lines: ['The Story Core is ready for its final check.', 'Use everything you have learned: type carefully, spot patterns and plan each step.'], action: 'runCitadel' },
    citadel_choice: { speaker: 'pip', lines: ['The Story Core is awake!', 'How should its power be used?'], choices: [
      { text: 'Share its power with every part of Codehaven', set: { decision: ['core_choice', 'share'] }, next: 'citadel_ack' },
      { text: 'Keep a little power safe for future explorers', set: { decision: ['core_choice', 'protect'] }, next: 'citadel_ack' }
    ] },
    citadel_ack: { speaker: 'pip', lines: [
      { text: 'Sharing power will help every place shine together.', if: { decision: ['core_choice', 'share'] } },
      { text: 'Keeping a safe reserve will help future explorers too.', if: { decision: ['core_choice', 'protect'] } }
    ], action: 'finishCitadel' },
    citadel_complete: { speaker: 'pip', lines: ['You did it, Explorer. The Story Core is whole again!', 'Every choice you made helped shape the Codehaven we have restored.'] },
    portal_locked: { speaker: 'pip', lines: ['The way ahead is still quiet.', 'Find the glowing control panel and finish this chapter first.'] },
    area_landmark: { speaker: 'pip', lines: ['Look at this wonderful place!', 'The same Story Core energy flows through every part of Codehaven.'] }
  };

  const CONSEQUENCE = {
    bridge: 'Because you helped the inventor, the bridge is hung with new lanterns.',
    homes: 'Because you helped the villagers, every window in the village glows.'
  };

  // The five chapters share one isometric renderer, player controller and challenge engine.
  // Phases 2–5 extend the supplied Phase 1 brief with a connected, child-friendly story arc.
  const PHASES = [
    { id: 'welcome_village', number: 1, name: 'Welcome Village', theme: 'village', prefix: 'village', chain: 'terminal', objective: 'Restore the village power station', completeFlag: 'phase1Complete', next: 'pattern_forest' },
    { id: 'pattern_forest', number: 2, name: 'Pattern Forest', theme: 'forest', prefix: 'forest', chain: 'forest', objective: 'Restore the forest patterns', completeFlag: 'phase2Complete', next: 'logic_lighthouse' },
    { id: 'logic_lighthouse', number: 3, name: 'Logic Lighthouse', theme: 'lighthouse', prefix: 'lighthouse', chain: 'lighthouse', objective: 'Light the safe way home', completeFlag: 'phase3Complete', next: 'circuit_caves' },
    { id: 'circuit_caves', number: 4, name: 'Circuit Caves', theme: 'caves', prefix: 'caves', chain: 'caves', objective: 'Reconnect the crystal circuits', completeFlag: 'phase4Complete', next: 'story_core_citadel' },
    { id: 'story_core_citadel', number: 5, name: 'Story Core Citadel', theme: 'citadel', prefix: 'citadel', chain: 'citadel', objective: 'Rebuild the Story Core', completeFlag: 'phase5Complete', next: null }
  ];
  const PHASE_BY_ID = {};
  PHASES.forEach((p) => { PHASE_BY_ID[p.id] = p; });
  const ENDINGS = [
    ['The Lantern Keeper', 'You made a world where every path is bright and every neighbour feels welcome.'],
    ['The Curious Gardener', 'You made a world full of colour, careful ideas and friendly discoveries.'],
    ['The Brave Pathfinder', 'You made a world where people help one another find the safest way forward.'],
    ['The Keeper of Kindness', 'You made a world where bright ideas and kind choices travel together.'],
    ['The Pattern Painter', 'You made a world filled with playful patterns and places for everyone.'],
    ['The Lighthouse Friend', 'You made a world where a steady light helps every traveller feel safe.'],
    ['The Forest Guardian', 'You made a world where nature, machines and neighbours work as a team.'],
    ['The Gentle Inventor', 'You made a world where thoughtful inventions make life kinder.'],
    ['The Circuit Gardener', 'You made a world where clever connections help every little thing grow.'],
    ['The Story Weaver', 'You made a world where every voice adds a new colour to the story.'],
    ['The Helpful Hero', 'You made a world where people share their skills and solve problems together.'],
    ['The Bright Dreamer', 'You made a world powered by imagination, courage and friendship.'],
    ['The Careful Coder', 'You made a world where checking, testing and trying again make great things happen.'],
    ['The Rainbow Engineer', 'You made a world full of different ideas that fit together beautifully.'],
    ['The Heart of Codehaven', 'You made a world where kindness guides every clever choice.'],
    ['The StoryCode Legend', 'You brought every part of Codehaven together in your own remarkable way.']
  ];

  const CH = {
    t_letters: { cat: 'type', kind: 'letters', title: 'Wake up the keyboard', prompt: 'Press each glowing letter on your keyboard.', letters: ['R', 'O', 'B'], hint: 'Look at the glowing letter, then find the same letter on your keyboard.' },
    t_word: { cat: 'type', kind: 'word', title: 'Type the code word', prompt: 'Type this word to wake the terminal:', target: 'ROBOT', hint: 'One letter at a time: R, O, B, O, T.' },
    t_missing: { cat: 'type', kind: 'missing', title: 'Fix the broken word', prompt: 'One letter fell out! Type the missing letter.', pattern: 'R_BOT', answer: 'O', hint: 'Say it slowly: R... BOT. What sound is in the middle?' },
    t_sentence: { cat: 'type', kind: 'sentence', title: 'Type the message', prompt: 'Type this sentence:', target: 'The robot found a key.', hint: 'Go slowly and match every letter. Do not forget the full stop!' },
    t_say: { cat: 'type', kind: 'creative', store: 'say_machine', title: 'Say hello', prompt: 'What should Pip say to the broken machine?', placeholder: 'Pip says...', starters: ['Hello, machine!', 'You can do it!', 'Wake up, please!'], hint: 'Any kind words work. You could try: Hello, machine!' },
    c_seq: { cat: 'think', kind: 'sequence', title: 'Guide Pip to the power cell', prompt: 'Put the cards in order so Pip reaches the glowing power cell.', hint: 'Pip starts facing up. Go forward twice, turn right, then go forward once.' },
    c_pattern: { cat: 'think', kind: 'pattern', title: 'Finish the light pattern', prompt: 'The gate lights repeat a pattern. What comes next?', hint: 'Look at the first two lights. They keep repeating: red, blue, red, blue...' },
    c_debug: { cat: 'think', kind: 'debug', title: 'Find the bug', prompt: "Pip's plan to charge his battery has one wrong step. Tap it!", steps: ['Walk to the charger.', 'Plug in the cable.', 'Eat a sandwich.', 'Wait for the battery.'], wrong: 2, hint: 'Which step does a robot not need? Robots do not eat sandwiches!' },
    c_mc: { cat: 'think', kind: 'mc', title: 'Think it through', prompt: 'Pip needs to cross a bridge. What should Pip check first?', options: ['If the bridge is safe to stand on', 'What colour the bridge is', 'How many clouds are in the sky'], correct: 0, wrong: 'Hmm, think about staying safe first.', hint: 'Which answer keeps Pip safe?' },
    t_wish: { cat: 'type', kind: 'creative', store: 'village_wish', title: "Pip's journal", prompt: 'What would you like to see in the restored village?', placeholder: 'I would like to see...', starters: ['A big playground', 'Lots of flowers', 'A friendly dragon'], hint: 'There are no wrong answers. Write any idea you like!' },
    f_word: { cat: 'type', kind: 'word', title: 'Name the forest', prompt: 'Type the word that tells us where we are:', target: 'FOREST', hint: 'Read the letters slowly: F, O, R, E, S, T.' },
    f_pattern: { cat: 'think', kind: 'pattern', title: 'Restore the colour pattern', prompt: 'The forest lights repeat. Which light comes next?', hint: 'The colours take turns: red, blue, red, blue.', success: 'Yes! You spotted the repeating forest colours.' },
    f_debug: { cat: 'think', kind: 'debug', title: 'Find the forest bug', prompt: 'One instruction does not belong in the plan to water a tree. Tap it!', steps: ['Find the little tree.', 'Pour on some water.', 'Put the watering can on your head.', 'Give the tree some sunshine.'], wrong: 2, hint: 'Which step would not help the tree grow?', success: 'Bug found! The watering can belongs in your hand, not on your head.' },
    l_sentence: { cat: 'type', kind: 'sentence', title: 'Send a lighthouse message', prompt: 'Type the safety message:', target: 'The light is safe.', hint: 'Take your time. Remember the capital T and the full stop.' },
    l_mc: { cat: 'think', kind: 'mc', title: 'Check the lighthouse', prompt: 'The lighthouse light is dark. What should we check first?', options: ['The colour of the roof', 'The power and the switch', 'The number of seagulls'], correct: 1, wrong: 'Try again. Think about what makes a light work.', hint: 'A light needs power and a working switch.', success: 'Yes! Checking the power and switch is a sensible first step.' },
    l_sequence: { cat: 'think', kind: 'sequence', title: 'Guide the safe signal', prompt: 'Put the instructions in order to send the signal to the harbour.', hint: 'Start by moving forward twice, turn right, then move forward once.', success: 'The safe signal reached the harbour. Well programmed!' },
    c_word: { cat: 'type', kind: 'word', title: 'Wake the crystals', prompt: 'Type the word on the crystal panel:', target: 'CIRCUIT', hint: 'A circuit connects things. Type C, I, R, C, U, I, T.' },
    c_debug: { cat: 'think', kind: 'debug', title: 'Repair the circuit plan', prompt: 'One step could break the crystal circuit. Tap the unsafe step!', steps: ['Check the power is off.', 'Connect the matching wires.', 'Pull every wire out.', 'Test the switch gently.'], wrong: 2, hint: 'Which step would undo all the careful work?', success: 'Bug found! Pulling out every wire would break the circuit.' },
    c_pattern: { cat: 'think', kind: 'pattern', title: 'Match the crystal lights', prompt: 'The cave crystals glow in a repeating pattern. What comes next?', hint: 'The two colours keep taking turns.', success: 'The crystal lights are following their pattern again!' },
    s_sentence: { cat: 'type', kind: 'sentence', title: 'Write the Core message', prompt: 'Type the Story Core message:', target: 'Every story begins with an idea.', hint: 'Look carefully at each word. You can use Backspace to fix a letter.' },
    s_sequence: { cat: 'think', kind: 'sequence', title: 'Build the Core instructions', prompt: 'Arrange the steps so Pip reaches the glowing Story Core.', hint: 'Move forward twice, turn right, then move forward once.', success: 'Pip reached the Story Core. Excellent instructions!' },
    s_mc: { cat: 'think', kind: 'mc', title: 'One final check', prompt: 'Before starting a machine, what is a good first step?', options: ['Check the instructions and stay safe', 'Press every button at once', 'Guess and walk away'], correct: 0, wrong: 'Try again. Good coders think and check before they start.', hint: 'Read the instructions and make sure it is safe.', success: 'Yes! Good coders check the instructions first.' },
    s_wish: { cat: 'type', kind: 'creative', store: 'citadel_message', title: 'Add your words to Codehaven', prompt: 'What message should the Story Core remember about teamwork?', placeholder: 'Teamwork means...', starters: ['We help one another', 'Every idea matters', 'We can try again'], hint: 'Write a short message of your own. Pip will save it in the Story Core.' }
  };
  Object.keys(CH).forEach((k) => { CH[k].key = k; });
  const CHAINS = {
    terminal: ['t_letters', 't_word', 't_missing', 't_sentence', 't_say', 'c_seq'],
    gate: ['c_pattern', 'c_debug', 'c_mc'],
    forest: ['f_word', 'f_pattern', 'f_debug'],
    lighthouse: ['l_sentence', 'l_mc', 'l_sequence'],
    caves: ['c_word', 'c_debug', 'c_pattern'],
    citadel: ['s_sentence', 's_sequence', 's_mc', 's_wish']
  };

  /* ======================================================================
     3. StoryManager · SaveManager · Sfx
     ====================================================================== */
  class StoryManager {
    constructor() { this.state = StoryManager.defaults(); this.onChange = null; }
    static defaults() {
      return {
        areasUnlocked: ['welcome_village'], areasCompleted: [], currentArea: 'welcome_village',
        storyDecisions: {}, challengesCompleted: {},
        fragmentsCollected: 0, discoveries: [], creativeResponses: {},
        typingStatistics: { wordsTyped: 0, correctChars: 0, totalChars: 0, challengesDone: 0, timeMs: 0, hintsUsed: 0 },
        flags: {}
      };
    }
    touch() { if (this.onChange) this.onChange(); }
    /** Condition evaluator — later chapters can branch on any recorded decision. */
    test(c) {
      if (!c) return true;
      const s = this.state;
      if (c.flag && !this.hasFlag(c.flag)) return false;
      if (c.notFlag && this.hasFlag(c.notFlag)) return false;
      if (c.decision && s.storyDecisions[c.decision[0]] !== c.decision[1]) return false;
      if (c.fragments != null && s.fragmentsCollected < c.fragments) return false;
      return true;
    }
    apply(set) {
      if (!set) return;
      if (set.flags) for (const k in set.flags) this.state.flags[k] = !!set.flags[k];
      if (set.decision) this.state.storyDecisions[set.decision[0]] = set.decision[1];
      if (set.area) this.unlockArea(set.area);
      this.touch();
    }
    setFlag(k, v) { this.state.flags[k] = v === undefined ? true : v; this.touch(); }
    hasFlag(k) { return !!this.state.flags[k]; }
    unlockArea(a) { if (!this.state.areasUnlocked.includes(a)) this.state.areasUnlocked.push(a); }
    isChallengeComplete(id) { return !!this.state.challengesCompleted[id]; }
    finishChallenge(id, ms, words) {
      const t = this.state.typingStatistics;
      this.state.challengesCompleted[id] = true; t.challengesDone++; t.timeMs += Math.round(ms || 0); t.wordsTyped += words || 0;
      this.touch();
    }
    recordDiscovery(id) { if (!this.state.discoveries.includes(id)) { this.state.discoveries.push(id); this.touch(); } }
    recordCreative(id, text) { this.state.creativeResponses[id] = text; this.touch(); }
    addFragment() { this.state.fragmentsCollected++; this.touch(); }
    keyStat(ok) { const t = this.state.typingStatistics; t.totalChars++; if (ok) t.correctChars++; }
    hint() { this.state.typingStatistics.hintsUsed++; }
    accuracy() { const t = this.state.typingStatistics; return t.totalChars ? Math.round(100 * t.correctChars / t.totalChars) : 100; }
  }

  class SaveManager {
    save(story) {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 2, ts: Date.now(), state: story.state })); return true; } catch (e) { return false; }
    }
    hasSave() { return !!this.load(); }
    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return null;
        const d = JSON.parse(raw);
        return d && d.state ? this.sanitize(d.state) : null;
      } catch (e) { return null; }
    }
    sanitize(r) {
      const d = StoryManager.defaults();
      if (!r || typeof r !== 'object') return null;
      const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
      if (Array.isArray(r.areasUnlocked)) d.areasUnlocked = r.areasUnlocked.filter((s) => !!PHASE_BY_ID[s]);
      if (!d.areasUnlocked.includes('welcome_village')) d.areasUnlocked.push('welcome_village');
       if (Array.isArray(r.areasCompleted)) d.areasCompleted = r.areasCompleted.filter((s) => !!PHASE_BY_ID[s]);
       if (typeof r.currentArea === 'string' && PHASE_BY_ID[r.currentArea]) d.currentArea = r.currentArea;
      ['storyDecisions', 'challengesCompleted', 'flags'].forEach((k) => { const o = obj(r[k]); if (o) d[k] = o; });
      PHASES.forEach((p) => {
        if (d.flags[p.completeFlag]) {
          if (!d.areasCompleted.includes(p.id)) d.areasCompleted.push(p.id);
          if (p.next && !d.areasUnlocked.includes(p.next)) d.areasUnlocked.push(p.next);
        }
      });
      const cr = obj(r.creativeResponses);
      if (cr) for (const k in cr) if (typeof cr[k] === 'string') d.creativeResponses[k] = cr[k].slice(0, 120);
      if (Array.isArray(r.discoveries)) d.discoveries = r.discoveries.filter((s) => typeof s === 'string');
      if (typeof r.fragmentsCollected === 'number') d.fragmentsCollected = clamp(r.fragmentsCollected | 0, 0, 99);
      const ts = obj(r.typingStatistics);
      if (ts) for (const k in d.typingStatistics) if (typeof ts[k] === 'number' && isFinite(ts[k])) d.typingStatistics[k] = Math.max(0, ts[k]);
      return d;
    }
    reset() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }
  }

  class Sfx {
    constructor() { this.ctx = null; this.on = true; }
    tone(f, t0, d, type, v) {
      const a = this.ctx, o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0;
      o.type = type || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v || 0.07, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.05);
    }
    play(n) {
      if (!this.on) return;
      try {
        if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.ctx = new AC(); }
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const S = {
          tick: [[660, 0, 0.07]], ok: [[523, 0, 0.12], [784, 0.1, 0.2]], bad: [[196, 0, 0.18, 'triangle']],
          collect: [[660, 0, 0.1], [880, 0.08, 0.1], [1175, 0.16, 0.25]],
          power: [[220, 0, 0.5, 'sawtooth', 0.04], [440, 0.2, 0.5], [660, 0.5, 0.4], [880, 0.8, 0.5]]
        };
        (S[n] || []).forEach((a) => this.tone(a[0], a[1], a[2], a[3], a[4]));
      } catch (e) { /* audio unavailable */ }
    }
    close() { try { if (this.ctx) this.ctx.close(); } catch (e) { /* ignore */ } }
  }

  /* ======================================================================
     4. WORLD — map tiles, entities, solids, interactables
     Tile types: 0 grass · 1 path · 2 water(solid) · 3 plaza · 4 bridge deck
     ====================================================================== */
  function buildTiles(areaId) {
    const t = [];
    for (let y = 0; y < MAP_H; y++) { const r = []; for (let x = 0; x < MAP_W; x++) r.push(0); t.push(r); }
    const fill = (x0, y0, x1, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) t[y][x] = v; };
    // All five regions have the same navigable footprint so movement and camera feel consistent.
    for (let y = 0; y < MAP_H; y++) { t[y][13] = 2; t[y][14] = 2; }
    [[1, 11], [2, 11], [1, 12], [2, 12], [3, 12], [2, 13]].forEach((p) => { t[p[1]][p[0]] = 2; });
    fill(3, 5, 4, 9, 1); fill(5, 6, 9, 9, 3); fill(6, 10, 7, 13, 1);
    fill(10, 7, 12, 8, 1); fill(13, 7, 14, 8, 4); fill(15, 7, 19, 8, 1); fill(20, 7, 21, 8, 3);
    if (areaId && areaId !== 'welcome_village') {
      // Small decorative pools vary by region without changing the movement route.
      if (areaId === 'circuit_caves') [[2, 3], [2, 4], [3, 3], [18, 12], [19, 12]].forEach((p) => { t[p[1]][p[0]] = 2; });
      else if (areaId === 'logic_lighthouse') [[2, 2], [2, 3], [3, 2], [18, 13], [19, 13]].forEach((p) => { t[p[1]][p[0]] = 2; });
    }
    return t;
  }

  const SPR = {}; // sprite cache (trees, bushes) — built once on first draw

  class WorldManager {
    constructor() {
      this.area = 'welcome_village'; this.tiles = buildTiles(this.area);
      this.entities = []; this.solids = []; this.acts = []; this.lamps = [];
      this.cable = [[10.5, 11.0], [10.5, 8.6], [12.35, 8.6]];
      this.build('welcome_village');
    }
    tile(x, y) { return x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? -1 : this.tiles[y][x]; }
    solidTile(x, y) { const t = this.tile(x, y); return t === 2 || t === -1; }
    add(e) {
      this.entities.push(e);
      if (e.solid) { const s = e.sol || e; this.solids.push({ x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1, gate: !!e.gate }); }
      if (e.act) this.acts.push(Object.assign({ id: e.id, r: 1.25 }, e.act));
      return e;
    }
    build(areaId) {
      this.area = PHASE_BY_ID[areaId] ? areaId : 'welcome_village';
      this.tiles = buildTiles(this.area); this.entities = []; this.solids = []; this.acts = []; this.lamps = [];
      this.cable = [[10.5, 11.0], [10.5, 8.6], [12.35, 8.6]];
      if (this.area !== 'welcome_village') { this.buildRegion(); this.order = depthSort(this.entities); return; }
      const foot = (x, y, r) => ({ x0: x - r, y0: y - r, x1: x + r, y1: y + r });
      const add = (e) => this.add(e);
      // ---- trees & bushes (sprites) ----
      const tree = (x, y, kind) => add(Object.assign(foot(x, y, 0.22), { solid: true, draw: (c) => spr(kind + (kind === 'round' ? (rnd(x, y) > 0.5 ? 'A' : 'B') : '')).draw(c, isoX(x, y), isoY(x, y)) }));
      [[1.6, 1.8], [6.8, 1.4], [8.8, 2.4], [11.2, 1.6], [11.9, 4.6], [1.4, 6.6], [1.8, 9.6], [4.6, 12.4], [3.2, 14.4], [5.4, 14.6], [9.6, 14.7], [12.0, 10.4]].forEach((p) => tree(p[0], p[1], 'round'));
      [[0.9, 3.8], [0.9, 8.2], [7.9, 0.9], [10.0, 0.9], [2.7, 0.9]].forEach((p) => tree(p[0], p[1], 'pine'));
      [[16.5, 2.5], [18.4, 3.9], [20.4, 2.2], [15.8, 5.1], [16.2, 11.6], [18.6, 12.9], [20.5, 10.9], [17.4, 14.5], [20.6, 14.3], [15.7, 13.6]].forEach((p) => tree(p[0], p[1], 'pattern'));
      [[2.0, 5.6], [5.9, 2.0], [9.8, 3.6], [8.4, 14.2], [15.4, 9.7], [19.4, 5.6], [17.3, 9.9]].forEach((p) => add(Object.assign(foot(p[0], p[1], 0.3), { solid: true, draw: (c) => spr('bush').draw(c, isoX(p[0], p[1]), isoY(p[0], p[1])) })));
      // ---- house ----
      add({ id: 'house', x0: 2, y0: 2, x1: 5, y1: 4.6, solid: true, draw: (c, g) => drawHouse(c, g) });
      add(Object.assign(foot(5.5, 5.25, 0.2), { id: 'mailbox', solid: true, draw: (c, g) => drawMailbox(c, g, 5.5, 5.25), act: { type: 'story', x: 5.5, y: 5.25, r: 1.3, name: 'Mailbox' } }));
      // ---- power station + terminal ----
      add({ id: 'station', x0: 9, y0: 11, x1: 12, y1: 13.5, solid: true, draw: (c, g) => drawStation(c, g), act: { type: 'story', x: 10.5, y: 14.1, r: 1.5, name: 'Power Station' } });
      add({ id: 'terminal', x0: 8.05, y0: 11.8, x1: 8.65, y1: 12.3, solid: true, draw: (c, g) => drawTerminal(c, g), act: { type: 'terminal', x: 8.35, y: 12.05, r: 1.55, name: 'Terminal' } });
      add({ id: 'crate1', x0: 12.25, y0: 12.2, x1: 12.8, y1: 12.75, solid: true, draw: (c) => drawCrate(c, 12.25, 12.2, 12.8, 12.75, 24) });
      add({ id: 'crate2', x0: 12.35, y0: 12.95, x1: 12.85, y1: 13.45, solid: true, draw: (c) => drawCrate(c, 12.35, 12.95, 12.85, 13.45, 18) });
      // ---- gate, bridge rails ----
      add({ id: 'gate', x0: 12.35, y0: 7.0, x1: 12.75, y1: 9.0, gate: true, solid: true, draw: (c, g) => drawGate(c, g), act: { type: 'gate', x: 11.7, y: 8.0, r: 1.5, name: 'Bridge gate' } });
      add({ id: 'railN', x0: 13, y0: 6.9, x1: 15, y1: 7.1, draw: (c) => drawRail(c, 6.95) });
      add({ id: 'railS', x0: 13, y0: 8.9, x1: 15, y1: 9.1, draw: (c) => drawRail(c, 9.05) });
      // ---- portal to Pattern Forest ----
      add({ id: 'portal', x0: 20, y0: 6.7, x1: 20.5, y1: 9.3, draw: (c, g) => drawPortal(c, g), act: { type: 'exit', x: 19.1, y: 8.0, r: 1.5, name: 'Pattern Forest path' } });
      this.solids.push({ x0: 20, y0: 6.7, x1: 20.5, y1: 7.2 }, { x0: 20, y0: 8.8, x1: 20.5, y1: 9.3 }, { x0: 20.5, y0: 7.0, x1: 22, y1: 9.0 });
      [['#ff7a5c', 18.0, 6.5], ['#2fc4b2', 18.0, 9.4], ['#ff7a5c', 18.9, 6.5], ['#2fc4b2', 18.9, 9.4]].forEach((s, i) => add({ id: 'stone' + i, x0: s[1], y0: s[2], x1: s[1] + 0.4, y1: s[2] + 0.4, draw: (c) => { shadowRect(c, s[1], s[2], s[1] + 0.4, s[2] + 0.4, 18); box(c, s[1], s[2], s[1] + 0.4, s[2] + 0.4, 0, 18 + (i % 2) * 6, s[0]); } }));
      // ---- lamps ----
      [[5.4, 5.7], [9.6, 5.7], [5.4, 10.5], [8.7, 10.5], [11.2, 6.4], [11.2, 9.6], [16.2, 6.4], [16.2, 9.6]].forEach((p) => {
        this.lamps.push({ x: p[0], y: p[1] });
        add(Object.assign(foot(p[0], p[1], 0.1), { solid: true, draw: (c, g) => drawLamp(c, g, p[0], p[1]) }));
      });
      // ---- sign ----
      add({ id: 'sign', x0: 9.5, y0: 9.65, x1: 10.4, y1: 9.95, solid: true, draw: (c) => drawSign(c, 9.5, 9.7), act: { type: 'story', x: 9.95, y: 10.4, r: 1.3, name: 'Signpost' } });
      // ---- fences ----
      const fence = (x0, y0, x1, y1) => {
        const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
        for (let i = 0; i < n; i++) {
          const ax = lerp(x0, x1, i / n), ay = lerp(y0, y1, i / n), bx = lerp(x0, x1, (i + 1) / n), by = lerp(y0, y1, (i + 1) / n);
          add({ x0: Math.min(ax, bx) - 0.06, y0: Math.min(ay, by) - 0.06, x1: Math.max(ax, bx) + 0.06, y1: Math.max(ay, by) + 0.06, solid: true, draw: (c) => drawFence(c, ax, ay, bx, by) });
        }
      };
      fence(5.5, 1.8, 5.5, 4.6); fence(1.9, 6.2, 2.9, 6.2); fence(12.9, 2.5, 12.9, 6.5); fence(12.9, 9.6, 12.9, 11.0);
      // ---- rocks ----
      [[0.9, 12.6, 0.28], [14.9, 3.2, 0.32], [19.6, 12.2, 0.26], [10.6, 4.4, 0.24]].forEach((p, i) => add(Object.assign(foot(p[0], p[1], p[2]), { solid: true, draw: (c) => { shadowDot(c, p[0], p[1], 14); drawRock(c, isoX(p[0], p[1]), isoY(p[0], p[1]), p[2] * 46, i); } })));
      // ---- collectible bolts ----
      [['bolt1', 2.6, 10.6], ['bolt2', 10.4, 3.4], ['bolt3', 16.8, 5.6]].forEach((b, i) => add({
        id: b[0], x0: b[1] - 0.15, y0: b[2] - 0.15, x1: b[1] + 0.15, y1: b[2] + 0.15,
        draw: (c, g) => { if (!g.story.state.discoveries.includes(b[0])) drawBolt(c, g, b[1], b[2], i); },
        act: { type: 'collectible', x: b[1], y: b[2], r: 1.1, name: 'Shiny bolt', active: (g) => !g.story.state.discoveries.includes(b[0]) }
      }));
      this.order = depthSort(this.entities);
    }
    buildRegion() {
      const area = PHASE_BY_ID[this.area], foot = (x, y, r) => ({ x0: x - r, y0: y - r, x1: x + r, y1: y + r });
      const add = (e) => this.add(e), theme = area.theme;
      const trees = theme === 'forest'
        ? [[1.5,1.8,'pattern'],[6.8,1.4,'round'],[8.8,2.4,'pattern'],[11.2,1.6,'round'],[1.4,6.6,'round'],[1.8,9.6,'pine'],[4.6,12.4,'pattern'],[3.2,14.4,'round'],[5.4,14.6,'pattern'],[9.6,14.7,'round'],[16.5,2.5,'pattern'],[18.4,3.9,'pattern'],[20.4,2.2,'round'],[16.2,11.6,'pattern'],[18.6,12.9,'round'],[20.5,10.9,'pattern']]
        : theme === 'lighthouse'
          ? [[1.5,1.8,'pine'],[6.8,1.4,'pine'],[8.8,2.4,'round'],[11.2,1.6,'pine'],[1.4,6.6,'pine'],[1.8,9.6,'round'],[4.6,12.4,'pine'],[3.2,14.4,'round'],[16.5,2.5,'pine'],[18.4,3.9,'pine'],[20.4,2.2,'round'],[16.2,11.6,'pine'],[18.6,12.9,'round'],[20.5,10.9,'pine']]
          : theme === 'caves'
            ? [[1.5,1.8,'pattern'],[6.8,1.4,'pine'],[8.8,2.4,'pattern'],[11.2,1.6,'pine'],[1.4,6.6,'pattern'],[1.8,9.6,'pattern'],[4.6,12.4,'pine'],[3.2,14.4,'pattern'],[16.5,2.5,'pattern'],[18.4,3.9,'pine'],[20.4,2.2,'pattern'],[16.2,11.6,'pattern'],[18.6,12.9,'pine'],[20.5,10.9,'pattern']]
            : [[1.5,1.8,'round'],[6.8,1.4,'pattern'],[8.8,2.4,'round'],[11.2,1.6,'pattern'],[1.4,6.6,'round'],[1.8,9.6,'round'],[4.6,12.4,'pattern'],[3.2,14.4,'round'],[16.5,2.5,'round'],[18.4,3.9,'pattern'],[20.4,2.2,'round'],[16.2,11.6,'pattern'],[18.6,12.9,'round'],[20.5,10.9,'pattern']];
      trees.forEach((p) => add(Object.assign(foot(p[0], p[1], 0.22), { solid: true, draw: (c) => spr(p[2] === 'round' ? (rnd(p[0], p[1]) > 0.5 ? 'roundA' : 'roundB') : p[2]).draw(c, isoX(p[0], p[1]), isoY(p[0], p[1])) })));
      [[2.0,5.6],[5.9,2.0],[9.8,3.6],[8.4,14.2],[15.4,9.7],[19.4,5.6],[17.3,9.9]].forEach((p) => add(Object.assign(foot(p[0], p[1], 0.28), { solid: true, draw: (c) => spr('bush').draw(c, isoX(p[0], p[1]), isoY(p[0], p[1])) })));
      // Re-use the same chunky, hand-drawn machine and terminal art in every chapter.
      add({ id: 'station', x0: 9, y0: 11, x1: 12, y1: 13.5, solid: true, draw: (c, g) => drawStation(c, g), act: { type: 'story', x: 10.5, y: 14.1, r: 1.5, name: area.name + ' beacon' } });
      add({ id: 'terminal', x0: 8.05, y0: 11.8, x1: 8.65, y1: 12.3, solid: true, draw: (c, g) => drawTerminal(c, g), act: { type: 'terminal', x: 8.35, y: 12.05, r: 1.55, name: 'Control panel' } });
      add({ id: 'portal', x0: 20, y0: 6.7, x1: 20.5, y1: 9.3, draw: (c, g) => drawPortal(c, g), act: { type: 'exit', x: 19.1, y: 8.0, r: 1.5, name: 'Next region' } });
      add({ id: 'sign', x0: 9.5, y0: 9.65, x1: 10.4, y1: 9.95, solid: true, draw: (c) => drawSign(c, 9.5, 9.7), act: { type: 'story', x: 9.95, y: 10.4, r: 1.3, name: 'Explorer sign' } });
      // Region-specific landmark pillars keep the same isometric box-and-glow language.
      const pillarCol = theme === 'forest' ? '#478d66' : theme === 'lighthouse' ? '#4c9cb9' : theme === 'caves' ? '#786da8' : '#8a7ac4';
      [[15.8,3.8,42],[17.2,4.8,58],[16.6,11.6,48]].forEach((p, i) => add(Object.assign(foot(p[0], p[1], 0.28), { solid: true, draw: (c, g) => drawRegionPillar(c, p[0], p[1], p[2], pillarCol, g.time, i) })));
      // Small collectible bolts remain optional discoveries in every region.
      [['sigilA',2.6,10.6],['sigilB',10.4,3.4],['sigilC',16.8,5.6]].forEach((b, i) => add({
        id: b[0] + '_' + this.area, x0: b[1] - 0.15, y0: b[2] - 0.15, x1: b[1] + 0.15, y1: b[2] + 0.15,
        draw: (c, g) => { if (!g.story.state.discoveries.includes(b[0] + '_' + this.area)) drawBolt(c, g, b[1], b[2], i); },
        act: { type: 'collectible', x: b[1], y: b[2], r: 1.1, name: 'Light crystal', active: (g) => !g.story.state.discoveries.includes(b[0] + '_' + this.area) }
      }));
      [[5.4,5.7],[9.6,5.7],[5.4,10.5],[8.7,10.5],[11.2,6.4],[11.2,9.6],[16.2,6.4],[16.2,9.6]].forEach((p) => {
        this.lamps.push({ x: p[0], y: p[1] });
        add(Object.assign(foot(p[0], p[1], 0.1), { solid: true, draw: (c, g) => drawLamp(c, g, p[0], p[1]) }));
      });
      this.cable = [[10.5,11.0],[10.5,8.6],[12.35,8.6],[16.2,8.6],[19.1,8.0]];
    }
  }
  function spr(k) { return SPR[k] || (SPR[k] = makeSprite(k)); }

  /* ======================================================================
     5. DRAWING — sprites, characters, buildings, ground cache
     ====================================================================== */
  function makeSprite(kind) {
    const W = 120, H = 150, ax = 60, ay = 128, S = 2;
    const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
    const c = cv.getContext('2d'); c.scale(S, S); c.translate(ax, ay);
    const blob = (cx, cy, r, hi, lo) => {
      const g = c.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      g.addColorStop(0, hi); g.addColorStop(1, lo); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill();
    };
    ell(c, 6, 3, 28, 11, 'rgba(20,30,70,.28)');
    const trunk = (col) => { rr(c, -5, -34, 10, 36, 3, col); rr(c, 1, -34, 4, 36, 2, 'rgba(0,0,0,.18)'); };
    if (kind === 'roundA' || kind === 'roundB') {
      const A = kind === 'roundA' ? ['#a8e870', '#3f9a47'] : ['#c4ec70', '#4ea83c'];
      trunk('#7a4e2c');
      blob(-18, -58, 22, A[0], A[1]); blob(18, -56, 22, A[0], A[1]); blob(0, -84, 24, A[0], A[1]); blob(0, -60, 28, A[0], A[1]);
      blob(-9, -92, 8, 'rgba(255,255,255,.35)', 'rgba(255,255,255,0)');
    } else if (kind === 'pine') {
      trunk('#6e4727');
      [[-4, 26, '#3c9b58', '#1f6c3e'], [-30, 24, '#44a862', '#24764a'], [-52, 20, '#56b670', '#2a8452']].forEach((t) => {
        const g = c.createLinearGradient(-t[1], t[0], t[1], t[0]); g.addColorStop(0, t[2]); g.addColorStop(1, t[3]);
        c.fillStyle = g; c.beginPath(); c.moveTo(0, t[0] - 34); c.lineTo(t[1], t[0]); c.lineTo(-t[1], t[0]); c.closePath(); c.fill();
      });
    } else if (kind === 'pattern') {
      rr(c, -4, -36, 8, 38, 3, '#efe6d6');
      const cols = ['#ff7a5c', '#2fc4b2', '#ffb648'];
      for (let i = 0; i < 3; i++) {
        const y = -30 - i * 24, w = 30 - i * 6;
        const g = c.createLinearGradient(-w, y, w, y); g.addColorStop(0, shade(cols[i], 1.2)); g.addColorStop(1, shade(cols[i], 0.8));
        c.fillStyle = g; c.beginPath(); c.moveTo(0, y - 34); c.lineTo(w, y); c.lineTo(-w, y); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,255,255,.75)'; for (let k = -1; k <= 1; k++) { c.beginPath(); c.arc(k * (w * 0.45), y - 8, 3, 0, TAU); c.fill(); }
      }
      c.fillStyle = '#fff6c9'; c.beginPath(); c.arc(0, -108, 5, 0, TAU); c.fill();
    } else if (kind === 'bush') {
      ell(c, 4, 3, 20, 8, 'rgba(20,30,70,.25)');
      blob(-10, -12, 13, '#b8ec78', '#3f9a47'); blob(10, -12, 13, '#b8ec78', '#3f9a47'); blob(0, -20, 15, '#c4f088', '#48a548');
      c.fillStyle = '#ff9fb2'; [[-9, -16], [8, -22], [3, -10]].forEach((p) => { c.beginPath(); c.arc(p[0], p[1], 2.4, 0, TAU); c.fill(); });
    }
    return { cv: cv, draw: (ctx, sx, sy) => ctx.drawImage(cv, sx - ax, sy - ay, W, H) };
  }

  function drawRock(c, x, y, h, i) {
    c.save(); c.translate(x, y);
    const g = c.createLinearGradient(-h, -h, h, 0); g.addColorStop(0, '#d5d9e2'); g.addColorStop(1, '#8b93a6');
    c.fillStyle = g; c.beginPath(); c.moveTo(-h * 0.9, 0); c.lineTo(-h * 0.6, -h * 0.8); c.lineTo(h * 0.2, -h * 1.0); c.lineTo(h * 0.9, -h * 0.3); c.lineTo(h * 0.8, 0); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(-h * 0.6, -h * 0.8); c.lineTo(h * 0.2, -h * 1.0); c.lineTo(-h * 0.1, -h * 0.55); c.closePath(); c.fill();
    c.restore();
  }

  function drawHouse(c, g) {
    const x0 = 2, x1 = 5, y0 = 2, y1 = 4.6, wh = 58, rh = 34, ym = (y0 + y1) / 2, lit = g.power > 0.5;
    shadowRect(c, x0, y0, x1, y1, wh + rh);
    box(c, x0, y0, x1, y1, 0, wh, '#f8e7c6', { l: '#fbeccb', r: '#d9c29a', t: '#fff3d8' });
    poly(c, [P(x0, y1, 8), P(x1, y1, 8), P(x1, y1, 0), P(x0, y1, 0)], '#c9b38c');           // stone base
    // door
    poly(c, [P(3.1, y1, 38), P(3.9, y1, 38), P(3.9, y1, 0), P(3.1, y1, 0)], '#1b8f85');
    poly(c, [P(3.18, y1, 34), P(3.82, y1, 34), P(3.82, y1, 4), P(3.18, y1, 4)], '#2fc4b2');
    c.fillStyle = '#ffd36b'; const k = P(3.74, y1, 20); c.beginPath(); c.arc(k[0], k[1], 2, 0, TAU); c.fill();
    // windows (warm when powered)
    const win = (pts) => { poly(c, pts, lit ? '#ffe39a' : '#5b79a8'); poly(c, pts, null, '#fff8ea', 2); };
    win([P(2.3, y1, 50), P(2.85, y1, 50), P(2.85, y1, 28), P(2.3, y1, 28)]);
    win([P(4.15, y1, 50), P(4.7, y1, 50), P(4.7, y1, 28), P(4.15, y1, 28)]);
    win([P(x1, 2.9, 48), P(x1, 3.6, 48), P(x1, 3.6, 26), P(x1, 2.9, 26)]);
    // chimney
    box(c, 2.4, 2.4, 2.85, 2.85, wh, wh + rh + 16, '#b0614a');
    // roof
    const o = 0.28;
    poly(c, [P(x1, y0, wh), P(x1, y1, wh), P(x1, ym, wh + rh)], '#f1dcb4');
    poly(c, [P(x0 - o, y1 + o, wh - 2), P(x1 + o, y1 + o, wh - 2), P(x1 + o, ym, wh + rh), P(x0 - o, ym, wh + rh)], '#e0573f');
    poly(c, [P(x0 - o, y1 + o, wh - 2), P(x1 + o, y1 + o, wh - 2), P(x1 + o, y1 + o, wh - 8), P(x0 - o, y1 + o, wh - 8)], '#a93a2a');
    c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 2;
    for (let i = 1; i < 4; i++) { const t = i / 4; c.beginPath(); let p = P(x0 - o, lerp(y1 + o, ym, t), lerp(wh - 2, wh + rh, t)); c.moveTo(p[0], p[1]); p = P(x1 + o, lerp(y1 + o, ym, t), lerp(wh - 2, wh + rh, t)); c.lineTo(p[0], p[1]); c.stroke(); }
    // chimney smoke when powered
    if (lit) for (let i = 0; i < 3; i++) { const t = ((g.time * 0.35 + i / 3) % 1), p = P(2.62, 2.62, wh + rh + 18 + t * 40); ell(c, p[0] + Math.sin(t * 6 + i) * 4, p[1], 5 + t * 7, 4 + t * 5, 'rgba(255,255,255,' + (0.5 * (1 - t)) + ')'); }
  }

  function drawMailbox(c, g, x, y) {
    shadowDot(c, x, y, 10);
    box(c, x - 0.04, y - 0.04, x + 0.04, y + 0.04, 0, 22, '#7a5230');
    box(c, x - 0.2, y - 0.14, x + 0.2, y + 0.14, 22, 36, '#3d6ed8');
    const f = P(x + 0.2, y - 0.1, 34); c.fillStyle = '#ff7a5c'; c.fillRect(f[0] - 1, f[1] - 12, 3, 12); c.fillRect(f[0] - 1, f[1] - 12, 8, 5);
  }

  function drawCrate(c, x0, y0, x1, y1, h) {
    shadowRect(c, x0, y0, x1, y1, h);
    box(c, x0, y0, x1, y1, 0, h, '#c98f4f');
    c.strokeStyle = 'rgba(80,45,15,.55)'; c.lineWidth = 1.6;
    c.beginPath(); let a = P(x0, y1, h * 0.5), b = P(x1, y1, h * 0.5); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
    a = P(x1, y0, h * 0.5); c.moveTo(b[0], b[1]); c.lineTo(a[0], a[1]); c.stroke();
  }

  function drawFence(c, ax, ay, bx, by) {
    const post = (x, y) => { box(c, x - 0.05, y - 0.05, x + 0.05, y + 0.05, 0, 20, '#a8744a'); };
    c.strokeStyle = '#c99565'; c.lineWidth = 3; c.lineCap = 'round';
    [8, 15].forEach((z) => { const a = P(ax, ay, z), b = P(bx, by, z); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); });
    c.lineCap = 'butt'; post(ax, ay); post(bx, by);
  }

  function drawLamp(c, g, x, y) {
    shadowDot(c, x, y, 7);
    box(c, x - 0.05, y - 0.05, x + 0.05, y + 0.05, 0, 66, '#3a4560');
    const on = g.power > 0.5, lit = on ? '#ffe9a8' : '#8d97ad';
    box(c, x - 0.12, y - 0.12, x + 0.12, y + 0.12, 66, 80, lit, on ? { l: '#fff3c9', r: '#ffd36b', t: '#fffbe3' } : undefined);
    box(c, x - 0.16, y - 0.16, x + 0.16, y + 0.16, 80, 85, '#2c3550');
  }

  function drawSign(c, x, y) {
    shadowRect(c, x, y, x + 0.9, y + 0.3, 40);
    box(c, x + 0.1, y + 0.1, x + 0.2, y + 0.2, 0, 36, '#7a5230');
    box(c, x + 0.7, y + 0.1, x + 0.8, y + 0.2, 0, 36, '#7a5230');
    box(c, x, y + 0.08, x + 0.9, y + 0.22, 24, 52, '#d9a55f', { l: '#e8b878' });
    c.strokeStyle = '#6b4526'; c.lineWidth = 2.4; c.lineCap = 'round';
    [44, 36, 29].forEach((z, i) => { const a = P(x + 0.1, y + 0.22, z), b = P(x + 0.78 - i * 0.18, y + 0.22, z); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); });
    c.lineCap = 'butt';
  }

  function drawRail(c, y) {
    [13.1, 13.67, 14.23, 14.85].forEach((x) => box(c, x - 0.05, y - 0.05, x + 0.05, y + 0.05, 3, 26, '#8a5d38'));
    c.strokeStyle = '#c99565'; c.lineWidth = 3.2;
    [14, 22].forEach((z) => { const a = P(13.05, y, z + 3), b = P(14.9, y, z + 3); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); });
  }

  function drawGate(c, g) {
    const a = g.gateOpen, on = g.story.hasFlag('gatePowered'), x0 = 12.35, x1 = 12.75;
    shadowRect(c, x0, 7.0, x1, 9.0, 62);
    box(c, x0, 7.0, x1, 7.3, 0, 62, '#6a4fd0', { l: '#8b72f0' });
    box(c, x0, 8.7, x1, 9.0, 0, 62, '#6a4fd0', { l: '#8b72f0' });
    const lamp = a > 0.5 ? '#6cf07a' : on ? '#ffb648' : '#ff5a5a';
    box(c, x0 - 0.04, 7.0, x1 + 0.04, 7.3, 62, 70, lamp, { l: lamp, r: lamp, t: '#fff' });
    box(c, x0 - 0.04, 8.7, x1 + 0.04, 9.0, 62, 70, lamp, { l: lamp, r: lamp, t: '#fff' });
    const lift = a * 52;
    c.globalAlpha = 1 - a * 0.55;
    for (let i = 0; i < 5; i++) { const y = 7.45 + i * 0.28; box(c, 12.5, y, 12.6, y + 0.07, lift, lift + 46, '#c8cfe0'); }
    box(c, 12.44, 7.3, 12.66, 8.7, lift + 40, lift + 46, '#9aa3bd');
    if (a < 0.5) { const p = P(12.66, 8.0, lift + 24); rr(c, p[0] - 7, p[1] - 5, 14, 12, 3, '#ffb648'); c.strokeStyle = '#ffb648'; c.lineWidth = 2.4; c.beginPath(); c.arc(p[0], p[1] - 5, 4.5, Math.PI, 0); c.stroke(); }
    c.globalAlpha = 1;
  }

  function drawPortal(c, g) {
    const open = g.gateOpen, t = g.time, cols = ['#ff7a5c', '#2fc4b2', '#ffb648'];
    shadowRect(c, 20, 6.7, 20.5, 9.3, 110);
    for (let i = 0; i < 5; i++) {
      box(c, 20, 6.7, 20.5, 7.2, i * 22, i * 22 + 22, cols[i % 3]);
      box(c, 20, 8.8, 20.5, 9.3, i * 22, i * 22 + 22, cols[(i + 1) % 3]);
    }
    box(c, 20, 6.7, 20.5, 9.3, 108, 126, '#6a4fd0');
    const pts = [P(20.5, 7.2, 106), P(20.5, 8.8, 106), P(20.5, 8.8, 4), P(20.5, 7.2, 4)];
    const cx = (pts[0][0] + pts[1][0]) / 2, cy = (pts[0][1] + pts[2][1]) / 2;
    const gr = c.createRadialGradient(cx, cy, 4, cx, cy, 70);
    gr.addColorStop(0, 'rgba(255,255,255,' + (0.35 + open * 0.6) + ')'); gr.addColorStop(0.5, 'rgba(120,190,255,' + (0.25 + open * 0.5) + ')'); gr.addColorStop(1, 'rgba(110,70,220,' + (0.35 + open * 0.4) + ')');
    poly(c, pts, gr);
    c.save(); c.beginPath(); pts.forEach((p, i) => { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); c.clip();
    c.strokeStyle = 'rgba(255,255,255,' + (0.3 + open * 0.5) + ')'; c.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(cx, cy, 8 + i * 9 + Math.sin(t * 2 + i) * 2, 22 + i * 14, 0.3, t * 1.4 + i, t * 1.4 + i + 3.6); c.stroke(); }
    c.restore();
  }

  function drawBolt(c, g, x, y, i) {
    const sx = isoX(x, y), sy = isoY(x, y), bob = Math.sin(g.time * 3 + i) * 3;
    shadowDot(c, x, y, 9);
    c.save(); c.translate(sx, sy - 18 + bob); c.rotate(g.time * 1.4);
    glowDot(c, 0, 0, 22, '255,200,90', 0.55);
    c.fillStyle = '#ffb648'; c.beginPath();
    for (let k = 0; k < 12; k++) { const r = k % 2 ? 8 : 11, a = k * TAU / 12; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fill(); ell(c, 0, 0, 4, 4, '#fff1c0'); c.restore();
  }

  function drawTerminal(c, g) {
    const x0 = 8.05, x1 = 8.65, y0 = 11.8, y1 = 12.3, done = g.story.hasFlag('stationActivated') || (g.story.hasFlag(PHASE_BY_ID[g.world.area].completeFlag));
    shadowRect(c, x0, y0, x1, y1, 46);
    box(c, x0, y0, x1, y1, 0, 22, '#4a5470');
    box(c, x0 + 0.05, y0 + 0.08, x1 - 0.05, y1 - 0.12, 22, 46, '#2b3350');
    const scr = [P(x0 + 0.08, y1 - 0.12, 43), P(x1 - 0.08, y1 - 0.12, 43), P(x1 - 0.08, y1 - 0.12, 26), P(x0 + 0.08, y1 - 0.12, 26)];
    const blink = done || Math.sin(g.time * 5) > -0.2;
    poly(c, scr, done ? '#59f0c4' : blink ? '#ff8a6a' : '#7a3a38');
    c.strokeStyle = 'rgba(20,40,60,.55)'; c.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) { const a = P(x0 + 0.13, y1 - 0.12, 38 - i * 5), b = P(x1 - 0.13 - (i % 2) * 0.12, y1 - 0.12, 38 - i * 5); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    box(c, x0 + 0.04, y1 - 0.1, x1 - 0.04, y1 + 0.12, 22, 25, '#aab3c8');
  }

  function drawStation(c, g) {
    const x0 = 9, x1 = 12, y0 = 11, y1 = 13.5, pw = g.power, t = g.time;
    shadowRect(c, x0, y0, x1, y1, 120);
    box(c, x0, y0, x1, y1, 0, 64, '#8e9ab4', { l: '#a3aec6', r: '#6d7894' });
    for (let i = 0; i < 6; i++) { // hazard stripes
      const a = x0 + i * 0.5; poly(c, [P(a, y1, 8), P(a + 0.25, y1, 8), P(a + 0.25, y1, 0), P(a, y1, 0)], i % 2 ? '#2a2f3d' : '#ffc94d');
    }
    // lower panels
    [[9.25, 9.95], [11.0, 11.75]].forEach((p) => poly(c, [P(p[0], y1, 56), P(p[1], y1, 56), P(p[1], y1, 14), P(p[0], y1, 14)], 'rgba(40,50,80,.2)', 'rgba(255,255,255,.35)', 1.5));
    // core window
    const core = pw > 0.5 ? '#6cf0ff' : (Math.sin(t * 9) > 0.2 ? '#ff6b5a' : '#6a2f33');
    poly(c, [P(10.1, y1, 50), P(11.0, y1, 50), P(11.0, y1, 20), P(10.1, y1, 20)], '#1d2540');
    poly(c, [P(10.15, y1, 46), P(10.95, y1, 46), P(10.95, y1, 24), P(10.15, y1, 24)], core);
    // side fan
    const fc = P(x1, 12.25, 38);
    c.save(); c.beginPath(); for (let k = 0; k <= 24; k++) { const a = k / 24 * TAU, p = P(x1, 12.25 + Math.cos(a) * 0.55, 38 + Math.sin(a) * 22); if (k) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }
    c.closePath(); c.fillStyle = '#39425c'; c.fill(); c.clip();
    c.strokeStyle = '#aab3c8'; c.lineWidth = 4; const spin = t * (pw * 9 + 0.4);
    for (let b = 0; b < 4; b++) { const a = spin + b * TAU / 4, p = P(x1, 12.25 + Math.cos(a) * 0.55, 38 + Math.sin(a) * 22); c.beginPath(); c.moveTo(fc[0], fc[1]); c.lineTo(p[0], p[1]); c.stroke(); }
    c.restore();
    // upper block, stacks, antenna
    box(c, 9.3, 11.3, 11.2, 13.0, 64, 86, '#6c7a96', { l: '#8290ac', r: '#515d77' });
    for (let i = 0; i < 4; i++) {
      box(c, 11.2, 11.4, 11.7, 11.9, 64 + i * 14, 78 + i * 14, i % 2 ? '#f4f4f4' : '#e8604c');
      box(c, 11.2, 12.2, 11.7, 12.7, 64 + i * 10, 74 + i * 10, i % 2 ? '#f4f4f4' : '#e8604c');
    }
    const ap = P(9.6, 11.6, 86); c.strokeStyle = '#59627c'; c.lineWidth = 3; c.beginPath(); c.moveTo(ap[0], ap[1]); c.lineTo(ap[0], ap[1] - 34); c.stroke();
    ell(c, ap[0], ap[1] - 36, 4.5, 4.5, Math.sin(t * 6) > 0 ? (pw > 0.5 ? '#6cf07a' : '#ff5a5a') : '#444');
    // status strip
    for (let i = 0; i < 6; i++) { const a = P(9.4 + i * 0.3, y1, 58); ell(c, a[0], a[1], 3, 3, pw > 0.5 ? '#6cf07a' : (i === 0 && Math.sin(t * 8) > 0 ? '#ff5a5a' : '#454d63')); }
  }

  function drawRegionPillar(c, x, y, h, col, t, i) {
    shadowRect(c, x - 0.28, y - 0.25, x + 0.28, y + 0.25, h);
    box(c, x - 0.24, y - 0.2, x + 0.24, y + 0.2, 0, h, col);
    box(c, x - 0.32, y - 0.27, x + 0.32, y + 0.27, h - 8, h, shade(col, 1.25));
    const p = P(x, y, h + 12 + Math.sin(t * 2 + i) * 3);
    glowDot(c, p[0], p[1], 23, i % 2 ? '255,214,130' : '111,243,255', 0.42);
    ell(c, p[0], p[1], 6, 8, i % 2 ? '#ffd666' : '#6ff3ff');
  }

  /* ---- characters ---- */
  function drawPip(c, x, y, s, t, o) {
    o = o || {}; const mood = o.mood || 'happy';
    c.save(); c.translate(x, y); c.scale(s, s);
    if (!o.noJet) { const gr = c.createRadialGradient(0, 27, 1, 0, 27, 15); gr.addColorStop(0, 'rgba(120,240,255,.8)'); gr.addColorStop(1, 'rgba(120,240,255,0)'); c.fillStyle = gr; c.beginPath(); c.ellipse(0, 27 + Math.sin(t * 9) * 1.5, 13, 8, 0, 0, TAU); c.fill(); }
    const w = Math.sin(t * 5) * (o.wave ? 0.8 : 0.2);
    c.strokeStyle = '#9ed6e4'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-18, 2); c.lineTo(-26, 10 + w * 9); c.moveTo(18, 2); c.lineTo(26, 10 - w * 9); c.stroke();
    c.strokeStyle = '#7aa7b8'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -22); c.lineTo(0, -32); c.stroke(); c.lineCap = 'butt';
    glowDot(c, 0, -35, 9, '255,182,72', 0.55 + Math.sin(t * 4) * 0.2); ell(c, 0, -35, 4.2, 4.2, '#ffb648');
    const bg = c.createLinearGradient(-20, -22, 20, 22); bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#b6dfeb');
    rr(c, -20, -22, 40, 44, 18, bg); c.strokeStyle = '#6fb4c8'; c.lineWidth = 2; c.beginPath(); c.roundRect(-20, -22, 40, 44, 18); c.stroke();
    rr(c, -19, 9, 38, 7, 3, '#2fc4b2');
    rr(c, -15, -16, 30, 20, 9, '#1b2748'); rr(c, -13, -14, 26, 6, 3, 'rgba(255,255,255,.12)');
    const lx = (o.lx || 0) * 2.5, ly = (o.ly || 0) * 1.5, eye = mood === 'sad' ? '#ff9a7a' : '#6ff3ff';
    c.strokeStyle = eye; c.fillStyle = eye; c.lineWidth = 2.6; c.lineCap = 'round';
    if (mood === 'happy' && Math.sin(t * 1.3) > -0.96) { c.beginPath(); c.arc(-6 + lx, -5 + ly, 3.8, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.beginPath(); c.arc(6 + lx, -5 + ly, 3.8, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
    else if (mood === 'sad') { c.beginPath(); c.moveTo(-9 + lx, -4); c.lineTo(-3 + lx, -6); c.moveTo(9 + lx, -4); c.lineTo(3 + lx, -6); c.stroke(); }
    else { ell(c, -6 + lx, -6 + ly, 2.8, 3.4, eye); ell(c, 6 + lx, -6 + ly, 2.8, 3.4, eye); }
    if (o.talk) { const mw = 3 + Math.abs(Math.sin(t * 14)) * 5; c.fillStyle = 'rgba(111,243,255,.9)'; c.fillRect(-mw / 2, 0, mw, 2); }
    c.lineCap = 'butt'; c.restore();
  }

  function drawExplorer(c, x, y, f, t, moving) {
    const sw = moving ? Math.sin(t * 11) : 0, bob = moving ? Math.abs(Math.sin(t * 11)) * 2.5 : Math.sin(t * 2) * 0.6;
    const front = f.sy >= 0, side = Math.abs(f.sx) > 0.3 ? Math.sign(f.sx) : 0;
    c.save(); c.translate(x, y);
    ell(c, 0, 1, 13, 6, 'rgba(20,30,70,.3)');
    rr(c, -8, -15 + (sw > 0 ? 0 : 2), 6.5, 14, 3, '#2d3856'); rr(c, 1.5, -15 + (sw > 0 ? 2 : 0), 6.5, 14, 3, '#2d3856');
    rr(c, -9, -3 + (sw > 0 ? 0 : 2), 8, 4, 2, '#ffb648'); rr(c, 1, -3 + (sw > 0 ? 2 : 0), 8, 4, 2, '#ffb648');
    c.translate(0, -bob);
    const pack = () => { rr(c, -9, -41, 18, 22, 6, '#e8604c'); rr(c, -6, -34, 12, 8, 3, '#ff8a6a'); };
    if (!front) pack();
    const bg = c.createLinearGradient(-11, -42, 11, -14); bg.addColorStop(0, '#3ed6c3'); bg.addColorStop(1, '#1b8f85');
    rr(c, -11, -42, 22, 28, 8, bg); rr(c, -11, -22, 22, 4, 0, '#ffb648');
    c.strokeStyle = '#1b8f85'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-11, -37); c.lineTo(-14, -26 + sw * 3); c.moveTo(11, -37); c.lineTo(14, -26 - sw * 3); c.stroke(); c.lineCap = 'butt';
    ell(c, 0, -48, 10.5, 10.5, '#ffdcb8');
    rr(c, -8, -43, 16, 4, 2, '#ffb648'); c.fillStyle = '#ffb648'; c.fillRect(side > 0 ? -12 : 4, -43, 8, 9 + Math.abs(sw) * 2); // scarf tail
    if (front || side) {
      c.fillStyle = '#1d2536'; const ex = side * 3.5;
      ell(c, -3.8 + ex, -48, 1.7, 2.2, '#1d2536'); ell(c, 3.8 + ex, -48, 1.7, 2.2, '#1d2536');
      c.strokeStyle = '#c4684a'; c.lineWidth = 1.4; c.beginPath(); c.arc(ex, -45, 3, 0.2, Math.PI - 0.2); c.stroke();
    }
    c.fillStyle = '#e8604c'; c.beginPath(); c.arc(0, -50, 11.2, Math.PI, TAU); c.fill();
    rr(c, -12, -51, 24, 3.5, 1.5, '#c94632');
    if (front) { c.fillStyle = '#c94632'; c.beginPath(); c.ellipse(side * 5, -50, 8, 2.6, 0, 0, Math.PI); c.fill(); }
    ell(c, 0, -57, 3, 3, '#ffd36b');
    c.restore();
  }

  function drawPortrait(cv, kind, t, talk, mood) {
    const c = cv.getContext('2d'), W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#cfeff0'); bg.addColorStop(1, '#a6dcdc');
    rr(c, 0, 0, W, H, 18, bg);
    if (kind === 'pip') { drawPip(c, W / 2, H / 2 + 4, 1.45, t, { talk: talk, wave: talk, mood: mood || 'happy', noJet: false }); return; }
    c.save(); c.translate(W / 2, H / 2);
    if (kind === 'machine') {
      rr(c, -30, -34, 60, 56, 10, '#4a5470'); rr(c, -24, -28, 48, 38, 6, '#1b2748');
      c.strokeStyle = '#ff7a5c'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-12, -20); c.lineTo(-4, -8); c.moveTo(-4, -20); c.lineTo(-12, -8); c.moveTo(4, -20); c.lineTo(12, -8); c.moveTo(12, -20); c.lineTo(4, -8); c.stroke();
      c.strokeStyle = '#ffb648'; c.beginPath(); c.moveTo(-10, 2); c.lineTo(-4, -2); c.lineTo(2, 2); c.lineTo(10, -2); c.stroke();
      rr(c, -20, 26, 40, 8, 3, '#39425c');
    } else if (kind === 'gate') {
      rr(c, -30, -30, 12, 62, 4, '#6a4fd0'); rr(c, 18, -30, 12, 62, 4, '#6a4fd0');
      for (let i = 0; i < 4; i++) rr(c, -12 + i * 8, -22, 4, 46, 2, '#c8cfe0');
      ell(c, 0, -30, 8, 8, '#ff5a5a');
    } else if (kind === 'sign') {
      rr(c, -4, -4, 8, 40, 2, '#7a5230'); rr(c, -32, -34, 64, 34, 6, '#d9a55f');
      c.strokeStyle = '#6b4526'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-20, -22); c.lineTo(20, -22); c.moveTo(-20, -12); c.lineTo(8, -12); c.stroke();
    } else {
      rr(c, -32, -22, 64, 44, 6, '#fff6e0'); c.strokeStyle = '#c9a76a'; c.lineWidth = 3; c.beginPath(); c.moveTo(-32, -22); c.lineTo(0, 4); c.lineTo(32, -22); c.stroke();
    }
    c.restore();
  }

  /* ---- ground cache: floating island, tiles, water banks, bridge ---- */
  function buildGroundCache(world) {
    world = world || { area: 'welcome_village', tiles: buildTiles('welcome_village') };
    const S = 1.5, minX = isoX(0, MAP_H) - 30, maxX = isoX(MAP_W, 0) + 30, minY = -70;
    const maxY = isoY(MAP_W, MAP_H) + ISLE_DEPTH + 190;
    const cv = document.createElement('canvas'); cv.width = Math.ceil((maxX - minX) * S); cv.height = Math.ceil((maxY - minY) * S);
    const c = cv.getContext('2d'); c.scale(S, S); c.translate(-minX, -minY);
    const tiles = world.tiles, T = (x, y) => (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? -1 : tiles[y][x]);
    const palettes = {
      pattern_forest: { grass: [132, 48, 50], path: [72, 44, 70], water: ['#257e9c','#3299ad'], cliff: ['#8b8053','#3b4834'] },
      logic_lighthouse: { grass: [178, 25, 69], path: [39, 53, 73], water: ['#399fc7','#56b9db'], cliff: ['#c4a77b','#6b5647'] },
      circuit_caves: { grass: [262, 17, 36], path: [276, 18, 50], water: ['#26345e','#39477e'], cliff: ['#75678e','#302d45'] },
      story_core_citadel: { grass: [230, 31, 73], path: [43, 43, 78], water: ['#6b9ed0','#91b9e8'], cliff: ['#a18cc0','#4e456a'] }
    };
    const palette = palettes[world.area] || null;

    // underside cliffs
    const L = P(0, MAP_H, 0), B = P(MAP_W, MAP_H, 0), R = P(MAP_W, 0, 0);
    const face = (A, Bp, dep, c1, c2, seed, joinAt) => {
      const n = 18, top = [], bot = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = lerp(A[0], Bp[0], t), y = lerp(A[1], Bp[1], t);
        top.push([x, y]); bot.push([x, y + dep(t) + (i === joinAt ? 0 : rnd(i, seed) * 26 - 6)]);
      }
      const gr = c.createLinearGradient(0, Math.min(A[1], Bp[1]), 0, Math.max(A[1], Bp[1]) + 190); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
      poly(c, top.concat(bot.slice().reverse()), gr);
      c.strokeStyle = 'rgba(0,0,0,.14)'; c.lineWidth = 2.2;
      for (let k = 1; k <= 3; k++) { c.beginPath(); for (let i = 0; i <= n; i++) { const y = top[i][1] + (bot[i][1] - top[i][1]) * k / 4 + Math.sin(i * 1.7 + k) * 3; if (i) c.lineTo(top[i][0], y); else c.moveTo(top[i][0], y); } c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,.08)';
      for (let i = 1; i < n; i += 3) { c.beginPath(); c.ellipse(top[i][0], top[i][1] + (bot[i][1] - top[i][1]) * 0.45, 9, 5, 0, 0, TAU); c.fill(); }
      poly(c, [A, Bp, [Bp[0], Bp[1] + 8], [A[0], A[1] + 8]], '#5caa47');
    };
    const cliffTop = palette ? palette.cliff[0] : '#bb8d5f', cliffBottom = palette ? palette.cliff[1] : '#3f2c22';
    face(L, B, (t) => ISLE_DEPTH + 120 * Math.pow(t, 1.5), cliffTop, cliffBottom, 3, 18);
    face(B, R, (t) => ISLE_DEPTH + 120 * Math.pow(1 - t, 1.5), shade(cliffTop, 0.85), shade(cliffBottom, 0.82), 9, 0);

    // water first, then land (land overlaps water edges correctly)
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (tiles[y][x] === 2 || tiles[y][x] === 4) {
      const water = palette ? palette.water : ['#3ea6de','#46b3e6'];
      diamond(c, x, y, WATER_Z, (x + y) % 2 ? water[0] : water[1]);
    }
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const t = tiles[y][x]; if (t === 2 || t === 4) continue;
      const r1 = rnd(x, y, 1), r2 = rnd(x, y, 2);
      if (T(x + 1, y) === 2 || T(x + 1, y) === 4) poly(c, [P(x + 1, y, 0), P(x + 1, y + 1, 0), P(x + 1, y + 1, WATER_Z), P(x + 1, y, WATER_Z)], '#8b6a46');
      if (T(x, y + 1) === 2 || T(x, y + 1) === 4) poly(c, [P(x, y + 1, 0), P(x + 1, y + 1, 0), P(x + 1, y + 1, WATER_Z), P(x, y + 1, WATER_Z)], '#a57d54');
      let fill;
      if (t === 0) fill = palette ? 'hsl(' + (palette.grass[0] + r1 * 8) + ',' + (palette.grass[1] + r2 * 5) + '%,' + (palette.grass[2] + r1 * 5 + ((x + y) % 2) * 2) + '%)' : 'hsl(' + (96 + r1 * 14) + ',' + (50 + r2 * 8) + '%,' + (56 + r1 * 7 + ((x + y) % 2) * 2) + '%)';
      else if (t === 1) fill = palette ? 'hsl(' + (palette.path[0] + r1 * 5) + ',' + (palette.path[1] + r2 * 5) + '%,' + (palette.path[2] + r2 * 4) + '%)' : 'hsl(' + (38 + r1 * 6) + ',55%,' + (74 + r2 * 5) + '%)';
      else fill = 'hsl(' + (40 + r1 * 8) + ',14%,' + (80 + ((x + y) % 2) * 4) + '%)';
      diamond(c, x, y, 0, fill);
      if (t === 0) {
        c.strokeStyle = 'rgba(40,110,50,.35)'; c.lineWidth = 1.4;
        for (let k = 0; k < 4; k++) { if (rnd(x, y, 10 + k) > 0.45) { const p = P(x + rnd(x, y, 20 + k) * 0.8 + 0.1, y + rnd(x, y, 30 + k) * 0.8 + 0.1, 0); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] - 1.5, p[1] - 5); c.moveTo(p[0], p[1]); c.lineTo(p[0] + 2, p[1] - 4); c.stroke(); } }
        if (rnd(x, y, 5) > 0.84) { const fc = ['#ff8fa8', '#ffd36b', '#ffffff', '#b79bff']; for (let k = 0; k < 3; k++) { const p = P(x + 0.2 + rnd(x, y, 40 + k) * 0.6, y + 0.2 + rnd(x, y, 50 + k) * 0.6, 0); ell(c, p[0], p[1] - 3, 2.6, 2.6, fc[(x * 3 + y + k) % 4]); ell(c, p[0], p[1] - 3, 1, 1, '#ffd36b'); } }
      } else if (t === 1) {
        for (let k = 0; k < 3; k++) { const p = P(x + rnd(x, y, 60 + k) * 0.8 + 0.1, y + rnd(x, y, 70 + k) * 0.8 + 0.1, 0); ell(c, p[0], p[1], 3, 1.6, 'rgba(160,120,70,.35)'); }
        const edge = (x0, y0, x1, y1) => { const a = P(x0, y0, 0), b = P(x1, y1, 0); c.strokeStyle = 'rgba(120,85,40,.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); };
        if (T(x - 1, y) === 0) edge(x, y, x, y + 1); if (T(x + 1, y) === 0) edge(x + 1, y, x + 1, y + 1);
        if (T(x, y - 1) === 0) edge(x, y, x + 1, y); if (T(x, y + 1) === 0) edge(x, y + 1, x + 1, y + 1);
      } else {
        poly(c, [P(x + 0.06, y + 0.06, 0), P(x + 0.94, y + 0.06, 0), P(x + 0.94, y + 0.94, 0), P(x + 0.06, y + 0.94, 0)], null, 'rgba(120,110,90,.28)', 1.4);
        if (rnd(x, y, 3) > 0.7) { const p = P(x + 0.5, y + 0.5, 0); ell(c, p[0], p[1], 5, 2.5, 'rgba(255,255,255,.35)'); }
      }
    }
    // Village flower beds remain exactly where they were in Phase 1.
    if (world.area === 'welcome_village') [2.35, 2.6, 2.85, 4.2, 4.45, 4.7].forEach((fx, i) => { const p = P(fx, 4.88, 0); ell(c, p[0], p[1] - 2, 3, 3, ['#ff8fa8', '#ffd36b', '#b79bff'][i % 3]); ell(c, p[0], p[1] - 2, 1.2, 1.2, '#fff'); });
    // bridge deck
    for (let x = 13; x <= 14; x++) for (let y = 7; y <= 8; y++) {
      if (y === 8) poly(c, [P(x, y + 1, 3), P(x + 1, y + 1, 3), P(x + 1, y + 1, -4), P(x, y + 1, -4)], '#6b4526');
      if (x === 14) poly(c, [P(x + 1, y, 3), P(x + 1, y + 1, 3), P(x + 1, y + 1, -4), P(x + 1, y, -4)], '#583820');
      diamond(c, x, y, 3, (x + y) % 2 ? '#c99565' : '#d3a373');
      c.strokeStyle = 'rgba(90,55,25,.4)'; c.lineWidth = 1.4;
      for (let k = 1; k < 5; k++) { const a = P(x + k / 5, y, 3), b = P(x + k / 5, y + 1, 3); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    }
    return { cv: cv, S: S, minX: minX, minY: minY, w: maxX - minX, h: maxY - minY };
  }

  /* ======================================================================
     6. SYSTEMS — Collision · Player · Companion · Particles · Interaction
     ====================================================================== */
  class CollisionSystem {
    constructor(world, g) { this.w = world; this.g = g; }
    blocked(x, y, r) {
      if (x < 0.6 || y < 0.6 || x > MAP_W - 0.6 || y > MAP_H - 0.6) return true;
      for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++) for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) if (this.w.solidTile(tx, ty)) return true;
      const open = this.g.story.hasFlag('bridgeOpen'), S = this.w.solids;
      for (let i = 0; i < S.length; i++) {
        const s = S[i];
        if (s.gate && open) continue;
        if (x + r > s.x0 && x - r < s.x1 && y + r > s.y0 && y - r < s.y1) return true;
      }
      return false;
    }
  }

  class PlayerController {
    constructor() { this.fp = { x0: 0, y0: 0, x1: 0, y1: 0, draw: null }; this.reset(); }
    reset() { this.x = 6.5; this.y = 7.6; this.face = { sx: 0.4, sy: 1 }; this.moving = false; this.anim = 0; this.syncFoot(); }
    syncFoot() { const f = this.fp; f.x0 = this.x - 0.2; f.x1 = this.x + 0.2; f.y0 = this.y - 0.2; f.y1 = this.y + 0.2; }
    update(dt, sx, sy, col) {
      this.moving = sx !== 0 || sy !== 0;
      if (this.moving) {
        const l = Math.hypot(sx, sy); sx /= l; sy /= l;
        this.face.sx = sx; this.face.sy = sy; this.anim += dt;
        const K = 175, Sx = sx * K, Sy = sy * K * 0.7;                  // screen-space velocity (px/s)
        const wx = (Sx / (TW / 2) + Sy / (TH / 2)) / 2, wy = (Sy / (TH / 2) - Sx / (TW / 2)) / 2;
        const nx = this.x + wx * dt, ny = this.y + wy * dt;
        if (!col.blocked(nx, this.y, 0.26)) this.x = nx;
        if (!col.blocked(this.x, ny, 0.26)) this.y = ny;
      }
      this.syncFoot();
    }
  }

  class Companion {
    constructor() { this.fp = { x0: 0, y0: 0, x1: 0, y1: 0, draw: null }; this.x = 12.5; this.y = 3.5; this.look = [0, 0]; this.talk = false; this.syncFoot(); }
    syncFoot() { const f = this.fp; f.x0 = this.x - 0.2; f.x1 = this.x + 0.2; f.y0 = this.y - 0.2; f.y1 = this.y + 0.2; }
    update(dt, tg, rate, player) {
      const k = Math.min(1, dt * rate); this.x = lerp(this.x, tg.x, k); this.y = lerp(this.y, tg.y, k);
      const dx = player.x - this.x, dy = player.y - this.y;
      this.look[0] = clamp((dx - dy) * 0.4, -1, 1); this.look[1] = clamp((dx + dy) * 0.15, -1, 1);
      this.syncFoot();
    }
  }

  class Particles {
    constructor() { this.list = []; this.acc = 0; }
    spawn(p) { if (this.list.length < 180) this.list.push(p); }
    burst(x, y, z, n, rgb) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 0.5 + Math.random() * 1.6; this.spawn({ x: x, y: y, z: z, vx: Math.cos(a) * s * 0.5, vy: Math.sin(a) * s * 0.5, vz: 30 + Math.random() * 60, life: 0, max: 0.7 + Math.random() * 0.6, r: 2 + Math.random() * 2, rgb: rgb, g: 140 }); } }
    update(dt, g) {
      const pw = g.power;
      this.acc += dt;
      if (this.acc > 0.11) {
        this.acc = 0;
        if (pw < 0.5 && g.mode !== 'title') this.spawn({ x: 9.9 + Math.random() * 0.4, y: 13.55, z: 24 + Math.random() * 20, vx: (Math.random() - 0.3) * 0.5, vy: 0.4, vz: 20 + Math.random() * 30, life: 0, max: 0.5, r: 1.8, rgb: '255,210,100', g: 90 });
        if (pw > 0.6) this.spawn({ x: 11.45, y: 11.65, z: 118, vx: 0.05, vy: 0.02, vz: 22, life: 0, max: 2.4, r: 6, rgb: '255,255,255', g: -4, soft: true });
      }
      for (let i = this.list.length - 1; i >= 0; i--) {
        const p = this.list[i]; p.life += dt;
        if (p.life >= p.max) { this.list.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.g * dt;
      }
    }
    draw(c) {
      for (const p of this.list) {
        const t = p.life / p.max, a = (p.soft ? 0.45 : 0.95) * (1 - t);
        const sx = isoX(p.x, p.y), sy = isoY(p.x, p.y, p.z);
        if (p.soft) ell(c, sx, sy, p.r + t * 9, (p.r + t * 9) * 0.8, 'rgba(' + p.rgb + ',' + a + ')');
        else { glowDot(c, sx, sy, p.r * 4, p.rgb, a * 0.6); ell(c, sx, sy, p.r, p.r, 'rgba(255,255,255,' + a + ')'); }
      }
    }
  }

  class InteractionManager {
    constructor(g) { this.g = g; this.cur = null; this.pipAct = { id: 'pip', type: 'npc', x: 0, y: 0, r: 1.5, name: 'Pip' }; }
    update() {
      const g = this.g, pl = g.player; let best = null, bd = 1e9;
      this.pipAct.x = g.pip.x; this.pipAct.y = g.pip.y;
      const consider = (a) => {
        if (a.active && !a.active(g)) return;
        const d = Math.hypot(pl.x - a.x, pl.y - a.y);
        if (d < a.r && d < bd) { bd = d; best = a; }
      };
      if (g.story.hasFlag('metPip')) consider(this.pipAct);
      for (const a of g.world.acts) consider(a);
      this.cur = g.inputLocked ? null : best;
    }
  }

  /* ======================================================================
     7. DIALOGUE SYSTEM — data-driven story events
     ====================================================================== */
  class DialogueSystem {
    constructor(g) { this.g = g; }
    run(id) {
      const g = this.g, st = g.story, ev = STORY[id];
      if (!ev) return;
      if (!st.test(ev.if)) { if (ev.next) this.run(ev.next); return; }
      if (ev.start) st.apply(ev.start);
      const lines = ev.lines.map((l) => (typeof l === 'string' ? { who: ev.speaker, text: l } : { who: l.who || ev.speaker, text: l.text, if: l.if })).filter((l) => st.test(l.if));
      const choices = ev.choices ? ev.choices.filter((c) => st.test(c.if)) : null;
      const after = (ch) => {
        if (ch && ch.set) st.apply(ch.set);
        if (ev.set) st.apply(ev.set);
        if (ev.action && g.actions[ev.action]) g.actions[ev.action]();
        const nx = (ch && ch.next) || ev.next; if (nx) this.run(nx);
      };
      g.ui.showDialogue(lines, choices, after);
    }
  }

  /* ======================================================================
     8. UIManager — HUD, dialogue, menus, journal, completion
     ====================================================================== */
  const IC = {
    fwd: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V5M6 11l6-6 6 6"/></svg>',
    right: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19v-6a5 5 0 0 1 5-5h9M15 4l4 4-4 4"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>',
    gem: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 2l7 8-7 12L5 10z" fill="#6ff3ff"/><path d="M12 2l7 8h-14z" fill="#b9fbff"/><path d="M12 22L5 10h7z" fill="#2fc4b2"/></svg>'
  };
  function shapeSVG(k, col, s) {
    s = s || 46; const b = '<svg viewBox="0 0 40 40" width="' + s + '" height="' + s + '">';
    if (k === 'circle') return b + '<circle cx="20" cy="20" r="15" fill="' + col + '"/><circle cx="15" cy="15" r="4" fill="rgba(255,255,255,.5)"/></svg>';
    if (k === 'square') return b + '<rect x="6" y="6" width="28" height="28" rx="6" fill="' + col + '"/><rect x="10" y="10" width="8" height="5" rx="2" fill="rgba(255,255,255,.5)"/></svg>';
    return b + '<path d="M20 5l16 28H4z" fill="' + col + '" stroke="' + col + '" stroke-width="3" stroke-linejoin="round"/></svg>';
  }

  const CSS = `
.sc-root{position:relative;width:100%;height:100%;overflow:hidden;background:#243055;font-family:'Nunito','Trebuchet MS','Segoe UI',system-ui,sans-serif;color:#1d2536;user-select:none;-webkit-user-select:none;touch-action:none}
.sc-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.sc-hud{position:absolute;inset:0;pointer-events:none;transition:opacity .3s}
.sc-title-mode .sc-hud,.sc-title-mode .sc-bar,.sc-title-mode .sc-dpad{opacity:0;visibility:hidden}
.sc-hl{position:absolute;top:12px;left:12px;display:flex;flex-direction:column;gap:6px;max-width:55%}
.sc-area{font-size:12px;font-weight:800;letter-spacing:.06em;color:#d8fff7;text-shadow:0 1px 3px rgba(0,0,0,.6)}
.sc-obj{display:flex;gap:9px;align-items:center;background:rgba(18,26,52,.8);backdrop-filter:blur(5px);color:#f4fbf9;border-radius:14px;padding:8px 14px 8px 11px;font-size:14px;font-weight:700;border:1px solid rgba(255,255,255,.16)}
.sc-obj i{width:10px;height:10px;border-radius:50%;background:#ffb648;flex:none;animation:sc-ping 1.7s infinite}
.sc-hr{position:absolute;top:12px;right:12px;display:flex;gap:8px;align-items:center;pointer-events:auto}
.sc-frag{display:flex;gap:6px;align-items:center;background:rgba(18,26,52,.8);color:#f4fbf9;border-radius:14px;padding:6px 12px;font-weight:800;font-size:16px;border:1px solid rgba(255,255,255,.16)}
.sc-frag.pop{animation:sc-pop .5s}
.sc-icon-btn{width:40px;height:40px;border-radius:13px;border:1px solid rgba(255,255,255,.2);background:rgba(18,26,52,.8);color:#f4fbf9;display:flex;align-items:center;justify-content:center;cursor:pointer}
.sc-icon-btn:hover{background:rgba(40,60,110,.9)}
.sc-bar{position:absolute;bottom:10px;left:50%;transform:translateX(-50%);background:rgba(18,26,52,.62);color:#e9f6f3;font-size:12px;font-weight:700;padding:5px 14px;border-radius:12px;pointer-events:none;white-space:nowrap}
.sc-bar kbd,.sc-keyhint kbd{font:inherit;font-weight:800;background:#f4fbf9;color:#1d2536;border-radius:5px;padding:0 6px;margin:0 2px}
.sc-dpad{position:absolute;left:14px;bottom:44px;width:132px;height:132px;display:none;pointer-events:auto}
.sc-dpad.on{display:block}
.sc-dpad button{position:absolute;width:44px;height:44px;border-radius:12px;border:2px solid rgba(255,255,255,.35);background:rgba(18,26,52,.7);color:#fff;font-size:16px;cursor:pointer;touch-action:none}
.sc-dpad .u{left:44px;top:0}.sc-dpad .d{left:44px;top:88px}.sc-dpad .l{left:0;top:44px}.sc-dpad .r{left:88px;top:44px}
.sc-act{position:absolute;right:16px;bottom:48px;width:70px;height:70px;border-radius:50%;border:3px solid rgba(255,255,255,.5);background:rgba(47,196,178,.8);color:#fff;font-weight:800;font-size:12px;display:none;pointer-events:auto;cursor:pointer}
.sc-act.on{display:block}
.sc-overlay{position:absolute;inset:0;display:none;pointer-events:auto}
.sc-overlay.show{display:flex}
.sc-overlay.dock{align-items:flex-end;justify-content:center}
.sc-overlay.center{align-items:center;justify-content:center;background:rgba(14,20,44,.6);backdrop-filter:blur(2px)}
.sc-overlay.title{align-items:center;justify-content:center;background:radial-gradient(ellipse at center,rgba(14,20,44,.2),rgba(14,20,44,.72))}
.sc-card{background:#f4fbf9;border:3px solid #1d2536;border-radius:22px;box-shadow:0 6px 0 #1d2536,0 22px 44px rgba(0,0,0,.4);padding:16px 20px;color:#1d2536;box-sizing:border-box}
.sc-pop{animation:sc-card-in .22s ease-out}
.sc-dlg{width:min(700px,94%);margin-bottom:22px;display:flex;gap:16px;align-items:stretch}
.sc-portrait{width:96px;height:96px;flex:none;border:3px solid #1d2536;border-radius:20px;align-self:flex-start}
.sc-dlg-main{flex:1;min-width:0;display:flex;flex-direction:column}
.sc-name{font-weight:900;font-size:17px;margin-bottom:2px}
.sc-text{font-size:19px;line-height:1.4;font-weight:600;min-height:54px}
.sc-dlg-foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:8px;flex-wrap:wrap}
.sc-keyhint{font-size:12px;color:#5b6784;font-weight:700}
.sc-choices{display:flex;flex-direction:column;gap:10px;width:100%}
.sc-btn{font:inherit;font-weight:800;font-size:16px;border:none;border-radius:14px;padding:11px 20px;min-height:46px;cursor:pointer;background:#1fa89a;color:#fff;box-shadow:0 4px 0 #14766c;transition:transform .08s}
.sc-btn:active{transform:translateY(3px);box-shadow:0 1px 0 #14766c}
.sc-btn.alt{background:#fff;color:#1d2536;box-shadow:0 4px 0 #b9c4d6;border:2px solid #cfd8e6}
.sc-btn.amber{background:#ffb648;color:#3b2500;box-shadow:0 4px 0 #c27d12}
.sc-btn.danger{background:#e8604c;box-shadow:0 4px 0 #a93a2a}
.sc-btn.choice{text-align:left;background:#fff;color:#1d2536;border:3px solid #1fa89a;box-shadow:0 4px 0 #14766c}
.sc-btn.choice:hover{background:#e6fbf7}
.sc-btn:disabled{opacity:.55;cursor:default}
.sc-chal{width:min(600px,94%);max-height:94%;overflow:auto}
.sc-chal-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.sc-chal-head h3{margin:0;font-size:20px;flex:1}
.sc-badge{font-size:12px;font-weight:800;border-radius:9px;padding:3px 9px;background:#d9f3ee;color:#14766c}
.sc-badge.think{background:#e6defb;color:#4a35a8}
.sc-dots{display:flex;gap:5px}.sc-dots i{width:11px;height:11px;border-radius:50%;background:#cfd8e6}.sc-dots i.done{background:#1fa89a}.sc-dots i.now{background:#ffb648;box-shadow:0 0 0 3px rgba(255,182,72,.35)}
.sc-lead{font-size:17px;font-weight:700;margin:8px 0 10px;line-height:1.35}
.sc-fb{min-height:26px;font-weight:800;font-size:15px;margin:8px 0 2px;border-radius:10px}
.sc-fb.ok{color:#14766c}.sc-fb.soft{color:#b86a08}.sc-fb.hint{color:#4a35a8;background:#efeaff;padding:7px 10px}.sc-fb.try{color:#b86a08}
.sc-actions{display:flex;gap:10px;align-items:center;margin-top:8px}.sc-grow{flex:1}
.sc-input{width:100%;box-sizing:border-box;font:inherit;font-size:22px;font-weight:700;padding:11px 14px;border-radius:14px;border:3px solid #b9c4d6;background:#fff;color:#1d2536;outline:none;user-select:text;-webkit-user-select:text}
.sc-input:focus{border-color:#1fa89a}
.sc-target{font-size:34px;font-weight:900;letter-spacing:.08em;text-align:center;margin:6px 0 14px;line-height:1.55}
.sc-target.long{font-size:25px;letter-spacing:.04em}
.sc-target span{display:inline-block;min-width:.55em;border-bottom:4px solid #cbd3e2;margin:0 1px;color:#8c97ae}
.sc-target span.ok{color:#14766c;border-color:#1fa89a}.sc-target span.bad{color:#c4561e;border-color:#ffb648;background:#fff0d2;border-radius:6px 6px 0 0}
.sc-target span.cur{border-color:#ffb648;animation:sc-blink 1s infinite}
.sc-letters{display:flex;gap:12px;justify-content:center;margin:6px 0 14px}
.sc-key{width:58px;height:58px;border-radius:14px;background:#fff;border:3px solid #cbd3e2;box-shadow:0 5px 0 #cbd3e2;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:900;color:#8c97ae}
.sc-key.now{border-color:#ffb648;box-shadow:0 5px 0 #c27d12,0 0 18px rgba(255,182,72,.7);color:#1d2536;animation:sc-pulse 1s infinite}
.sc-key.ok{background:#d9f3ee;border-color:#1fa89a;box-shadow:0 5px 0 #14766c;color:#14766c}
.sc-chips{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
.sc-chip{font:inherit;font-weight:700;font-size:14px;border:2px solid #cfd8e6;background:#fff;border-radius:12px;padding:7px 12px;cursor:pointer}
.sc-chip:hover{border-color:#1fa89a}
.sc-opts{display:flex;flex-direction:column;gap:10px}
.sc-opt{font:inherit;font-weight:700;font-size:17px;text-align:left;background:#fff;border:3px solid #cfd8e6;border-radius:14px;padding:12px 14px;cursor:pointer;display:flex;gap:12px;align-items:center}
.sc-opt:hover{border-color:#1fa89a}.sc-opt.ok{background:#d9f3ee;border-color:#1fa89a}.sc-opt.bad{background:#fff0d2;border-color:#ffb648;animation:sc-shake .35s}
.sc-row{display:flex;gap:10px;justify-content:center;align-items:center;margin:6px 0 12px;flex-wrap:wrap}
.sc-shapes{display:flex;gap:8px;justify-content:center;align-items:center;margin:8px 0 14px}
.sc-shapes .q{width:46px;height:46px;border-radius:12px;border:3px dashed #ffb648;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:24px;color:#ffb648}
.sc-opts.h{flex-direction:row;justify-content:center}.sc-opts.h .sc-opt{padding:10px 18px}
.sc-seq{display:flex;gap:16px;flex-wrap:wrap;justify-content:center;align-items:flex-start}
.sc-seq canvas{border-radius:14px;border:3px solid #1d2536;background:#8fd16b;max-width:100%}
.sc-seq-side{flex:1;min-width:210px}
.sc-label{font-size:13px;font-weight:800;color:#5b6784;margin:2px 0 5px}
.sc-slots,.sc-cards{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:10px}
.sc-slot,.sc-card-c{font:inherit;font-weight:800;font-size:13px;width:66px;height:62px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;cursor:pointer;line-height:1.1;text-align:center}
.sc-slot{background:#e9eef6;border:3px dashed #b9c4d6;color:#8c97ae;font-size:18px}
.sc-slot.full{background:#d9f3ee;border:3px solid #1fa89a;color:#14766c;font-size:12px}
.sc-card-c{background:#fff;border:3px solid #1d2536;box-shadow:0 4px 0 #1d2536;color:#1d2536;font-size:12px}
.sc-stats{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:10px 0}
.sc-stat{background:#e9f7f4;border-radius:14px;padding:10px 12px}.sc-stat b{display:block;font-size:24px;color:#14766c}.sc-stat span{font-size:13px;font-weight:700;color:#5b6784}
.sc-quote{background:#fff6dc;border-radius:14px;padding:10px 14px;font-weight:700;margin:8px 0}
.sc-title-box{text-align:center;color:#fff;padding:20px}
.sc-logo{font-size:clamp(40px,9vw,74px);font-weight:900;letter-spacing:.01em;line-height:1;text-shadow:0 4px 0 #14766c,0 10px 30px rgba(0,0,0,.45)}
.sc-logo em{font-style:normal;color:#ffb648;text-shadow:0 4px 0 #c27d12,0 10px 30px rgba(0,0,0,.45)}
.sc-sub{font-size:17px;font-weight:700;margin:10px 0 24px;color:#d8fff7;text-shadow:0 2px 6px rgba(0,0,0,.5)}
.sc-title-box .sc-btn{display:block;margin:12px auto;min-width:230px}
.sc-menu{width:min(420px,92%);text-align:center}.sc-menu h3{margin:0 0 12px;font-size:22px}.sc-menu .sc-btn{display:block;width:100%;margin:10px 0}
.sc-tabs{display:flex;gap:8px;margin-bottom:10px}
.sc-toast{position:absolute;top:70px;left:50%;transform:translateX(-50%);background:#1d2536;color:#fff;font-weight:800;padding:9px 18px;border-radius:14px;animation:sc-toast 2.6s forwards;pointer-events:none;z-index:5;font-size:15px}
@keyframes sc-ping{0%{box-shadow:0 0 0 0 rgba(255,182,72,.8)}80%,100%{box-shadow:0 0 0 9px rgba(255,182,72,0)}}
@keyframes sc-pop{0%{transform:scale(1)}40%{transform:scale(1.25)}100%{transform:scale(1)}}
@keyframes sc-card-in{from{transform:translateY(14px) scale(.97);opacity:0}to{transform:none;opacity:1}}
@keyframes sc-blink{50%{border-color:#cbd3e2}}
@keyframes sc-pulse{50%{transform:translateY(-3px)}}
@keyframes sc-shake{25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
@keyframes sc-toast{0%{opacity:0;transform:translate(-50%,-10px)}12%,80%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.sc-pop,.sc-key.now,.sc-obj i{animation:none}}
@media (max-width:560px){.sc-dlg{flex-direction:column;gap:8px}.sc-portrait{width:64px;height:64px}.sc-text{font-size:17px}.sc-bar{display:none}}
`;

  class UIManager {
    constructor(root, g) {
      this.root = root; this.g = g; this.layerId = 0; this.dlgTimer = null; this.last = '';
      this.injectStyles();
      this.hud = document.createElement('div'); this.hud.className = 'sc-hud';
      this.hud.innerHTML = '<div class="sc-hl"><div class="sc-area">Welcome Village</div><div class="sc-obj"><i></i><span data-obj></span></div></div>' +
        '<div class="sc-hr"><div class="sc-frag" data-frag>' + IC.gem + '<span data-n>0</span></div><button class="sc-icon-btn" data-pause aria-label="Pause">' + IC.pause + '</button></div>';
      this.root.appendChild(this.hud);
      this.bar = document.createElement('div'); this.bar.className = 'sc-bar';
      this.bar.innerHTML = '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move &nbsp; <kbd>SPACE</kbd> interact &nbsp; <kbd>ESC</kbd> pause';
      this.root.appendChild(this.bar);
      this.dpad = document.createElement('div'); this.dpad.className = 'sc-dpad';
      this.dpad.innerHTML = '<button class="u" data-v="up">&#9650;</button><button class="l" data-v="left">&#9664;</button><button class="r" data-v="right">&#9654;</button><button class="d" data-v="down">&#9660;</button>';
      this.root.appendChild(this.dpad);
      this.actBtn = document.createElement('button'); this.actBtn.className = 'sc-act'; this.actBtn.textContent = 'ACT';
      this.root.appendChild(this.actBtn);
      this.overlay = document.createElement('div'); this.overlay.className = 'sc-overlay';
      this.root.appendChild(this.overlay);
      this.areaEl = this.hud.querySelector('.sc-area');
      this.objEl = this.hud.querySelector('[data-obj]'); this.nEl = this.hud.querySelector('[data-n]'); this.fragEl = this.hud.querySelector('[data-frag]');
      this.hud.querySelector('[data-pause]').addEventListener('click', () => { if (g.mode === 'play' && !g.modal) g.pause(); g.focus(); });
      this.dpad.querySelectorAll('button').forEach((b) => {
        const v = b.dataset.v, on = (e) => { e.preventDefault(); g.vkeys[v] = true; }, off = () => { g.vkeys[v] = false; };
        b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
      });
      this.actBtn.addEventListener('click', () => { if (!g.modal && g.mode === 'play') g.interact(); else if (g.modal && g.modal.onAdv) g.modal.onAdv(); g.focus(); });
      this.setDpad(g.settings.dpad);
    }
    injectStyles() {
      if (document.getElementById('sc-styles-v2')) return;
      const s = document.createElement('style'); s.id = 'sc-styles-v2'; s.textContent = CSS; document.head.appendChild(s);
    }
    setDpad(on) { this.dpad.classList.toggle('on', on); this.actBtn.classList.toggle('on', on); this.g.settings.dpad = on; }
    updateHUD(objective, frags) {
      const phase = PHASE_BY_ID[this.g.world.area];
      const areaName = phase ? phase.name : 'Codehaven';
      const k = areaName + '|' + objective + '|' + frags;
      if (k === this.last) return;
      if (this.last && +this.last.split('|')[2] !== frags) { this.fragEl.classList.remove('pop'); void this.fragEl.offsetWidth; this.fragEl.classList.add('pop'); }
      this.last = k; this.areaEl.textContent = 'PHASE ' + (phase ? phase.number : 1) + ' · ' + areaName; this.objEl.textContent = objective; this.nEl.textContent = frags;
    }
    toast(text) {
      const t = document.createElement('div'); t.className = 'sc-toast'; t.textContent = text; this.root.appendChild(t);
      this.g.later(() => t.remove(), 2700);
    }
    openLayer(mode, html, onEsc, onAdv) {
      this.stopDlg(); this.layerId++;
      this.overlay.className = 'sc-overlay show ' + mode; this.overlay.innerHTML = html;
      this.g.setModal({ onEsc: onEsc, onAdv: onAdv });
      return this.overlay;
    }
    closeLayer() {
      this.stopDlg(); this.layerId++;
      this.overlay.className = 'sc-overlay'; this.overlay.innerHTML = '';
      this.g.setModal(null); this.g.focus();
    }
    stopDlg() { if (this.dlgTimer) { clearInterval(this.dlgTimer); this.dlgTimer = null; } }

    /** Dialogue panel with portrait, typewriter text, optional choices. */
    showDialogue(lines, choices, onEnd) {
      const g = this.g; let i = 0, full = '', pos = 0, typing = false;
      const end = (ch) => { this.closeLayer(); onEnd(ch); };
      const el = this.openLayer('dock',
        '<div class="sc-card sc-dlg sc-pop"><canvas class="sc-portrait" width="96" height="96"></canvas><div class="sc-dlg-main"><div class="sc-name"></div><div class="sc-text"></div><div class="sc-dlg-foot"></div></div></div>',
        () => { if (!choices) end(null); }, () => adv());
      const cv = el.querySelector('canvas'), nm = el.querySelector('.sc-name'), tx = el.querySelector('.sc-text'), foot = el.querySelector('.sc-dlg-foot');
      const id = this.layerId;
      const showFoot = () => {
        const last = i === lines.length - 1;
        if (last && choices && choices.length) {
          foot.innerHTML = '<div class="sc-choices">' + choices.map((c, k) => '<button class="sc-btn choice" data-k="' + k + '">' + esc(c.text) + '</button>').join('') + '</div>';
          foot.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { g.sfx.play('ok'); end(choices[+b.dataset.k]); }; });
        } else {
          foot.innerHTML = '<span class="sc-keyhint"><kbd>SPACE</kbd> to continue</span><button class="sc-btn" data-n>' + (last ? 'Close' : 'Continue') + '</button>';
          foot.querySelector('[data-n]').onclick = () => { adv(); g.focus(); };
        }
      };
      const show = () => {
        const ln = lines[i], sp = SPEAKERS[ln.who] || SPEAKERS.pip;
        nm.textContent = sp.name; nm.style.color = sp.color; full = ln.text; pos = 0; typing = true;
        foot.innerHTML = '<span class="sc-keyhint">&nbsp;</span><button class="sc-btn" data-n>Continue</button>'; foot.querySelector('[data-n]').onclick = () => { adv(); g.focus(); };
        const t0 = performance.now(); let n = 0;
        this.stopDlg();
        this.dlgTimer = setInterval(() => {
          if (this.layerId !== id) { this.stopDlg(); return; }
          pos += 2; tx.textContent = full.slice(0, pos);
          if (++n % 3 === 0) drawPortrait(cv, sp.portrait, (performance.now() - t0) / 1000, true);
          if (pos >= full.length) { this.stopDlg(); typing = false; drawPortrait(cv, sp.portrait, 0, false); showFoot(); }
        }, 24);
      };
      const adv = () => {
        if (this.layerId !== id) return;
        if (typing) { this.stopDlg(); typing = false; tx.textContent = full; drawPortrait(cv, (SPEAKERS[lines[i].who] || SPEAKERS.pip).portrait, 0, false); showFoot(); return; }
        const last = i === lines.length - 1;
        if (last) { if (choices && choices.length) return; end(null); } else { i++; show(); }
      };
      show();
    }

    showTitle(hasSave) {
      const g = this.g;
      this.openLayer('title', '<div class="sc-title-box"><div class="sc-logo">Story<em>Code</em></div><div class="sc-sub">An adventure in Codehaven for young explorers</div>' +
        (hasSave ? '<button class="sc-btn" data-c>Continue adventure</button>' : '') + '<button class="sc-btn ' + (hasSave ? 'alt' : '') + '" data-n>New adventure</button></div>', null, null);
      const c = this.overlay.querySelector('[data-c]'), n = this.overlay.querySelector('[data-n]');
      if (c) c.onclick = () => g.startSession(true);
      n.onclick = () => { if (hasSave) this.confirm('Start a new adventure?', 'Your saved progress will be erased.', () => g.startSession(false), () => this.showTitle(hasSave)); else g.startSession(false); };
    }
    confirm(title, msg, yes, no) {
      this.openLayer('center', '<div class="sc-card sc-menu sc-pop"><h3>' + esc(title) + '</h3><p style="font-weight:700;margin:0 0 8px">' + esc(msg) + '</p><button class="sc-btn danger" data-y>Yes, erase it</button><button class="sc-btn alt" data-n>No, keep playing</button></div>', no, null);
      this.overlay.querySelector('[data-y]').onclick = () => { this.closeLayer(); yes(); };
      this.overlay.querySelector('[data-n]').onclick = () => { this.closeLayer(); if (no) no(); };
    }
    showPause() {
      const g = this.g;
      this.openLayer('center', '<div class="sc-card sc-menu sc-pop"><h3>Paused</h3><button class="sc-btn" data-r>Back to the adventure</button><button class="sc-btn alt" data-j>Pip\'s journal and map</button>' +
        '<button class="sc-btn alt" data-s>Sound: ' + (g.sfx.on ? 'on' : 'off') + '</button><button class="sc-btn alt" data-d>On-screen pad: ' + (g.settings.dpad ? 'on' : 'off') + '</button>' +
        '<button class="sc-btn alt" data-t>Title screen</button><button class="sc-btn danger" data-x>Reset progress</button></div>', () => this.closeLayer(), null);
      const q = (s) => this.overlay.querySelector(s);
      q('[data-r]').onclick = () => this.closeLayer();
      q('[data-j]').onclick = () => this.showJournal('story');
      q('[data-s]').onclick = () => { g.sfx.on = !g.sfx.on; this.showPause(); g.focus(); };
      q('[data-d]').onclick = () => { this.setDpad(!g.settings.dpad); this.showPause(); g.focus(); };
      q('[data-t]').onclick = () => { this.closeLayer(); g.toTitle(); };
      q('[data-x]').onclick = () => this.confirm('Reset all progress?', 'Everything you have done will be erased.', () => g.startSession(false), () => this.showPause());
    }
    showJournal(tab) {
      const g = this.g, s = g.story.state, t = s.typingStatistics;
      let body;
      if (tab === 'story') {
        const dec = s.storyDecisions.village_help;
        body = '<div class="sc-stats"><div class="sc-stat"><b>' + s.fragmentsCollected + '</b><span>Story Core fragments</span></div><div class="sc-stat"><b>' + Object.keys(s.challengesCompleted).length + '</b><span>Challenges done</span></div>' +
          '<div class="sc-stat"><b>' + g.story.accuracy() + '%</b><span>Typing accuracy</span></div><div class="sc-stat"><b>' + s.discoveries.filter((d) => /^bolt/.test(d)).length + '/3</b><span>Shiny bolts</span></div></div>' +
          '<div class="sc-quote">Your choice: ' + (dec === 'bridge' ? 'Help the inventor repair the bridge' : dec === 'homes' ? 'Help the villagers restore their homes' : 'Not decided yet') + '</div>' +
          (s.creativeResponses.village_wish ? '<div class="sc-quote">Your wish: "' + esc(s.creativeResponses.village_wish) + '"</div>' : '');
      } else body = '<canvas width="460" height="230" style="width:100%;border-radius:14px;border:3px solid #1d2536"></canvas>';
      this.openLayer('center', '<div class="sc-card sc-menu sc-pop" style="width:min(520px,94%)"><h3>Pip\'s journal</h3><div class="sc-tabs"><button class="sc-btn ' + (tab === 'story' ? '' : 'alt') + '" data-a>Story</button><button class="sc-btn ' + (tab === 'map' ? '' : 'alt') + '" data-b>Map</button></div>' + body + '<button class="sc-btn alt" data-back>Back</button></div>', () => this.showPause(), null);
      const q = (x) => this.overlay.querySelector(x);
      q('[data-a]').onclick = () => this.showJournal('story'); q('[data-b]').onclick = () => this.showJournal('map'); q('[data-back]').onclick = () => this.showPause();
      if (tab === 'map') this.drawMap(q('canvas'));
    }
    drawMap(cv) {
      const c = cv.getContext('2d'), g = this.g, s = g.story.state;
      const bg = c.createLinearGradient(0, 0, 0, 230); bg.addColorStop(0, '#9fe0ff'); bg.addColorStop(1, '#fff0c8'); c.fillStyle = bg; c.fillRect(0, 0, 460, 230);
      const cols = ['#7ccf63','#e48cb5','#70c8d5','#8177ad','#c5a3e8'];
      const pts = [[58,82],[145,138],[230,72],[315,138],[402,82]];
      c.setLineDash([6,6]); c.lineWidth = 4; c.strokeStyle = '#8796b4'; c.beginPath();
      pts.forEach((p,i) => { if (i) c.lineTo(p[0],p[1]); else c.moveTo(p[0],p[1]); }); c.stroke(); c.setLineDash([]);
      const isle = (x,y,col,lab,status) => {
        c.save(); c.translate(x,y); poly(c,[[0,-26],[48,0],[0,26],[-48,0]],col); poly(c,[[-48,0],[0,26],[0,42],[-48,16]],'#8a6a46'); poly(c,[[48,0],[0,26],[0,42],[48,16]],'#6b503b');
        c.fillStyle='#1d2536'; c.font='800 10px Nunito,Segoe UI,sans-serif'; c.textAlign='center'; c.fillText(lab,0,57);
        c.font='700 9px Nunito,Segoe UI,sans-serif'; c.fillStyle=status==='Complete'?'#14766c':status==='Unlocked'?'#3a5f99':'#6d7894'; c.fillText(status,0,69); c.restore();
      };
      PHASES.forEach((p,i) => {
        const unlocked = s.areasUnlocked.includes(p.id), complete = s.areasCompleted.includes(p.id);
        isle(pts[i][0],pts[i][1],unlocked?cols[i]:'#c4cbd8',p.name,complete?'Complete':unlocked?(s.currentArea===p.id?'You are here':'Unlocked'):'Locked');
      });
    }
    showCompletion(areaId) {
      const g = this.g, s = g.story.state, t = s.typingStatistics;
      const phase = PHASE_BY_ID[areaId || g.world.area], next = phase && phase.next ? PHASE_BY_ID[phase.next] : null;
      const decision = s.storyDecisions.village_help;
      const decisionText = decision === 'bridge' ? 'You helped the inventor repair the bridge.' : decision === 'homes' ? 'You helped the villagers restore their homes.' : '';
      const isLast = !next;
      const heading = 'Phase ' + phase.number + ' complete!';
      const nextText = next ? 'Continue to ' + next.name : 'Discover your Codehaven ending';
      const wish = s.creativeResponses.village_wish || s.creativeResponses.citadel_message || '';
      this.openLayer('center', '<div class="sc-card sc-menu sc-pop" style="width:min(560px,94%);max-height:94%;overflow:auto"><h3 style="font-size:26px">' + esc(heading) + '</h3>' +
        '<div class="sc-stats"><div class="sc-stat"><b>' + s.fragmentsCollected + '/5</b><span>Story Core fragments</span></div><div class="sc-stat"><b>' + Object.keys(s.challengesCompleted).length + '</b><span>Challenges completed</span></div>' +
        '<div class="sc-stat"><b>' + g.story.accuracy() + '%</b><span>Typing accuracy</span></div><div class="sc-stat"><b>' + t.wordsTyped + '</b><span>Words typed</span></div></div>' +
        (decisionText ? '<div class="sc-quote">' + esc(decisionText) + '</div>' : '') +
        (wish ? '<div class="sc-quote">Your saved words: "' + esc(wish) + '"</div>' : '') +
        '<p style="font-weight:700;font-style:italic;color:#4a35a8">' + (isLast ? 'The Story Core is whole again. Your choices have helped shape Codehaven.' : esc(next.name) + ' is ready for your next adventure.') + '</p>' +
        '<button class="sc-btn" data-next>' + esc(nextText) + '</button><button class="sc-btn alt" data-map>View the world map</button></div>', () => this.closeLayer(), null);
      this.overlay.querySelector('[data-next]').onclick = () => { this.closeLayer(); if (next) g.enterArea(next.id); else this.showFinalEnding(); };
      this.overlay.querySelector('[data-map]').onclick = () => this.showJournal('map');
    }
    showFinalEnding() {
      const g = this.g, s = g.story.state;
      const bit = (k, v) => s.storyDecisions[k] === v ? 1 : 0;
      // Four meaningful choices produce 16 distinct, persistent endings.
      const n = bit('village_help','homes') + bit('forest_help','paths') * 2 + bit('lighthouse_plan','signals') * 4 + bit('core_choice','protect') * 8;
      const ending = ENDINGS[n];
      const saved = s.creativeResponses.citadel_message || s.creativeResponses.village_wish || '';
      this.openLayer('center', '<div class="sc-card sc-menu sc-pop" style="width:min(560px,94%);max-height:94%;overflow:auto"><h3 style="font-size:27px">Your Codehaven ending</h3>' +
        '<div style="font-size:19px;font-weight:900;color:#4a35a8;margin:12px 0">' + esc(ending[0]) + '</div><p style="font-weight:700;line-height:1.5">' + esc(ending[1]) + '</p>' +
        '<div class="sc-stats"><div class="sc-stat"><b>5/5</b><span>Phases complete</span></div><div class="sc-stat"><b>' + s.fragmentsCollected + '</b><span>Fragments collected</span></div><div class="sc-stat"><b>' + Object.keys(s.challengesCompleted).length + '</b><span>Challenges solved</span></div><div class="sc-stat"><b>' + g.story.accuracy() + '%</b><span>Typing accuracy</span></div></div>' +
        (saved ? '<div class="sc-quote">Your words are part of the Story Core: "' + esc(saved) + '"</div>' : '') +
        '<p style="font-weight:700">Thank you for helping Codehaven, Explorer. Your adventure is saved.</p><button class="sc-btn" data-done>Keep exploring</button><button class="sc-btn alt" data-map>World map</button></div>', () => this.closeLayer(), null);
      this.overlay.querySelector('[data-done]').onclick = () => this.closeLayer();
      this.overlay.querySelector('[data-map]').onclick = () => this.showJournal('map');
    }

  }

  /* ======================================================================
     9. CHALLENGE ENGINE — reusable typing + computing templates
     ====================================================================== */
  class ChallengeEngine {
    constructor(g) { this.g = g; }
    runChain(name, onAll) {
      const ids = CHAINS[name], s = this.g.story;
      const step = () => {
        const id = ids.find((k) => !s.isChallengeComplete(k));
        if (!id) { onAll(); return; }
        this.open(CH[id], { total: ids.length, idx: ids.indexOf(id), done: ids.map((k) => s.isChallengeComplete(k)) }, step);
      };
      step();
    }
    /** Opens a single challenge panel. onDone fires after the success moment. */
    open(cfg, chain, onDone) {
      const g = this.g, ui = g.ui;
      const dots = chain ? '<div class="sc-dots">' + chain.done.map((d, i) => '<i class="' + (d ? 'done' : i === chain.idx ? 'now' : '') + '"></i>').join('') + '</div>' : '';
      const layer = ui.openLayer('center',
        '<div class="sc-card sc-chal sc-pop"><div class="sc-chal-head"><span class="sc-badge ' + cfg.cat + '">' + (cfg.cat === 'type' ? 'Typing' : 'Thinking') + '</span><h3>' + esc(cfg.title) + '</h3>' + dots + '</div>' +
        '<p class="sc-lead">' + esc(cfg.prompt) + '</p><div data-body></div><div class="sc-fb" aria-live="polite"></div>' +
        '<div class="sc-actions"><button class="sc-btn amber" data-hint>Hint</button><span class="sc-grow"></span><button class="sc-btn alt" data-close>Close</button></div></div>',
        () => { ui.closeLayer(); ui.toast('Progress saved. Come back any time!'); }, null);
      const fb = layer.querySelector('.sc-fb'), id = ui.layerId;
      const x = {
        g: g, cfg: cfg, body: layer.querySelector('[data-body]'), layer: layer, finished: false, words: 0, t0: performance.now(),
        alive: () => ui.layerId === id,
        setFb: (m, k) => { fb.textContent = m; fb.className = 'sc-fb ' + (k || ''); },
        fail: (m) => { g.sfx.play('bad'); x.setFb(m, 'try'); },
        success: (m) => {
          if (x.finished) return; x.finished = true; x.setFb(m, 'ok'); g.sfx.play('ok');
          layer.querySelectorAll('input,button[data-x]').forEach((e) => { e.disabled = true; });
          g.story.finishChallenge(cfg.key, performance.now() - x.t0, x.words);
          g.later(() => { if (x.alive()) onDone(); }, 1100);
        }
      };
      layer.querySelector('[data-hint]').onclick = () => { g.story.hint(); x.setFb(cfg.hint, 'hint'); g.focus(); const i = layer.querySelector('input'); if (i && !i.disabled) i.focus(); };
      layer.querySelector('[data-close]').onclick = () => { ui.closeLayer(); ui.toast('Progress saved. Come back any time!'); };
      (TYPERS[cfg.kind] || THINKERS[cfg.kind])(x);
    }
  }

  const INPUT_ATTR = ' autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"';

  const TYPERS = {
    letters(x) {
      const L = x.cfg.letters; let i = 0;
      x.body.innerHTML = '<div class="sc-letters">' + L.map((l) => '<span class="sc-key">' + l + '</span>').join('') + '</div><input class="sc-input" maxlength="3"' + INPUT_ATTR + ' placeholder="Press the glowing letter">';
      const keys = [].slice.call(x.body.querySelectorAll('.sc-key')), inp = x.body.querySelector('input');
      const paint = () => keys.forEach((k, n) => { k.className = 'sc-key' + (n < i ? ' ok' : n === i ? ' now' : ''); });
      paint(); inp.focus();
      inp.addEventListener('input', () => {
        const v = inp.value.slice(-1); inp.value = ''; if (!v || x.finished) return;
        const ok = v.toUpperCase() === L[i]; x.g.story.keyStat(ok);
        if (ok) { i++; x.g.sfx.play('tick'); paint(); if (i >= L.length) x.success('Great typing!'); else x.setFb('', ''); }
        else x.fail('Look for the ' + L[i] + ' key. You can do it!');
      });
    },
    word(x) { typeText(x); },
    sentence(x) { typeText(x); },
    missing(x) {
      const pat = x.cfg.pattern;
      x.body.innerHTML = '<div class="sc-letters">' + [].map.call(pat, (ch) => ch === '_' ? '<span class="sc-key now" data-blank>?</span>' : '<span class="sc-key ok">' + ch + '</span>').join('') + '</div><input class="sc-input" maxlength="2"' + INPUT_ATTR + ' placeholder="Type the missing letter">';
      const inp = x.body.querySelector('input'), blank = x.body.querySelector('[data-blank]'); inp.focus();
      inp.addEventListener('input', () => {
        const v = inp.value.slice(-1); inp.value = ''; if (!v || x.finished) return;
        const ok = v.toUpperCase() === x.cfg.answer; x.g.story.keyStat(ok);
        if (ok) { blank.textContent = x.cfg.answer; blank.className = 'sc-key ok'; x.words = 1; x.success('Yes! The missing letter is ' + x.cfg.answer + '.'); }
        else x.fail('Not that one. Say the word slowly and listen for the middle.');
      });
    },
    creative(x) {
      const c = x.cfg;
      x.body.innerHTML = '<input class="sc-input" maxlength="80"' + INPUT_ATTR + ' placeholder="' + esc(c.placeholder) + '"><div class="sc-chips">' + c.starters.map((s) => '<button class="sc-chip" data-s="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div><button class="sc-btn" data-save>Save my idea</button>';
      const inp = x.body.querySelector('input'); inp.focus();
      x.body.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { inp.value = b.dataset.s; inp.focus(); }; });
      const save = () => {
        const v = inp.value.trim();
        if (v.length < 2) { x.setFb('Write a few letters first. Any idea is a good idea!', 'soft'); return; }
        x.g.story.recordCreative(c.store, v); x.words = v.split(/\s+/).length; x.success('Lovely idea! Pip will remember it.');
      };
      x.body.querySelector('[data-save]').onclick = save;
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
    }
  };

  /** Shared word/sentence typing: live per-letter feedback, soft errors, backspace-friendly. */
  function typeText(x) {
    const T = x.cfg.target;
    x.body.innerHTML = '<div class="sc-target ' + (T.length > 10 ? 'long' : '') + '">' + [].map.call(T, (ch) => '<span>' + (ch === ' ' ? '&nbsp;' : esc(ch)) + '</span>').join('') + '</div><input class="sc-input"' + INPUT_ATTR + ' placeholder="Start typing here...">';
    const sp = [].slice.call(x.body.querySelectorAll('.sc-target span')), inp = x.body.querySelector('input'); let prev = 0; inp.focus();
    const paint = (v) => sp.forEach((s, k) => { const ch = v[k]; s.className = ch === undefined ? (k === v.length ? 'cur' : '') : (ch.toLowerCase() === T[k].toLowerCase() ? 'ok' : 'bad'); });
    const check = () => {
      if (x.finished) return; const v = inp.value.trim();
      if (v.toLowerCase() === T.toLowerCase()) { x.words = T.split(' ').length; x.success('Perfect typing!'); }
      else if (v.length >= T.length) x.setFb('Almost! Fix the orange letters with Backspace.', 'soft');
      else x.setFb('Keep going. You are doing well!', 'soft');
    };
    paint('');
    inp.addEventListener('input', () => {
      if (x.finished) return; const v = inp.value;
      for (let k = prev; k < v.length; k++) x.g.story.keyStat(k < T.length && v[k].toLowerCase() === T[k].toLowerCase());
      prev = v.length; paint(v);
      if (v.trim().toLowerCase() === T.toLowerCase() || v.length >= T.length) check(); else x.setFb('', '');
    });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
  }

  const THINKERS = {
    mc(x) {
      const c = x.cfg, opts = shuffle(c.options.map((t, i) => ({ t: t, ok: i === c.correct })));
      x.body.innerHTML = '<div class="sc-opts">' + opts.map((o, i) => '<button class="sc-opt" data-x data-i="' + i + '">' + esc(o.t) + '</button>').join('') + '</div>';
      x.body.querySelectorAll('[data-i]').forEach((b) => {
        b.onclick = () => { if (x.finished) return; const o = opts[+b.dataset.i]; if (o.ok) { b.classList.add('ok'); x.success(c.success || 'Yes! Checking safety first keeps Pip safe.'); } else { b.classList.add('bad'); x.fail(c.wrong); } };
      });
    },
    pattern(x) {
      const A = { k: 'circle', c: '#ff7a5c' }, B = { k: 'square', c: '#2fc4b2' };
      const seq = [A, B, A, B, A], opts = shuffle([B, { k: 'triangle', c: '#ffb648' }, { k: 'circle', c: '#8f7bff' }]);
      x.body.innerHTML = '<div class="sc-shapes">' + seq.map((s) => shapeSVG(s.k, s.c)).join('') + '<div class="q">?</div></div><div class="sc-label" style="text-align:center">Tap the one that comes next:</div><div class="sc-opts h">' +
        opts.map((o, i) => '<button class="sc-opt" data-x data-i="' + i + '">' + shapeSVG(o.k, o.c, 46) + '</button>').join('') + '</div>';
      x.body.querySelectorAll('[data-i]').forEach((b) => {
        b.onclick = () => { if (x.finished) return; const o = opts[+b.dataset.i]; if (o === B) { b.classList.add('ok'); x.success(x.cfg.success || 'Yes! Red, blue, red, blue, red, blue.'); } else { b.classList.add('bad'); x.fail('Not quite. Look at what comes after red.'); } };
      });
    },
    debug(x) {
      const c = x.cfg;
      x.body.innerHTML = '<div class="sc-opts">' + c.steps.map((s, i) => '<button class="sc-opt" data-x data-i="' + i + '"><b>' + (i + 1) + '</b> ' + esc(s) + '</button>').join('') + '</div>';
      x.body.querySelectorAll('[data-i]').forEach((b) => {
        b.onclick = () => { if (x.finished) return; if (+b.dataset.i === c.wrong) { b.classList.add('bad'); x.success(c.success || 'Bug found! Robots do not eat sandwiches.'); } else { b.classList.add('bad'); x.fail('That step makes sense. Find the odd one out.'); setTimeout(() => b.classList.remove('bad'), 600); } };
      });
    },
    sequence(x) {
      const g = x.g, DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      const G = { w: 4, h: 3, start: { x: 0, y: 2, d: 0 }, goal: { x: 1, y: 0 }, rocks: [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 0 }] };
      const CARDS = shuffle([{ id: 'a', cmd: 'R', label: 'Turn right' }, { id: 'b', cmd: 'F', label: 'Move forward' }, { id: 'c', cmd: 'F', label: 'Move forward' }, { id: 'd', cmd: 'F', label: 'Move forward' }]);
      const byId = (id) => CARDS.filter((c) => c.id === id)[0];
      let slots = [null, null, null, null], running = false, fails = 0;
      x.body.innerHTML = '<div class="sc-seq"><canvas width="232" height="176"></canvas><div class="sc-seq-side"><div class="sc-label">Pip\'s program</div><div class="sc-slots" data-slots></div><div class="sc-label">Instruction cards</div><div class="sc-cards" data-cards></div>' +
        '<div class="sc-actions"><button class="sc-btn alt" data-x data-reset>Clear</button><button class="sc-btn" data-x data-run>Run</button></div></div></div>';
      const cv = x.body.querySelector('canvas'), slotEl = x.body.querySelector('[data-slots]'), cardEl = x.body.querySelector('[data-cards]');
      const icon = (cmd) => (cmd === 'R' ? IC.right : IC.fwd);
      const drawGrid = (st, trail) => {
        const c = cv.getContext('2d'), S = 56; c.clearRect(0, 0, 232, 176); c.save(); c.translate(4, 4);
        for (let yy = 0; yy < G.h; yy++) for (let xx = 0; xx < G.w; xx++) { c.fillStyle = (xx + yy) % 2 ? '#86c964' : '#93d36f'; c.fillRect(xx * S, yy * S, S, S); }
        G.rocks.forEach((r) => { drawRock(c, r.x * S + S / 2, r.y * S + S * 0.78, 18, 1); });
        const gx = G.goal.x * S + S / 2, gy = G.goal.y * S + S / 2; glowDot(c, gx, gy, 32 + Math.sin(performance.now() / 250) * 3, '255,210,90', 0.6);
        rr(c, gx - 11, gy - 14, 22, 28, 5, '#ffb648'); rr(c, gx - 5, gy - 18, 10, 5, 2, '#c27d12'); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(gx + 2, gy - 9); c.lineTo(gx - 5, gy + 2); c.lineTo(gx, gy + 2); c.lineTo(gx - 2, gy + 10); c.lineTo(gx + 6, gy - 2); c.lineTo(gx + 1, gy - 2); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,255,255,.7)'; (trail || []).forEach((p) => { c.beginPath(); c.arc(p.x * S + S / 2, p.y * S + S / 2, 4, 0, TAU); c.fill(); });
        c.translate(st.x * S + S / 2, st.y * S + S / 2); if (st.bump) c.translate(Math.sin(performance.now() / 30) * 3, 0);
        c.rotate(st.d * Math.PI / 2); ell(c, 0, 0, 19, 19, 'rgba(0,0,0,.2)'); ell(c, 0, -1, 17, 17, '#f4fbf9'); ell(c, 0, -1, 17, 17, 'rgba(47,196,178,.0)');
        c.strokeStyle = '#2fc4b2'; c.lineWidth = 3; c.beginPath(); c.arc(0, -1, 16, 0, TAU); c.stroke();
        rr(c, -10, -9, 20, 9, 4, '#1b2748'); ell(c, -4, -4.5, 2, 2.5, '#6ff3ff'); ell(c, 4, -4.5, 2, 2.5, '#6ff3ff');
        c.fillStyle = '#ffb648'; c.beginPath(); c.moveTo(0, -26); c.lineTo(7, -15); c.lineTo(-7, -15); c.closePath(); c.fill();
        c.restore();
      };
      const fresh = () => ({ x: G.start.x, y: G.start.y, d: G.start.d, bump: false });
      drawGrid(fresh(), []);
      const render = () => {
        slotEl.innerHTML = slots.map((id, k) => '<button class="sc-slot ' + (id ? 'full' : '') + '" data-x data-s="' + k + '">' + (id ? icon(byId(id).cmd) + byId(id).label : (k + 1)) + '</button>').join('');
        cardEl.innerHTML = CARDS.filter((cd) => slots.indexOf(cd.id) < 0).map((cd) => '<button class="sc-card-c" data-x data-c="' + cd.id + '">' + icon(cd.cmd) + cd.label + '</button>').join('');
      };
      render();
      x.body.addEventListener('click', (e) => {
        if (running || x.finished) return;
        const t = e.target.closest('[data-c],[data-s],[data-run],[data-reset]'); if (!t) return;
        if (t.dataset.c) { const k = slots.indexOf(null); if (k >= 0) { slots[k] = t.dataset.c; g.sfx.play('tick'); render(); } }
        else if (t.dataset.s !== undefined) { slots[+t.dataset.s] = null; render(); }
        else if ('reset' in t.dataset) { slots = [null, null, null, null]; x.setFb('', ''); render(); }
        else if ('run' in t.dataset) run();
      });
      const run = () => {
        if (slots.indexOf(null) >= 0) { x.setFb('Fill all four slots first!', 'soft'); return; }
        const prog = slots.map((id) => byId(id).cmd), st = fresh(), trail = [{ x: st.x, y: st.y }]; let k = 0; running = true; x.setFb('', ''); drawGrid(st, trail);
        const endFail = (m) => {
          fails++; running = false; x.fail(m + (fails >= 2 ? ' ' + x.cfg.hint : ''));
          g.later(() => { if (x.alive()) drawGrid(fresh(), []); }, 900);
        };
        const stepFn = () => {
          if (!x.alive() || x.finished) return;
          if (k >= prog.length) {
            if (st.x === G.goal.x && st.y === G.goal.y) { running = false; x.success(x.cfg.success || 'Pip reached the power cell! Great programming!'); } else endFail('Pip did not reach the power cell.');
            return;
          }
          const cmd = prog[k++];
          if (cmd === 'R') st.d = (st.d + 1) % 4;
          else {
            const nx = st.x + DIRS[st.d][0], ny = st.y + DIRS[st.d][1];
            if (nx < 0 || ny < 0 || nx >= G.w || ny >= G.h || G.rocks.some((r) => r.x === nx && r.y === ny)) { st.bump = true; drawGrid(st, trail); g.later(() => endFail('Bump! Pip walked into a rock.'), 500); return; }
            st.x = nx; st.y = ny; trail.push({ x: nx, y: ny });
          }
          g.sfx.play('tick'); drawGrid(st, trail); g.later(stepFn, 560);
        };
        g.later(stepFn, 400);
      };
    }
  };

  /* ======================================================================
     10. GAME ENGINE
     ====================================================================== */
  class GameEngine {
    constructor(root) {
      this.root = root; root.classList.add('sc-root'); root.tabIndex = 0; root.style.outline = 'none';
      this.dead = false; this.timers = new Set(); this.keys = {}; this.vkeys = {}; this.modal = null; this.mode = 'title';
      this.settings = { dpad: ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) };
      this.time = 0; this.power = 0; this.gateOpen = 0; this.dusk = 0.46; this.frag = null; this.introStarted = false;
      this.cam = { x: 0, y: 0 }; this.zoom = 1; this.dpr = 1; this.W = 800; this.H = 560; this.lastTs = 0;

      this.canvas = document.createElement('canvas'); this.canvas.className = 'sc-canvas'; root.appendChild(this.canvas);
      this.c = this.canvas.getContext('2d');
      this.world = new WorldManager(); this.player = new PlayerController(); this.pip = new Companion();
      this.story = new StoryManager(); this.saveMgr = new SaveManager(); this.sfx = new Sfx(); this.parts = new Particles();
      this.collision = new CollisionSystem(this.world, this); this.interactions = new InteractionManager(this);
      this.dialogue = new DialogueSystem(this); this.challenges = new ChallengeEngine(this);
      this.ground = buildGroundCache(this.world);
      this.ui = new UIManager(root, this);
      this.clouds = []; for (let i = 0; i < 7; i++) this.clouds.push({ x: rnd(i, 1) * 1600, y: 30 + rnd(i, 2) * 260, s: 0.7 + rnd(i, 3), v: 4 + rnd(i, 4) * 6 });

      // player/pip draw hooks (persistent objects → no per-frame allocation)
      this.player.fp.draw = (c) => drawExplorer(c, isoX(this.player.x, this.player.y), isoY(this.player.x, this.player.y), this.player.face, this.player.anim, this.player.moving);
      this.pip.fp.draw = (c) => {
        const p = this.pip, sx = isoX(p.x, p.y), sy = isoY(p.x, p.y);
        shadowDot(c, p.x, p.y, 13);
        drawPip(c, sx, sy - 40 + Math.sin(this.time * 2.4) * 4, 0.9, this.time, { lx: p.look[0], ly: p.look[1], mood: this.story.hasFlag('stationActivated') ? 'happy' : 'normal', wave: this.mode === 'play' && this.interactions.cur && this.interactions.cur.id === 'pip' });
      };
      this.actions = {
        runTerminal: () => this.challenges.runChain('terminal', () => this.activateStation()),
        runGate: () => this.challenges.runChain('gate', () => this.openBridge()),
        runWish: () => this.challenges.open(CH.t_wish, null, () => { this.ui.closeLayer(); this.dialogue.run('wish_ack'); }),
        giveFragment: () => { this.frag = { t: 0 }; this.sfx.play('power'); },
        finishPhase1: () => this.completeArea('welcome_village'),
        runForest: () => this.runAreaChain('forest'),
        runLighthouse: () => this.runAreaChain('lighthouse'),
        runCaves: () => this.runAreaChain('caves'),
        runCitadel: () => this.runAreaChain('citadel'),
        finishForest: () => this.completeArea('pattern_forest'),
        finishLighthouse: () => this.completeArea('logic_lighthouse'),
        finishCaves: () => this.completeArea('circuit_caves'),
        finishCitadel: () => this.completeArea('story_core_citadel')
      };

      this._kd = (e) => this.onKeyDown(e); this._ku = (e) => { this.keys[e.key.toLowerCase()] = false; };
      this._blur = () => { this.keys = {}; this.vkeys = {}; };
      this._pd = (e) => { if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) this.focus(); };
      root.addEventListener('keydown', this._kd); root.addEventListener('keyup', this._ku); root.addEventListener('blur', this._blur);
      root.addEventListener('pointerdown', this._pd); window.addEventListener('blur', this._blur);
      if (window.ResizeObserver) { this._ro = new ResizeObserver(() => this.resize()); this._ro.observe(root); }
      this.resize();

      this.root.classList.add('sc-title-mode');
      this.ui.showTitle(this.saveMgr.hasSave());
      this._raf = requestAnimationFrame((t) => this.loop(t));
    }

    later(fn, ms) { const id = setTimeout(() => { this.timers.delete(id); if (!this.dead) fn(); }, ms); this.timers.add(id); return id; }
    focus() { try { this.root.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    setModal(m) { this.modal = m; if (m) { this.keys = {}; this.vkeys = {}; } }
    get inputLocked() { return this.mode !== 'play' || !!this.modal; }

    resize() {
      const w = Math.max(320, this.root.clientWidth || 800), h = Math.max(240, this.root.clientHeight || 560);
      this.dpr = Math.min(2, window.devicePixelRatio || 1); this.W = w; this.H = h;
      this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
      this.zoom = clamp(Math.min(w / 880, h / 600), 0.6, 1.4);
      const c = this.c;
      this.skyDusk = c.createLinearGradient(0, 0, 0, h); this.skyDusk.addColorStop(0, '#25316b'); this.skyDusk.addColorStop(0.6, '#6a5a9c'); this.skyDusk.addColorStop(1, '#e79a86');
      this.skyDay = c.createLinearGradient(0, 0, 0, h); this.skyDay.addColorStop(0, '#79c9ff'); this.skyDay.addColorStop(0.65, '#bfe9ff'); this.skyDay.addColorStop(1, '#fff1c9');
      this.vig = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.75); this.vig.addColorStop(0, 'rgba(10,14,40,0)'); this.vig.addColorStop(1, 'rgba(10,14,40,.4)');
    }

    /* ---- input ---- */
    onKeyDown(e) {
      const typing = e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName), k = e.key.toLowerCase();
      if (k === 'escape') { e.preventDefault(); if (this.mode === 'title') return; if (this.modal) { if (this.modal.onEsc) this.modal.onEsc(); } else this.pause(); return; }
      if (typing) return;
      if (this.modal) { if ((k === ' ' || k === 'enter') && this.modal.onAdv) { e.preventDefault(); if (!e.repeat) this.modal.onAdv(); } return; }
      if (this.mode !== 'play') return;
      if (k === ' ') { e.preventDefault(); if (!e.repeat) this.interact(); return; }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) >= 0) { e.preventDefault(); this.keys[k] = true; }
    }
    pause() { if (this.mode === 'play' && !this.modal) this.ui.showPause(); }

    /* ---- sessions ---- */
    toTitle() { this.mode = 'title'; this.root.classList.add('sc-title-mode'); this.ui.showTitle(this.saveMgr.hasSave()); }
    startSession(cont) {
      this.timers.forEach((id) => clearTimeout(id)); this.timers.clear();
      this.ui.closeLayer();
      this.story = new StoryManager();
      if (cont) { const st = this.saveMgr.load(); if (st) this.story.state = st; } else this.saveMgr.reset();
      this.story.onChange = () => this.saveMgr.save(this.story);
      const areaId = PHASE_BY_ID[this.story.state.currentArea] ? this.story.state.currentArea : 'welcome_village';
      this.story.state.currentArea = areaId; this.world.build(areaId); this.ground = buildGroundCache(this.world);
      this.player.reset(); this.frag = null; this.parts.list.length = 0; this.introStarted = false;
      const isVillage = areaId === 'welcome_village', phaseDone = this.story.hasFlag(PHASE_BY_ID[areaId].completeFlag);
      this.power = isVillage ? (this.story.hasFlag('stationActivated') ? 1 : 0) : (phaseDone ? 1 : 0.32);
      this.gateOpen = isVillage ? (this.story.hasFlag('bridgeOpen') ? 1 : 0) : 1;
      if (!isVillage) { this.player.x = 6.5; this.player.y = 7.6; this.player.syncFoot(); }
      const tg = this.pipTarget(); this.pip.x = this.story.hasFlag('metPip') ? tg.x : 12.8; this.pip.y = this.story.hasFlag('metPip') ? tg.y : 3.2; this.pip.syncFoot();
      this.cam.x = isoX(this.player.x, this.player.y); this.cam.y = isoY(this.player.x, this.player.y, 20);
      this.mode = 'play'; this.root.classList.remove('sc-title-mode'); this.ui.last = ''; this.focus();
      if (!cont) this.story.touch();
      this.later(() => this.resumeStory(), 300);
    }
    /** If the app was closed mid-story, pick the story back up. */
    resumeStory() {
      const s = this.story, area = s.state.currentArea;
      if (!s.hasFlag('metPip')) return;
      if (area === 'welcome_village') {
        if (s.hasFlag('stationActivated') && !s.state.storyDecisions.village_help) this.dialogue.run('station_online');
        else if (s.state.storyDecisions.village_help && s.state.fragmentsCollected < 1) this.dialogue.run('decision_ack');
        else if (s.state.fragmentsCollected >= 1 && !s.hasFlag('gatePowered')) this.dialogue.run('fragment_ack');
      } else if (!s.hasFlag(area + '_visited')) {
        s.setFlag(area + '_visited'); this.dialogue.run(PHASE_BY_ID[area].prefix + '_intro');
      }
    }

    /* ---- story helpers ---- */
    stage() {
      const s = this.story;
      if (s.state.currentArea !== 'welcome_village') return s.hasFlag(PHASE_BY_ID[s.state.currentArea].completeFlag) ? 'free' : 'area';
      if (!s.hasFlag('metPip')) return 'meet';
      if (!s.hasFlag('stationActivated')) return 'station';
      if (!s.hasFlag('gatePowered')) return 'message';
      if (!s.hasFlag('bridgeOpen')) return 'gate';
      if (!s.hasFlag('wishDone')) return 'wish';
      if (!s.hasFlag('phase1Complete')) return 'exit';
      return 'free';
    }
    objective() {
      const area = PHASE_BY_ID[this.story.state.currentArea];
      if (area && area.id !== 'welcome_village') return this.stage() === 'free' ? 'Explore ' + area.name : area.objective;
      return { meet: 'Say hello to Pip', station: 'Fix the power station', message: 'Listen to Pip', gate: 'Unlock the bridge gate', wish: 'Tell Pip your wish', exit: 'Cross the bridge to the forest', free: 'Explore freely' }[this.stage()];
    }
    pipTarget() {
      if (this.story.state.currentArea !== 'welcome_village') {
        return this.story.hasFlag(PHASE_BY_ID[this.story.state.currentArea].completeFlag) ? { x: 17.4, y: 8.4 } : { x: 7.0, y: 9.8 };
      }
      switch (this.stage()) {
        case 'meet': return { x: this.player.x + 1.4, y: this.player.y - 1.0 };
        case 'station': return { x: 7.0, y: 10.0 };
        case 'message': return { x: 8.0, y: 14.4 };
        case 'gate': return { x: 11.0, y: 7.1 };
        case 'wish': return { x: 11.4, y: 8.2 };
        case 'exit': return { x: 16.6, y: 8.4 };
        default: return { x: 17.4, y: 8.4 };
      }
    }
    beacon() {
      if (this.story.state.currentArea !== 'welcome_village') {
        return this.story.hasFlag(PHASE_BY_ID[this.story.state.currentArea].completeFlag) ? null : { x: 8.35, y: 12.7 };
      }
      switch (this.stage()) {
        case 'station': return { x: 8.35, y: 12.7 };
        case 'gate': return { x: 11.7, y: 8.0 };
        case 'exit': return { x: 19.1, y: 8.0 };
        default: return null;
      }
    }
    hintEvent() {
      if (this.story.state.currentArea !== 'welcome_village') return PHASE_BY_ID[this.story.state.currentArea].prefix + '_intro';
      const st = this.stage();
      return { station: 'hint_station', message: 'hint_station', gate: 'hint_gate', wish: 'hint_wish', exit: 'hint_exit', free: 'hint_exit', meet: 'intro' }[st];
    }
    activateStation() {
      this.ui.closeLayer(); this.story.setFlag('stationActivated'); this.sfx.play('power');
      this.parts.burst(10.5, 12.2, 90, 26, '111,243,255');
      this.later(() => this.dialogue.run('station_online'), 1700);
    }
    openBridge() { this.ui.closeLayer(); this.sfx.play('power'); this.dialogue.run('bridge_open'); }

    runAreaChain(chainName) {
      this.ui.closeLayer();
      this.challenges.runChain(chainName, () => {
        this.ui.closeLayer();
        const area = PHASE_BY_ID[this.story.state.currentArea];
        this.dialogue.run(area.prefix + '_choice');
      });
    }
    completeArea(areaId) {
      const phase = PHASE_BY_ID[areaId]; if (!phase) return;
      const s = this.story;
      if (!s.hasFlag(phase.completeFlag)) {
        s.setFlag(phase.completeFlag);
        if (!s.state.areasCompleted.includes(areaId)) s.state.areasCompleted.push(areaId);
        // One fragment per chapter. Phase 1 already grants it during its machine animation.
        if (s.state.fragmentsCollected < phase.number) { this.frag = null; s.addFragment(); }
        if (phase.next) s.unlockArea(phase.next);
        s.state.currentArea = areaId; s.touch();
      }
      this.ui.closeLayer(); this.power = 1; this.gateOpen = 1; this.sfx.play('power');
      this.parts.burst(10.5, 12.2, 90, 28, '111,243,255');
      this.later(() => this.ui.showCompletion(areaId), 450);
    }
    enterArea(areaId) {
      const phase = PHASE_BY_ID[areaId]; if (!phase || !this.story.state.areasUnlocked.includes(areaId)) return;
      this.ui.closeLayer(); this.story.state.currentArea = areaId;
      this.world.build(areaId); this.ground = buildGroundCache(this.world);
      this.player.x = 6.5; this.player.y = 7.6; this.player.face = { sx: 1, sy: 0 }; this.player.moving = false; this.player.syncFoot();
      this.pip.x = 7.8; this.pip.y = 8.4; this.pip.syncFoot(); this.interactions.cur = null;
      this.power = this.story.hasFlag(phase.completeFlag) ? 1 : 0.3; this.gateOpen = 1; this.frag = null;
      this.cam.x = isoX(this.player.x, this.player.y); this.cam.y = isoY(this.player.x, this.player.y, 20);
      this.mode = 'play'; this.root.classList.remove('sc-title-mode'); this.ui.last = ''; this.story.touch(); this.focus();
      if (!this.story.hasFlag(areaId + '_visited')) {
        this.story.setFlag(areaId + '_visited');
        this.later(() => this.dialogue.run(phase.prefix + '_intro'), 350);
      }
    }

    interact() {
      const a = this.interactions.cur; if (!a || this.inputLocked) return;
      this.story.recordDiscovery(a.id);
      const s = this.story;
      switch (a.id) {
        case 'pip': this.dialogue.run(this.hintEvent()); break;
        case 'terminal':
          if (s.state.currentArea === 'welcome_village') {
            if (s.hasFlag('stationActivated')) this.dialogue.run('terminal_done');
            else if (!s.hasFlag('terminalSeen')) { s.setFlag('terminalSeen'); this.dialogue.run('terminal_intro'); } else this.actions.runTerminal();
          } else {
            const ph = PHASE_BY_ID[s.state.currentArea];
            if (s.hasFlag(ph.completeFlag)) this.dialogue.run(ph.prefix + '_complete');
            else this.dialogue.run(ph.prefix + '_console');
          }
          break;
        case 'station':
          if (s.state.currentArea === 'welcome_village') this.dialogue.run(s.hasFlag('stationActivated') ? 'station_look_on' : 'station_look_off');
          else this.dialogue.run('area_landmark');
          break;
        case 'gate':
          if (s.hasFlag('bridgeOpen')) this.ui.toast('The bridge is open!');
          else this.dialogue.run(s.hasFlag('gatePowered') ? 'gate_ready' : 'gate_nopower');
          break;
        case 'sign': this.dialogue.run('sign'); break;
        case 'mailbox': this.dialogue.run('mailbox'); break;
        case 'portal':
          if (s.state.currentArea === 'welcome_village') {
            if (!s.hasFlag('bridgeOpen')) this.dialogue.run('hint_gate');
            else if (!s.hasFlag('wishDone')) this.dialogue.run('wish_intro');
            else this.dialogue.run('exit_hook');
          } else {
            const ph = PHASE_BY_ID[s.state.currentArea];
            if (!s.hasFlag(ph.completeFlag)) this.dialogue.run('portal_locked');
            else if (ph.next) this.enterArea(ph.next);
            else this.ui.showFinalEnding();
          }
          break;
        default:
          if (/^bolt/.test(a.id) || /^sigil/.test(a.id)) { this.sfx.play('collect'); this.parts.burst(a.x, a.y, 20, 14, '255,200,90'); this.ui.toast('Light crystal found!'); }
          else if (a.id === 'sign') this.dialogue.run('sign');
      }
    }

    /* ---- main loop ---- */
    loop(ts) {
      if (this.dead) return;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000 || 0); this.lastTs = ts;
      this.update(dt); this.render();
      this._raf = requestAnimationFrame((t) => this.loop(t));
    }
    update(dt) {
      this.time += dt;
      const current = PHASE_BY_ID[this.story.state.currentArea] || PHASES[0];
      const on = current.id === 'welcome_village' ? (this.story.hasFlag('stationActivated') ? 1 : 0) : (this.story.hasFlag(current.completeFlag) ? 1 : 0.3);
      const open = current.id === 'welcome_village' ? (this.story.hasFlag('bridgeOpen') ? 1 : 0) : 1;
      this.power = approach(this.power, on, dt * 0.55); this.gateOpen = approach(this.gateOpen, open, dt * 0.9);
      this.dusk = lerp(0.46, 0.03, this.power);
      if (this.mode === 'play') {
        if (!this.modal) {
          const k = this.keys, v = this.vkeys;
          const sx = ((k.d || k.arrowright || v.right) ? 1 : 0) - ((k.a || k.arrowleft || v.left) ? 1 : 0);
          const sy = ((k.s || k.arrowdown || v.down) ? 1 : 0) - ((k.w || k.arrowup || v.up) ? 1 : 0);
          this.player.update(dt, sx, sy, this.collision);
        } else { this.player.moving = false; }
        this.pip.update(dt, this.pipTarget(), this.story.hasFlag('metPip') ? 2.2 : 1.1, this.player);
        if (!this.story.hasFlag('metPip') && !this.introStarted && !this.modal && Math.hypot(this.pip.x - this.player.x, this.pip.y - this.player.y) < 2.2) { this.introStarted = true; this.dialogue.run('intro'); }
        this.interactions.update();
        this.updateFragment(dt);
        this.ui.updateHUD(this.objective(), this.story.state.fragmentsCollected);
      } else { this.pip.update(dt, { x: 11, y: 7 }, 1, this.player); }
      this.parts.update(dt, this);
      const tx = this.mode === 'title' ? isoX(11 + Math.sin(this.time * 0.12) * 3, 8) : isoX(this.player.x, this.player.y);
      const ty = this.mode === 'title' ? isoY(11, 8 + Math.cos(this.time * 0.12) * 2, 20) : isoY(this.player.x, this.player.y, 24);
      const k = Math.min(1, dt * 5); this.cam.x = lerp(this.cam.x, tx, k); this.cam.y = lerp(this.cam.y, ty, k);
    }
    updateFragment(dt) {
      const f = this.frag; if (!f) return; f.t += dt;
      if (f.t >= 2.3) {
        this.frag = null; this.story.addFragment(); this.sfx.play('collect'); this.parts.burst(this.player.x, this.player.y, 40, 30, '111,243,255');
        this.ui.toast('Story Core fragment collected!'); this.later(() => this.dialogue.run('fragment_ack'), 700);
      }
    }

    /* ---- rendering ---- */
    render() {
      const c = this.c, w = this.W, h = this.H, z = this.zoom, d = this.dpr;
      c.setTransform(d, 0, 0, d, 0, 0);
      c.fillStyle = this.skyDusk; c.fillRect(0, 0, w, h);
      c.globalAlpha = this.power; c.fillStyle = this.skyDay; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
      // parallax clouds
      for (const cl of this.clouds) {
        const x = ((cl.x + this.time * cl.v - this.cam.x * 0.15) % 1700 + 1700) % 1700 - 150, y = cl.y - this.cam.y * 0.08;
        c.fillStyle = 'rgba(255,255,255,' + (0.18 + this.power * 0.5) + ')';
        c.beginPath(); c.ellipse(x, y, 60 * cl.s, 16 * cl.s, 0, 0, TAU); c.ellipse(x + 34 * cl.s, y - 10 * cl.s, 36 * cl.s, 15 * cl.s, 0, 0, TAU); c.ellipse(x - 30 * cl.s, y - 5 * cl.s, 30 * cl.s, 12 * cl.s, 0, 0, TAU); c.fill();
      }
      // world transform
      const ox = w / 2 - this.cam.x * z, oy = h / 2 - this.cam.y * z;
      c.setTransform(d * z, 0, 0, d * z, d * ox, d * oy);
      const gr = this.ground; c.drawImage(gr.cv, gr.minX, gr.minY, gr.w, gr.h);
      this.drawWaterFx(c); this.drawCable(c); this.drawBeacon(c);

      // depth-sorted entities (static order precomputed; dynamic ones inserted)
      const order = this.world.order.slice();
      const dyn = [this.player.fp, this.pip.fp]; dyn.sort((a, b) => (a.x0 + a.y0) - (b.x0 + b.y0));
      for (const e of dyn) { let idx = order.length; for (let i = 0; i < order.length; i++) if (depthBehind(e, order[i]) && !depthBehind(order[i], e)) { idx = i; break; } order.splice(idx, 0, e); }
      for (let i = 0; i < order.length; i++) order[i].draw(c, this);

      this.parts.draw(c); this.drawFireflies(c); this.drawFragment(c);

      // lighting
      c.setTransform(d, 0, 0, d, 0, 0);
      c.fillStyle = 'rgba(16,22,70,' + this.dusk + ')'; c.fillRect(0, 0, w, h);
      c.setTransform(d * z, 0, 0, d * z, d * ox, d * oy);
      this.drawGlows(c);
      c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = this.vig; c.fillRect(0, 0, w, h);
      c.setTransform(d * z, 0, 0, d * z, d * ox, d * oy);
      if (this.mode === 'play') this.drawPrompt(c);
    }
    drawWaterFx(c) {
      const t = this.time; c.save(); c.lineCap = 'round';
      const tiles = this.world.tiles;
      for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (tiles[y][x] === 2) {
        for (let k = 0; k < 2; k++) {
          const u = (rnd(x, y, k) + t * 0.05 * (k ? 1 : -1)) % 1, v = rnd(x, y, k + 5), p = P(x + (u + 1) % 1, y + v, WATER_Z);
          c.strokeStyle = 'rgba(255,255,255,' + (0.25 + 0.2 * Math.sin(t * 2 + x + y + k)) + ')'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(p[0] - 7, p[1]); c.lineTo(p[0] + 7, p[1]); c.stroke();
        }
      }
      c.restore();
    }
    drawCable(c) {
      const pts = this.world.cable, pw = this.power; let total = 0; const seg = [];
      for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(l); total += l; }
      const at = (d) => { let i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; } const t = clamp(d / seg[i], 0, 1); return [lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t)]; };
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = 'rgba(40,50,70,.55)'; c.lineWidth = 6; c.beginPath(); pts.forEach((p, i) => { const s = P(p[0], p[1], 0.5); if (i) c.lineTo(s[0], s[1]); else c.moveTo(s[0], s[1]); }); c.stroke();
      c.strokeStyle = pw > 0.05 ? 'rgba(111,243,255,' + (0.35 + 0.4 * pw) + ')' : 'rgba(120,130,150,.5)'; c.lineWidth = 2.6; c.stroke();
      if (pw > 0.05) for (let i = 0; i < 5; i++) { const q = at(((this.time * 0.9 + i * total / 5) % total)), s = P(q[0], q[1], 1); glowDot(c, s[0], s[1], 10, '111,243,255', pw * 0.9); ell(c, s[0], s[1], 2.6, 2.6, 'rgba(255,255,255,' + pw + ')'); }
      c.lineCap = 'butt';
    }
    drawBeacon(c) {
      const b = this.mode === 'play' ? this.beacon() : null; if (!b || this.modal) return;
      const t = (this.time * 0.8) % 1, sx = isoX(b.x, b.y), sy = isoY(b.x, b.y);
      c.strokeStyle = 'rgba(255,214,102,' + (0.85 * (1 - t)) + ')'; c.lineWidth = 3.5; c.beginPath(); c.ellipse(sx, sy, 16 + t * 30, (16 + t * 30) * 0.5, 0, 0, TAU); c.stroke();
      ell(c, sx, sy, 14, 7, 'rgba(255,214,102,.35)');
      const bob = Math.sin(this.time * 4) * 4; c.fillStyle = '#ffd666'; c.strokeStyle = '#8a5a00'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(sx, sy - 34 + bob); c.lineTo(sx + 9, sy - 48 + bob); c.lineTo(sx - 9, sy - 48 + bob); c.closePath(); c.fill(); c.stroke();
    }
    drawFireflies(c) {
      const k = 1 - this.power * 0.7; if (k < 0.2) return;
      for (let i = 0; i < 14; i++) {
        const x = rnd(i, 1) * MAP_W + Math.sin(this.time * 0.5 + i) * 0.8, y = rnd(i, 2) * MAP_H + Math.cos(this.time * 0.4 + i * 2) * 0.8, z = 22 + Math.sin(this.time + i) * 12 + rnd(i, 3) * 24;
        const a = (0.5 + 0.5 * Math.sin(this.time * 2 + i * 3)) * k; glowDot(c, isoX(x, y), isoY(x, y, z), 9, '255,240,150', a * 0.8);
      }
    }
    drawFragment(c) {
      const f = this.frag; if (!f) return;
      let x, y, z; const t = f.t;
      if (t < 1.3) { x = 10.5; y = 12.2; z = 96 + t * 40; } else { const k = clamp((t - 1.3) / 1.0, 0, 1), e = k * k * (3 - 2 * k); x = lerp(10.5, this.player.x, e); y = lerp(12.2, this.player.y, e); z = lerp(148, 40, e); }
      this.drawCrystal(c, isoX(x, y), isoY(x, y, z + Math.sin(this.time * 4) * 3), 1);
    }
    drawCrystal(c, x, y, s) {
      c.save(); c.translate(x, y); c.scale(s, s); glowDot(c, 0, 0, 38, '111,243,255', 0.7);
      const sq = Math.abs(Math.cos(this.time * 2)) * 0.7 + 0.3; c.scale(sq, 1);
      poly(c, [[0, -22], [14, -4], [0, 22], [-14, -4]], '#6ff3ff'); poly(c, [[0, -22], [14, -4], [0, -2]], '#d4fdff'); poly(c, [[0, -2], [14, -4], [0, 22]], '#2fc4b2'); c.restore();
    }
    drawGlows(c) {
      c.save(); c.globalCompositeOperation = 'lighter'; const pw = this.power, flick = 0.9 + Math.sin(this.time * 7) * 0.1;
      if (pw > 0.02) {
        for (const l of this.world.lamps) { const s = P(l.x, l.y, 74); glowDot(c, s[0], s[1], 95, '255,214,130', 0.5 * pw * flick); const g = P(l.x, l.y, 0); glowDot(c, g[0], g[1], 70, '255,214,130', 0.18 * pw); }
        const w1 = P(10.55, 13.5, 35); glowDot(c, w1[0], w1[1], 85, '111,243,255', 0.55 * pw);
        const h1 = P(3.5, 4.6, 40); glowDot(c, h1[0], h1[1], 80, '255,214,130', 0.35 * pw);
      }
      const tm = P(8.35, 12.15, 34); glowDot(c, tm[0], tm[1], 50, pw > 0.5 ? '89,240,196' : '255,120,90', 0.4);
      const pt = P(20.5, 8, 55); glowDot(c, pt[0], pt[1], 90, '150,120,255', 0.25 + 0.45 * this.gateOpen);
      const pp = P(this.pip.x, this.pip.y, 36); glowDot(c, pp[0], pp[1], 70, '120,240,255', 0.25);
      c.restore();
    }
    drawPrompt(c) {
      const a = this.interactions.cur; if (!a) return;
      const sx = isoX(a.x, a.y), sy = isoY(a.x, a.y, a.id === 'pip' ? 84 : 78) - Math.abs(Math.sin(this.time * 3)) * 4;
      c.save(); c.translate(sx, sy); c.font = '800 13px Nunito,Segoe UI,sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
      const label = 'INTERACT', kw = 50, tw = c.measureText(label).width, W = kw + tw + 26;
      rr(c, -W / 2 + 1, -13, W, 28, 14, 'rgba(0,0,0,.25)'); rr(c, -W / 2, -15, W, 28, 14, '#1d2536');
      rr(c, -W / 2 + 5, -11, kw, 20, 7, '#f4fbf9'); c.fillStyle = '#1d2536'; c.textAlign = 'center'; c.fillText('SPACE', -W / 2 + 5 + kw / 2, -1);
      c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText('— ' + label, -W / 2 + kw + 12, -1);
      if (a.name) { c.textAlign = 'center'; c.font = '700 12px Nunito,Segoe UI,sans-serif'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 3; c.strokeText(a.name, 0, -26); c.fillText(a.name, 0, -26); }
      c.restore();
    }

    destroy() {
      this.dead = true; cancelAnimationFrame(this._raf);
      this.timers.forEach((id) => clearTimeout(id)); this.timers.clear();
      this.ui.stopDlg();
      this.root.removeEventListener('keydown', this._kd); this.root.removeEventListener('keyup', this._ku); this.root.removeEventListener('blur', this._blur);
      this.root.removeEventListener('pointerdown', this._pd); window.removeEventListener('blur', this._blur);
      if (this._ro) this._ro.disconnect();
      this.sfx.close();
      this.root.classList.remove('sc-root', 'sc-title-mode'); this.root.innerHTML = '';
    }
  }

  /* ======================================================================
     11. LCL HOST INTEGRATION (same pattern as wondersearch / robot / crystal)
     ====================================================================== */
  if (window.LCL && typeof window.LCL.registerApp === 'function') {
    window.LCL.registerApp({
      id: 'storycode',
      title: 'StoryCode',
      icon: 'storycode',
      w: 900, h: 640, minW: 480, minH: 380,
      help: 'Walk with W A S D or the arrow keys. Press Space near things to talk to them. Press Esc to pause.',
      mount: function (root, ctx) {
        root.style.cssText += ';position:relative;width:100%;height:100%;overflow:hidden;';
        var game = new GameEngine(root);
        setTimeout(function () { root.focus(); }, 50);
        return {
          onOpen: function () { root.focus(); },
          onFocus: function () { root.focus(); },
          onResize: function () { game.resize(); },
          destroy: function () { game.destroy(); }
        };
      }
    });
  } else {
    window.StoryCode = { launch: function (c) { return new GameEngine(c); } };
    console.warn('StoryCode: LCL.registerApp not found; exposed window.StoryCode.launch(container).');
  }
})();