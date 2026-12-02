/* ============================================================================
   INTERNET QUEST – THE GREAT ESCAPE   (Tiny Desktop app, single JS file)
   Computing adventure for UK Years 1–2.  No dependencies, no build step.
   Sections: 1 Data (worlds/levels/questions) · 2 Helpers · 3 Rendering ·
   4 Game engine · 5 Activities UI · 6 Screens · 7 Lifecycle / registration
   ========================================================================== */
(function () {
'use strict';

/* ======================= 1. DATA (edit freely) ========================== */
const TILE = 40, ROWS = 14, GROUND = 12;

// Activity builders -------------------------------------------------------
const CH  = (q, e, opts, ans, hint) => ({ type: 'choice', q, e, opts, ans, hint });
const KEY = (q, keys, ans, hint, glow) => ({ type: 'key', q, keys, ans, hint, glow });
const SORT = (q, folders, items, hint) => ({ type: 'sort', q, folders, items, hint });
const ORDER = (q, steps, hint) => ({ type: 'order', q, steps, hint });
const DBL = (q, e, hint) => ({ type: 'dbl', q, e, hint });
const SW = (look, opens, dbl) => ({ type: dbl ? 'dswitch' : 'switch', look, opens });
const MULTI = (title, steps) => ({ type: 'multi', title, steps });
const BOSS = (steps) => ({ type: 'boss', steps });

const KEYS = {
  ' ': ['Space bar', '␣'], Enter: ['Enter', '↵'], Backspace: ['Backspace', '⌫'],
  Shift: ['Shift', '⇧'], Tab: ['Tab', '⇥'], a: ['A', 'A'], z: ['Z', 'Z'],
};

const WORLDS = [
  { id: 1, name: 'Keyboard Kingdom', emoji: '⌨️', deco: 'keys',
    sky: ['#6ec6ff', '#c9a6ff'], far: '#8f7bd8', mid: '#6a5acd', top: '#ffd54f', face: '#ff8a65', edge: '#c75b39',
    intro: ['Oh no! Byte fell inside the computer!', 'Glitch the virus is giggling. Help Byte escape!', 'Let’s learn the keyboard first.'],
    learn: 'You found the Space bar, Enter and Backspace!' },
  { id: 2, name: 'The Mouse Maze', emoji: '🖱️', deco: 'maze', sky: ['#0b8f8c', '#7be0a5'], far: '#12727a', mid: '#0f5c66',
    top: '#fff176', face: '#26a69a', edge: '#00695c',
    intro: ['Welcome to the Mouse Maze!', 'Big buttons make bridges. Click them!'], learn: 'You can point, click and double-click!' },
  { id: 3, name: 'Lost File Forest', emoji: '🌲', deco: 'forest', sky: ['#7fd6ff', '#c8f7c5'], far: '#4caf50', mid: '#2e7d32',
    top: '#8bc34a', face: '#8d6e63', edge: '#5d4037',
    intro: ['Files are lost in the forest!', 'Folders keep our files tidy. Let’s sort them.'], learn: 'Folders keep files together!' },
  { id: 4, name: 'The Pop-up Panic', emoji: '🪟', deco: 'popup', sky: ['#4a2c82', '#ff9a8b'], far: '#6a3fa0', mid: '#512b81',
    top: '#ffd1e8', face: '#7e57c2', edge: '#4527a0',
    intro: ['Pop-ups are floating everywhere!', 'Stay calm. We will be safe and smart online.'], learn: 'You know how to stay safe online!' },
  { id: 5, name: 'The Internet Escape', emoji: '🏰', deco: 'fortress', sky: ['#0d1b4a', '#3949ab'], far: '#1a237e', mid: '#283593',
    top: '#80deea', face: '#3f51b5', edge: '#1a237e',
    intro: ['Glitch’s fortress! The exit is close.', 'Use everything you have learned!'], learn: 'You escaped the Internet!' },
];

const LEVELS = [
 { world: 1, cols: 104, start: [2, 11], finish: [100, 11],
   ground: [[0, 22], [24, 50], [50, 76], [78, 104]],
   plats: [[27, 9, 4], [41, 9, 3], [57, 9, 4], [68, 10, 3], [84, 9, 4]],
   coins: [[5, 11], [6, 11], [7, 11], [28, 8], [29, 8], [30, 8], [42, 8], [43, 8], [58, 8], [59, 8], [60, 8], [69, 9], [70, 9], [85, 8], [86, 8], [87, 8], [95, 11], [96, 11]],
   stars: [[29, 6], [86, 6]],
   special: { label: 'Letters', items: ['K', 'E', 'Y', 'B', 'O', 'A', 'R', 'D'], at: [[12, 10], [19, 9], [33, 10], [44, 10], [54, 10], [66, 9], [74, 10], [90, 10]] },
   checkpoints: [[22, 11], [48, 11], [74, 11]],
   gates: [{ id: 'a', c: 16, r: 8, h: 4 }, { id: 'b', c: 36, r: 8, h: 4 }, { id: 'c', c: 62, r: 8, h: 4 }, { id: 'd', c: 88, r: 8, h: 4 }],
   enemies: [{ t: 'bug', c: 40, r: 11, range: 3 }, { t: 'bug', c: 70, r: 11, range: 3 }],
   hints: [{ c: 2, text: 'Press ← → (or A D) to walk!' }, { c: 7, text: 'Press Space to jump!' }, { c: 12, text: 'Walk to the computer and press Space.' }],
   acts: [
     { c: 10, id: 1, look: 'terminal', a: KEY('Press the Space bar!', [' ', 'Enter', 'Backspace'], ' ', 'It is the long key at the bottom.', ' '), opens: 'a' },
     { c: 31, id: 2, look: 'terminal', a: CH('Which key makes a space between words?', '📝', [['␣', 'Space bar'], ['↵', 'Enter'], ['⌫', 'Backspace']], 0, 'The Space bar is long and flat.'), opens: 'b' },
     { c: 56, id: 3, look: 'terminal', a: KEY('Find Enter. Press it!', [' ', 'Enter', 'Backspace', 'Shift'], 'Enter', 'Enter has an arrow that bends.'), opens: 'c' },
     { c: 82, id: 4, look: 'terminal', a: KEY('Which key can remove a letter? Press it!', ['Enter', 'Tab', 'Backspace', ' '], 'Backspace', 'Backspace has an arrow pointing back.'), opens: 'd' },
   ],
   finale: MULTI('Keyboard Challenge', [
     CH('Which key helps us jump?', '🦘', [['␣', 'Space bar'], ['⇧', 'Shift'], ['⇥', 'Tab']], 0, 'We pressed it to jump!'),
     KEY('Press Enter!', [' ', 'Enter', 'Backspace'], 'Enter', 'Look for the bendy arrow.'),
     KEY('Press Backspace to rub out a letter!', ['Enter', 'Backspace', ' '], 'Backspace', 'The arrow points back.')]) },

 { world: 2, cols: 112, start: [2, 11], finish: [108, 11],
   ground: [[0, 20], [28, 50], [56, 80], [88, 112]],
   plats: [[6, 10, 3], [12, 9, 3], [32, 10, 3], [36, 8, 3], [44, 10, 3], [60, 10, 3], [64, 8, 3], [70, 10, 3], [92, 10, 3], [98, 9, 3]],
   bridges: [{ id: 'a', c: 20, w: 8 }, { id: 'c', c: 50, w: 6 }, { id: 'e', c: 80, w: 8 }],
   coins: [[7, 9], [8, 9], [13, 8], [14, 8], [33, 9], [34, 9], [37, 7], [38, 7], [45, 9], [46, 9], [61, 9], [65, 7], [66, 7], [71, 9], [93, 9], [99, 8], [100, 8]],
   stars: [[37, 5], [65, 5]],
   special: { label: 'Mouse clicks', items: ['🖱️', '🖱️', '🖱️', '🖱️', '🖱️'], at: [[10, 10], [24, 9], [40, 10], [53, 9], [96, 10]] },
   checkpoints: [[18, 11], [48, 11], [78, 11]],
   gates: [{ id: 'b', c: 38, r: 8, h: 4 }, { id: 'd', c: 74, r: 8, h: 4 }],
   enemies: [{ t: 'bug', c: 40, r: 11, range: 3 }, { t: 'bug', c: 95, r: 11, range: 4 }],
   hints: [{ c: 3, text: 'Use your MOUSE: click the big red button!' }, { c: 21, text: 'The bridge is here! Walk across.' }],
   acts: [
     { c: 12, id: 1, look: 'button', a: SW('button', 'a'), opens: 'a' },
     { c: 31, id: 2, look: 'terminal', a: CH('What do we use to point and click?', '👆', [['🖱️', 'Mouse'], ['⌨️', 'Keyboard'], ['🖥️', 'Screen']], 0, 'It sits next to the keyboard.'), opens: 'b' },
     { c: 44, id: 3, look: 'button', a: SW('dbutton', 'c', true), opens: 'c' },
     { c: 60, id: 4, look: 'terminal', a: CH('Which one is the mouse pointer?', '🔎', [['<ptr>', 'Arrow'], ['✏️', 'Pencil'], ['❤️', 'Heart']], 0, 'The pointer is a little arrow on the screen.'), opens: 'd' },
     { c: 72, id: 5, look: 'terminal', a: CH('What happens when we click a button?', '🔘', [['✨', 'Something happens!'], ['😴', 'Nothing at all'], ['🍕', 'Pizza arrives']], 0, 'Clicking tells the computer to do something.'), opens: 'e' },
     { c: 91, id: 6, look: 'terminal', a: CH('Which icon do we click to see pictures?', '🖼️', [['🗑️', 'Bin'], ['🖼️', 'Pictures'], ['🎵', 'Music']], 1, 'Look for the picture frame.'), opens: null },
   ],
   finale: MULTI('Mouse Challenge', [
     CH('Which one is the mouse pointer?', '🔎', [['❤️', 'Heart'], ['<ptr>', 'Arrow'], ['⭐', 'Star']], 1, 'It is a little arrow.'),
     CH('Which icon shows pictures?', '🖼️', [['🖼️', 'Pictures'], ['🗑️', 'Bin'], ['🎵', 'Music']], 0, 'Look for the frame.'),
     DBL('Double-click the big star!', '⭐', 'Click twice, quickly: click-click!')]) },

 { world: 3, cols: 112, start: [2, 11], finish: [108, 11],
   ground: [[0, 26], [29, 56], [59, 84], [87, 112]],
   plats: [[8, 10, 3], [14, 9, 3], [33, 10, 3], [38, 8, 3], [47, 10, 3], [64, 10, 3], [68, 8, 3], [73, 10, 3], [92, 10, 3], [98, 9, 3]],
   coins: [[9, 9], [10, 9], [15, 8], [16, 8], [34, 9], [35, 9], [39, 7], [40, 7], [48, 9], [49, 9], [65, 9], [69, 7], [70, 7], [74, 9], [93, 9], [99, 8], [100, 8]],
   stars: [[39, 5], [69, 5]],
   special: { label: 'Lost files', items: ['🖼️', '📄', '🎵', '📷', '📝'], at: [[6, 10], [24, 10], [45, 10], [67, 10], [95, 10]] },
   checkpoints: [[26, 11], [54, 11], [82, 11]],
   gates: [{ id: 'a', c: 18, r: 8, h: 4 }, { id: 'b', c: 40, r: 8, h: 4 }, { id: 'c', c: 52, r: 8, h: 4 }, { id: 'd', c: 78, r: 8, h: 4 }],
   enemies: [{ t: 'bug', c: 36, r: 11, range: 3 }, { t: 'bug', c: 66, r: 11, range: 3 }, { t: 'bug', c: 100, r: 11, range: 3 }],
   hints: [{ c: 3, text: 'Click the giant folder to open it!' }, { c: 30, text: 'Collect the lost files 🖼️📄🎵' }],
   acts: [
     { c: 12, id: 1, look: 'folder', a: SW('folder', 'a'), opens: 'a' },
     { c: 34, id: 2, look: 'terminal', a: CH('What is a folder used for?', '📁', [['📦', 'To keep files together'], ['🎵', 'To play music'], ['⌨️', 'To type words']], 0, 'A folder is like a box for files.'), opens: 'b' },
     { c: 46, id: 3, look: 'terminal', a: SORT('Drag each file into the right folder!', [['🖼️', 'Pictures'], ['🎵', 'Music']], [['🐶', 'Dog photo', 0], ['🎶', 'Song', 1], ['🌅', 'Sunset', 0]], 'Pictures go with pictures. Songs go with music.'), opens: 'c' },
     { c: 70, id: 4, look: 'terminal', a: SORT('Which things belong together? Drag them!', [['🐾', 'Animals'], ['🍎', 'Food']], [['🐱', 'Cat', 0], ['🍌', 'Banana', 1], ['🐰', 'Rabbit', 0], ['🍞', 'Bread', 1]], 'Animals with animals. Food with food.'), opens: 'd' },
     { c: 91, id: 5, look: 'terminal', a: CH('Which one is a FOLDER?', '🤔', [['📄', 'A file'], ['📁', 'A folder']], 1, 'A folder looks like a yellow tab.'), opens: null },
   ],
   finale: MULTI('Folder Challenge', [
     CH('Where could we keep our pictures?', '🖼️', [['📁', 'In a folder'], ['🍎', 'In a fruit bowl'], ['🗑️', 'In the bin']], 0, 'Folders keep things tidy.'),
     SORT('Put each file in its folder!', [['🖼️', 'Pictures'], ['🎵', 'Music']], [['🐱', 'Cat photo', 0], ['🎶', 'Song', 1]], 'Pictures and music go in different folders.'),
     CH('What is a folder used for?', '📁', [['📦', 'To keep files together'], ['🔊', 'To make noise']], 0, 'It is like a box.')]) },

 { world: 4, cols: 114, start: [2, 11], finish: [110, 11],
   ground: [[0, 30], [33, 60], [63, 90], [93, 114]],
   plats: [[8, 10, 3], [14, 9, 3], [36, 10, 3], [41, 8, 3], [66, 10, 3], [71, 8, 3], [96, 10, 3], [102, 9, 3]],
   coins: [[9, 9], [10, 9], [15, 8], [16, 8], [37, 9], [38, 9], [42, 7], [43, 7], [67, 9], [72, 7], [73, 7], [97, 9], [103, 8], [104, 8]],
   stars: [[42, 5], [72, 5]],
   special: { label: 'Safe stars', items: ['🛡️', '🛡️', '🛡️', '🛡️', '🛡️'], at: [[12, 10], [31, 9], [52, 10], [80, 10], [100, 10]] },
   checkpoints: [[28, 11], [58, 11], [88, 11]],
   gates: [{ id: 'a', c: 18, r: 8, h: 4 }, { id: 'b', c: 46, r: 8, h: 4 }, { id: 'c', c: 54, r: 8, h: 4 }, { id: 'd', c: 78, r: 8, h: 4 }],
   enemies: [{ t: 'popup', c: 22, r: 8, range: 3 }, { t: 'popup', c: 38, r: 7, range: 3 }, { t: 'popup', c: 62, r: 8, range: 3 }, { t: 'popup', c: 82, r: 8, range: 3 }, { t: 'popup', c: 98, r: 7, range: 3 }],
   hints: [{ c: 3, text: 'Pop-ups float about. Jump over them!' }, { c: 40, text: 'Look for the help station 💙' }],
   acts: [
     { c: 10, id: 1, look: 'terminal', a: CH('A strange pop-up appears. Should you click it?', '🪟', [['🙅', 'No, ignore it'], ['👆', 'Yes, click it!']], 0, 'We do not click pop-ups we do not know.'), opens: 'a' },
     { c: 38, id: 2, look: 'terminal', a: CH('A stranger online asks for your address. What do you do?', '🏠', [['🙅', 'Say no and tell a grown-up'], ['✍️', 'Tell them'], ['📸', 'Send a photo']], 0, 'Our address is private.'), opens: 'b' },
     { c: 50, id: 3, look: 'help', a: CH('Who can help you if something online makes you feel unsure?', '💙', [['🧑‍🏫', 'A trusted grown-up'], ['🧑‍🎤', 'A stranger'], ['🤐', 'Nobody']], 0, 'A parent, carer or teacher can help.'), opens: 'c' },
     { c: 68, id: 4, look: 'terminal', a: CH('A message says: “You won a prize! Tell us your name and school!” What do you do?', '🎁', [['🙅', 'Ignore it and tell a grown-up'], ['✍️', 'Type my name and school']], 0, 'Prizes like this are tricks.'), opens: 'd' },
     { c: 84, id: 5, look: 'terminal', a: CH('Which is OK to share online?', '🌐', [['🏠', 'My home address'], ['🔑', 'My password'], ['🎨', 'My favourite colour']], 2, 'Private things stay private.'), opens: null },
   ],
   finale: MULTI('Safety Challenge', [
     CH('A strange pop-up appears. What do you do?', '🪟', [['🙅', 'Ignore it'], ['👆', 'Click it']], 0, 'We do not click strange pop-ups.'),
     CH('Someone online asks where you live.', '🏠', [['🙅', 'Say no and tell a grown-up'], ['✍️', 'Tell them']], 0, 'Keep your address private.'),
     CH('Who can help if you feel unsure online?', '💙', [['🧑‍🏫', 'A trusted grown-up'], ['🤐', 'Nobody']], 0, 'Always tell a grown-up.')]) },

 { world: 5, cols: 124, start: [2, 11], finish: [120, 11], final: true,
   ground: [[0, 28], [31, 60], [63, 92], [95, 124]],
   plats: [[8, 10, 3], [14, 9, 3], [34, 10, 3], [39, 8, 3], [66, 10, 3], [71, 8, 3], [98, 10, 3], [104, 9, 3], [112, 10, 3]],
   coins: [[9, 9], [10, 9], [15, 8], [16, 8], [35, 9], [36, 9], [40, 7], [41, 7], [67, 9], [72, 7], [73, 7], [99, 9], [105, 8], [106, 8], [113, 9]],
   stars: [[40, 5], [72, 5]],
   special: { label: 'Keys to escape', items: ['🔑', '🔑', '🔑', '🔑', '🔑'], at: [[12, 10], [30, 9], [55, 10], [88, 10], [110, 10]] },
   checkpoints: [[26, 11], [58, 11], [90, 11]],
   gates: [{ id: 'a', c: 18, r: 8, h: 4 }, { id: 'b', c: 44, r: 8, h: 4 }, { id: 'c', c: 52, r: 8, h: 4 }, { id: 'd', c: 78, r: 8, h: 4 }, { id: 'e', c: 86, r: 8, h: 4 }, { id: 'f', c: 108, r: 8, h: 4 }],
   enemies: [{ t: 'bug', c: 22, r: 11, range: 3 }, { t: 'popup', c: 38, r: 8, range: 3 }, { t: 'bug', c: 68, r: 11, range: 3 }, { t: 'popup', c: 94, r: 8, range: 3 }, { t: 'bug', c: 114, r: 11, range: 3 }],
   hints: [{ c: 3, text: 'Use your keys and mouse. You can do it!' }],
   acts: [
     { c: 10, id: 1, look: 'terminal', a: CH('Which one is the keyboard?', '🔎', [['🖥️', 'Screen'], ['⌨️', 'Keyboard'], ['🖱️', 'Mouse']], 1, 'It has lots of keys.'), opens: 'a' },
     { c: 36, id: 2, look: 'terminal', a: KEY('Press Enter to open the door!', [' ', 'Enter', 'Backspace'], 'Enter', 'The bendy arrow key.'), opens: 'b' },
     { c: 48, id: 3, look: 'terminal', a: ORDER('Put the steps in order. What happens FIRST?', ['Switch on the computer', 'Open a game', 'Switch it off'], 'First we switch on.'), opens: 'c' },
     { c: 68, id: 4, look: 'terminal', a: SORT('Where should each file go?', [['🖼️', 'Pictures'], ['🎵', 'Music']], [['🐶', 'Dog photo', 0], ['🎶', 'Song', 1]], 'Pictures with pictures.'), opens: 'd' },
     { c: 82, id: 5, look: 'terminal', a: CH('You see a suspicious message. What should you do?', '✉️', [['🙅', 'Tell a grown-up'], ['👆', 'Click it']], 0, 'Always tell a grown-up.'), opens: 'e' },
     { c: 102, id: 6, look: 'button', a: SW('button', 'f'), opens: 'f' },
   ],
   finale: BOSS([
     CH('Zap Glitch! Which part do we use to point and click?', '⚡', [['🖱️', 'Mouse'], ['🔊', 'Speaker'], ['⌨️', 'Keyboard']], 0, 'It is the mouse!'),
     ORDER('Zap Glitch! Put these in order.', ['Switch on the computer', 'Open a game', 'Switch it off'], 'First we switch on.'),
     KEY('Final zap! Press the Space bar!', [' ', 'Enter', 'Backspace'], ' ', 'The long key.', null)]) },
];

/* ============================ 2. HELPERS ================================== */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = (n) => { n = Math.sin(n * 127.1) * 43758.5453; return n - Math.floor(n); };
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const PTR = '<svg viewBox="0 0 24 24" width="1.2em" height="1.2em" style="vertical-align:middle"><path d="M4 2l16 10-7 1.5L9.5 21z" fill="#fff" stroke="#222" stroke-width="2" stroke-linejoin="round"/></svg>';
const sym = (s) => (s === '<ptr>' ? PTR : s);

// Progress storage: uses Tiny Desktop storage if present, else localStorage, else memory.
const SAVE_KEY = 'internet-quest-v1';
const Store = {
  mem: null,
  load() {
    try {
      const S = (typeof LCL !== 'undefined') && (LCL.storage || LCL.store);
      let raw = null;
      if (S && typeof S.get === 'function') raw = S.get(SAVE_KEY);
      else if (S && typeof S.getItem === 'function') raw = S.getItem(SAVE_KEY);
      else if (typeof localStorage !== 'undefined') raw = localStorage.getItem(SAVE_KEY);
      if (raw) return typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (e) { /* ignore */ }
    return this.mem || { levels: {}, sound: true, hints: true };
  },
  save(d) {
    this.mem = d;
    try {
      const S = (typeof LCL !== 'undefined') && (LCL.storage || LCL.store);
      const s = JSON.stringify(d);
      if (S && typeof S.set === 'function') S.set(SAVE_KEY, s);
      else if (S && typeof S.setItem === 'function') S.setItem(SAVE_KEY, s);
      else if (typeof localStorage !== 'undefined') localStorage.setItem(SAVE_KEY, s);
    } catch (e) { /* ignore */ }
  },
};

// Audio (tiny WebAudio synth, created on first input, closed on destroy)
function createAudio() {
  let ctx = null, on = true;
  const ensure = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; } } return ctx; };
  const tone = (f, d, type, vol, when, slide) => {
    if (!on || !ensure()) return;
    const t0 = ctx.currentTime + (when || 0), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + d);
    g.gain.setValueAtTime(vol || 0.07, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + d + 0.02);
  };
  return {
    setOn(v) { on = v; },
    jump() { tone(320, 0.18, 'square', 0.05, 0, 720); },
    coin() { tone(880, 0.08, 'triangle', 0.08); tone(1320, 0.14, 'triangle', 0.08, 0.07); },
    good() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.09, i * 0.09)); },
    oops() { tone(330, 0.18, 'sine', 0.08); tone(262, 0.25, 'sine', 0.08, 0.14); },
    squish() { tone(500, 0.12, 'square', 0.06, 0, 120); },
    bump() { tone(180, 0.15, 'sawtooth', 0.05, 0, 90); },
    check() { tone(660, 0.1, 'triangle', 0.08); tone(990, 0.2, 'triangle', 0.08, 0.1); },
    click() { tone(600, 0.05, 'square', 0.04); },
    win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'triangle', 0.09, i * 0.12)); },
    close() { if (ctx) { try { ctx.close(); } catch (e) { /* */ } ctx = null; } },
  };
}

/* ============================ 3. RENDERING ================================ */
function rr(ctx, x, y, w, h2, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h2, r); ctx.arcTo(x + w, y + h2, x, y + h2, r);
  ctx.arcTo(x, y + h2, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function txt(ctx, s, x, y, size, color, align, weight) {
  ctx.font = (weight || 'bold') + ' ' + size + 'px "Trebuchet MS","Segoe UI",system-ui,sans-serif';
  ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color || '#fff'; ctx.fillText(s, x, y);
}

function drawBackground(ctx, W, H, w, camX, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, w.sky[0]); g.addColorStop(1, w.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const layer = (par, fn) => { ctx.save(); ctx.translate(-((camX * par) % 1600), 0); fn(); ctx.translate(1600, 0); fn(); ctx.restore(); };
  if (w.deco === 'keys') {
    layer(0.15, () => { for (let i = 0; i < 12; i++) { const x = i * 140 + 30, y = 40 + hash(i) * 200 + Math.sin(t + i) * 8;
      ctx.fillStyle = 'rgba(255,255,255,.28)'; rr(ctx, x, y, 56, 56, 12); ctx.fill();
      txt(ctx, String.fromCharCode(65 + ((i * 7) % 26)), x + 28, y + 30, 30, 'rgba(255,255,255,.7)'); } });
    layer(0.35, () => { ctx.fillStyle = w.far; for (let i = 0; i < 9; i++) { const x = i * 190; rr(ctx, x, 350 + (i % 3) * 18, 140, 260, 22); ctx.fill(); } });
  } else if (w.deco === 'maze') {
    layer(0.2, () => { ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 3;
      for (let i = 0; i < 16; i++) { ctx.strokeRect(i * 100, 80 + (i % 4) * 70, 70, 50); } });
    layer(0.4, () => { for (let i = 0; i < 8; i++) { const x = i * 200 + 60, y = 300 + hash(i) * 100;
      ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(x, y, 38, 0, 7); ctx.fill();
      ctx.fillStyle = w.far; ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.fill(); } });
    layer(0.3, () => { for (let i = 0; i < 6; i++) { const x = i * 260 + 100 + Math.sin(t + i) * 30, y = 120 + (i % 3) * 60 + Math.cos(t * 1.3 + i) * 10;
      ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26, y + 18); ctx.lineTo(x + 14, y + 20); ctx.lineTo(x + 8, y + 34); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; } });
  } else if (w.deco === 'forest') {
    layer(0.15, () => { ctx.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 8; i++) { const x = i * 210, y = 50 + (i % 3) * 40; ctx.beginPath(); ctx.arc(x, y, 30, 0, 7); ctx.arc(x + 34, y + 6, 26, 0, 7); ctx.arc(x - 30, y + 8, 22, 0, 7); ctx.fill(); } });
    [[0.3, w.far, 1], [0.5, w.mid, 1.3]].forEach(([p, col, s]) => layer(p, () => { for (let i = 0; i < 12; i++) { const x = i * 140 + (p * 50);
      ctx.fillStyle = '#6d4c41'; ctx.fillRect(x + 22 * s, 430, 16 * s, 160); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + 30 * s, 400 - hash(i + p) * 40, 54 * s, 0, 7); ctx.fill(); } }));
    layer(0.7, () => { for (let i = 0; i < 14; i++) { const x = i * 110, y = 200 + hash(i) * 250 + Math.sin(t * 2 + i) * 14; ctx.fillStyle = 'rgba(255,255,120,' + (0.5 + 0.4 * Math.sin(t * 3 + i)) + ')'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); } });
  } else if (w.deco === 'popup') {
    layer(0.2, () => { for (let i = 0; i < 9; i++) { const x = i * 180 + 20, y = 50 + hash(i) * 200 + Math.sin(t + i) * 10;
      ctx.fillStyle = 'rgba(255,255,255,.25)'; rr(ctx, x, y, 110, 74, 8); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(ctx, x, y, 110, 16, 8); ctx.fill();
      txt(ctx, ['WIN!', 'FREE', 'OK?', 'HI!'][i % 4], x + 55, y + 46, 22, 'rgba(255,255,255,.6)'); } });
    layer(0.4, () => { ctx.fillStyle = w.far; for (let i = 0; i < 10; i++) { rr(ctx, i * 170, 380 + (i % 3) * 20, 120, 240, 10); ctx.fill(); } });
    ctx.fillStyle = 'rgba(255,255,255,.05)'; for (let y = (t * 30) % 8; y < H; y += 8) ctx.fillRect(0, y, W, 2);
  } else {
    layer(0.2, () => { ctx.strokeStyle = 'rgba(128,222,234,.25)'; ctx.lineWidth = 3; for (let i = 0; i < 14; i++) { const x = i * 120; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 100 + (i % 3) * 60); ctx.lineTo(x + 60, 160 + (i % 3) * 60); ctx.stroke();
      ctx.fillStyle = 'rgba(128,222,234,' + (0.4 + 0.4 * Math.sin(t * 2 + i)) + ')'; ctx.beginPath(); ctx.arc(x + 60, 160 + (i % 3) * 60, 5, 0, 7); ctx.fill(); } });
    layer(0.4, () => { ctx.fillStyle = w.far; for (let i = 0; i < 8; i++) { const x = i * 200; ctx.fillRect(x, 300 + (i % 2) * 40, 90, 400); ctx.fillRect(x - 10, 290 + (i % 2) * 40, 110, 20);
      ctx.fillStyle = '#ffee58'; ctx.fillRect(x + 35, 340 + (i % 2) * 40, 20, 26); ctx.fillStyle = w.far; } });
  }
}

function drawTile(ctx, w, x, y, c, r) {
  const top = r === GROUND || r < GROUND && false;
  ctx.fillStyle = w.edge; rr(ctx, x, y, TILE, TILE, 7); ctx.fill();
  ctx.fillStyle = w.face; rr(ctx, x + 2, y + 2, TILE - 4, TILE - 7, 6); ctx.fill();
  if (w.deco === 'keys') { ctx.fillStyle = 'rgba(255,255,255,.25)'; rr(ctx, x + 6, y + 5, TILE - 12, TILE - 17, 5); ctx.fill();
    if (r === GROUND) txt(ctx, String.fromCharCode(65 + Math.floor(hash(c) * 26)), x + 20, y + 19, 18, 'rgba(255,255,255,.85)'); }
  else if (w.deco === 'forest') { if (r === GROUND || ctx._topAbove) { ctx.fillStyle = w.top; rr(ctx, x, y, TILE, 12, 6); ctx.fill(); } }
  else if (w.deco === 'maze') { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.strokeRect(x + 8, y + 8, TILE - 16, TILE - 18); }
  else if (w.deco === 'popup') { ctx.fillStyle = w.top; ctx.fillRect(x + 2, y + 2, TILE - 4, 8); ctx.fillStyle = '#ff5252'; ctx.fillRect(x + 6, y + 4, 4, 4); }
  else { ctx.strokeStyle = w.top; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 6, y + 30); ctx.lineTo(x + 20, y + 20); ctx.lineTo(x + 34, y + 20); ctx.stroke(); ctx.fillStyle = w.top; ctx.beginPath(); ctx.arc(x + 34, y + 20, 3, 0, 7); ctx.fill(); }
}
function drawPlat(ctx, w, x, y, len) {
  ctx.fillStyle = w.edge; rr(ctx, x, y, len * TILE, 16, 8); ctx.fill();
  ctx.fillStyle = w.top; rr(ctx, x + 2, y + 1, len * TILE - 4, 10, 6); ctx.fill();
}

// Byte, our explorer. (x,y) = feet centre.
function drawByte(ctx, x, y, face, a, t) {
  const sw = a.air ? 0 : Math.sin(a.walk * 12) * Math.min(1, Math.abs(a.vx) / 120);
  const bob = a.air ? 0 : Math.abs(Math.sin(a.walk * 12)) * 2 * Math.min(1, Math.abs(a.vx) / 120);
  ctx.save(); ctx.translate(x, y); ctx.scale(face * (1 + a.sq * 0.3 * -1 * -1), 1); ctx.scale(1 - a.sq * 0.18, 1 + a.sq * 0.25);
  if (a.hurt > 0 && Math.floor(a.hurt * 14) % 2) ctx.globalAlpha = 0.4;
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#37474f'; rr(ctx, -9 + sw * 4, -12, 8, 12, 4); ctx.fill(); rr(ctx, 1 - sw * 4, -12, 8, 12, 4); ctx.fill();
  ctx.fillStyle = '#ff7043'; rr(ctx, -16, -30 - bob, 9, 16, 4); ctx.fill();                  // backpack
  ctx.fillStyle = '#26c6da'; rr(ctx, -11, -32 - bob, 22, 22, 8); ctx.fill();                  // body
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -22 - bob, 4, 0, 7); ctx.fill();        // badge
  ctx.fillStyle = '#26c6da'; ctx.save(); ctx.translate(8, -26 - bob); ctx.rotate(a.air ? -2.4 : sw * 0.8 - 0.2); rr(ctx, -3, 0, 6, 12, 3); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#ffe0b2'; rr(ctx, -13, -52 - bob, 26, 24, 11); ctx.fill();                 // head
  ctx.fillStyle = '#ffa726'; ctx.beginPath(); ctx.arc(0, -42 - bob, 14, Math.PI, 0); ctx.fill(); ctx.fillRect(-14, -44 - bob, 28, 4); // helmet
  ctx.strokeStyle = '#ffa726'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -56 - bob); ctx.lineTo(0, -62 - bob); ctx.stroke();
  ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff5252' : '#ffeb3b'; ctx.beginPath(); ctx.arc(0, -63 - bob, 3, 0, 7); ctx.fill();
  const blink = (t % 3.2) < 0.12;
  ctx.fillStyle = '#263238'; if (!blink) { ctx.beginPath(); ctx.arc(3, -37 - bob, 2.6, 0, 7); ctx.arc(10, -37 - bob, 2.6, 0, 7); ctx.fill(); }
  else ctx.fillRect(2, -37 - bob, 9, 2);
  ctx.strokeStyle = '#bf360c'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(7, -33 - bob, a.air ? 3 : 2.5, 0.1, Math.PI - 0.1); ctx.stroke();
  ctx.restore();
}

// Glitch, our mischievous (not scary!) virus.
function drawGlitch(ctx, x, y, s, t, mood) {
  const j = Math.floor(t * 8) % 5 === 0 ? 3 : 0;
  [['rgba(255,0,200,.55)', -3 - j], ['rgba(0,230,255,.55)', 3 + j], ['#7b1fa2', 0]].forEach(([col, off], k) => {
    ctx.save(); ctx.translate(x + off * s, y + Math.sin(t * 3) * 6 * s); ctx.scale(s, s); ctx.fillStyle = col;
    ctx.beginPath(); for (let i = 0; i < 14; i++) { const a2 = i / 14 * 6.283, rad = (i % 2 ? 30 : 42); ctx.lineTo(Math.cos(a2) * rad, Math.sin(a2) * rad); } ctx.closePath(); ctx.fill();
    if (k === 2) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-13, -8, 9, 0, 7); ctx.arc(13, -8, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-11 + Math.sin(t * 2) * 2, -8, 4, 0, 7); ctx.arc(15 + Math.sin(t * 2) * 2, -8, 4, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath();
      if (mood === 'sad') ctx.arc(0, 22, 10, Math.PI * 1.15, Math.PI * 1.85); else ctx.arc(0, 8, 14, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    ctx.restore();
  });
}

function drawBug(ctx, x, y, dir, t, squash) {
  ctx.save(); ctx.translate(x, y); if (squash) ctx.scale(1.3, 0.35);
  ctx.fillStyle = '#512da8'; for (let i = -1; i <= 1; i++) { ctx.fillRect(i * 9 - 1 + Math.sin(t * 12 + i) * 2, -6, 3, 6); }
  ctx.fillStyle = '#9c27b0'; ctx.beginPath(); ctx.ellipse(0, -14, 16, 13, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e040fb'; ctx.beginPath(); ctx.arc(-8, -24, 3, 0, 7); ctx.arc(0, -27, 3, 0, 7); ctx.arc(8, -24, 3, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5 + dir * 2, -16, 5, 0, 7); ctx.arc(6 + dir * 2, -16, 5, 0, 7); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-4 + dir * 3, -16, 2, 0, 7); ctx.arc(7 + dir * 3, -16, 2, 0, 7); ctx.fill(); ctx.restore();
}
function drawPopupEnemy(ctx, x, y, t) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 3) * 0.08);
  ctx.fillStyle = '#fff'; rr(ctx, -22, -18, 44, 36, 6); ctx.fill(); ctx.fillStyle = '#ff7043'; rr(ctx, -22, -18, 44, 11, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(14, -15, 5, 5);
  txt(ctx, '!', -8, 6, 20, '#e64a19'); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(4, 4, 2, 0, 7); ctx.arc(13, 4, 2, 0, 7); ctx.fill();
  ctx.strokeStyle = '#111'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(8.5, 8, 4, 0.2, 2.9); ctx.stroke(); ctx.restore();
}
function drawThing(ctx, look, x, y, solved, near, t) { // x,y = bottom centre
  ctx.save(); ctx.translate(x, y);
  if (look === 'terminal' || look === 'help') {
    const col = look === 'help' ? '#42a5f5' : '#455a64';
    ctx.fillStyle = col; rr(ctx, -22, -52, 44, 36, 6); ctx.fill(); ctx.fillStyle = solved ? '#69f0ae' : '#e1f5fe'; rr(ctx, -18, -48, 36, 28, 4); ctx.fill();
    ctx.fillStyle = col; ctx.fillRect(-4, -16, 8, 10); ctx.fillRect(-14, -8, 28, 8);
    if (solved) txt(ctx, '✓', 0, -33, 24, '#1b5e20'); else txt(ctx, look === 'help' ? '♥' : '?', 0, -33 + Math.sin(t * 5) * 2, 24, look === 'help' ? '#e53935' : '#0277bd');
  } else if (look === 'button' || look === 'dbutton') {
    ctx.fillStyle = '#546e7a'; rr(ctx, -30, -14, 60, 14, 6); ctx.fill();
    const dn = solved ? 6 : (near ? Math.sin(t * 8) * 2 : 0);
    ctx.fillStyle = solved ? '#43a047' : (look === 'dbutton' ? '#ab47bc' : '#e53935'); rr(ctx, -24, -38 + dn, 48, 28 - dn / 2, 12); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.4)'; rr(ctx, -16, -34 + dn, 20, 6, 3); ctx.fill();
    if (look === 'dbutton' && !solved) txt(ctx, '×2', 0, -24 + dn, 15, '#fff');
  } else if (look === 'folder') {
    ctx.fillStyle = solved ? '#aed581' : '#ffb300'; rr(ctx, -34, -52, 30, 14, 5); ctx.fill(); rr(ctx, -34, -44, 68, 44, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(ctx, -28, -38, 56, 8, 3); ctx.fill(); if (solved) txt(ctx, '✓', 0, -16, 24, '#33691e');
  }
  ctx.restore();
  if (!solved) { const a = near ? 1 : 0.0; if (a) { ctx.save(); ctx.globalAlpha = a; txt(ctx, look === 'button' || look === 'dbutton' || look === 'folder' ? 'CLICK me!' : 'Press Space', x, y - 68 - Math.sin(t * 5) * 3, 14, '#fff'); ctx.restore(); } }
}
function drawStarShape(ctx, x, y, r, col) {
  ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); } ctx.closePath(); ctx.fill();
}

/* ============================ 4. GAME ENGINE ============================== */
const CSS = `
.iq{position:relative;width:100%;height:100%;overflow:hidden;background:#101028;font-family:"Trebuchet MS","Comic Sans MS",system-ui,sans-serif;user-select:none;-webkit-user-select:none;outline:none;color:#2b2350}
.iq canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.iq-ui{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;animation:iqfade .35s ease}
.iq-ui>*{pointer-events:auto}
@keyframes iqfade{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:none}}
@keyframes iqpop{0%{transform:scale(.6)}60%{transform:scale(1.08)}100%{transform:scale(1)}}
@keyframes iqshake{0%,100%{transform:none}25%{transform:translateX(-7px)}75%{transform:translateX(7px)}}
@keyframes iqglow{0%,100%{box-shadow:0 0 0 0 rgba(255,214,0,.0)}50%{box-shadow:0 0 0 10px rgba(255,214,0,.8)}}
@keyframes iqbob{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
.iq-btn{font:inherit;font-weight:800;font-size:clamp(16px,3.2vmin,26px);color:#fff;background:linear-gradient(#ff9a3c,#ff6a1f);border:0;border-radius:18px;padding:.55em 1.1em;margin:6px;cursor:pointer;box-shadow:0 6px 0 #b8440f,0 10px 14px rgba(0,0,0,.25);transition:transform .08s}
.iq-btn:hover{transform:translateY(-2px) scale(1.03)}.iq-btn:active{transform:translateY(4px);box-shadow:0 2px 0 #b8440f}
.iq-btn.blue{background:linear-gradient(#4fc3f7,#1e88e5);box-shadow:0 6px 0 #0d5ca8,0 10px 14px rgba(0,0,0,.25)}
.iq-btn.green{background:linear-gradient(#81c784,#2e9e4f);box-shadow:0 6px 0 #1b6b32,0 10px 14px rgba(0,0,0,.25)}
.iq-btn.small{font-size:clamp(13px,2.4vmin,18px);padding:.35em .7em;margin:0 0 0 6px;box-shadow:0 3px 0 rgba(0,0,0,.3)}
.iq-btn[disabled]{filter:grayscale(1);opacity:.55;cursor:not-allowed}
.iq-card{background:#fffdf5;border-radius:26px;padding:clamp(12px,3vmin,26px);max-width:min(94%,760px);max-height:94%;overflow:auto;box-shadow:0 14px 40px rgba(0,0,0,.45);text-align:center;border:5px solid #ffd54f;animation:iqpop .35s}
.iq-title{font-size:clamp(30px,8vmin,70px);font-weight:900;line-height:1;color:#fff;text-shadow:0 5px 0 #6a3fa0,0 9px 18px rgba(0,0,0,.4);letter-spacing:1px}
.iq-sub{color:#fff;font-size:clamp(14px,3vmin,24px);font-weight:700;text-shadow:0 2px 6px rgba(0,0,0,.5);margin:8px 0 14px}
.iq-q{font-size:clamp(18px,4vmin,32px);font-weight:900;margin:4px 0 10px}
.iq-opts{display:flex;flex-wrap:wrap;justify-content:center;gap:12px}
.iq-opt{font:inherit;min-width:clamp(100px,22vmin,170px);padding:10px 12px;border-radius:20px;border:4px solid #7e57c2;background:#f3e9ff;cursor:pointer;font-weight:800;font-size:clamp(14px,2.8vmin,22px);color:#2b2350;box-shadow:0 5px 0 #5e3fa3;transition:transform .1s}
.iq-opt:hover{transform:translateY(-3px)}.iq-opt .big{display:block;font-size:clamp(30px,8vmin,60px);line-height:1.15}
.iq-opt.ok{background:#b9f6ca;border-color:#2e9e4f;box-shadow:0 5px 0 #1b6b32}
.iq-opt.bad{background:#ffd0d0;border-color:#e57373;animation:iqshake .35s}
.iq-opt.glow{animation:iqglow 1s infinite}.iq-opt.sel{outline:5px solid #ffd54f}
.iq-msg{min-height:1.6em;margin-top:10px;font-weight:800;font-size:clamp(14px,2.8vmin,22px)}
.iq-msg.ok{color:#1b8a3a}.iq-msg.bad{color:#c2570c}
.iq-key{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;min-width:clamp(54px,11vmin,90px);height:clamp(54px,11vmin,90px);padding:0 10px;margin:5px;border-radius:14px;background:#fff;border:4px solid #455a64;border-bottom-width:9px;font-weight:900;font-size:clamp(14px,3vmin,24px);cursor:pointer;color:#263238}
.iq-key small{font-size:.55em;opacity:.7}.iq-key:active{border-bottom-width:4px;transform:translateY(5px)}
.iq-key.on{background:#fff59d;animation:iqbob 1s infinite}
.iq-hud{position:absolute;left:8px;right:8px;top:8px;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;gap:8px;flex-wrap:wrap}
.iq-pill{background:rgba(255,255,255,.9);border-radius:16px;padding:4px 12px;font-weight:900;font-size:clamp(13px,2.6vmin,20px);box-shadow:0 3px 0 rgba(0,0,0,.2);pointer-events:auto}
.iq-toast{position:absolute;top:14%;left:50%;transform:translateX(-50%);background:#fff;border-radius:20px;padding:8px 18px;font-weight:900;font-size:clamp(15px,3vmin,24px);box-shadow:0 6px 18px rgba(0,0,0,.35);pointer-events:none;transition:opacity .3s;opacity:0;max-width:90%;text-align:center}
.iq-hint{position:absolute;bottom:14px;left:50%;transform:translateX(-50%);background:rgba(30,20,70,.88);color:#fff;border-radius:20px;padding:8px 20px;font-weight:800;font-size:clamp(14px,2.9vmin,24px);pointer-events:none;max-width:92%;text-align:center;transition:opacity .3s;opacity:0}
.iq-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(clamp(130px,26vmin,200px),1fr));gap:12px;width:min(92vw,820px)}
.iq-world{border:0;font:inherit;border-radius:22px;padding:14px 8px;cursor:pointer;color:#fff;font-weight:900;box-shadow:0 7px 0 rgba(0,0,0,.35);text-shadow:0 2px 4px rgba(0,0,0,.4);transition:transform .1s}
.iq-world:hover:not([disabled]){transform:translateY(-4px) rotate(-1deg)}.iq-world[disabled]{filter:grayscale(1) brightness(.7);cursor:not-allowed}
.iq-world .e{display:block;font-size:clamp(34px,9vmin,64px)}
.iq-slot{display:inline-flex;align-items:center;justify-content:center;width:clamp(90px,20vmin,150px);min-height:clamp(60px,11vmin,90px);margin:6px;border:4px dashed #9575cd;border-radius:16px;background:#f3e9ff;font-weight:800;padding:4px}
.iq-folder{display:inline-flex;flex-direction:column;align-items:center;margin:8px;padding:10px;border-radius:18px;background:#fff3c4;border:4px solid #ffb300;min-width:clamp(120px,24vmin,190px);min-height:clamp(90px,16vmin,140px)}
.iq-folder.over{background:#ffe082}.iq-folder .big{font-size:clamp(36px,9vmin,64px)}
.iq-item{display:inline-flex;flex-direction:column;align-items:center;margin:5px;padding:6px 10px;border-radius:14px;background:#e1f5fe;border:3px solid #29b6f6;cursor:grab;touch-action:none;font-weight:800;font-size:clamp(12px,2.4vmin,18px)}
.iq-item .big{font-size:clamp(28px,7vmin,48px)}.iq-item.sel{outline:5px solid #ffd54f}.iq-item.drag{position:fixed;z-index:99;pointer-events:none;opacity:.9;transform:scale(1.15)}
.iq-dots span{display:inline-block;width:14px;height:14px;border-radius:50%;background:#d1c4e9;margin:0 3px}.iq-dots span.on{background:#ffb300}
.iq-hearts{font-size:clamp(20px,4vmin,34px)}
`;

function createGame(container) {
  const save = Store.load();
  if (!save.levels) save.levels = {};
  const audio = createAudio(); audio.setOn(save.sound !== false);
  container.innerHTML = '';
  const root = h('div', 'iq'); root.tabIndex = 0;
  const style = h('style', '', CSS);
  const canvas = h('canvas'); const ctx = canvas.getContext('2d');
  const hud = h('div', 'iq-hud'), ui = h('div', 'iq-ui'), toastEl = h('div', 'iq-toast'), hintEl = h('div', 'iq-hint');
  root.append(style, canvas, hud, toastEl, hintEl, ui); container.appendChild(root);

  let W = 800, H = 560, scale = 1, viewW = 800, dpr = 1, raf = 0, last = 0, acc = 0, time = 0, alive = true;
  let scene = 'title', paused = false, modalEl = null, modalKey = null, modalCancel = null, selWorld = 0, fade = 1, toastT = 0, titleCam = 0;
  const keys = new Set(); let jumpQ = 0, interactQ = false, lastSpace = 0, L = null;
  const timers = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (alive) fn(); }, ms); timers.add(id); return id; };

  /* ---- resize ---- */
  function resize() {
    const r = container.getBoundingClientRect(); W = Math.max(320, r.width); H = Math.max(240, r.height);
    dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = W * dpr; canvas.height = H * dpr;
    scale = H / 560; viewW = W / scale;
  }

  /* ---- toast / hint ---- */
  function toast(msg, ms) { toastEl.textContent = msg; toastEl.style.opacity = 1; toastT = (ms || 2200) / 1000; }
  function setHint(s) { if (hintEl._s !== s) { hintEl._s = s; hintEl.textContent = s || ''; hintEl.style.opacity = s ? 1 : 0; } }

  /* ---- level construction ---- */
  function buildLevel(idx) {
    const def = LEVELS[idx], w = WORLDS[def.world - 1], cols = def.cols, grid = new Uint8Array(cols * ROWS), gates = [], gt = {};
    def.ground.forEach(([a, b]) => { for (let c = a; c < b; c++) { grid[GROUND * cols + c] = 1; grid[(GROUND + 1) * cols + c] = 1; } });
    def.plats.forEach(([c, r, n]) => { for (let i = 0; i < n; i++) grid[r * cols + c + i] = 2; });
    (def.gates || []).forEach((g) => { const o = { id: g.id, kind: 'gate', c: g.c, r: g.r, h: g.h, open: false, anim: 0 }; gates.push(o); for (let i = 0; i < g.h; i++) gt[g.c + ',' + (g.r + i)] = o; });
    (def.bridges || []).forEach((g) => { const o = { id: g.id, kind: 'bridge', c: g.c, r: GROUND, w: g.w, open: false, anim: 0 }; gates.push(o); for (let i = 0; i < g.w; i++) gt[(g.c + i) + ',' + GROUND] = o; });
    const run = (save.levels[idx] || {}).run || {};
    const got = (k) => new Set(run[k] || []);
    const gc = got('coins'), gs = got('stars'), gp = got('sp');
    const L2 = {
      idx, def, w, cols, grid, gates, gt, wpx: cols * TILE,
      coins: def.coins.map(([c, r], i) => ({ x: c * TILE + 20, y: r * TILE + 20, got: gc.has(i) })),
      stars: def.stars.map(([c, r], i) => ({ x: c * TILE + 20, y: r * TILE + 20, got: gs.has(i) })),
      sp: def.special.at.map(([c, r], i) => ({ x: c * TILE + 20, y: r * TILE + 20, got: gp.has(i), s: def.special.items[i] })),
      cps: def.checkpoints.map(([c, r]) => ({ x: c * TILE + 20, y: (r + 1) * TILE, on: false })),
      acts: def.acts.map((a) => ({ d: a, x: a.c * TILE + 20, y: (a.r == null ? GROUND : a.r + 1) * TILE, solved: (run.solved || []).includes(a.id) })),
      enemies: def.enemies.map((e) => ({ t: e.t, x: e.c * TILE + 20, x0: e.c * TILE + 20, y: (e.r + 1) * TILE, y0: (e.r + 2) * TILE, rng: e.range * TILE, dir: 1, alive: true, sq: 0, ph: e.c })),
      fin: { x: def.finish[0] * TILE + 20, y: (def.finish[1] + 1) * TILE }, parts: [], cam: { x: 0 },
      stats: { mistakes: 0 }, finArmed: true, bossHp: 3, bossGone: false, hintI: -1, cpI: run.cp == null ? -1 : run.cp,
      p: { x: 0, y: 0, vx: 0, vy: 0, face: 1, onG: false, coy: 0, hurt: 0, sq: 0, walk: 0, air: false }, safe: { x: 0, y: 0 }, safeT: 0,
    };
    L2.gates.forEach((g) => { if (L2.acts.some((a) => a.solved && a.d.opens === g.id)) { g.open = true; g.anim = 1; } });
    L2.cps.forEach((c, i) => { c.on = i <= L2.cpI; });
    const sp = L2.cpI >= 0 ? L2.cps[L2.cpI] : { x: def.start[0] * TILE + 20, y: (def.start[1] + 1) * TILE };
    L2.p.x = sp.x; L2.p.y = sp.y; L2.safe = { x: sp.x, y: sp.y };
    L2.cam.x = clamp(sp.x - viewW * 0.4, 0, Math.max(0, L2.wpx - viewW));
    return L2;
  }
  const solid = (c, r) => {
    if (c < 0 || c >= L.cols) return true; if (r < 0 || r >= ROWS) return false;
    if (L.grid[r * L.cols + c] === 1) return true;
    const g = L.gt[c + ',' + r]; return g ? (g.kind === 'gate' ? !g.open : g.open) : false;
  };
  function saveRun() {
    const o = save.levels[L.idx] || (save.levels[L.idx] = {});
    o.run = { cp: L.cpI < 0 ? null : L.cpI, solved: L.acts.filter((a) => a.solved).map((a) => a.d.id),
      coins: L.coins.map((c, i) => (c.got ? i : -1)).filter((i) => i >= 0), stars: L.stars.map((c, i) => (c.got ? i : -1)).filter((i) => i >= 0), sp: L.sp.map((c, i) => (c.got ? i : -1)).filter((i) => i >= 0) };
    Store.save(save);
  }
  function burst(x, y, col, n, spd) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = (spd || 160) * (0.4 + Math.random()); L.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.7 + Math.random() * 0.4, max: 1, col, size: 3 + Math.random() * 4 }); }
  }

  /* ---- start / stop play ---- */
  function startLevel(idx, fresh) {
    if (fresh && save.levels[idx]) { delete save.levels[idx].run; Store.save(save); }
    clearUI(); closeModal(); L = buildLevel(idx); scene = 'play'; paused = false; fade = 1; keys.clear(); jumpQ = 0; interactQ = false;
    buildHud(); updateHud(); root.focus();
    if (idx === 0 && !save.tutorialDone) showTutorial(true);
  }
  function buildHud() {
    hud.innerHTML = '';
    const left = h('div', 'iq-pill', ''); left.id = 'iq-stats'; hud.appendChild(left);
    const right = h('div', '');
    const mk = (label, fn) => { const b = h('button', 'iq-btn small', label); b.onclick = (e) => { e.stopPropagation(); audio.click(); fn(); root.focus(); }; right.appendChild(b); return b; };
    mk('💡', () => { save.hints = save.hints === false; Store.save(save); toast(save.hints === false ? 'Hints off' : 'Hints on'); });
    mk('?', () => showTutorial(false));
    mk('⏸', () => togglePause());
    hud.appendChild(right);
  }
  function updateHud() {
    const el = hud.querySelector('#iq-stats'); if (!el || !L) return;
    const gotSp = L.sp.filter((s) => s.got).map((s) => s.s).join(' ');
    el.innerHTML = '🪙 ' + L.coins.filter((c) => c.got).length + '/' + L.coins.length + ' &nbsp; ⭐ ' + L.stars.filter((c) => c.got).length + '/' + L.stars.length +
      ' &nbsp; ' + L.def.special.label + ': ' + (gotSp || '–') + ' &nbsp; 💻 ' + L.acts.filter((a) => a.solved).length + '/' + L.acts.length;
  }

  /* ---- interaction ---- */
  const nearAct = () => L.acts.find((a) => !a.solved && Math.abs(L.p.x - a.x) < 62 && Math.abs(L.p.y - a.y) < 70);
  function solveAct(a) {
    a.solved = true; audio.good(); burst(a.x, a.y - 40, '#ffd54f', 26, 220);
    const g = L.gates.find((q) => q.id === a.d.opens); if (g) { g.open = true; later(() => audio.check(), 250); toast(g.kind === 'bridge' ? '🌉 A bridge appeared!' : '🚪 The gate is open!'); }
    else toast('⭐ Well done!');
    updateHud(); saveRun();
  }
  function trigger(a, byClick) {
    const t = a.d.a.type;
    if (t === 'switch') return solveAct(a);
    if (t === 'dswitch') {
      if (byClick === 'dbl') return solveAct(a);
      if (byClick === 'click') return toast('Click twice, fast: click-click!');
      if (time - lastSpace < 0.7) return solveAct(a); lastSpace = time; return toast('Press Space again, quickly!');
    }
    openActivity(a.d.a, () => { solveAct(a); }, { act: a });
  }
  function tryFinish() {
    const left = L.acts.filter((a) => !a.solved).length;
    if (left) { toast('Visit every computer first! ' + left + ' left.'); return; }
    L.finArmed = false;
    openActivity(L.def.finale, () => later(completeLevel, 400), { finale: true });
  }
  function hurt(dir) { const p = L.p; if (p.hurt > 0) return; p.hurt = 1.2; p.vx = dir * 260; p.vy = -300; audio.bump(); }

  /* ---- physics & logic ---- */
  function step(dt) {
    const p = L.p, d = L.def;
    const ax = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
    if (p.hurt <= 0.9) p.vx += (ax * 200 - p.vx) * Math.min(1, dt * (p.onG ? 14 : 8));
    if (ax) p.face = ax;
    p.hurt = Math.max(0, p.hurt - dt); p.sq *= Math.pow(0.001, dt);
    if (interactQ) {
      interactQ = false; const a = nearAct();
      if (a) { jumpQ = 0; trigger(a); } else if (Math.abs(p.x - L.fin.x) < 60 && Math.abs(p.y - L.fin.y) < 60) { jumpQ = 0; tryFinish(); }
    }
    p.coy = p.onG ? 0.1 : p.coy - dt; jumpQ -= dt;
    if (jumpQ > 0 && p.coy > 0) { p.vy = -575; p.coy = 0; jumpQ = 0; p.sq = -1; audio.jump(); burst(p.x, p.y, 'rgba(255,255,255,.8)', 4, 60); }
    const held = keys.has(' ') || keys.has('ArrowUp') || keys.has('w'); if (!held && p.vy < -220) p.vy = -220;
    p.vy = Math.min(900, p.vy + 1500 * dt);
    // X
    p.x += p.vx * dt;
    const r0 = Math.floor((p.y - 38) / TILE), r1 = Math.floor((p.y - 1) / TILE);
    if (p.vx > 0) { const c = Math.floor((p.x + 12) / TILE); for (let r = r0; r <= r1; r++) if (solid(c, r)) { p.x = c * TILE - 12.01; p.vx = 0; break; } }
    else if (p.vx < 0) { const c = Math.floor((p.x - 12) / TILE); for (let r = r0; r <= r1; r++) if (solid(c, r)) { p.x = (c + 1) * TILE + 12.01; p.vx = 0; break; } }
    // Y
    const prevY = p.y; p.y += p.vy * dt; const wasG = p.onG; p.onG = false;
    const c0 = Math.floor((p.x - 11) / TILE), c1 = Math.floor((p.x + 11) / TILE);
    if (p.vy >= 0) {
      const r = Math.floor(p.y / TILE);
      for (let c = c0; c <= c1; c++) if (solid(c, r) || (L.grid[r * L.cols + c] === 2 && prevY <= r * TILE + 1 && r < ROWS)) { p.y = r * TILE; if (p.vy > 300) p.sq = 1; p.vy = 0; p.onG = true; break; }
    } else {
      const r = Math.floor((p.y - 40) / TILE);
      for (let c = c0; c <= c1; c++) if (solid(c, r)) { p.y = (r + 1) * TILE + 40; p.vy = 0; break; }
    }
    p.air = !p.onG; p.walk += dt * Math.abs(p.vx) / 200;
    if (p.onG && !wasG && p.sq > 0.5) burst(p.x, p.y, 'rgba(255,255,255,.7)', 5, 70);
    // safe spot (not at an edge)
    L.safeT -= dt;
    if (p.onG && L.safeT <= 0) { const rr2 = Math.floor(p.y / TILE), a1 = Math.floor((p.x - 30) / TILE), a2 = Math.floor((p.x + 30) / TILE);
      if (solid(a1, rr2) && solid(a2, rr2) && !L.gt[Math.floor(p.x / TILE) + ',' + rr2]) { L.safe = { x: p.x, y: p.y }; L.safeT = 0.4; } }
    if (p.y > ROWS * TILE + 120) { p.x = L.safe.x; p.y = L.safe.y; p.vx = p.vy = 0; p.hurt = 1; toast('Whoops! Try again – you keep everything!'); audio.oops(); }
    // collectibles
    const cx = p.x, cy = p.y - 22;
    L.coins.forEach((c) => { if (!c.got && Math.abs(c.x - cx) < 26 && Math.abs(c.y - cy) < 32) { c.got = true; audio.coin(); burst(c.x, c.y, '#ffd54f', 6, 90); updateHud(); } });
    L.stars.forEach((c) => { if (!c.got && Math.abs(c.x - cx) < 30 && Math.abs(c.y - cy) < 34) { c.got = true; audio.good(); burst(c.x, c.y, '#fff176', 16, 180); toast('⭐ A bonus star!'); updateHud(); } });
    L.sp.forEach((c) => { if (!c.got && Math.abs(c.x - cx) < 30 && Math.abs(c.y - cy) < 34) { c.got = true; audio.coin(); burst(c.x, c.y, '#80deea', 12, 140); updateHud(); } });
    L.cps.forEach((c, i) => { if (!c.on && Math.abs(c.x - cx) < 34 && Math.abs(c.y - p.y) < 60) { c.on = true; L.cpI = Math.max(L.cpI, i); audio.check(); toast('🚩 Checkpoint saved!'); burst(c.x, c.y - 40, '#69f0ae', 14, 140); saveRun(); } });
    // enemies
    L.enemies.forEach((e) => {
      if (!e.alive) { e.sq -= dt; return; }
      if (e.t === 'bug') { e.x += e.dir * 42 * dt; if (Math.abs(e.x - e.x0) > e.rng) e.dir *= -1; }
      else { e.x = e.x0 + Math.sin(time * 0.9 + e.ph) * e.rng; e.y = e.y0 + Math.sin(time * 1.5 + e.ph) * 36; }
      const eh = e.t === 'bug' ? 26 : 36, ey = e.t === 'bug' ? e.y : e.y + 18;
      if (Math.abs(e.x - p.x) < 24 && p.y > ey - eh - 4 && p.y - 36 < ey) {
        if (p.vy > 80 && p.y - 14 < ey - eh + 14) { e.alive = false; e.sq = 0.5; p.vy = -430; audio.squish(); burst(e.x, ey - 14, '#e040fb', 12, 150); }
        else if (p.hurt <= 0) { hurt(p.x < e.x ? -1 : 1); if (e.t === 'popup') { e.alive = false; e.sq = 0.4; burst(e.x, ey - 18, '#ffab91', 14, 160); } }
      }
    });
    // finish & hint text
    const nearFin = Math.abs(p.x - L.fin.x) < 46 && Math.abs(p.y - L.fin.y) < 60;
    if (!nearFin && Math.abs(p.x - L.fin.x) > 160) L.finArmed = true;
    if (nearFin && L.finArmed && !modalEl) tryFinish2();
    let hi = -1; d.hints.forEach((q, i) => { if (p.x >= q.c * TILE - 40) hi = i; });
    const hq = d.hints[hi]; setHint(hq && p.x < hq.c * TILE + 520 && !modalEl ? hq.text : '');
    // particles
    L.parts = L.parts.filter((q) => { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 400 * dt; return q.life > 0; });
    L.gates.forEach((g) => { g.anim = clamp(g.anim + (g.open ? dt * 1.5 : -dt * 3), 0, 1); });
    // camera
    const tx = clamp(p.x - viewW * 0.4, 0, Math.max(0, L.wpx - viewW)); L.cam.x += (tx - L.cam.x) * Math.min(1, dt * 6);
  }
  function tryFinish2() { const left = L.acts.filter((a) => !a.solved).length; if (left) { L.finArmed = false; toast('Visit every computer first! ' + left + ' left.'); } else tryFinish(); }

  /* ---- render ---- */
  function render() {
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    if (scene === 'play' && L) renderPlay(); else renderBackdrop();
    if (fade > 0) { ctx.fillStyle = 'rgba(16,16,40,' + fade + ')'; ctx.fillRect(0, 0, viewW, 560); }
  }
  function renderBackdrop() {
    const w = WORLDS[scene === 'select' ? selWorld : 0], cam = titleCam;
    drawBackground(ctx, viewW, 560, w, cam, time);
    ctx.save(); ctx.translate(-(cam % TILE), 0);
    for (let c = 0; c < viewW / TILE + 2; c++) { drawTile(ctx, w, c * TILE, GROUND * TILE, c + Math.floor(cam / TILE), GROUND); drawTile(ctx, w, c * TILE, (GROUND + 1) * TILE, c, GROUND + 1); }
    ctx.restore();
    const bx = viewW * 0.22, by = GROUND * TILE;
    drawByte(ctx, bx, by + 0, 1, { walk: time, vx: 160, sq: 0, hurt: 0, air: false }, time);
    drawGlitch(ctx, viewW * 0.8, 250, 1.3, time, scene === 'victory' ? 'sad' : 'mad');
    if (scene === 'victory') { for (let i = 0; i < 40; i++) { const x = (i * 97 + time * 60) % viewW, y = (i * 53 + time * 120) % 560; ctx.fillStyle = ['#ffd54f', '#ef5350', '#42a5f5', '#66bb6a'][i % 4]; ctx.fillRect(x, y, 8, 8); } }
  }
  function renderPlay() {
    const w = L.w, camX = L.cam.x, p = L.p;
    drawBackground(ctx, viewW, 560, w, camX, time);
    ctx.save(); ctx.translate(-Math.round(camX), 0);
    const c0 = Math.max(0, Math.floor(camX / TILE) - 1), c1 = Math.min(L.cols - 1, c0 + Math.ceil(viewW / TILE) + 2);
    for (let r = 0; r < ROWS; r++) for (let c = c0; c <= c1; c++) if (L.grid[r * L.cols + c] === 1) drawTile(ctx, w, c * TILE, r * TILE, c, r);
    L.def.plats.forEach(([c, r, n]) => { if (c + n >= c0 && c <= c1) drawPlat(ctx, w, c * TILE, r * TILE, n); });
    L.gates.forEach((g) => {
      if (g.kind === 'gate') { const a = 1 - g.anim; if (a <= 0.02) return; ctx.globalAlpha = a; ctx.fillStyle = '#ef5350'; rr(ctx, g.c * TILE + 4, g.r * TILE - g.anim * 40, TILE - 8, g.h * TILE, 8); ctx.fill();
        ctx.fillStyle = '#fff'; for (let i = 0; i < g.h; i++) ctx.fillRect(g.c * TILE + 8, g.r * TILE + i * TILE + 10 - g.anim * 40, TILE - 16, 6); txt(ctx, '🔒', g.c * TILE + 20, (g.r + g.h / 2) * TILE - g.anim * 40, 22); ctx.globalAlpha = 1; }
      else { for (let i = 0; i < g.w; i++) { const x = (g.c + i) * TILE; ctx.globalAlpha = g.open ? g.anim : 0.18 + 0.12 * Math.sin(time * 3 + i); ctx.fillStyle = g.open ? '#ffcc80' : '#fff'; rr(ctx, x + 1, g.r * TILE, TILE - 2, 14, 4); ctx.fill(); ctx.fillStyle = '#e65100'; ctx.fillRect(x + 4, g.r * TILE + 9, TILE - 8, 3); } ctx.globalAlpha = 1; }
    });
    L.cps.forEach((c) => { ctx.fillStyle = '#eceff1'; ctx.fillRect(c.x - 2, c.y - 60, 4, 60); ctx.fillStyle = c.on ? '#43a047' : '#fb8c00'; ctx.beginPath(); ctx.moveTo(c.x + 2, c.y - 60); ctx.lineTo(c.x + 30 + Math.sin(time * 4) * 3, c.y - 50); ctx.lineTo(c.x + 2, c.y - 38); ctx.fill(); txt(ctx, '💾', c.x + 12, c.y - 50, 11); });
    const near = nearAct();
    L.acts.forEach((a) => { if (a.x > camX - 80 && a.x < camX + viewW + 80) drawThing(ctx, a.d.look, a.x, a.y, a.solved, a === near, time); });
    // exit portal
    const f = L.fin, open = L.acts.every((a) => a.solved);
    ctx.save(); ctx.translate(f.x, f.y - 44); ctx.globalAlpha = open ? 1 : 0.5;
    for (let i = 0; i < 3; i++) { ctx.strokeStyle = ['#ffd54f', '#ff80ab', '#80d8ff'][i]; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(0, 0, 24 - i * 5 + Math.sin(time * 3 + i) * 2, 42 - i * 6, 0, 0, 7); ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = 1; txt(ctx, 'EXIT', f.x, f.y - 100, 18, '#fff');
    if (L.def.final) { const gy = L.bossGone ? -200 : 300 + (L.bossHp < 3 ? -(3 - L.bossHp) * 0 : 0); if (L.bossGone) {} else drawGlitch(ctx, f.x - 190, gy, 1.5, time, L.bossHp < 3 ? 'sad' : 'mad'); }
    L.coins.forEach((c) => { if (c.got) return; const sx = Math.abs(Math.cos(time * 4 + c.x)); ctx.fillStyle = '#ffb300'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 11 * sx + 2, 13, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ffe082'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 7 * sx + 1, 9, 0, 0, 7); ctx.fill(); });
    L.stars.forEach((c) => { if (!c.got) { drawStarShape(ctx, c.x, c.y + Math.sin(time * 3 + c.x) * 4, 17, '#fff176'); drawStarShape(ctx, c.x, c.y + Math.sin(time * 3 + c.x) * 4, 9, '#ffca28'); } });
    L.sp.forEach((c) => { if (c.got) return; const yy = c.y + Math.sin(time * 3 + c.x) * 5; ctx.fillStyle = 'rgba(255,255,255,.9)'; rr(ctx, c.x - 17, yy - 17, 34, 34, 9); ctx.fill(); ctx.strokeStyle = '#7e57c2'; ctx.lineWidth = 3; ctx.stroke(); txt(ctx, c.s, c.x, yy + 1, 20, '#4527a0'); });
    L.enemies.forEach((e) => { if (e.alive) { if (e.t === 'bug') drawBug(ctx, e.x, e.y, e.dir, time, false); else drawPopupEnemy(ctx, e.x, e.y + 18, time); } else if (e.sq > 0 && e.t === 'bug') drawBug(ctx, e.x, e.y, e.dir, time, true); });
    drawByte(ctx, p.x, p.y, p.face, { walk: p.walk, vx: p.vx, sq: p.sq, hurt: p.hurt, air: p.air }, time);
    L.parts.forEach((q) => { ctx.globalAlpha = clamp(q.life * 2, 0, 1); ctx.fillStyle = q.col; ctx.fillRect(q.x, q.y, q.size, q.size); }); ctx.globalAlpha = 1;
    // hint arrow
    if (save.hints !== false && !modalEl) {
      const tgt = L.acts.find((a) => !a.solved && a.x > p.x - 100) || L.acts.find((a) => !a.solved) || (open ? { x: f.x, y: f.y + 10 } : null);
      if (tgt) { const bob = Math.sin(time * 5) * 6; if (tgt.x > camX + viewW - 30) { ctx.restore(); ctx.save(); txt(ctx, '➡️', viewW - 30, 260 + bob, 34); } else if (tgt.x < camX + 30) { ctx.restore(); ctx.save(); txt(ctx, '⬅️', 30, 260 + bob, 34); } else { ctx.fillStyle = '#ffeb3b'; ctx.strokeStyle = '#f57f17'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tgt.x, tgt.y - 92 + bob); ctx.lineTo(tgt.x - 12, tgt.y - 114 + bob); ctx.lineTo(tgt.x + 12, tgt.y - 114 + bob); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
    }
    ctx.restore();
  }

  /* ============================ 5. ACTIVITIES UI ========================== */
  const PRAISE = ['Brilliant! 🌟', 'Well done! 🎉', 'Super! ⭐', 'You got it! 👏', 'Fantastic! 🚀'];
  const speak = (s) => { try { const u = new SpeechSynthesisUtterance(s.replace(/[^\w\s?!.,'’-]/g, ' ')); u.lang = 'en-GB'; u.rate = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* */ } };
  function closeModal() { if (modalEl) { modalEl.remove(); modalEl = null; } modalKey = null; modalCancel = null; try { speechSynthesis.cancel(); } catch (e) { /* */ } root.focus(); }
  function showModal(node) {
    closeModal(); modalEl = h('div', 'iq-ui'); modalEl.style.pointerEvents = 'auto'; modalEl.style.background = 'rgba(16,10,50,.5)';
    const card = h('div', 'iq-card'); card.appendChild(node); modalEl.appendChild(card); root.appendChild(modalEl); return card;
  }
  function openActivity(def, done, opts) {
    const card = showModal(h('div')); const tok = modalEl;
    const fin = () => { if (modalEl === tok) { closeModal(); done(); } };
    if (def.type === 'multi' || def.type === 'boss') runSeq(card, def, fin, tok); else runOne(card, def, fin, null, tok);
  }
  function runSeq(card, def, fin, tok) {
    let i = 0, hp = 3; const n = def.steps.length;
    const go = () => {
      const head = h('div', '', (def.type === 'boss' ? '<div class="iq-hearts">👾 Glitch ' + '❤️'.repeat(hp) + '🖤'.repeat(3 - hp) + '</div>' : '<div class="iq-q" style="color:#7e57c2">' + def.title + '</div>') +
        '<div class="iq-dots">' + def.steps.map((s, k) => '<span class="' + (k <= i ? 'on' : '') + '"></span>').join('') + '</div>');
      runOne(card, def.steps[i], () => {
        i++; if (def.type === 'boss') { hp--; L.bossHp = hp; audio.squish(); }
        if (i >= n) { if (def.type === 'boss') L.bossGone = true; card.innerHTML = '<div class="iq-q">' + (def.type === 'boss' ? '💥 ZAP! Glitch is defeated! 💥' : '🎉 Challenge complete! 🎉') + '</div>'; audio.win(); later(() => { if (modalEl === tok) fin(); }, 1500); }
        else { card.innerHTML = '<div class="iq-q">' + (def.type === 'boss' ? '⚡ ZAP! ⚡' : '✅ Great! Next one…') + '</div>'; later(() => { if (modalEl === tok) go(); }, 800); }
      }, head, tok);
    };
    go();
  }
  function runOne(card, def, done, head, tok) {
    card.innerHTML = ''; if (head) card.appendChild(head);
    const q = h('div', 'iq-q', (def.e ? def.e + ' ' : '') + def.q); const say = h('button', 'iq-btn small', '🔊'); say.title = 'Read to me'; say.onclick = () => speak(def.q); q.appendChild(say); card.appendChild(q);
    const msg = h('div', 'iq-msg'); let locked = false, tries = 0; const glowers = [];
    const good = (m) => { locked = true; msg.className = 'iq-msg ok'; msg.textContent = m || PRAISE[Math.floor(Math.random() * PRAISE.length)]; audio.good(); later(() => { if (modalEl === tok) done(); }, 1000); };
    const bad = (m) => { tries++; if (L) L.stats.mistakes++; msg.className = 'iq-msg bad'; msg.textContent = m; audio.oops(); if (tries >= 2 && save.hints !== false) glowers.forEach((g) => g.classList.add('glow')); };
    const nope = 'Not quite – have another go! 💡 ';
    if (def.type === 'choice') {
      const wrap = h('div', 'iq-opts');
      def.opts.forEach(([e, t], i) => { const b = h('button', 'iq-opt', '<span class="big">' + sym(e) + '</span>' + t); if (i === def.ans) glowers.push(b);
        b.onclick = () => { if (locked) return; audio.click(); if (i === def.ans) { b.classList.add('ok'); good(); } else { b.classList.add('bad'); later(() => b.classList.remove('bad'), 400); bad(nope + def.hint); } }; wrap.appendChild(b); });
      card.appendChild(wrap);
    } else if (def.type === 'key') {
      const row = h('div'); const press = (k) => {
        if (locked) return; if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Escape'].includes(k) && def.ans !== k) return;
        if (k === def.ans) good(); else bad('That was the ' + (KEYS[k] ? KEYS[k][0] : String(k).toUpperCase()) + ' key. ' + def.hint);
      };
      def.keys.forEach((k) => { const [name, sy] = KEYS[k] || [k, k]; const b = h('button', 'iq-key' + (def.glow === k ? ' on' : ''), '<span>' + sy + '</span><small>' + name + '</small>'); if (k === def.ans) glowers.push(b); b.onclick = () => press(k); row.appendChild(b); });
      card.appendChild(row); card.appendChild(h('div', 'iq-sub', '<span style="color:#7e57c2;text-shadow:none">Press it on your keyboard – or click it!</span>'));
      modalKey = (e) => { let k = e.key; if (k.length === 1 && k !== ' ') k = k.toLowerCase(); press(k); };
    } else if (def.type === 'dbl') {
      const b = h('button', 'iq-opt', '<span class="big">' + def.e + '</span>Double-click me!');
      b.onclick = () => { if (!locked) { msg.className = 'iq-msg bad'; msg.textContent = 'Nearly! Click TWICE, quickly. ' + def.hint; } };
      b.ondblclick = () => { if (!locked) { b.classList.add('ok'); good(); } }; card.appendChild(b);
    } else if (def.type === 'sort') {
      const area = h('div'), pool = h('div'); let remaining = def.items.length, selected = null;
      const folders = def.folders.map(([e, t], i) => { const f = h('div', 'iq-folder', '<span class="big">' + e + '</span>' + t); f.dataset.f = i; area.appendChild(f); return f; });
      const folderAt = (m) => folders.find((f) => { const r = f.getBoundingClientRect(); return m.clientX >= r.left && m.clientX <= r.right && m.clientY >= r.top && m.clientY <= r.bottom; });
      const drop = (it, f) => {
        if (locked) return; if (+it.dataset.to === +f.dataset.f) { it.classList.remove('sel'); it.style.pointerEvents = 'none'; it.style.cursor = 'default'; f.appendChild(it); selected = null; audio.coin(); remaining--; msg.className = 'iq-msg ok'; msg.textContent = 'Great sorting! ✨'; if (!remaining) good('All sorted! 🎉'); }
        else bad(nope + def.hint);
      };
      folders.forEach((f) => { f.onclick = () => { if (selected) drop(selected, f); }; });
      def.items.forEach(([e, t, to]) => {
        const it = h('div', 'iq-item', '<span class="big">' + e + '</span>' + t); it.dataset.to = to; pool.appendChild(it);
        it.addEventListener('pointerdown', (ev) => {
          if (locked) return; ev.preventDefault(); const sx = ev.clientX, sy = ev.clientY, r = it.getBoundingClientRect(); let dragging = false;
          const mv = (m) => { if (!dragging && Math.hypot(m.clientX - sx, m.clientY - sy) > 8) { dragging = true; it.classList.add('drag'); it.style.width = r.width + 'px'; }
            if (dragging) { it.style.left = m.clientX - r.width / 2 + 'px'; it.style.top = m.clientY - r.height / 2 + 'px'; const f = folderAt(m); folders.forEach((x) => x.classList.toggle('over', x === f)); } };
          const up = (m) => { window.removeEventListener('pointermove', mv); folders.forEach((x) => x.classList.remove('over'));
            if (dragging) { it.classList.remove('drag'); it.style.left = it.style.top = it.style.width = ''; const f = folderAt(m); if (f) drop(it, f); }
            else { if (selected) selected.classList.remove('sel'); selected = it; it.classList.add('sel'); } };
          window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up, { once: true });
        });
      });
      card.appendChild(pool); card.appendChild(area); card.appendChild(h('div', 'iq-sub', '<span style="color:#7e57c2;text-shadow:none">Drag a picture into a folder (or tap it, then tap the folder).</span>'));
    } else if (def.type === 'order') {
      const n = def.steps.length; let seq = []; const row = h('div'), pool = h('div');
      const slots = def.steps.map((_, k) => { const s = h('button', 'iq-slot', (k + 1) + '.'); row.appendChild(s); return s; });
      const idxs = def.steps.map((_, i) => i), shuf = idxs.slice(1).concat(idxs[0]);
      const cards = {}; shuf.forEach((i) => { const b = h('button', 'iq-opt', def.steps[i]); cards[i] = b; pool.appendChild(b); b.onclick = () => { if (locked || seq.includes(i) || seq.length >= n) return; audio.click(); seq.push(i); refresh(); }; });
      const refresh = () => {
        slots.forEach((s, k) => { s.textContent = seq[k] != null ? (k + 1) + '. ' + def.steps[seq[k]] : (k + 1) + '.'; }); Object.keys(cards).forEach((i) => { cards[i].style.visibility = seq.includes(+i) ? 'hidden' : 'visible'; });
        if (seq.length === n) { if (seq.every((v, k) => v === k)) good(); else { bad(nope + def.hint); locked = true; later(() => { seq = []; locked = false; refresh(); }, 1100); } }
      };
      slots.forEach((s, k) => { s.onclick = () => { if (!locked && seq[k] != null) { seq.splice(k, 1); refresh(); } }; });
      card.appendChild(row); card.appendChild(pool); card.appendChild(h('div', 'iq-sub', '<span style="color:#7e57c2;text-shadow:none">Tap the steps in order. Tap a box to take one back.</span>'));
    }
    card.appendChild(msg);
  }

  /* ============================ 6. SCREENS ================================ */
  function clearUI() { ui.innerHTML = ''; }
  function showScreen(node) { ui.replaceChildren(node); ui.style.animation = 'none'; void ui.offsetWidth; ui.style.animation = ''; fade = Math.max(fade, 0.6); }
  const btn = (label, cls, fn) => { const b = h('button', 'iq-btn ' + (cls || ''), label); b.onclick = () => { audio.click(); fn(); }; return b; };
  const totalStars = () => Object.values(save.levels).reduce((s, l) => s + (l.stars || 0), 0);
  const unlocked = (i) => i === 0 || (save.levels[i - 1] && save.levels[i - 1].done);

  function showTitle() {
    scene = 'title'; L = null; hud.innerHTML = ''; setHint(''); closeModal();
    const box = h('div'); box.style.textAlign = 'center'; box.innerHTML = '<div class="iq-title">INTERNET<br>QUEST</div><div class="iq-sub">The Great Escape</div>';
    const started = Object.keys(save.levels).length > 0;
    box.appendChild(btn(started ? '▶ Continue' : '▶ Play!', '', showSelect)); box.appendChild(h('br'));
    box.appendChild(btn('🎮 How to play', 'blue', () => { showTutorial(false); }));
    box.appendChild(btn(save.sound === false ? '🔇 Sound off' : '🔊 Sound on', 'blue', function () { save.sound = save.sound === false; audio.setOn(save.sound); Store.save(save); showTitle(); }));
    showScreen(box);
  }
  function showSelect() {
    scene = 'select'; L = null; hud.innerHTML = '';
    const box = h('div'); box.style.textAlign = 'center'; box.innerHTML = '<div class="iq-title" style="font-size:clamp(24px,6vmin,48px)">Choose a world</div><div class="iq-sub">⭐ ' + totalStars() + ' stars</div>';
    const grid = h('div', 'iq-grid');
    WORLDS.forEach((w, i) => { const lv = save.levels[i] || {}; const b = h('button', 'iq-world', '<span class="e">' + (unlocked(i) ? w.emoji : '🔒') + '</span>' + (i + 1) + '. ' + w.name + '<br>' + (lv.done ? '⭐'.repeat(lv.stars || 1) : (lv.run ? '▶ In progress' : '')));
      b.style.background = 'linear-gradient(' + w.sky[0] + ',' + w.sky[1] + ')'; b.disabled = !unlocked(i); b.onmouseenter = () => { selWorld = i; };
      b.onclick = () => { audio.click(); selWorld = i; if (lv.done || lv.run) startLevel(i, !!lv.done); else showIntro(i); }; grid.appendChild(b); });
    box.appendChild(grid); box.appendChild(h('br')); box.appendChild(btn('◀ Back', 'blue', showTitle)); showScreen(box);
  }
  function showIntro(i) {
    selWorld = i; const w = WORLDS[i]; let n = 0; const box = h('div', 'iq-card');
    const draw = () => { box.innerHTML = '<div style="font-size:clamp(40px,12vmin,90px)">' + w.emoji + '</div><div class="iq-q">World ' + (i + 1) + ': ' + w.name + '</div><div class="iq-q" style="font-weight:700">' + w.intro[n] + '</div>';
      box.appendChild(btn(n < w.intro.length - 1 ? 'Next ▶' : "Let's go! 🚀", 'green', () => { if (n < w.intro.length - 1) { n++; draw(); } else startLevel(i, false); })); };
    draw(); scene = 'select'; showScreen(box);
  }
  function showTutorial(first) {
    const box = h('div'); box.innerHTML = '<div class="iq-q">How to play</div>' +
      '<div><span class="iq-key on"><span>←</span><small>or A</small></span><span class="iq-key on"><span>→</span><small>or D</small></span> <b>Walk</b></div>' +
      '<div><span class="iq-key on" style="min-width:clamp(120px,26vmin,200px)"><span>␣</span><small>Space bar</small></span> <b>Jump &amp; talk to computers</b></div>' +
      '<div><span class="iq-key"><span>Esc</span><small>Pause</small></span> <b>Pause</b> &nbsp; <span class="iq-key"><span>🖱️</span><small>Click</small></span> <b>Click big buttons</b></div>';
    box.appendChild(btn('Got it! 👍', 'green', () => { save.tutorialDone = true; Store.save(save); closeModal(); }));
    const card = showModal(box); if (first) card.style.borderColor = '#69f0ae';
    if (scene !== 'play') { modalEl.style.background = 'transparent'; }
  }
  function showPause() {
    const box = h('div'); box.innerHTML = '<div class="iq-q">⏸ Paused</div>';
    box.appendChild(btn('▶ Keep playing', 'green', closeModal)); box.appendChild(h('br'));
    box.appendChild(btn('🔁 Start level again', 'blue', () => startLevel(L.idx, true)));
    box.appendChild(btn('🗺️ World map', 'blue', () => { saveRun(); closeModal(); showSelect(); })); box.appendChild(h('br'));
    box.appendChild(btn(save.sound === false ? '🔇 Sound off' : '🔊 Sound on', 'blue', () => { save.sound = save.sound === false; audio.setOn(save.sound); Store.save(save); closeModal(); showPause(); }));
    box.appendChild(btn(save.hints === false ? '💡 Hints off' : '💡 Hints on', 'blue', () => { save.hints = save.hints === false; Store.save(save); closeModal(); showPause(); }));
    showModal(box);
  }
  function completeLevel() {
    const lv = L, pct = lv.coins.filter((c) => c.got).length / lv.coins.length; let s = 1; if (pct >= 0.7) s++; if (lv.stats.mistakes <= 3) s++;
    const o = save.levels[lv.idx] || (save.levels[lv.idx] = {}); o.done = true; o.stars = Math.max(o.stars || 0, s); delete o.run; Store.save(save); audio.win();
    for (let i = 0; i < 6; i++) later(() => { if (L === lv) burst(lv.p.x + (Math.random() - 0.5) * 300, lv.p.y - 150, ['#ffd54f', '#ff80ab', '#80d8ff'][i % 3], 20, 260); }, i * 180);
    const box = h('div'); const w = lv.w, final = !!lv.def.final;
    box.innerHTML = '<div style="font-size:clamp(34px,9vmin,64px)">' + '⭐'.repeat(s) + '☆'.repeat(3 - s) + '</div><div class="iq-q">Level complete!</div><div class="iq-q" style="font-weight:700">' + w.learn + '</div>' +
      '<div class="iq-msg ok">🪙 ' + lv.coins.filter((c) => c.got).length + '/' + lv.coins.length + ' coins &nbsp; 💻 All computers solved</div>';
    if (final) box.appendChild(btn('🎉 See what happens!', 'green', showVictory));
    else { box.appendChild(btn('Next world ▶', 'green', () => showIntro(lv.idx + 1))); }
    box.appendChild(btn('🗺️ World map', 'blue', () => { closeModal(); showSelect(); })); showModal(box);
  }
  function showVictory() {
    closeModal(); scene = 'victory'; L = null; hud.innerHTML = ''; setHint(''); selWorld = 4; let n = 0;
    const lines = ['You did it! You escaped the Internet! 🎉', 'Glitch says sorry. Glitch will be a good computer helper now. 💜', 'Remember: be kind, be careful, and tell a grown-up if you are unsure.', 'Byte is home. Thank you, hero! 🌟'];
    const box = h('div', 'iq-card'); const draw = () => { box.innerHTML = '<div class="iq-title" style="font-size:clamp(24px,6vmin,46px);color:#ffb300;text-shadow:0 3px 0 #6a3fa0">YOU ESCAPED!</div><div class="iq-q">' + lines[n] + '</div><div style="font-size:clamp(24px,6vmin,40px)">⭐ ' + totalStars() + '</div>';
      box.appendChild(btn(n < lines.length - 1 ? 'Next ▶' : '🗺️ World map', 'green', () => { if (n < lines.length - 1) { n++; draw(); } else { scene = 'select'; showSelect(); } })); }; draw(); audio.win(); showScreen(box);
  }

  /* ============================ INPUT & LOOP ============================== */
  const GAMEKEYS = [' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); if (modalEl) { closeModal(); } else if (scene === 'play') showPause(); return; }
    if (modalKey) { e.preventDefault(); if (!e.repeat) modalKey(e); return; }
    if (scene !== 'play' || modalEl) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (GAMEKEYS.includes(k) || 'adw'.includes(k)) e.preventDefault();
    if (e.repeat) return; keys.add(k);
    if (k === ' ' || k === 'ArrowUp' || k === 'w') { jumpQ = 0.12; if (k === ' ') interactQ = true; }
  }
  const onKeyUp = (e) => { keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); };
  const onBlur = () => keys.clear();
  function canvasHit(ev, kind) {
    if (scene !== 'play' || modalEl || !L) return; const r = canvas.getBoundingClientRect(), wx = (ev.clientX - r.left) / scale + L.cam.x, wy = (ev.clientY - r.top) / scale;
    const a = L.acts.find((q) => !q.solved && Math.abs(wx - q.x) < 42 && wy > q.y - 84 && wy < q.y + 6); if (!a) return;
    const t = a.d.a.type;
    if (t === 'switch' || t === 'dswitch') return trigger(a, kind);
    if (kind === 'click') { if (Math.abs(L.p.x - a.x) < 170) trigger(a, 'click'); else toast('Walk closer to the computer! ➡️'); }
  }
  const onClick = (e) => { root.focus(); canvasHit(e, 'click'); }, onDbl = (e) => canvasHit(e, 'dbl');
  root.addEventListener('keydown', onKeyDown); root.addEventListener('keyup', onKeyUp); root.addEventListener('blur', onBlur);
  canvas.addEventListener('click', onClick); canvas.addEventListener('dblclick', onDbl);
  root.addEventListener('pointerdown', () => { root.focus(); });
  let ro = null; if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(() => resize()); ro.observe(container); }

  function loop(now) {
    if (!alive) return; raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; time += dt; titleCam += dt * 70; fade = Math.max(0, fade - dt * 2.2);
    if (scene === 'play' && L && !modalEl) { acc += dt; while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; } } else acc = 0;
    if (L && modalEl) L.parts = L.parts.filter((q) => { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 400 * dt; return q.life > 0; });
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) toastEl.style.opacity = 0; }
    render();
  }

  resize(); showTitle(); raf = requestAnimationFrame(loop);

  /* ============================ 7. LIFECYCLE ============================== */
  return {
    onOpen() { resize(); root.focus(); },
    onResize() { resize(); },
    destroy() {
      alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect(); timers.forEach(clearTimeout); timers.clear();
      root.removeEventListener('keydown', onKeyDown); root.removeEventListener('keyup', onKeyUp); root.removeEventListener('blur', onBlur);
      canvas.removeEventListener('click', onClick); canvas.removeEventListener('dblclick', onDbl);
      if (L) saveRun(); else Store.save(save); audio.close(); try { speechSynthesis.cancel(); } catch (e) { /* */ } container.innerHTML = '';
    },
  };
}

if (typeof LCL !== 'undefined' && LCL && typeof LCL.registerApp === 'function') {
  LCL.registerApp({
    id: 'internet-quest', title: 'Internet Quest', icon: 'internet-quest', w: 1000, h: 650, minW: 760, minH: 500,
    mount(container) { const g = createGame(container); return { onOpen: g.onOpen, onResize: g.onResize, destroy: g.destroy }; },
  });
} else if (typeof console !== 'undefined') console.error('Internet Quest: LCL.registerApp not found – load this file inside Tiny Desktop.');
})();
