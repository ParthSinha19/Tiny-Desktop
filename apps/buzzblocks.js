/**
 * BuzzBlocks — Stage 1: Visual Development (apps/buzzblocks.js)
 *
 * Complete beginner-friendly visual programming game. The original Agent 1
 * scene, robot rig, editor and rendering pipeline are retained; this version
 * adds the data-driven levels and sequential game interpreter.
 *
 * Sections:
 *  1. Application registration and lifecycle
 *  2. Main application layout
 *  3. Three.js initialisation
 *  4. Scene and camera
 *  5. Bolt character and animations
 *  6. Platform and environment rendering
 *  7. Collectible and destination rendering
 *  8. Block editor interface
 *  9. UI controls and feedback
 * 10. Game logic integration interface
 * 11. Cleanup and disposal
 */
(function () {
'use strict';

/* =====================================================================
 * 1. APPLICATION REGISTRATION AND LIFECYCLE
 * ===================================================================== */
const APP_ID = 'buzzblocks';
const APP_TITLE = 'BuzzBlocks';

/** Registers with Tiny Desktop using the shared LCL app manifest/lifecycle shape. */
function registerWithTinyDesktop() {
  const LCL = typeof window !== 'undefined' ? window.LCL : undefined;
  if (!LCL || typeof LCL.registerApp !== 'function') {
    console.warn('[BuzzBlocks] LCL.registerApp not found; app not registered.');
    return;
  }
  LCL.registerApp({
    id: APP_ID,
    title: APP_TITLE,
    icon: 'buzzblocks',
    w: 980,
    h: 620,
    minW: 640,
    minH: 420,
    help: 'Help Bolt collect the golden stars and find the door by arranging four simple instructions.',
    mount(root, ctx) {
      root.style.cssText += ';position:relative;width:100%;height:100%;overflow:hidden;';
      if (!window.THREE) {
        root.textContent = 'BuzzBlocks needs vendor/three.min.js to load first.';
        return { destroy() {} };
      }
      const api = mountBuzzBlocks(root, {
        onExit: () => { if (ctx && typeof ctx.close === 'function') ctx.close(); },
      });
      return api;
    },
  });
}

/* ---------- constants ---------- */
const BLOCK_TYPES = {
  right: { label: 'Move Right', glyph: '➡️', color: 'blue' },
  left:  { label: 'Move Left',  glyph: '⬅️', color: 'blue' },
  jump:  { label: 'Jump',       glyph: '⤴️', color: 'green' },
  climb: { label: 'Climb',      glyph: '⬆️', color: 'orange' },
};
const MAX_BLOCKS = 12;
const ANIMATIONS = ['idle', 'walk', 'jump', 'climb', 'celebrate', 'confused'];
const LOOPING = ['idle', 'walk', 'climb'];
const DEFAULT_MS = { jump: 650, celebrate: 1900, confused: 1100 };
const BOLT_Z = 0.3;
const FEEDBACK = {
  start: "Let's help Bolt!",
  ready: 'Bolt is ready!',
  great: 'Great job!',
  retry: 'Try changing the order!',
  addBlocks: 'Add some blocks first!',
  tooMany: 'That is plenty of blocks!',
};

/**
 * Level configuration (x right, y up; platform y = TOP surface, star/goal
 * y: star centre / door base, ladder y0..y1 = bottom..top of the climb).
 */
const makePlatformSpan = (fromX, toX, y) => ({
  x: fromX - 0.5,
  y,
  w: toX - fromX + 1,
});
const makeStar = (x, platformY) => ({ x, y: platformY + 0.8 });
const jump = (fromX, fromY, toX, toY) => ({
  from: { x: fromX, y: fromY },
  to: { x: toX, y: toY },
});

/**
 * Data-driven levels. Coordinates are character foot positions on platform
 * tops; star y coordinates are their rendered centre positions. `solutions`
 * are developer-side acceptance fixtures and are never shown in the editor.
 */
const BUZZBLOCKS_LEVELS = [
  {
    id: 1, availableBlocks: ['right'], stage: 1, stageTitle: 'Learn to Move', name: 'Hello Bolt',
    instruction: 'Bolt is ready! Add one Move Right block to reach the door.',
    width: 6, height: 5.6, start: { x: 1, y: 1 },
    platforms: [makePlatformSpan(1, 2, 1)], ladders: [], jumps: [], stars: [],
    goal: { x: 2, y: 1 }, requiredStars: 0,
    successMessage: 'Hello, Bolt! Your first program worked!',
    solutions: [['right']],
  },
  {
    id: 2, availableBlocks: ['right'], stage: 1, stageTitle: 'Learn to Move', name: 'The Missing Star',
    instruction: 'Each block is one step. Collect the star, then find the door.',
    width: 7, height: 5.6, start: { x: 1, y: 1 },
    platforms: [makePlatformSpan(1, 3, 1)], ladders: [], jumps: [],
    stars: [makeStar(2, 1)], goal: { x: 3, y: 1 }, requiredStars: 1,
    successMessage: 'You found the missing star!',
    solutions: [['right', 'right']],
  },
  {
    id: 3, availableBlocks: ['right', 'left'], stage: 1, stageTitle: 'Learn to Move', name: 'Wrong Direction',
    instruction: 'Bolt is facing the wrong way. Swap the block for Move Left.',
    width: 7, height: 5.6, start: { x: 3, y: 1 },
    platforms: [makePlatformSpan(1, 4, 1)], ladders: [], jumps: [], stars: [],
    goal: { x: 2, y: 1 }, requiredStars: 0,
    starterProgram: ['right'],
    successMessage: 'Great debugging! You chose the correct direction.',
    solutions: [['left']],
  },
  {
    id: 4, availableBlocks: ['right', 'left', 'jump'], stage: 2, stageTitle: 'Learn New Movements', name: 'The Little Gap',
    instruction: 'There is a gap in the path. Use Jump to cross it and collect the star.',
    width: 8, height: 5.8, start: { x: 1, y: 1 },
    platforms: [makePlatformSpan(1, 2, 1), makePlatformSpan(4, 5, 1)],
    ladders: [], jumps: [jump(2, 1, 4, 1)],
    stars: [makeStar(4, 1)], goal: { x: 5, y: 1 }, requiredStars: 1,
    successMessage: 'Fantastic jump! Bolt crossed the gap.',
    solutions: [['right', 'jump', 'right']],
  },
  {
    id: 5, availableBlocks: ['right', 'left', 'jump'], stage: 2, stageTitle: 'Learn New Movements', name: 'Reach Higher',
    instruction: 'The next platform is higher. Jump from the edge to reach it.',
    width: 9, height: 7.2, start: { x: 1, y: 1 },
    platforms: [makePlatformSpan(1, 2, 1), makePlatformSpan(4, 6, 3.2)],
    ladders: [], jumps: [jump(2, 1, 4, 3.2)],
    stars: [makeStar(5, 3.2)], goal: { x: 5, y: 3.2 }, requiredStars: 1,
    successMessage: 'Amazing! Bolt reached the higher platform.',
    solutions: [['right', 'jump', 'right']],
  },
  {
    id: 6, availableBlocks: ['right', 'left', 'jump', 'climb'], stage: 2, stageTitle: 'Learn New Movements', name: 'The Ladder',
    instruction: 'Move to the ladder, then use Climb to reach the upper platform.',
    width: 8, height: 7.2, start: { x: 1, y: 1 },
    platforms: [makePlatformSpan(1, 3, 1), makePlatformSpan(3, 5, 3.4)],
    ladders: [{ x: 3, y0: 1, y1: 3.4 }], jumps: [],
    stars: [makeStar(4, 3.4)], goal: { x: 4, y: 3.4 }, requiredStars: 1,
    successMessage: 'Up the ladder! You reached the star and the door.',
    solutions: [['right', 'right', 'climb', 'right']],
  },
  {
    id: 7, availableBlocks: ['right', 'left', 'jump', 'climb'], stage: 3, stageTitle: 'Combine Instructions', name: 'Star Collector',
    instruction: 'Collect both stars. Put enough Move Right blocks in the right order.',
    width: 9, height: 5.8, start: { x: 1, y: 1 },
    platforms: [makePlatformSpan(1, 6, 1)], ladders: [], jumps: [],
    stars: [makeStar(2, 1), makeStar(4, 1)],
    goal: { x: 6, y: 1 }, requiredStars: 2,
    successMessage: 'Two stars collected! Bolt is a brilliant explorer.',
    solutions: [['right', 'right', 'right', 'right', 'right']],
  },
  {
    id: 8, availableBlocks: ['right', 'left', 'jump', 'climb'], stage: 3, stageTitle: 'Combine Instructions', name: "Fix Bolt's Instructions",
    instruction: 'One instruction points the wrong way. Find it and change the sequence.',
    width: 9, height: 5.8, start: { x: 1, y: 1 },
    platforms: [makePlatformSpan(1, 5, 1)], ladders: [], jumps: [],
    stars: [makeStar(3, 1)], goal: { x: 5, y: 1 }, requiredStars: 1,
    starterProgram: ['right', 'left', 'right', 'right'],
    successMessage: 'You fixed the instructions! That is debugging.',
    solutions: [['right', 'right', 'right', 'right']],
  },
  {
    id: 9, availableBlocks: ['right', 'left', 'jump', 'climb'], stage: 3, stageTitle: 'Combine Instructions', name: 'The Tall Tower',
    instruction: 'Jump to the middle platform, then climb the tower to reach the star.',
    width: 11, height: 7.6, start: { x: 1, y: 1 },
    platforms: [makePlatformSpan(1, 2, 1), makePlatformSpan(4, 6, 3.2), makePlatformSpan(6, 8, 5.4)],
    ladders: [{ x: 6, y0: 3.2, y1: 5.4 }],
    jumps: [jump(2, 1, 4, 3.2)],
    stars: [makeStar(7, 5.4)], goal: { x: 7, y: 5.4 }, requiredStars: 1,
    successMessage: 'You climbed the tall tower and found its star!',
    solutions: [['right', 'jump', 'right', 'right', 'climb', 'right']],
  },
  {
    id: 10, availableBlocks: ['right', 'left', 'jump', 'climb'], stage: 4, stageTitle: 'Independent Challenges', name: 'The Golden Star',
    instruction: 'Use all four instructions. Find the golden star at the top of the tower.',
    width: 12, height: 7.8, start: { x: 1, y: 1 },
    platforms: [makePlatformSpan(1, 3, 1), makePlatformSpan(5, 8, 3.2), makePlatformSpan(6, 8, 5.4)],
    ladders: [{ x: 8, y0: 3.2, y1: 5.4 }],
    jumps: [jump(3, 1, 5, 3.2)],
    stars: [makeStar(7, 5.4)], goal: { x: 7, y: 5.4 }, requiredStars: 1,
    successMessage: 'The golden star is yours! You used all four blocks.',
    solutions: [['right', 'right', 'jump', 'right', 'right', 'right', 'climb', 'left']],
  },
  {
    id: 11, availableBlocks: ['right', 'left', 'jump', 'climb'], stage: 4, stageTitle: 'Independent Challenges', name: 'Choose Your Path',
    instruction: 'There are two ways to the door. Plan a route that works for Bolt.',
    width: 11, height: 7.5, start: { x: 1, y: 1 },
    platforms: [makePlatformSpan(1, 7, 1), makePlatformSpan(3, 6, 3.2)],
    ladders: [{ x: 3, y0: 1, y1: 3.2 }],
    jumps: [jump(6, 3.2, 7, 1)],
    stars: [], goal: { x: 7, y: 1 }, requiredStars: 0,
    successMessage: 'You found a path! Both routes can work.',
    solutions: [
      ['right', 'right', 'right', 'right', 'right', 'right'],
      ['right', 'right', 'climb', 'right', 'right', 'right', 'jump'],
    ],
  },
  {
    id: 12, availableBlocks: ['right', 'left', 'jump', 'climb'], stage: 4, stageTitle: 'Independent Challenges', name: 'Bolt Saves the Day',
    instruction: 'The final mission is yours. Collect both stars and guide Bolt home.',
    width: 13, height: 7.8, start: { x: 1, y: 1 },
    platforms: [
      makePlatformSpan(1, 2, 1),
      makePlatformSpan(4, 6, 3.2),
      makePlatformSpan(5, 8, 5.4),
      makePlatformSpan(9, 11, 3.2),
    ],
    ladders: [{ x: 6, y0: 3.2, y1: 5.4 }],
    jumps: [jump(2, 1, 4, 3.2), jump(8, 5.4, 10, 3.2)],
    stars: [makeStar(5, 5.4), makeStar(9, 3.2)],
    goal: { x: 9, y: 3.2 }, requiredStars: 2,
    successMessage: 'You saved the day! Bolt collected every star and found home.',
    solutions: [['right', 'jump', 'right', 'right', 'climb', 'left', 'right', 'right', 'right', 'jump', 'left']],
  },
];

const DEFAULT_LEVEL = BUZZBLOCKS_LEVELS[0];

const GRID_EPSILON = 0.18;
const sameCoordinate = (a, b) => Math.abs(a - b) <= GRID_EPSILON;
function isSupportedPosition(levelConfig, x, y) {
  return levelConfig.platforms.some((p) =>
    sameCoordinate(p.y, y) && x >= p.x + 0.12 && x <= p.x + p.w - 0.12
  );
}
function isWithinLevel(levelConfig, x, y) {
  return x >= 0.5 && x <= levelConfig.width - 0.5 && y >= 0 && y <= levelConfig.height;
}
function collectStarsAt(levelConfig, x, y, collected) {
  const next = collected.slice();
  const newlyCollected = [];
  levelConfig.stars.forEach((star, index) => {
    if (next.includes(index)) return;
    if (Math.abs(star.x - x) <= 0.28 && Math.abs((star.y - 0.8) - y) <= 0.28) {
      next.push(index);
      newlyCollected.push(index);
    }
  });
  return { collected: next, newlyCollected };
}

/** Pure, renderer-independent rule resolver used by the live interpreter and QA. */
function resolveBuzzBlocksInstruction(levelConfig, state, type) {
  const current = { ...state, collectedStars: (state.collectedStars || []).slice() };
  if (!isSupportedPosition(levelConfig, current.x, current.y)) {
    return { ok: false, state: current, message: 'Bolt needs to stand on a platform first.' };
  }

  let x = current.x;
  let y = current.y;
  let facing = current.facing || 1;
  let animation = 'walk';

  if (type === 'right' || type === 'left') {
    const direction = type === 'right' ? 1 : -1;
    x += direction;
    facing = direction;
    if (!isWithinLevel(levelConfig, x, y) || !isSupportedPosition(levelConfig, x, y)) {
      return { ok: false, state: current, message: 'There is no platform in that direction. Try another block.' };
    }
  } else if (type === 'jump') {
    const destination = (levelConfig.jumps || []).find((candidate) =>
      sameCoordinate(candidate.from.x, current.x) &&
      sameCoordinate(candidate.from.y, current.y) &&
      Math.sign(candidate.to.x - candidate.from.x || facing) === facing
    );
    if (!destination) {
      return { ok: false, state: current, message: 'There is no safe jump from here yet. Move Bolt to a jump point.' };
    }
    x = destination.to.x;
    y = destination.to.y;
    animation = 'jump';
    if (!isWithinLevel(levelConfig, x, y) || !isSupportedPosition(levelConfig, x, y)) {
      return { ok: false, state: current, message: 'That jump does not land on a platform. Try another route.' };
    }
    if (x !== current.x) facing = x > current.x ? 1 : -1;
  } else if (type === 'climb') {
    const ladder = (levelConfig.ladders || []).find((candidate) =>
      sameCoordinate(candidate.x, current.x) && sameCoordinate(candidate.y0, current.y)
    );
    if (!ladder) {
      return { ok: false, state: current, message: 'Move Bolt onto the bottom of a ladder before using Climb.' };
    }
    x = ladder.x;
    y = ladder.y1;
    animation = 'climb';
    if (!isSupportedPosition(levelConfig, x, y)) {
      return { ok: false, state: current, message: 'The ladder needs a platform at the top. Try another route.' };
    }
  } else {
    return { ok: false, state: current, message: 'That block is not available. Choose one of Bolt’s four blocks.' };
  }

  const starResult = collectStarsAt(levelConfig, x, y, current.collectedStars);
  const nextState = { x, y, facing, collectedStars: starResult.collected };
  return {
    ok: true,
    state: nextState,
    animation,
    newlyCollected: starResult.newlyCollected,
    atGoal: !!levelConfig.goal && sameCoordinate(x, levelConfig.goal.x) && sameCoordinate(y, levelConfig.goal.y),
  };
}

function simulateBuzzBlocksProgram(levelConfig, sequence) {
  let state = {
    x: levelConfig.start.x,
    y: levelConfig.start.y,
    facing: 1,
    collectedStars: [],
  };
  const steps = [];
  for (let index = 0; index < sequence.length; index += 1) {
    const result = resolveBuzzBlocksInstruction(levelConfig, state, sequence[index]);
    steps.push(result);
    if (!result.ok) return { valid: false, completed: false, state, steps, failedAt: index, message: result.message };
    state = result.state;
  }
  const requiredStars = levelConfig.requiredStars == null ? levelConfig.stars.length : levelConfig.requiredStars;
  const atGoal = !!levelConfig.goal && sameCoordinate(state.x, levelConfig.goal.x) && sameCoordinate(state.y, levelConfig.goal.y);
  const completed = atGoal && state.collectedStars.length >= requiredStars;
  return { valid: true, completed, atGoal, state, steps };
}

function validateBuzzBlocksLevels() {
  return BUZZBLOCKS_LEVELS.map((levelConfig) => {
    const solutionChecks = (levelConfig.solutions || []).map((solution) => ({
      solution,
      ...simulateBuzzBlocksProgram(levelConfig, solution),
    }));
    return {
      id: levelConfig.id,
      name: levelConfig.name,
      hasGoal: !!levelConfig.goal,
      hasSupportedStart: isSupportedPosition(levelConfig, levelConfig.start.x, levelConfig.start.y),
      solutions: solutionChecks,
      passed: isSupportedPosition(levelConfig, levelConfig.start.x, levelConfig.start.y) &&
        solutionChecks.length > 0 && solutionChecks.every((result) => result.valid && result.completed),
    };
  });
}

/* ---------- small helpers ---------- */
const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mat = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...extra });
function mesh(geo, material, pos = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(pos.x || 0, pos.y || 0, pos.z || 0);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
  });
}

/* ---------- styles ---------- */
const STYLE_ID = 'bb-styles';
const CSS = `
.bb-root{position:relative;display:flex;flex-direction:column;width:100%;height:100%;min-height:0;font-family:"Trebuchet MS","Segoe UI",system-ui,sans-serif;color:#1e2150;background:#fff7e0;overflow:hidden;user-select:none;-webkit-user-select:none}
.bb-root,.bb-root *{box-sizing:border-box}
.bb-header{flex:0 0 auto;display:flex;align-items:center;gap:12px;padding:8px 14px;background:#2a2d6b;color:#fff}
.bb-logo{display:flex;align-items:center;gap:8px;font-weight:900;font-size:22px;letter-spacing:.5px}
.bb-logo-badge{width:34px;height:34px;border-radius:10px;background:#ffc933;color:#2a2d6b;display:grid;place-items:center;font-size:20px;box-shadow:0 3px 0 #c9971a}
.bb-pill{padding:5px 14px;border-radius:999px;background:#4a4fb0;font-weight:800;font-size:15px;white-space:nowrap}
.bb-progress{display:flex;gap:4px;align-items:center;margin-left:auto;font-size:24px;line-height:1}
.bb-progress span{color:#5b60b8;transition:color .3s,transform .3s}
.bb-progress span.bb-lit{color:#ffd23f;transform:scale(1.15)}
.bb-home{flex:0 0 auto;width:46px;height:46px;border:none;border-radius:12px;background:#ffc933;font-size:22px;cursor:pointer;box-shadow:0 4px 0 #c9971a}
.bb-home:active{transform:translateY(2px)}
.bb-main{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:58fr 42fr}
.bb-narrow .bb-main{grid-template-columns:1fr;grid-template-rows:55fr 45fr}
.bb-stage{position:relative;min-height:0;min-width:0;background:linear-gradient(#8fe3ff,#ffe9b0);overflow:hidden}
.bb-stage canvas{display:block;width:100%;height:100%}
.bb-feedback{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);max-width:90%;padding:10px 22px;border-radius:18px;background:#fff;color:#2a2d6b;font-weight:900;font-size:clamp(16px,2.4vw,24px);text-align:center;box-shadow:0 4px 0 rgba(42,45,107,.25);pointer-events:none}
.bb-feedback.bb-tone-success{background:#bff5c8;color:#14532d}
.bb-feedback.bb-tone-hint{background:#ffe29a;color:#6b3f00}
.bb-feedback.bb-pop{animation:bb-pop .35s ease-out}
@keyframes bb-pop{0%{transform:translateX(-50%) scale(.85)}60%{transform:translateX(-50%) scale(1.06)}100%{transform:translateX(-50%) scale(1)}}
.bb-nowebgl{position:absolute;inset:0;display:grid;place-items:center;font-weight:900;color:#2a2d6b;text-align:center;padding:20px}
.bb-panel{display:flex;flex-direction:column;gap:10px;padding:12px;min-height:0;min-width:0;background:#fff7e0;border-left:4px solid #2a2d6b}
.bb-narrow .bb-panel{border-left:none;border-top:4px solid #2a2d6b}
.bb-title{margin:0 0 6px;font-weight:900;font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:#6a6fb5}
.bb-toolbox{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.bb-wswrap{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
.bb-block{position:relative;display:flex;align-items:center;gap:10px;min-height:52px;padding:6px 12px;border-radius:14px;color:#fff;font-weight:900;font-size:17px;cursor:grab;touch-action:none;box-shadow:0 4px 0 rgba(0,0,0,.22);transition:transform .15s}
.bb-block:focus-visible,.bb-btn:focus-visible,.bb-home:focus-visible{outline:4px solid #2a2d6b;outline-offset:2px}
.bb-glyph{font-size:22px;width:30px;text-align:center}
.bb-blue{background:#3b82f6}.bb-green{background:#22b45a}.bb-orange{background:#f97316}
.bb-ws{flex:1 1 auto;min-height:0;overflow:auto;padding:12px;border-radius:18px;background:#fff;border:3px dashed #b9bdf0;display:flex;flex-direction:column;touch-action:pan-y}
.bb-ws.bb-over{border-color:#3b82f6;background:#eef5ff}
.bb-ws .bb-block{flex:0 0 auto;margin-bottom:10px}
.bb-ws .bb-block:not(.bb-last)::after{content:"";position:absolute;left:30px;bottom:-10px;width:20px;height:10px;background:inherit;border-radius:0 0 8px 8px}
.bb-startpill{flex:0 0 auto;align-self:flex-start;margin-bottom:10px;padding:4px 14px;border-radius:999px;background:#2a2d6b;color:#fff;font-weight:900;font-size:14px}
.bb-empty{margin:auto;color:#9a9fd6;font-weight:900;font-size:18px;text-align:center;padding:10px}
.bb-dropbar{flex:0 0 auto;height:8px;margin:-4px 0;border-radius:6px;background:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.3);position:relative;z-index:2}
.bb-remove{margin-left:auto;width:34px;height:34px;border:none;border-radius:50%;background:rgba(0,0,0,.25);color:#fff;font-size:18px;font-weight:900;cursor:pointer}
.bb-active{outline:4px solid #ffe14d;transform:scale(1.04);box-shadow:0 0 0 6px rgba(255,225,77,.45),0 4px 0 rgba(0,0,0,.22)}
.bb-ghost{position:absolute;z-index:50;pointer-events:none;opacity:.92;transform:rotate(-2deg) scale(1.05)}
.bb-controls{flex:0 0 auto;display:flex;gap:8px}
.bb-btn{flex:1;min-height:56px;border:none;border-radius:16px;font-family:inherit;font-weight:900;font-size:19px;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,.2)}
.bb-btn:active:not(:disabled){transform:translateY(3px);box-shadow:0 2px 0 rgba(0,0,0,.2)}
.bb-btn:disabled{opacity:.5;cursor:default}
.bb-run{flex:2;background:#ffc933;color:#3b2a00}
.bb-reset{background:#e8eaff;color:#2a2d6b}
.bb-clear{background:#ffe0e0;color:#a31616}
.bb-running .bb-block{cursor:default}
.bb-instruction{flex:0 0 auto;margin:0;padding:9px 11px;border-left:5px solid #ffc933;border-radius:8px;background:#fff;color:#424777;font-size:14px;font-weight:800;line-height:1.35}
.bb-next{position:absolute;z-index:4;top:14px;right:14px;min-height:46px;padding:0 17px;border:0;border-radius:14px;background:#ffc933;color:#3b2a00;font-family:inherit;font-size:16px;font-weight:900;box-shadow:0 4px 0 #c9971a;cursor:pointer}
.bb-next:active{transform:translateY(2px);box-shadow:0 2px 0 #c9971a}
.bb-next:focus-visible{outline:4px solid #2a2d6b;outline-offset:2px}
.bb-next[hidden]{display:none}
.bb-instruction:empty{display:none}
`;
function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = CSS;
  document.head.appendChild(s);
}

/* =====================================================================
 * mountBuzzBlocks — creates one app instance and returns its API
 * ===================================================================== */
function mountBuzzBlocks(container, options = {}) {
  injectStyles();
  let destroyed = false;

  /* ---------- tiny event emitter (section 10 uses this) ---------- */
  const listeners = {};
  const on = (evt, fn) => {
    (listeners[evt] = listeners[evt] || []).push(fn);
    return () => off(evt, fn);
  };
  const off = (evt, fn) => { listeners[evt] = (listeners[evt] || []).filter((f) => f !== fn); };
  const hasListener = (evt) => (listeners[evt] || []).length > 0;
  const emit = (evt, payload) => {
    (listeners[evt] || []).slice().forEach((fn) => {
      try { fn(payload); } catch (e) { console.error('[BuzzBlocks] listener error', evt, e); }
    });
  };

  /* =====================================================================
   * 2. MAIN APPLICATION LAYOUT
   * ===================================================================== */
  const root = document.createElement('div');
  root.className = 'bb-root';
  root.innerHTML = `
    <div class="bb-header">
      <div class="bb-logo"><span class="bb-logo-badge">⚡</span><span>BuzzBlocks</span></div>
      <span class="bb-pill" data-ref="level">Level 1</span>
      <div class="bb-progress" data-ref="progress" aria-label="Stars collected"></div>
      <button class="bb-home" data-ref="home" aria-label="Home" title="Home">🏠</button>
    </div>
    <div class="bb-main">
      <div class="bb-stage" data-ref="stage">
        <div class="bb-feedback" data-ref="feedback" role="status" aria-live="polite"></div>
        <button class="bb-next" data-ref="next" type="button" hidden>Next level →</button>
      </div>
      <div class="bb-panel">
        <p class="bb-instruction" data-ref="instruction"></p>
        <div><h3 class="bb-title">Blocks</h3><div class="bb-toolbox" data-ref="toolbox"></div></div>
        <div class="bb-wswrap"><h3 class="bb-title">Bolt's plan</h3><div class="bb-ws" data-ref="ws"></div></div>
        <div class="bb-controls">
          <button class="bb-btn bb-run" data-ref="run">▶ Run</button>
          <button class="bb-btn bb-reset" data-ref="reset" aria-label="Reset">↺ Reset</button>
          <button class="bb-btn bb-clear" data-ref="clear" aria-label="Clear">🗑 Clear</button>
        </div>
      </div>
    </div>`;
  const ref = (n) => root.querySelector(`[data-ref="${n}"]`);
  const stage = ref('stage');
  const feedbackEl = ref('feedback');
  const instructionEl = ref('instruction');
  const nextBtn = ref('next');
  const toolbox = ref('toolbox');
  const ws = ref('ws');
  const runBtn = ref('run');
  const resetBtn = ref('reset');
  const clearBtn = ref('clear');
  container.appendChild(root);

  /* =====================================================================
   * 3. THREE.JS INITIALISATION
   * ===================================================================== */
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    stage.insertBefore(renderer.domElement, stage.firstChild);
  } catch (err) {
    renderer = null;
    const msg = document.createElement('div');
    msg.className = 'bb-nowebgl';
    msg.textContent = '3D view is not available on this device.';
    stage.insertBefore(msg, stage.firstChild);
    console.warn('[BuzzBlocks] WebGL unavailable', err);
  }

  /* =====================================================================
   * 4. SCENE AND CAMERA  (stable orthographic camera, no scrolling world)
   * ===================================================================== */
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8fd8, 1.3));
  const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
  keyLight.position.set(-5, 12, 12);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  Object.assign(keyLight.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 45 });
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight, keyLight.target);

  let level = null;

  /** Fits the whole level in view and keeps the camera stable. */
  function fitCamera() {
    if (!level) return;
    const w = Math.max(1, stage.clientWidth);
    const h = Math.max(1, stage.clientHeight);
    if (renderer) renderer.setSize(w, h, false);
    const aspect = w / h;
    const vw = level.width + 2.4;
    const vh = level.height + 2.4;
    let halfW; let halfH;
    if (vw / vh > aspect) { halfW = vw / 2; halfH = halfW / aspect; } else { halfH = vh / 2; halfW = halfH * aspect; }
    camera.left = -halfW; camera.right = halfW; camera.top = halfH; camera.bottom = -halfH;
    camera.updateProjectionMatrix();
    const cx = level.width / 2; const cy = level.height / 2;
    camera.position.set(cx + 3.2, cy + 2.4, 22);
    camera.lookAt(cx, cy, 0);
    keyLight.target.position.set(cx, cy, 0);
  }

  /* ---------- tween engine (promise based) ---------- */
  let tweens = [];
  let tweenEpoch = 0;
  function tween(ms, onUpdate, ease = easeInOut) {
    return new Promise((resolve) => { tweens.push({ t: 0, ms: Math.max(1, ms), onUpdate, ease, resolve }); });
  }
  function updateTweens(dtMs) {
    for (const tw of tweens.slice()) {
      tw.t += dtMs;
      const p = clamp01(tw.t / tw.ms);
      tw.onUpdate(tw.ease(p));
      if (p >= 1) { tweens = tweens.filter((x) => x !== tw); tw.resolve(); }
    }
  }
  function cancelTweens() {
    tweenEpoch += 1;
    const old = tweens; tweens = [];
    old.forEach((tw) => tw.resolve());
  }

  /* =====================================================================
   * 5. BOLT CHARACTER AND ANIMATIONS
   * ===================================================================== */
  const bs = { x: 0, y: 0, facing: 1, anim: 'idle', animT: 0, loop: true, dur: 1, hop: true, then: 'idle', resolve: null };

  function limb(len, r, material, endMaterial) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(r, r, len, 10), material, { y: -len / 2 }));
    g.add(mesh(new THREE.SphereGeometry(r * 1.35, 12, 10), endMaterial, { y: -len }));
    return g;
  }

  function buildBolt() {
    const group = new THREE.Group();
    const rig = new THREE.Group();
    group.add(rig);
    const teal = mat(0x2ec4b6);
    const light = mat(0xe8fffb);
    const dark = mat(0x1b1f4b, { roughness: 0.3 });
    const navy = mat(0x3a4a8a);
    const orange = mat(0xff8a3d);
    const glow = new THREE.MeshStandardMaterial({ color: 0xffb36b, emissive: 0xff7a1a, emissiveIntensity: 1 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xbff7ff, emissive: 0x66e6ff, emissiveIntensity: 1 });

    const body = mesh(new THREE.SphereGeometry(0.36, 28, 20), teal, { y: 0.58 });
    body.scale.set(1, 1.05, 0.88);
    const belly = mesh(new THREE.SphereGeometry(0.22, 20, 16), light, { y: 0.55, z: 0.2 });
    belly.scale.set(1, 1, 0.45);
    const chest = mesh(new THREE.SphereGeometry(0.06, 12, 10), glow, { y: 0.62, z: 0.31 });
    const belt = mesh(new THREE.TorusGeometry(0.34, 0.035, 8, 28), orange, { y: 0.4 });
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1, 0.88, 1);
    rig.add(body, belly, chest, belt);

    const head = new THREE.Group();
    head.position.y = 0.9;
    const skull = mesh(new THREE.SphereGeometry(0.38, 28, 20), teal, { y: 0.32 });
    skull.scale.set(1.12, 0.95, 0.98);
    const visor = mesh(new THREE.SphereGeometry(0.3, 24, 16), dark, { y: 0.32, z: 0.3 });
    visor.scale.set(1.05, 0.78, 0.5);
    const eyes = new THREE.Group();
    eyes.position.set(0, 0.34, 0.43);
    [-0.12, 0.12].forEach((ex) => {
      const e = mesh(new THREE.SphereGeometry(0.07, 14, 12), eyeMat, { x: ex });
      e.scale.set(1, 1.4, 0.5);
      e.castShadow = false;
      eyes.add(e);
    });
    head.add(skull, visor, eyes);
    [-0.42, 0.42].forEach((ex) => {
      const ear = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 16), orange, { x: ex, y: 0.32 });
      ear.rotation.z = Math.PI / 2;
      head.add(ear);
    });
    const antenna = new THREE.Group();
    antenna.position.set(0, 0.66, 0);
    antenna.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 8), dark, { y: 0.11 }));
    antenna.add(mesh(new THREE.SphereGeometry(0.075, 14, 12), glow, { y: 0.27 }));
    head.add(antenna);
    rig.add(head);

    const armL = limb(0.3, 0.065, light, orange); armL.position.set(-0.37, 0.76, 0);
    const armR = limb(0.3, 0.065, light, orange); armR.position.set(0.37, 0.76, 0);
    const legL = limb(0.2, 0.07, navy, orange); legL.position.set(-0.16, 0.3, 0);
    const legR = limb(0.2, 0.07, navy, orange); legR.position.set(0.16, 0.3, 0);
    rig.add(armL, armR, legL, legR);

    group.scale.setScalar(0.72);
    return { group, rig, parts: { head, antenna, eyes, armL, armR, legL, legR } };
  }
  const bolt = buildBolt();
  scene.add(bolt.group);

  function setAnimState(name, o = {}) {
    bs.anim = name; bs.animT = 0;
    bs.loop = o.loop !== undefined ? o.loop : LOOPING.includes(name);
    bs.dur = o.duration || 1;
    bs.hop = o.hop !== undefined ? o.hop : true;
    bs.then = o.then || 'idle';
  }

  /** Per-frame pose: purely visual, driven by bs.anim / bs.animT. */
  function poseBolt() {
    const t = bs.animT;
    const p = bs.loop ? (t % bs.dur) / bs.dur : clamp01(t / bs.dur);
    const P = bolt.parts;
    let ry = 0; let rz = 0; let sx = 1; let sy = 1;
    let yaw = bs.facing * 0.45;
    let aL = -0.22; let aR = 0.22; let lL = 0; let lR = 0;
    let headY = 0; let antZ = 0; let eyeY = 1;
    switch (bs.anim) {
      case 'walk': {
        const ph = t * 9;
        ry = Math.abs(Math.sin(ph)) * 0.08;
        lL = Math.sin(ph) * 0.65; lR = -lL;
        aL = -0.22 - Math.sin(ph) * 0.5; aR = 0.22 + Math.sin(ph) * 0.5;
        antZ = Math.sin(ph * 2) * 0.12;
        break;
      }
      case 'jump': {
        const air = p >= 0.2 && p <= 0.85;
        const squash = p < 0.2 ? p / 0.2 : p > 0.85 ? 1 - (p - 0.85) / 0.15 : 0;
        sy = 1 - 0.18 * squash + (air ? 0.08 : 0);
        sx = 1 + 0.12 * squash - (air ? 0.04 : 0);
        if (air) { aL = -2.5; aR = 2.5; lL = 0.5; lR = -0.5; antZ = -0.3 * bs.facing; }
        if (bs.hop) ry = Math.sin(Math.PI * clamp01((p - 0.15) / 0.7)) * 0.9;
        break;
      }
      case 'climb': {
        const ph = t * 7;
        yaw = 0;
        ry = Math.abs(Math.sin(ph)) * 0.04;
        aL = -(2.5 + Math.sin(ph) * 0.45); aR = 2.5 - Math.sin(ph) * 0.45;
        lL = Math.sin(ph) * 0.5; lR = -lL;
        rz = Math.sin(ph) * 0.05;
        antZ = Math.sin(ph) * 0.15;
        break;
      }
      case 'celebrate': {
        const spin = easeInOut(clamp01(t / 1.0));
        yaw += spin * Math.PI * 2;
        ry = Math.abs(Math.sin(t * 7)) * 0.45;
        aL = -(2.6 + Math.sin(t * 14) * 0.3); aR = 2.6 + Math.sin(t * 14 + 1) * 0.3;
        antZ = Math.sin(t * 12) * 0.35;
        eyeY = 0.6;
        break;
      }
      case 'confused': {
        const decay = Math.max(0, 1 - t / bs.dur);
        headY = Math.sin(t * 18) * 0.35 * decay;
        rz = Math.sin(t * 14) * 0.06 * decay;
        aL = -1.0 + Math.sin(t * 10) * 0.1; aR = 1.0 - Math.sin(t * 10) * 0.1;
        antZ = 0.7;
        eyeY = 0.7;
        break;
      }
      default: { // idle
        ry = Math.sin(t * 2.2) * 0.025;
        sy = 1 + Math.sin(t * 2.2) * 0.012;
        aL += Math.sin(t * 2) * 0.04; aR -= Math.sin(t * 2) * 0.04;
        antZ = Math.sin(t * 3) * 0.08;
        eyeY = t % 3.2 < 0.12 ? 0.1 : 1;
      }
    }
    bolt.rig.position.y = ry;
    bolt.rig.rotation.set(0, yaw, rz);
    bolt.rig.scale.set(sx, sy, sx);
    P.armL.rotation.z = aL; P.armR.rotation.z = aR;
    P.legL.rotation.z = lL; P.legR.rotation.z = lR;
    P.head.rotation.y = headY;
    P.antenna.rotation.z = antZ;
    P.eyes.scale.y = eyeY;
  }

  function updateBolt(dt) {
    bs.animT += dt;
    if (!bs.loop && bs.animT >= bs.dur) {
      const done = bs.anim; const res = bs.resolve; bs.resolve = null;
      setAnimState(bs.then || 'idle');
      if (res) res();
      emit('animationDone', { name: done });
    }
    poseBolt();
  }

  /* ---- Bolt visual API (documented in section 10) ---- */
  function setBoltPosition(x, y, opts = {}) {
    bs.x = x; bs.y = y;
    if (opts.facing) bs.facing = opts.facing < 0 ? -1 : 1;
    bolt.group.position.set(x, y, BOLT_Z);
  }
  function setBoltFacing(dir) { bs.facing = dir < 0 ? -1 : 1; }
  function playAnimation(name, opts = {}) {
    if (!ANIMATIONS.includes(name)) { console.warn('[BuzzBlocks] unknown animation', name); name = 'idle'; }
    const prev = bs.resolve; bs.resolve = null;
    if (prev) prev();
    const loop = opts.loop !== undefined ? opts.loop : LOOPING.includes(name);
    setAnimState(name, {
      loop,
      duration: (opts.duration || DEFAULT_MS[name] || 1000) / 1000,
      hop: opts.hop,
      then: opts.then,
    });
    if (loop) return Promise.resolve();
    return new Promise((res) => { bs.resolve = res; });
  }
  function moveBoltTo(x, y, opts = {}) {
    const { duration = 600, animation = 'walk' } = opts;
    const arc = opts.arc !== undefined ? opts.arc : animation === 'jump' ? 0.9 : 0;
    const x0 = bs.x; const y0 = bs.y;
    const epoch = tweenEpoch;
    if (x !== x0) bs.facing = x > x0 ? 1 : -1;
    playAnimation(animation, { duration, hop: false });
    return tween(duration, (p) => {
      setBoltPosition(x0 + (x - x0) * p, y0 + (y - y0) * p + Math.sin(Math.PI * p) * arc);
    }).then(() => {
      // A reset/level switch resolves cancelled tweens; never let their stale
      // completion callback teleport Bolt after the reset position is applied.
      if (epoch !== tweenEpoch || destroyed) return false;
      setBoltPosition(x, y);
      playAnimation('idle');
      return true;
    });
  }

  /* =====================================================================
   * 6. PLATFORM AND ENVIRONMENT RENDERING
   * ===================================================================== */
  let backdrop = null;
  let envGroup = null;
  let gears = [];
  const PLATFORM_COLORS = [0xff7a59, 0xffc233, 0x5fd68a, 0x6ec6ff];

  function buildGear(r, teeth, color) {
    const g = new THREE.Group();
    const m = mat(color, { roughness: 0.7 });
    const body = mesh(new THREE.CylinderGeometry(r, r, 0.35, teeth * 2), m);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const tooth = mesh(new THREE.BoxGeometry(r * 0.3, r * 0.28, 0.35), m);
      tooth.position.set(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1, 0);
      tooth.rotation.z = a;
      g.add(tooth);
    }
    const hub = mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.35, 0.42, 16), mat(0x2a2d6b));
    hub.rotation.x = Math.PI / 2;
    g.add(hub);
    return g;
  }

  /** Tower wall, frame and slow decorative gears (rebuilt per level size). */
  function buildBackdrop() {
    if (backdrop) { scene.remove(backdrop); disposeObject(backdrop); }
    backdrop = new THREE.Group();
    gears = [];
    const W = level.width; const H = level.height; const m = 0.9;
    const wall = mesh(new THREE.BoxGeometry(W + 2 * m, H + 2 * m, 0.4), mat(0x3b3f94, { roughness: 0.9 }), { x: W / 2, y: H / 2, z: -3.2 });
    wall.castShadow = false;
    backdrop.add(wall);
    const frameMat = mat(0x2a2d6b);
    const ft = 0.35;
    [[W / 2, -m, W + 2 * m, ft], [W / 2, H + m, W + 2 * m, ft]].forEach(([x, y, w, h]) =>
      backdrop.add(mesh(new THREE.BoxGeometry(w, h, 0.3), frameMat, { x, y, z: -2.95 })));
    [[-m, H / 2], [W + m, H / 2]].forEach(([x, y]) =>
      backdrop.add(mesh(new THREE.BoxGeometry(ft, H + 2 * m, 0.3), frameMat, { x, y, z: -2.95 })));
    const stripeMat = mat(0x333884, { roughness: 0.9 });
    for (let x = 1; x < W; x += 2) {
      const s = mesh(new THREE.BoxGeometry(0.08, H + 2 * m - 0.5, 0.05), stripeMat, { x, y: H / 2, z: -2.97 });
      s.castShadow = false;
      backdrop.add(s);
    }
    const defs = [
      { fx: 0.1, fy: 0.88, r: 1.1, t: 10, c: 0x4b52c4, s: 0.25 },
      { fx: 0.9, fy: 0.5, r: 1.4, t: 12, c: 0xf0a030, s: -0.2 },
      { fx: 0.45, fy: 0.62, r: 0.8, t: 8, c: 0x3fbfae, s: 0.35 },
      { fx: 0.12, fy: 0.2, r: 1.0, t: 9, c: 0x5d64d8, s: -0.28 },
    ];
    defs.forEach((d) => {
      const g = buildGear(d.r, d.t, d.c);
      g.position.set(d.fx * W, d.fy * H, -2.6);
      backdrop.add(g);
      gears.push({ obj: g, speed: d.s });
    });
    scene.add(backdrop);
  }

  /** A rounded platform; x = left edge, y = top surface, w = width. */
  function buildPlatform(p, i) {
    const g = new THREE.Group();
    g.position.set(p.x + p.w / 2, p.y, 0);
    const color = PLATFORM_COLORS[i % PLATFORM_COLORS.length];
    const m = mat(color);
    const top = mat(new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35));
    const inner = Math.max(0.1, p.w - 0.4);
    g.add(mesh(new THREE.BoxGeometry(inner, 0.4, 1.0), m, { y: -0.2 }));
    [-1, 1].forEach((s) => {
      const cap = mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.0, 20), m, { x: s * inner / 2, y: -0.2 });
      cap.rotation.x = Math.PI / 2;
      g.add(cap);
    });
    g.add(mesh(new THREE.BoxGeometry(inner, 0.06, 1.02), top, { y: -0.03 }));
    const rivet = mat(0xfff3d6, { metalness: 0.3 });
    for (let x = -p.w / 2 + 0.5; x <= p.w / 2 - 0.4; x += 0.8) {
      g.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), rivet, { x, y: -0.2, z: 0.51 }));
    }
    return g;
  }

  /** A ladder; x = centre, y0..y1 = bottom..top (extends a little above y1). */
  function buildLadder(l) {
    const g = new THREE.Group();
    g.position.set(l.x, l.y0, 0);
    const len = l.y1 - l.y0 + 0.35;
    const rail = mat(0xf97316);
    const rung = mat(0xfdba74);
    [-0.28, 0.28].forEach((x) => g.add(mesh(new THREE.BoxGeometry(0.07, len, 0.07), rail, { x, y: len / 2 })));
    for (let y = 0.25; y < len - 0.1; y += 0.4) {
      const r = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.56, 8), rung, { y });
      r.rotation.z = Math.PI / 2;
      g.add(r);
    }
    return g;
  }

  /* =====================================================================
   * 7. COLLECTIBLE AND DESTINATION RENDERING
   * ===================================================================== */
  let stars = [];
  let goal = null;

  function buildStarGroup() {
    const shape = new THREE.Shape();
    const R = 0.32; const r = 0.15;
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 ? r : R;
      const px = Math.cos(a) * rad; const py = Math.sin(a) * rad;
      if (i === 0) shape.moveTo(px, py); else shape.lineTo(px, py);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
    geo.center();
    const g = new THREE.Group();
    g.add(mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0x5a4000, roughness: 0.35, metalness: 0.3 })));
    return g;
  }

  function buildGoal(def) {
    const g = new THREE.Group();
    g.position.set(def.x, def.y, 0);
    const frame = mat(0xff5fa2);
    g.add(mesh(new THREE.BoxGeometry(1.1, 1.0, 0.5), frame, { y: 0.5 }));
    const arch = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 24), frame, { y: 1.0 });
    arch.rotation.x = Math.PI / 2;
    g.add(arch);
    const glowMat = new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc933, emissiveIntensity: 0.8 });
    g.add(mesh(new THREE.BoxGeometry(0.76, 0.86, 0.1), glowMat, { y: 0.45, z: 0.26 }));
    const archIn = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 20), glowMat, { y: 0.88, z: 0.26 });
    archIn.rotation.x = Math.PI / 2;
    g.add(archIn);
    g.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), mat(0xfff3d6), { x: 0.22, y: 0.45, z: 0.34 }));
    return { group: g, glowMat };
  }

  /* ---------- environment (re)build from level config ---------- */
  function normaliseLevel(cfg) {
    const incoming = cfg || DEFAULT_LEVEL;
    return {
      ...DEFAULT_LEVEL,
      platforms: [], ladders: [], jumps: [], stars: [],
      ...incoming,
      start: { ...DEFAULT_LEVEL.start, ...(incoming && incoming.start) },
      platforms: (incoming.platforms || []).map((item) => ({ ...item })),
      ladders: (incoming.ladders || []).map((item) => ({ ...item })),
      jumps: (incoming.jumps || []).map((item) => ({ from: { ...item.from }, to: { ...item.to } })),
      stars: (incoming.stars || []).map((item) => ({ ...item })),
      goal: incoming.goal ? { ...incoming.goal } : null,
    };
  }

  function buildEnvironment() {
    if (envGroup) { scene.remove(envGroup); disposeObject(envGroup); }
    envGroup = new THREE.Group();
    level.platforms.forEach((p, i) => envGroup.add(buildPlatform(p, i)));
    level.ladders.forEach((l) => envGroup.add(buildLadder(l)));
    stars = level.stars.map((s, i) => {
      const group = buildStarGroup();
      group.position.set(s.x, s.y, 0.1);
      envGroup.add(group);
      return { group, baseY: s.y, phase: i * 1.3, collected: false };
    });
    goal = level.goal ? buildGoal(level.goal) : null;
    if (goal) envGroup.add(goal.group);
    scene.add(envGroup);
  }

  function updateEnvironmentAnim(dt, tSec) {
    gears.forEach((g) => { g.obj.rotation.z += g.speed * dt; });
    stars.forEach((s) => {
      if (s.collected) return;
      s.group.rotation.y = tSec * 1.6 + s.phase;
      s.group.position.y = s.baseY + Math.sin(tSec * 2 + s.phase) * 0.08;
    });
    if (goal) goal.glowMat.emissiveIntensity = 0.7 + Math.sin(tSec * 2.5) * 0.25;
  }

  /* =====================================================================
   * 8. BLOCK EDITOR INTERFACE  (custom pointer-based drag and drop)
   * ===================================================================== */
  let program = [];
  let nextId = 1;
  let running = false;
  let drag = null;

  function makeBlockEl(type, id, withRemove) {
    const def = BLOCK_TYPES[type];
    const el = document.createElement('div');
    el.className = `bb-block bb-${def.color}`;
    el.dataset.type = type;
    if (id) el.dataset.id = id;
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    el.setAttribute('aria-label', def.label);
    el.innerHTML = `<span class="bb-glyph">${def.glyph}</span><span>${def.label}</span>`;
    if (withRemove) {
      const x = document.createElement('button');
      x.className = 'bb-remove';
      x.setAttribute('aria-label', 'Remove block');
      x.textContent = '✕';
      el.appendChild(x);
    }
    return el;
  }

  function renderToolbox() {
    toolbox.innerHTML = '';
    const available = level && Array.isArray(level.availableBlocks)
      ? level.availableBlocks.filter((type) => BLOCK_TYPES[type])
      : Object.keys(BLOCK_TYPES);
    available.forEach((type) => toolbox.appendChild(makeBlockEl(type)));
  }

  /** Redraws the workspace; dropIndex >= 0 shows the insertion bar. */
  function renderWorkspace(dropIndex = -1) {
    ws.innerHTML = '';
    const start = document.createElement('div');
    start.className = 'bb-startpill';
    start.textContent = '▶ Start';
    ws.appendChild(start);
    const bar = () => { const b = document.createElement('div'); b.className = 'bb-dropbar'; return b; };
    program.forEach((item, i) => {
      if (i === dropIndex) ws.appendChild(bar());
      const el = makeBlockEl(item.type, item.id, true);
      if (i === program.length - 1) el.classList.add('bb-last');
      ws.appendChild(el);
    });
    if (dropIndex >= program.length) ws.appendChild(bar());
    if (!program.length && dropIndex < 0) {
      const empty = document.createElement('div');
      empty.className = 'bb-empty';
      empty.textContent = 'Drag blocks here';
      ws.appendChild(empty);
    }
  }

  function insertIndexFromY(clientY) {
    const els = ws.querySelectorAll('.bb-block');
    let idx = 0;
    els.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top + r.height / 2 < clientY) idx++;
    });
    return idx;
  }

  function onProgramChanged() {
    emit('programChanged', getProgram());
    showFeedback(program.length ? FEEDBACK.ready : FEEDBACK.start);
  }

  function addBlock(type, index) {
    if (program.length >= MAX_BLOCKS) { showFeedback(FEEDBACK.tooMany, { tone: 'hint' }); return null; }
    const item = { id: `b${nextId++}`, type };
    program.splice(index === undefined ? program.length : index, 0, item);
    renderWorkspace();
    onProgramChanged();
    return item;
  }

  function removeBlock(id) {
    const i = program.findIndex((p) => p.id === id);
    if (i < 0) return;
    program.splice(i, 1);
    renderWorkspace();
    onProgramChanged();
  }

  function pointerInsideWs(e) {
    const r = ws.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  }

  function onPointerDown(e) {
    if (running || (e.button !== undefined && e.button > 0)) return;
    const blockEl = e.target.closest('.bb-block');
    if (!blockEl || !root.contains(blockEl) || e.target.closest('.bb-remove')) return;
    const fromWs = blockEl.parentElement === ws;
    const rect = blockEl.getBoundingClientRect();
    e.preventDefault();
    drag = {
      type: blockEl.dataset.type,
      fromWs,
      index: fromWs ? program.findIndex((p) => p.id === blockEl.dataset.id) : -1,
      item: null, slot: -1, moved: false, ghost: null,
      sx: e.clientX, sy: e.clientY,
      ox: e.clientX - rect.left, oy: e.clientY - rect.top, w: rect.width,
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
  }

  function onPointerMove(e) {
    if (!drag) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
      drag.moved = true;
      drag.ghost = makeBlockEl(drag.type);
      drag.ghost.classList.add('bb-ghost');
      drag.ghost.style.width = `${drag.w}px`;
      root.appendChild(drag.ghost);
      if (drag.fromWs) {
        drag.item = program.splice(drag.index, 1)[0];
        renderWorkspace();
      }
    }
    const rr = root.getBoundingClientRect();
    drag.ghost.style.left = `${e.clientX - rr.left - drag.ox}px`;
    drag.ghost.style.top = `${e.clientY - rr.top - drag.oy}px`;
    if (pointerInsideWs(e)) {
      const idx = insertIndexFromY(e.clientY);
      ws.classList.add('bb-over');
      if (idx !== drag.slot) { drag.slot = idx; renderWorkspace(idx); }
    } else if (drag.slot !== -1) {
      drag.slot = -1;
      ws.classList.remove('bb-over');
      renderWorkspace();
    }
  }

  function endDrag() {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerCancel);
    if (drag && drag.ghost) drag.ghost.remove();
    ws.classList.remove('bb-over');
    drag = null;
  }

  function onPointerUp(e) {
    const d = drag;
    if (!d) return;
    const inside = d.moved && pointerInsideWs(e);
    const idx = d.slot >= 0 ? d.slot : program.length;
    endDrag();
    if (!d.moved) {
      if (!d.fromWs) addBlock(d.type); // tap on a toolbox block appends it
      return;
    }
    if (inside) {
      if (d.item) { program.splice(idx, 0, d.item); renderWorkspace(); onProgramChanged(); } else addBlock(d.type, idx);
    } else if (d.fromWs) {
      renderWorkspace();
      onProgramChanged(); // dragged out of the workspace = removed
    } else {
      renderWorkspace();
    }
  }

  function onPointerCancel() {
    const d = drag;
    endDrag();
    if (d && d.item) program.splice(d.index, 0, d.item);
    renderWorkspace();
  }

  function onKeyDown(e) {
    if (running || (e.key !== 'Enter' && e.key !== ' ')) return;
    const blockEl = e.target.closest && e.target.closest('.bb-block');
    if (blockEl && blockEl.parentElement === toolbox) { e.preventDefault(); addBlock(blockEl.dataset.type); }
  }

  function onWsClick(e) {
    const x = e.target.closest('.bb-remove');
    if (!x || running) return;
    removeBlock(x.parentElement.dataset.id);
  }

  /** Highlight a workspace block by id or index; null clears. */
  function highlightBlock(idOrIndex) {
    ws.querySelectorAll('.bb-active').forEach((el) => el.classList.remove('bb-active'));
    if (idOrIndex === null || idOrIndex === undefined) return;
    const id = typeof idOrIndex === 'number' ? (program[idOrIndex] || {}).id : idOrIndex;
    const el = id && ws.querySelector(`[data-id="${id}"]`);
    if (el) { el.classList.add('bb-active'); el.scrollIntoView({ block: 'nearest' }); }
  }

  function getProgram() { return program.map((p) => ({ id: p.id, type: p.type })); }

  function setProgram(items = [], opts = {}) {
    program = items.slice(0, MAX_BLOCKS).filter((item) => BLOCK_TYPES[item.type]).map((item) => ({
      id: `b${nextId++}`,
      type: item.type,
    }));
    renderWorkspace();
    if (!opts.silent) onProgramChanged();
  }

  /* =====================================================================
   * 9. UI CONTROLS AND FEEDBACK
   * ===================================================================== */
  function showFeedback(text, opts = {}) {
    feedbackEl.textContent = text;
    feedbackEl.className = `bb-feedback bb-tone-${opts.tone || 'info'}`;
    void feedbackEl.offsetWidth; // restart pop animation
    feedbackEl.classList.add('bb-pop');
  }

  function setLevelLabel(text) { ref('level').textContent = text; }

  function setProgress(done, total) {
    const el = ref('progress');
    el.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const s = document.createElement('span');
      s.textContent = '★';
      if (i < done) s.classList.add('bb-lit');
      el.appendChild(s);
    }
    el.setAttribute('aria-label', `${done} of ${total} stars`);
  }

  function setRunning(flag) {
    running = !!flag;
    root.classList.toggle('bb-running', running);
    runBtn.disabled = running;
    clearBtn.disabled = running;
  }

  /* =====================================================================
   * 9A. GAME LOGIC AND SEQUENTIAL INTERPRETER
   * ===================================================================== */
  let executionToken = 0;
  let gameState = null;
  let levelComplete = false;
  let activeLevelIndex = 0;

  function makeInitialGameState(cfg) {
    return {
      x: cfg.start.x,
      y: cfg.start.y,
      facing: 1,
      collectedStars: [],
    };
  }

  function hasReachedGoal(cfg, state) {
    return !!cfg.goal && sameCoordinate(state.x, cfg.goal.x) && sameCoordinate(state.y, cfg.goal.y);
  }

  function hasCollectedRequiredStars(cfg, state) {
    const required = cfg.requiredStars == null ? cfg.stars.length : cfg.requiredStars;
    return state.collectedStars.length >= required;
  }

  function handleLevelLoaded(cfg) {
    executionToken += 1;
    setRunning(false);
    gameState = makeInitialGameState(cfg);
    levelComplete = false;
    nextBtn.hidden = true;
    activeLevelIndex = Math.max(0, BUZZBLOCKS_LEVELS.findIndex((item) => item.id === cfg.id));
    nextBtn.textContent = activeLevelIndex === BUZZBLOCKS_LEVELS.length - 1 ? 'Play again ↻' : 'Next level →';
  }

  function handleGameReset() {
    executionToken += 1;
    if (level) gameState = makeInitialGameState(level);
    levelComplete = false;
    nextBtn.hidden = true;
    nextBtn.textContent = activeLevelIndex === BUZZBLOCKS_LEVELS.length - 1 ? 'Play again ↻' : 'Next level →';
  }

  async function runProgram(sequence) {
    if (running || levelComplete || destroyed || !level) return;
    const token = ++executionToken;
    let showedStepFeedback = false;
    setRunning(true);

    try {
      // Every Run starts from the level start, so editing and trying again is
      // predictable. Reset still cancels an in-flight run immediately.
      resetScene();
      gameState = makeInitialGameState(level);
      showFeedback('Great start! Bolt is following your instructions.');

      for (const item of sequence) {
        if (token !== executionToken || destroyed) return;
        highlightBlock(item.id);

        const outcome = resolveBuzzBlocksInstruction(level, gameState, item.type);
        if (!outcome.ok) {
          showedStepFeedback = true;
          showFeedback(outcome.message, { tone: 'hint' });
          await playAnimation('confused', { duration: 850 });
          break;
        }

        gameState = outcome.state;
        const duration = outcome.animation === 'jump' ? 760 : outcome.animation === 'climb' ? 820 : 540;
        const moved = await moveBoltTo(gameState.x, gameState.y, {
          duration,
          animation: outcome.animation,
          arc: outcome.animation === 'jump' ? 1.0 : 0,
        });
        if (token !== executionToken || destroyed || moved === false) return;

        for (const starIndex of outcome.newlyCollected) {
          if (token !== executionToken || destroyed) return;
          showFeedback('You found a star!', { tone: 'success' });
          await collectStar(starIndex);
          if (token !== executionToken || destroyed) return;
        }

        if (hasReachedGoal(level, gameState) && !hasCollectedRequiredStars(level, gameState)) {
          showFeedback('The door is here! Find every star first.', { tone: 'hint' });
        }

        if (hasReachedGoal(level, gameState) && hasCollectedRequiredStars(level, gameState)) break;
      }

      if (token !== executionToken || destroyed) return;
      if (hasReachedGoal(level, gameState) && hasCollectedRequiredStars(level, gameState)) {
        levelComplete = true;
        showFeedback(level.successMessage || FEEDBACK.great, { tone: 'success' });
        await playAnimation('celebrate', { duration: 1900 });
        if (token !== executionToken || destroyed) return;
        nextBtn.textContent = activeLevelIndex === BUZZBLOCKS_LEVELS.length - 1 ? 'Play again ↻' : 'Next level →';
        nextBtn.hidden = false;
      } else if (!showedStepFeedback) {
        showFeedback(
          hasReachedGoal(level, gameState) ? 'You are at the door. Collect the remaining stars to finish!' : FEEDBACK.retry,
          { tone: 'hint' }
        );
        await playAnimation('confused', { duration: 700 });
      }
    } catch (error) {
      if (token === executionToken && !destroyed) {
        console.error('[BuzzBlocks] program execution failed', error);
        showFeedback('Let’s try that program again.', { tone: 'hint' });
      }
    } finally {
      if (token === executionToken && !destroyed) {
        highlightBlock(null);
        setRunning(false);
      }
    }
  }

  function handleNextLevel() {
    if (!levelComplete || running || destroyed) return;
    if (activeLevelIndex >= BUZZBLOCKS_LEVELS.length - 1) {
      activeLevelIndex = 0;
      loadLevel(BUZZBLOCKS_LEVELS[activeLevelIndex]);
      setProgram(BUZZBLOCKS_LEVELS[activeLevelIndex].starterProgram || [], { silent: true });
      showFeedback('You completed all 12 levels! Let’s play again.', { tone: 'success' });
      return;
    }
    activeLevelIndex += 1;
    const nextLevel = BUZZBLOCKS_LEVELS[activeLevelIndex];
    loadLevel(nextLevel);
    setProgram(nextLevel.starterProgram || [], { silent: true });
    showFeedback(nextLevel.instruction || FEEDBACK.start);
  }

  // The interpreter owns execution. The visual shell only emits Run/Reset and
  // renders the calls made through its existing Bolt and collectible APIs.
  on('run', runProgram);
  on('reset', handleGameReset);
  on('levelLoaded', handleLevelLoaded);

  function handleRun() {
    if (running || levelComplete) return;
    if (!program.length) { showFeedback(FEEDBACK.addBlocks, { tone: 'hint' }); return; }
    emit('run', getProgram());
  }

  function handleReset() {
    setRunning(false);
    emit('reset');
    resetScene();
    showFeedback(program.length ? FEEDBACK.ready : FEEDBACK.start);
  }

  function handleClear() {
    if (running) return;
    program = [];
    renderWorkspace();
    highlightBlock(null);
    emit('clear');
    onProgramChanged();
  }

  /* =====================================================================
   * 10. GAME LOGIC INTEGRATION INTERFACE
   *
   * METHODS (returned on the api object)
   *   loadLevel(cfg)            Load/replace a level config (see DEFAULT_LEVEL).
   *                             Rebuilds scene, resets Bolt + stars.
   *   updateEnvironment(patch)  Merge partial level config, rebuild visuals,
   *                             keep Bolt where he is.
   *   setBoltPosition(x,y,{facing})  Instant move. Facing: 1 right, -1 left.
   *   moveBoltTo(x,y,{duration=600,animation='walk',arc})  Tween; Promise.
   *                             animation 'jump' adds a 0.9 arc by default.
   *   setBoltFacing(dir)
   *   playAnimation(name,{duration,loop,hop,then})  name: idle | walk | jump |
   *                             climb | celebrate | confused. Returns Promise
   *                             (resolves at end of one-shot; at once if loop).
   *   collectStar(index)        Animate a star away; Promise; updates progress.
   *   highlightBlock(idOrIndex|null)
   *   showFeedback(text,{tone:'info'|'success'|'hint'})
   *   setProgress(done,total), setLevelLabel(text), setRunning(bool)
   *   setProgram(items,{silent})   Replace the workspace program (max 12 blocks).
   *   resetScene()              Visual reset only (Bolt, stars, highlight).
   *   getProgram()              [{id,type}] type: right | left | jump | climb
   *   getLevel()                Current normalised level config.
   *   on(evt,fn) / off(evt,fn)  Subscribe; on() returns an unsubscribe fn.
   *   destroy()
   *
   * EVENTS
   *   'run'            program[]   Run pressed; the in-file interpreter validates
   *                                and executes each instruction in sequence.
   *   'reset'          -           Cancel execution and reset Bolt/stars to the start.
   *   'clear'          -           Clear pressed.
   *   'programChanged' program[]   Blocks added/removed/reordered.
   *   'animationDone'  {name}      A one-shot animation finished.
   *   'starCollected'  {index}     collectStar() animation finished.
   *   'levelLoaded'    level       loadLevel() finished.
   *   'exit'           -           Home button pressed.
   * ===================================================================== */
  function loadLevel(cfg) {
    cancelTweens();
    level = normaliseLevel(cfg || DEFAULT_LEVEL);
    buildBackdrop();
    buildEnvironment();
    fitCamera();
    setLevelLabel(`${level.id}/12 · ${level.name || `Level ${level.id}`}`);
    instructionEl.textContent = level.instruction || '';
    renderToolbox();
    resetScene();
    emit('levelLoaded', level);
  }

  function updateEnvironment(patch) {
    level = normaliseLevel({ ...level, ...patch });
    buildBackdrop();
    buildEnvironment();
    fitCamera();
    setLevelLabel(`${level.id}/12 · ${level.name || `Level ${level.id}`}`);
    instructionEl.textContent = level.instruction || '';
    setProgress(0, stars.length);
  }

  function resetScene() {
    cancelTweens();
    stars.forEach((s) => {
      s.collected = false;
      s.group.visible = true;
      s.group.scale.setScalar(1);
      s.group.position.y = s.baseY;
    });
    setBoltPosition(level.start.x, level.start.y, { facing: 1 });
    playAnimation('idle');
    highlightBlock(null);
    setProgress(0, stars.length);
  }

  function collectStar(index) {
    const s = stars[index];
    if (!s || s.collected) return Promise.resolve();
    s.collected = true;
    const epoch = tweenEpoch;
    return tween(380, (p) => {
      s.group.scale.setScalar((1 + p * 0.8) * (1 - p * p));
      s.group.position.y = s.baseY + p * 0.5;
    }).then(() => {
      if (epoch !== tweenEpoch || destroyed) return;
      s.group.visible = false;
      setProgress(stars.filter((x) => x.collected).length, stars.length);
      emit('starCollected', { index });
    });
  }

  /* =====================================================================
   * wiring: events, resize, render loop
   * ===================================================================== */
  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('keydown', onKeyDown);
  ws.addEventListener('click', onWsClick);
  runBtn.addEventListener('click', handleRun);
  resetBtn.addEventListener('click', handleReset);
  clearBtn.addEventListener('click', handleClear);
  nextBtn.addEventListener('click', handleNextLevel);
  ref('home').addEventListener('click', () => {
    if (typeof options.onExit === 'function') options.onExit();
    emit('exit');
  });

  const resizeHandler = () => {
    root.classList.toggle('bb-narrow', root.clientWidth < 640);
    fitCamera();
  };
  const resizeObs = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(resizeHandler)
    : { observe() {}, disconnect() {} };
  resizeObs.observe(root);
  resizeObs.observe(stage);
  window.addEventListener('resize', resizeHandler);

  let rafId = 0;
  let last = performance.now();
  let elapsed = 0;
  function frame(now) {
    if (destroyed) return;
    rafId = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    elapsed += dt;
    updateTweens(dt * 1000);
    updateBolt(dt);
    updateEnvironmentAnim(dt, elapsed);
    if (renderer) renderer.render(scene, camera);
  }

  /* ---------- boot ---------- */
  renderToolbox();
  renderWorkspace();
  root.classList.toggle('bb-narrow', root.clientWidth < 640);
  loadLevel(options.level || DEFAULT_LEVEL);
  activeLevelIndex = Math.max(0, BUZZBLOCKS_LEVELS.findIndex((item) => item.id === level.id));
  setProgram(level.starterProgram || [], { silent: true });
  showFeedback(level.instruction || FEEDBACK.start);
  rafId = requestAnimationFrame(frame);

  /* =====================================================================
   * 11. CLEANUP AND DISPOSAL
   * ===================================================================== */
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    executionToken += 1;
    cancelAnimationFrame(rafId);
    cancelTweens();
    // Resolve any waiting one-shot animation so an interrupted interpreter
    // cannot retain a pending promise after the desktop closes the app.
    playAnimation('idle');
    endDrag();
    resizeObs.disconnect();
    window.removeEventListener('resize', resizeHandler);
    root.removeEventListener('pointerdown', onPointerDown);
    root.removeEventListener('keydown', onKeyDown);
    ws.removeEventListener('click', onWsClick);
    disposeObject(scene);
    if (keyLight.shadow.map) keyLight.shadow.map.dispose();
    if (renderer) {
      renderer.dispose();
      if (typeof renderer.forceContextLoss === 'function') renderer.forceContextLoss();
      renderer.domElement.remove();
      renderer = null;
    }
    root.remove();
    Object.keys(listeners).forEach((k) => delete listeners[k]);
  }

  const api = {
    loadLevel, updateEnvironment, setBoltPosition, moveBoltTo, setBoltFacing,
    playAnimation, collectStar, highlightBlock, showFeedback, setProgress,
    setLevelLabel, setRunning, resetScene, getProgram, setProgram,
    getLevel: () => level,
    on, off,
    // Tiny Desktop invokes these hooks when the app is opened, resized and closed.
    onOpen: () => resizeHandler(),
    onResize: () => resizeHandler(),
    destroy,
  };
  if (typeof options.onReady === 'function') options.onReady(api);
  return api;
}

registerWithTinyDesktop();

// Optional: handy for console QA, e.g. BuzzBlocks.validate()
window.BuzzBlocks = {
  levels: BUZZBLOCKS_LEVELS,
  validate: validateBuzzBlocksLevels,
  simulate: simulateBuzzBlocksProgram,
  resolve: resolveBuzzBlocksInstruction,
  mount: mountBuzzBlocks,
};
})();