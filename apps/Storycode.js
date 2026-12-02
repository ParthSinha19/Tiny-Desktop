/* =========================================================================
   STORYCODE — Phase 1: Welcome Village
   A Canvas-based 2D adventure game for the Little Computer Lab (LCL) host.
   Single-file app. No external assets or frameworks. Follows LCL.registerApp
   conventions (same pattern as wondersearch.js / robot.js / crystal.js).
   ========================================================================= */

(function () {
  'use strict';

  const SAVE_KEY = 'storycode_save_v1';
  const TILE = 48;
  const MAP_W = 20, MAP_H = 14; // tiles
  const WORLD_W = MAP_W * TILE, WORLD_H = MAP_H * TILE;

  // ---------------------------------------------------------------------
  // StoryManager — data-driven story state, decisions, progression flags
  // ---------------------------------------------------------------------
  class StoryManager {
    constructor() {
      this.state = this.defaultState();
    }
    defaultState() {
      return {
        areasUnlocked: ['welcome_village'],
        storyDecisions: {},          // { decisionId: choiceId }
        challengesCompleted: {},     // { challengeId: true }
        fragmentsCollected: 0,
        discoveries: [],             // objectIds inspected
        creativeResponses: {},       // { promptId: text }
        typingStatistics: { wordsTyped: 0, correctChars: 0, totalChars: 0, challengesDone: 0 },
        flags: {}                    // generic booleans (metPip, stationActivated, bridgeOpen...)
      };
    }
    setFlag(k, v = true) { this.state.flags[k] = v; }
    hasFlag(k) { return !!this.state.flags[k]; }
    completeChallenge(id) { this.state.challengesCompleted[id] = true; }
    isChallengeComplete(id) { return !!this.state.challengesCompleted[id]; }
    recordDecision(decisionId, choiceId) { this.state.storyDecisions[decisionId] = choiceId; }
    recordDiscovery(id) { if (!this.state.discoveries.includes(id)) this.state.discoveries.push(id); }
    recordCreative(promptId, text) { this.state.creativeResponses[promptId] = text; }
    addFragment() { this.state.fragmentsCollected++; }
    typingStat(correct, total) {
      const t = this.state.typingStatistics;
      t.correctChars += correct; t.totalChars += total; t.wordsTyped++;
    }
  }

  // ---------------------------------------------------------------------
  // SaveManager / ProgressManager
  // ---------------------------------------------------------------------
  class SaveManager {
    save(story) {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, state: story.state, ts: Date.now() }));
        return true;
      } catch (e) { console.warn('StoryCode save failed', e); return false; }
    }
    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.state) return null;
        return parsed.state;
      } catch (e) { console.warn('StoryCode load failed, ignoring corrupt save', e); return null; }
    }
    reset() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
  }

  // ---------------------------------------------------------------------
  // World data — Welcome Village map (grid of simple tile types + objects)
  // 0 grass, 1 path, 2 water, 3 wall/building block (solid)
  // ---------------------------------------------------------------------
  function buildVillageMap() {
    const grid = [];
    for (let y = 0; y < MAP_H; y++) {
      const row = [];
      for (let x = 0; x < MAP_W; x++) {
        let t = 0;
        if (y === 6 || y === 7) t = 1; // main horizontal path
        if (x >= 8 && x <= 9) t = 1;   // vertical path branch
        if (x === 0 || x === MAP_W - 1 || y === 0 || y === MAP_H - 1) t = 3; // boundary walls
        row.push(t);
      }
      grid.push(row);
    }
    // residential building block
    for (let y = 2; y <= 4; y++) for (let x = 3; x <= 5; x++) grid[y][x] = 3;
    // power station block
    for (let y = 9; y <= 11; y++) for (let x = 14; x <= 16; x++) grid[y][x] = 3;
    // small pond
    grid[3][16] = 2; grid[3][17] = 2; grid[4][16] = 2; grid[4][17] = 2;
    return grid;
  }

  // Interactive objects placed in world coordinates (pixel centers)
  function buildObjects() {
    return [
      { id: 'pip', type: 'npc', x: 7 * TILE, y: 7 * TILE, w: 32, h: 32, name: 'Pip', color: '#5EC9E8' },
      { id: 'house', type: 'decor', x: 4 * TILE, y: 3 * TILE, w: 0, h: 0, label: 'Village House' },
      { id: 'gate', type: 'gate', x: 9.5 * TILE, y: 6.5 * TILE, w: 28, h: 28, name: 'Locked Bridge Gate', locked: true },
      { id: 'station', type: 'terminal', x: 15 * TILE, y: 10 * TILE, w: 36, h: 36, name: 'Power Station' },
      { id: 'tree1', type: 'decor', x: 2 * TILE, y: 9 * TILE, w: 0, h: 0 },
      { id: 'tree2', type: 'decor', x: 12 * TILE, y: 3 * TILE, w: 0, h: 0 },
      { id: 'tree3', type: 'decor', x: 17 * TILE, y: 6 * TILE, w: 0, h: 0 },
      { id: 'exit', type: 'exit', x: 18.5 * TILE, y: 7 * TILE, w: 28, h: 28, name: 'Path to Pattern Forest' }
    ];
  }

  // ---------------------------------------------------------------------
  // Dialogue data — data-driven, keyed by id
  // ---------------------------------------------------------------------
  const DIALOGUE = {
    pip_intro: {
      speaker: 'Pip', color: '#5EC9E8',
      lines: [
        "Hello, Explorer! Welcome to Codehaven.",
        "Our world is powered by something called the Story Core.",
        "But something has gone wrong! The power station over there has stopped working.",
        "Could you help me investigate? Press SPACE near things to interact!"
      ]
    },
    pip_hint_station: {
      speaker: 'Pip', color: '#5EC9E8',
      lines: ["The power station is east of here, past the path. Go take a look!"]
    },
    station_broken: {
      speaker: 'Power Station', color: '#E8A33D',
      lines: ["SYS.ERR — instructions scrambled.", "Type the activation word to begin a manual restart."]
    },
    station_fixed: {
      speaker: 'Pip', color: '#5EC9E8',
      lines: ["You did it! The lights are coming back on!", "Look — the bridge gate just unlocked, and I think I found a Story Core fragment!"]
    },
    decision_prompt: {
      speaker: 'Pip', color: '#5EC9E8',
      lines: ["The station found an old message from the village. What should we do next?"]
    },
    creative_prompt: {
      speaker: 'Pip', color: '#5EC9E8',
      lines: ["One more thing before we go — what would you like to see in the restored village?"]
    },
    gate_locked: {
      speaker: 'Gate', color: '#999',
      lines: ["This gate is locked. Maybe fixing the power station will help."]
    },
    exit_hook: {
      speaker: 'Pip', color: '#5EC9E8',
      lines: ["Codehaven is beginning to wake up again.", "But something strange is happening deep inside the Pattern Forest..."]
    }
  };

  // ---------------------------------------------------------------------
  // Typing challenge data
  // ---------------------------------------------------------------------
  const TYPING_CHALLENGES = {
    word: { kind: 'word', prompt: 'Type the word:', target: 'ROBOT' },
    sentence: { kind: 'sentence', prompt: 'Type this sentence:', target: 'The robot found a key.' }
  };

  // ---------------------------------------------------------------------
  // Computing challenge data — directional sequencing
  // ---------------------------------------------------------------------
  const SEQUENCING = {
    id: 'seq_station',
    prompt: 'Put the steps in order to guide Pip to the power source:',
    correctOrder: ['Walk forward', 'Turn right', 'Walk forward', 'Press the button'],
    scrambled: ['Press the button', 'Walk forward', 'Turn right', 'Walk forward']
  };

  const MULTI_CHOICE = {
    id: 'mc_bridge',
    prompt: 'Pip needs to cross a bridge. What should Pip check first?',
    options: ['If the bridge is safe to stand on', 'What colour the bridge is', 'How many clouds are in the sky'],
    correctIndex: 0
  };

  // ---------------------------------------------------------------------
  // UIManager — DOM overlay creation (dialogue, typing, challenges, HUD)
  // ---------------------------------------------------------------------
  class UIManager {
    constructor(root, game) {
      this.root = root;
      this.game = game;
      this.overlay = document.createElement('div');
      this.overlay.className = 'sc-overlay';
      this.root.appendChild(this.overlay);
      this.hud = document.createElement('div');
      this.hud.className = 'sc-hud';
      this.root.appendChild(this.hud);
      this.injectStyles();
    }

    injectStyles() {
      const style = document.createElement('style');
      style.textContent = `
        .sc-root { position:relative; width:100%; height:100%; overflow:hidden; font-family: 'Segoe UI', Arial, sans-serif; background:#1b2430; }
        .sc-canvas { display:block; image-rendering: pixelated; }
        .sc-hud { position:absolute; top:0; left:0; right:0; display:flex; justify-content:space-between; padding:10px 14px; pointer-events:none; color:#fff; text-shadow:0 1px 3px rgba(0,0,0,.6); font-size:14px; }
        .sc-hud .sc-pill { background:rgba(20,26,36,.55); border-radius:10px; padding:6px 12px; }
        .sc-overlay { position:absolute; inset:0; display:none; align-items:flex-end; justify-content:center; pointer-events:none; }
        .sc-overlay.active { display:flex; pointer-events:all; }
        .sc-panel { width:92%; max-width:640px; margin-bottom:22px; background:#fdfcf8; border:3px solid #2b2f38; border-radius:16px; box-shadow:0 8px 24px rgba(0,0,0,.4); padding:16px 20px; }
        .sc-panel h3 { margin:0 0 6px; font-size:15px; color:#2b6cb0; }
        .sc-panel p { margin:0 0 12px; font-size:16px; color:#23282f; line-height:1.4; }
        .sc-row { display:flex; gap:10px; flex-wrap:wrap; justify-content:flex-end; }
        .sc-btn { background:#2b6cb0; color:#fff; border:none; border-radius:10px; padding:9px 18px; font-size:14px; cursor:pointer; }
        .sc-btn.secondary { background:#e2e8f0; color:#23282f; }
        .sc-btn:hover { filter:brightness(1.08); }
        .sc-input { width:100%; box-sizing:border-box; font-size:18px; padding:10px 12px; border-radius:10px; border:2px solid #cbd5e0; margin-bottom:10px; letter-spacing:1px; }
        .sc-input.ok { border-color:#38a169; }
        .sc-input.bad { border-color:#e53e3e; }
        .sc-chip-list { display:flex; flex-direction:column; gap:6px; margin-bottom:12px; }
        .sc-chip { background:#edf2f7; border:2px solid #cbd5e0; border-radius:8px; padding:8px 10px; cursor:grab; font-size:14px; user-select:none; }
        .sc-chip.locked-correct { border-color:#38a169; background:#f0fff4; }
        .sc-prompt { position:absolute; background:rgba(20,26,36,.85); color:#fff; padding:4px 10px; border-radius:8px; font-size:12px; transform:translate(-50%,-140%); pointer-events:none; white-space:nowrap; }
      `;
      document.head.appendChild(style);
    }

    updateHUD(story, objective) {
      this.hud.innerHTML = `
        <div class="sc-pill">📍 Welcome Village — ${objective}</div>
        <div class="sc-pill">🔷 Fragments: ${story.state.fragmentsCollected}</div>
      `;
    }

    clear() { this.overlay.innerHTML = ''; this.overlay.classList.remove('active'); }

    showPrompt(text, screenX, screenY) {
      this.removePrompt();
      const p = document.createElement('div');
      p.className = 'sc-prompt';
      p.textContent = text;
      p.style.left = screenX + 'px';
      p.style.top = screenY + 'px';
      p.id = 'sc-interact-prompt';
      this.root.appendChild(p);
    }
    removePrompt() { const p = document.getElementById('sc-interact-prompt'); if (p) p.remove(); }

    // Dialogue: sequential lines with Continue
    showDialogue(convo, onDone) {
      this.game.inputLocked = true;
      let i = 0;
      const render = () => {
        this.overlay.classList.add('active');
        this.overlay.innerHTML = `
          <div class="sc-panel">
            <h3 style="color:${convo.color}">${convo.speaker}</h3>
            <p>${convo.lines[i]}</p>
            <div class="sc-row"><button class="sc-btn" id="sc-next">${i < convo.lines.length - 1 ? 'Continue' : 'Close'}</button></div>
          </div>`;
        document.getElementById('sc-next').onclick = () => {
          i++;
          if (i >= convo.lines.length) { this.clear(); this.game.inputLocked = false; if (onDone) onDone(); }
          else render();
        };
      };
      render();
    }

    // Typing challenge
    showTyping(challenge, onComplete) {
      this.game.inputLocked = true;
      this.overlay.classList.add('active');
      const label = challenge.kind === 'word' ? 'Type the word' : 'Type this sentence';
      this.overlay.innerHTML = `
        <div class="sc-panel">
          <h3>${label}</h3>
          <p style="font-weight:600; font-size:18px;">${challenge.target}</p>
          <input class="sc-input" id="sc-type-input" autocomplete="off" placeholder="Start typing..." />
          <div class="sc-row">
            <button class="sc-btn secondary" id="sc-type-retry">Clear</button>
            <button class="sc-btn" id="sc-type-check">Check</button>
          </div>
        </div>`;
      const input = document.getElementById('sc-type-input');
      input.focus();
      const check = () => {
        const val = input.value.trim();
        const target = challenge.target;
        const correct = val.toLowerCase() === target.toLowerCase();
        let correctChars = 0;
        for (let i = 0; i < Math.min(val.length, target.length); i++) if (val[i].toLowerCase() === target[i].toLowerCase()) correctChars++;
        input.classList.remove('ok', 'bad');
        input.classList.add(correct ? 'ok' : 'bad');
        this.game.story.typingStat(correctChars, target.length);
        if (correct) {
          setTimeout(() => { this.clear(); this.game.inputLocked = false; onComplete(); }, 450);
        }
      };
      document.getElementById('sc-type-check').onclick = check;
      document.getElementById('sc-type-retry').onclick = () => { input.value = ''; input.classList.remove('ok', 'bad'); input.focus(); };
      input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') check(); });
    }

    // Guided creative writing
    showCreative(promptId, promptText, onComplete) {
      this.game.inputLocked = true;
      this.overlay.classList.add('active');
      this.overlay.innerHTML = `
        <div class="sc-panel">
          <h3>Pip's Journal</h3>
          <p>${promptText}</p>
          <input class="sc-input" id="sc-creative-input" autocomplete="off" placeholder="Write your idea..." />
          <div class="sc-row"><button class="sc-btn" id="sc-creative-save">Save</button></div>
        </div>`;
      const input = document.getElementById('sc-creative-input');
      input.focus();
      input.addEventListener('keydown', (e) => e.stopPropagation());
      document.getElementById('sc-creative-save').onclick = () => {
        this.game.story.recordCreative(promptId, input.value.trim() || '(no answer)');
        this.clear(); this.game.inputLocked = false; onComplete();
      };
    }

    // Multiple choice
    showMultiChoice(data, onComplete) {
      this.game.inputLocked = true;
      this.overlay.classList.add('active');
      const render = (feedback) => {
        this.overlay.innerHTML = `
          <div class="sc-panel">
            <h3>Think it through</h3>
            <p>${data.prompt}</p>
            <div class="sc-chip-list">${data.options.map((o, i) => `<button class="sc-btn secondary" data-i="${i}" style="text-align:left">${o}</button>`).join('')}</div>
            ${feedback ? `<p style="color:${feedback.ok ? '#38a169' : '#e53e3e'}">${feedback.text}</p>` : ''}
          </div>`;
        [...this.overlay.querySelectorAll('[data-i]')].forEach(btn => {
          btn.onclick = () => {
            const i = +btn.dataset.i;
            if (i === data.correctIndex) {
              this.game.story.completeChallenge(data.id);
              setTimeout(() => { this.clear(); this.game.inputLocked = false; onComplete(); }, 500);
              render({ ok: true, text: 'Correct! Great thinking.' });
            } else {
              render({ ok: false, text: "Not quite — try again!" });
            }
          };
        });
      };
      render(null);
    }

    // Directional sequencing (click-to-order, simplified from drag for reliability)
    showSequencing(data, onComplete) {
      this.game.inputLocked = true;
      this.overlay.classList.add('active');
      let chosen = [];
      let pool = [...data.scrambled];
      const render = (msg) => {
        this.overlay.innerHTML = `
          <div class="sc-panel">
            <h3>Sequencing challenge</h3>
            <p>${data.prompt}</p>
            <div><strong>Your order:</strong></div>
            <div class="sc-chip-list" id="sc-chosen">${chosen.map(c => `<div class="sc-chip locked-correct">${c}</div>`).join('') || '<div style="color:#999;font-size:13px">Tap steps below in order</div>'}</div>
            <div class="sc-chip-list" id="sc-pool">${pool.map(c => `<button class="sc-chip" data-c="${c}" style="text-align:left">${c}</button>`).join('')}</div>
            ${msg ? `<p style="color:${msg.ok ? '#38a169' : '#e53e3e'}">${msg.text}</p>` : ''}
            <div class="sc-row"><button class="sc-btn secondary" id="sc-seq-reset">Reset</button></div>
          </div>`;
        [...this.overlay.querySelectorAll('[data-c]')].forEach(btn => {
          btn.onclick = () => {
            const c = btn.dataset.c;
            chosen.push(c);
            pool = pool.filter(p => p !== c);
            if (chosen.length === data.correctOrder.length) {
              const ok = chosen.every((v, i) => v === data.correctOrder[i]);
              if (ok) {
                this.game.story.completeChallenge(data.id);
                render({ ok: true, text: 'Perfect sequence! Activating...' });
                setTimeout(() => { this.clear(); this.game.inputLocked = false; onComplete(); }, 700);
              } else {
                render({ ok: false, text: "That order isn't quite right — try again!" });
                setTimeout(() => { chosen = []; pool = [...data.scrambled]; render(null); }, 900);
              }
            } else render(null);
          };
        });
        document.getElementById('sc-seq-reset').onclick = () => { chosen = []; pool = [...data.scrambled]; render(null); };
      };
      render(null);
    }

    // Decision screen
    showDecision(onComplete) {
      this.showDialogue(DIALOGUE.decision_prompt, () => {
        this.game.inputLocked = true;
        this.overlay.classList.add('active');
        this.overlay.innerHTML = `
          <div class="sc-panel">
            <h3>Make a choice</h3>
            <div class="sc-row" style="justify-content:stretch; flex-direction:column;">
              <button class="sc-btn" id="sc-choice-bridge">Help the inventor repair the village bridge</button>
              <button class="sc-btn secondary" id="sc-choice-homes">Help the villagers restore their homes</button>
            </div>
          </div>`;
        const pick = (choiceId) => { this.game.story.recordDecision('village_help', choiceId); this.clear(); this.game.inputLocked = false; onComplete(); };
        document.getElementById('sc-choice-bridge').onclick = () => pick('bridge');
        document.getElementById('sc-choice-homes').onclick = () => pick('homes');
      });
    }

    showCompletion(story, onRestart) {
      this.game.inputLocked = true;
      this.overlay.classList.add('active');
      const t = story.state.typingStatistics;
      const acc = t.totalChars ? Math.round((t.correctChars / t.totalChars) * 100) : 100;
      this.overlay.innerHTML = `
        <div class="sc-panel">
          <h3>Phase 1 Complete!</h3>
          <p>🔷 Story Core fragments: ${story.state.fragmentsCollected}</p>
          <p>✅ Challenges completed: ${Object.keys(story.state.challengesCompleted).length}</p>
          <p>⌨️ Typing accuracy: ${acc}% across ${t.wordsTyped} attempt(s)</p>
          <p>🧭 Decision made: ${story.state.storyDecisions.village_help === 'bridge' ? 'Repair the bridge' : story.state.storyDecisions.village_help === 'homes' ? 'Restore the homes' : 'Not yet decided'}</p>
          <p>✍️ Your idea: "${story.state.creativeResponses.village_wish || ''}"</p>
          <p style="font-style:italic; color:#555">Codehaven is beginning to wake up again. But something strange is happening deep inside the Pattern Forest...</p>
          <div class="sc-row"><button class="sc-btn" id="sc-restart">Continue exploring</button></div>
        </div>`;
      document.getElementById('sc-restart').onclick = () => { this.clear(); this.game.inputLocked = false; if (onRestart) onRestart(); };
    }
  }

  // ---------------------------------------------------------------------
  // WorldManager / CollisionSystem / rendering of Canvas primitives
  // ---------------------------------------------------------------------
  class WorldManager {
    constructor() { this.grid = buildVillageMap(); this.objects = buildObjects(); }
    tileAt(px, py) {
      const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
      if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return 3;
      return this.grid[ty][tx];
    }
    isSolidPixel(px, py) { return this.tileAt(px, py) === 3; }
    getObject(id) { return this.objects.find(o => o.id === id); }
  }

  // ---------------------------------------------------------------------
  // PlayerController + CollisionSystem (integrated via WorldManager)
  // ---------------------------------------------------------------------
  class Player {
    constructor() {
      this.x = 6 * TILE; this.y = 7 * TILE;
      this.w = 26; this.h = 30;
      this.speed = 150; // px/sec
      this.dir = 'down';
      this.moving = false;
      this.animT = 0;
    }
    tryMove(dx, dy, world, dt) {
      const step = this.speed * dt;
      let nx = this.x + dx * step, ny = this.y + dy * step;
      // collide on corners (simplified box collision against 4 edge points)
      const check = (x, y) => {
        return world.isSolidPixel(x - this.w / 2, y - this.h / 2) ||
               world.isSolidPixel(x + this.w / 2, y - this.h / 2) ||
               world.isSolidPixel(x - this.w / 2, y + this.h / 2) ||
               world.isSolidPixel(x + this.w / 2, y + this.h / 2);
      };
      if (!check(nx, this.y)) this.x = nx;
      if (!check(this.x, ny)) this.y = ny;
      this.x = Math.max(this.w / 2 + TILE * 0.1, Math.min(WORLD_W - this.w / 2 - TILE * 0.1, this.x));
      this.y = Math.max(this.h / 2 + TILE * 0.1, Math.min(WORLD_H - this.h / 2 - TILE * 0.1, this.y));
    }
  }

  // ---------------------------------------------------------------------
  // GameEngine — main loop, input, camera, orchestration
  // ---------------------------------------------------------------------
  class GameEngine {
    constructor(root) {
      this.root = root;
      this.root.classList.add('sc-root');
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'sc-canvas';
      this.ctx = this.canvas.getContext('2d');
      this.root.appendChild(this.canvas);

      this.world = new WorldManager();
      this.player = new Player();
      this.story = new StoryManager();
      this.saveMgr = new SaveManager();
      this.ui = new UIManager(root, this);

      this.keys = {};
      this.inputLocked = false;
      this.running = true;
      this.lastTs = 0;
      this.nearObject = null;
      this.objective = 'Explore the village';

      this._onKeyDown = (e) => this.handleKeyDown(e);
      this._onKeyUp = (e) => { this.keys[e.key.toLowerCase()] = false; };
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      this._onResize = () => this.resize();
      window.addEventListener('resize', this._onResize);
      this.resize();

      this.loadOrInit();
      this._raf = requestAnimationFrame((ts) => this.loop(ts));
    }

    loadOrInit() {
      const saved = this.saveMgr.load();
      if (saved) {
        this.story.state = Object.assign(this.story.defaultState(), saved);
        this.objective = this.story.hasFlag('stationActivated') ? 'Head to the Pattern Forest path' : 'Fix the power station';
      } else {
        setTimeout(() => this.triggerPipIntro(), 300);
      }
    }

    resize() {
      const w = this.root.clientWidth || 800, h = this.root.clientHeight || 560;
      this.canvas.width = w; this.canvas.height = h;
    }

    handleKeyDown(e) {
      const k = e.key.toLowerCase();
      this.keys[k] = true;
      if (this.inputLocked) return;
      if (k === ' ') { e.preventDefault(); this.tryInteract(); }
      if (k === 'escape') this.ui.clear();
    }

    triggerPipIntro() {
      this.story.setFlag('metPip');
      this.ui.showDialogue(DIALOGUE.pip_intro, () => {});
    }

    tryInteract() {
      if (!this.nearObject) return;
      const obj = this.nearObject;
      this.story.recordDiscovery(obj.id);
      if (obj.id === 'pip') {
        if (!this.story.hasFlag('stationActivated')) this.ui.showDialogue(DIALOGUE.pip_hint_station, () => {});
        else this.ui.showDialogue(DIALOGUE.pip_intro, () => {});
      } else if (obj.id === 'gate') {
        if (this.story.hasFlag('bridgeOpen')) return;
        this.ui.showDialogue(DIALOGUE.gate_locked, () => {});
      } else if (obj.id === 'station') {
        this.handleStation();
      } else if (obj.id === 'exit') {
        if (!this.story.hasFlag('stationActivated')) { this.ui.showDialogue(DIALOGUE.pip_hint_station, () => {}); return; }
        this.ui.showDialogue(DIALOGUE.exit_hook, () => this.finishPhase1());
      }
      this.saveMgr.save(this.story);
    }

    handleStation() {
      if (this.story.hasFlag('stationActivated')) {
        this.ui.showDialogue(DIALOGUE.station_fixed, () => {});
        return;
      }
      if (!this.story.isChallengeComplete('typing_word')) {
        this.ui.showDialogue(DIALOGUE.station_broken, () => {
          this.ui.showTyping(TYPING_CHALLENGES.word, () => {
            this.story.completeChallenge('typing_word');
            this.saveMgr.save(this.story);
            this.ui.showTyping(TYPING_CHALLENGES.sentence, () => {
              this.story.completeChallenge('typing_sentence');
              this.saveMgr.save(this.story);
              this.runSequencing();
            });
          });
        });
        return;
      }
      if (!this.story.isChallengeComplete('typing_sentence')) {
        this.ui.showTyping(TYPING_CHALLENGES.sentence, () => {
          this.story.completeChallenge('typing_sentence');
          this.saveMgr.save(this.story);
          this.runSequencing();
        });
        return;
      }
      if (!this.story.isChallengeComplete(SEQUENCING.id)) { this.runSequencing(); return; }
      if (!this.story.isChallengeComplete(MULTI_CHOICE.id)) { this.runMultiChoice(); return; }
      this.activateStation();
    }

    runSequencing() {
      this.ui.showSequencing(SEQUENCING, () => this.runMultiChoice());
    }
    runMultiChoice() {
      this.ui.showMultiChoice(MULTI_CHOICE, () => this.activateStation());
    }

    activateStation() {
      this.story.setFlag('stationActivated');
      this.story.setFlag('bridgeOpen');
      this.story.addFragment();
      this.objective = 'Head to the Pattern Forest path';
      this.saveMgr.save(this.story);
      this.ui.showDialogue(DIALOGUE.station_fixed, () => {
        this.ui.showDecision(() => {
          this.ui.showCreative('village_wish', DIALOGUE.creative_prompt.lines[0], () => {
            this.saveMgr.save(this.story);
          });
        });
      });
    }

    finishPhase1() {
      this.story.setFlag('phase1Complete');
      this.saveMgr.save(this.story);
      this.ui.showCompletion(this.story, () => {});
    }

    // ---- main loop ----
    loop(ts) {
      if (!this.running) return;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000 || 0);
      this.lastTs = ts;
      this.update(dt);
      this.render();
      this._raf = requestAnimationFrame((t) => this.loop(t));
    }

    update(dt) {
      if (!this.inputLocked) {
        let dx = 0, dy = 0;
        if (this.keys['w'] || this.keys['arrowup']) { dy -= 1; this.player.dir = 'up'; }
        if (this.keys['s'] || this.keys['arrowdown']) { dy += 1; this.player.dir = 'down'; }
        if (this.keys['a'] || this.keys['arrowleft']) { dx -= 1; this.player.dir = 'left'; }
        if (this.keys['d'] || this.keys['arrowright']) { dx += 1; this.player.dir = 'right'; }
        const moving = dx !== 0 || dy !== 0;
        if (moving) {
          const len = Math.hypot(dx, dy) || 1;
          this.player.tryMove(dx / len, dy / len, this.world, dt);
          this.player.animT += dt;
        }
        this.player.moving = moving;
      }
      // find nearest interactive object in range
      let best = null, bestD = 70;
      for (const obj of this.world.objects) {
        if (obj.type === 'decor') continue;
        const d = Math.hypot(this.player.x - obj.x, this.player.y - obj.y);
        if (d < bestD) { bestD = d; best = obj; }
      }
      this.nearObject = best;
      this.ui.updateHUD(this.story, this.objective);
    }

    camera() {
      const w = this.canvas.width, h = this.canvas.height;
      let cx = this.player.x - w / 2, cy = this.player.y - h / 2;
      cx = Math.max(0, Math.min(WORLD_W - w, cx));
      cy = Math.max(0, Math.min(WORLD_H - h, cy));
      return { x: cx, y: cy };
    }

    render() {
      const ctx = this.ctx, cam = this.camera();
      ctx.fillStyle = '#1b2430';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.save();
      ctx.translate(-cam.x, -cam.y);

      // tiles
      const grid = this.world.grid;
      for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
          const t = grid[y][x];
          const px = x * TILE, py = y * TILE;
          if (t === 0) { ctx.fillStyle = (x + y) % 2 === 0 ? '#7cbf6c' : '#74ba63'; }
          else if (t === 1) { ctx.fillStyle = '#d8c79a'; }
          else if (t === 2) { ctx.fillStyle = '#4a90c4'; }
          else { ctx.fillStyle = '#5b6472'; }
          ctx.fillRect(px, py, TILE, TILE);
          if (t === 3) { ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.strokeRect(px, py, TILE, TILE); }
        }
      }

      // objects
      for (const obj of this.world.objects) this.drawObject(ctx, obj);

      // player
      this.drawPlayer(ctx);

      ctx.restore();

      // interaction prompt (screen-space)
      if (this.nearObject && !this.inputLocked) {
        const sx = this.nearObject.x - cam.x, sy = this.nearObject.y - cam.y;
        this.ui.showPrompt('SPACE — INTERACT', sx, sy);
      } else {
        this.ui.removePrompt();
      }
    }

    drawObject(ctx, obj) {
      if (obj.id === 'house') {
        ctx.fillStyle = '#c87f4a'; ctx.fillRect(obj.x - 72, obj.y - 48, 144, 96);
        ctx.fillStyle = '#8a4f2a';
        ctx.beginPath(); ctx.moveTo(obj.x - 84, obj.y - 48); ctx.lineTo(obj.x, obj.y - 96); ctx.lineTo(obj.x + 84, obj.y - 48); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5b3418'; ctx.fillRect(obj.x - 14, obj.y, 28, 48);
        return;
      }
      if (obj.type === 'decor') { // trees
        ctx.fillStyle = '#5b3a1f'; ctx.fillRect(obj.x - 5, obj.y, 10, 22);
        ctx.fillStyle = '#3f8f4a'; ctx.beginPath(); ctx.arc(obj.x, obj.y - 10, 26, 0, Math.PI * 2); ctx.fill();
        return;
      }
      if (obj.type === 'npc') { // Pip
        ctx.fillStyle = obj.color; ctx.beginPath(); ctx.roundRect(obj.x - 16, obj.y - 16, 32, 32, 8); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(obj.x - 6, obj.y - 4, 4, 0, Math.PI * 2); ctx.arc(obj.x + 6, obj.y - 4, 4, 0, Math.PI * 2); ctx.fill();
        return;
      }
      if (obj.type === 'gate') {
        const open = this.story.hasFlag('bridgeOpen');
        ctx.fillStyle = open ? '#9adf9a' : '#b04040';
        ctx.fillRect(obj.x - 14, obj.y - 20, 28, 40);
        return;
      }
      if (obj.type === 'terminal') {
        const on = this.story.hasFlag('stationActivated');
        ctx.fillStyle = '#444b56'; ctx.fillRect(obj.x - 20, obj.y - 24, 40, 48);
        ctx.fillStyle = on ? '#6cf07a' : '#e04f4f';
        ctx.fillRect(obj.x - 12, obj.y - 14, 24, 14);
        return;
      }
      if (obj.type === 'exit') {
        ctx.fillStyle = 'rgba(255,255,255,.15)';
        ctx.beginPath(); ctx.arc(obj.x, obj.y, 16, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawPlayer(ctx) {
      const p = this.player;
      const bob = p.moving ? Math.sin(p.animT * 10) * 3 : 0;
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + p.h / 2, p.w / 2, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d6ed8';
      ctx.beginPath(); ctx.roundRect(p.x - p.w / 2, p.y - p.h / 2 + bob, p.w, p.h, 8); ctx.fill();
      ctx.fillStyle = '#ffd8a8';
      ctx.beginPath(); ctx.arc(p.x, p.y - p.h / 2 + bob, 9, 0, Math.PI * 2); ctx.fill();
      // facing indicator
      ctx.fillStyle = '#23282f';
      let fx = p.x, fy = p.y - p.h / 2 + bob;
      if (p.dir === 'up') fy -= 10; else if (p.dir === 'down') fy += 10;
      else if (p.dir === 'left') fx -= 10; else fx += 10;
      ctx.beginPath(); ctx.arc(fx, fy, 2.5, 0, Math.PI * 2); ctx.fill();
    }

    resetProgress() {
      this.saveMgr.reset();
      this.story = new StoryManager();
      this.objective = 'Explore the village';
      setTimeout(() => this.triggerPipIntro(), 200);
    }

    destroy() {
      this.running = false;
      cancelAnimationFrame(this._raf);
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('resize', this._onResize);
      this.ui.removePrompt();
      if (this.root) this.root.innerHTML = '';
    }
  }

  // ---------------------------------------------------------------------
  // LCL host integration — follows the convention used by other LCL apps
  // ---------------------------------------------------------------------
  function launchStoryCode(container) {
    const game = new GameEngine(container);
    return {
      close() { game.destroy(); }
    };
  }

  if (typeof window !== 'undefined' && window.LCL && typeof window.LCL.registerApp === 'function') {
    window.LCL.registerApp({
      id: 'storycode',
      name: 'StoryCode',
      icon: '🧭',
      onOpen(container) {
        return launchStoryCode(container);
      }
    });
  } else {
    // Fallback for local testing outside the LCL host: expose a manual launcher.
    window.StoryCode = { launch: launchStoryCode };
    console.warn('StoryCode: window.LCL.registerApp not found — exposed window.StoryCode.launch(container) for manual testing.');
  }
})();