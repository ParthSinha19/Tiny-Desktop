/* Little Computer Lab - inline SVG icons (no external files). */
(function () {
  'use strict';
  var LCL = window.LCL = window.LCL || {};

  /* Big coloured icons, 64x64 */
  var BIG = {
    academy: '<rect x="6" y="12" width="52" height="36" rx="6" fill="#1971c2"/><rect x="11" y="17" width="42" height="26" rx="3" fill="#e7f5ff"/><circle cx="25" cy="28" r="3.5" fill="#1b3a6b"/><circle cx="39" cy="28" r="3.5" fill="#1b3a6b"/><path d="M23 35q9 7 18 0" fill="none" stroke="#e8590c" stroke-width="3" stroke-linecap="round"/><rect x="28" y="48" width="8" height="7" fill="#868e96"/><rect x="18" y="55" width="28" height="5" rx="2.5" fill="#495057"/><polygon points="32,1 49,8 32,15 15,8" fill="#212529"/><path d="M48 9v8" stroke="#fcc419" stroke-width="2.5" stroke-linecap="round"/>',
    paint: '<path d="M32 6C16 6 5 17 5 31c0 13 10 24 23 24 6 0 7-3 6-6-1-4 1-7 6-7h8c7 0 11-5 11-11C59 15 47 6 32 6z" fill="#ffe8cc" stroke="#e8590c" stroke-width="3"/><circle cx="19" cy="28" r="5" fill="#fa5252"/><circle cx="30" cy="18" r="5" fill="#fcc419"/><circle cx="43" cy="21" r="5" fill="#40c057"/><circle cx="48" cy="33" r="5" fill="#228be6"/>',
    explorer: '<path d="M5 15a4 4 0 0 1 4-4h14l6 6h26a4 4 0 0 1 4 4v29a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill="#fab005"/><path d="M5 26h54v21a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill="#ffd43b"/><circle cx="44" cy="40" r="9" fill="#e7f5ff" stroke="#1971c2" stroke-width="3"/><path d="M51 47l7 7" stroke="#1971c2" stroke-width="4" stroke-linecap="round"/>',
    folder: '<path d="M5 15a4 4 0 0 1 4-4h14l6 6h26a4 4 0 0 1 4 4v29a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill="#fab005"/><path d="M5 26h54v21a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill="#ffd43b"/>',
    missions: '<rect x="4" y="4" width="56" height="56" rx="14" fill="#7950f2"/><polygon points="32,10 38,25 54,26 42,36 46,52 32,43 18,52 22,36 10,26 26,25" fill="#ffd43b" stroke="#f08c00" stroke-width="2.5" stroke-linejoin="round"/>',
    notepad: '<rect x="12" y="5" width="40" height="54" rx="5" fill="#fff9db" stroke="#f59f00" stroke-width="3"/><path d="M20 20h24M20 29h24M20 38h16" stroke="#adb5bd" stroke-width="3" stroke-linecap="round"/><path d="M40 52l14-14 5 5-14 14-7 2z" fill="#fa5252" stroke="#c92a2a" stroke-width="2" stroke-linejoin="round"/>',
    file: '<path d="M14 4h26l12 12v42a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#fff" stroke="#74a7e0" stroke-width="3" stroke-linejoin="round"/><path d="M40 4v12h12" fill="#d0ebff" stroke="#74a7e0" stroke-width="3" stroke-linejoin="round"/><path d="M20 28h24M20 36h24M20 44h14" stroke="#adb5bd" stroke-width="3" stroke-linecap="round"/>',
    picture: '<rect x="6" y="10" width="52" height="44" rx="5" fill="#d0ebff" stroke="#74a7e0" stroke-width="3"/><circle cx="44" cy="23" r="6" fill="#ffd43b"/><path d="M8 50l16-18 12 12 8-8 12 14z" fill="#51cf66"/>',
    computer: '<rect x="6" y="8" width="52" height="38" rx="6" fill="#495057"/><rect x="11" y="13" width="42" height="28" rx="3" fill="#a5d8ff"/><rect x="28" y="46" width="8" height="8" fill="#868e96"/><rect x="18" y="54" width="28" height="5" rx="2.5" fill="#495057"/>',
    lock: '<rect x="8" y="8" width="48" height="48" rx="12" fill="#e9ecef" stroke="#adb5bd" stroke-width="3" stroke-dasharray="6 5"/><rect x="21" y="30" width="22" height="16" rx="4" fill="#adb5bd"/><path d="M25 30v-5a7 7 0 0 1 14 0v5" fill="none" stroke="#adb5bd" stroke-width="4" stroke-linecap="round"/>',
    wondersearch: '<rect x="5" y="5" width="46" height="46" rx="10" fill="#ffffff" stroke="#4285F4" stroke-width="3.5"/><path d="M5 16h46" stroke="#4285F4" stroke-width="3"/><circle cx="13" cy="10.5" r="1.8" fill="#EA4335"/><circle cx="19" cy="10.5" r="1.8" fill="#FBBC05"/><circle cx="25" cy="10.5" r="1.8" fill="#34A853"/><circle cx="29" cy="32" r="9" fill="none" stroke="#4285F4" stroke-width="4"/><path d="M35.5 38.5l7 7" stroke="#EA4335" stroke-width="5" stroke-linecap="round"/><path d="M25 32h8" stroke="#34A853" stroke-width="2.5" stroke-linecap="round"/><path d="M29 28v8" stroke="#FBBC05" stroke-width="2.5" stroke-linecap="round"/>',
    robotbuilder: '<rect x="14" y="14" width="36" height="30" rx="9" fill="#4aa3ff" stroke="#2b6fd0" stroke-width="3"/><rect x="19" y="21" width="26" height="16" rx="6" fill="#1d2740"/><circle cx="26" cy="29" r="3.5" fill="#bff7ff"/><circle cx="38" cy="29" r="3.5" fill="#bff7ff"/><line x1="32" y1="14" x2="32" y2="6" stroke="#9aa5b6" stroke-width="3"/><circle cx="32" cy="5" r="3.5" fill="#ff5d5d"/><rect x="20" y="46" width="24" height="12" rx="5" fill="#ffae3d" stroke="#d9840f" stroke-width="2"/>',
    crystalmystery: '<rect x="4" y="4" width="56" height="56" rx="14" fill="#3a2d7d"/><path d="M32 10L46 28L40 54H24L18 28Z" fill="#7df9ff"/><path d="M32 10L46 28L40 54H32Z" fill="#35c4e6"/><path d="M32 10L18 28H46Z" fill="#c9fbff" opacity=".7"/><circle cx="14" cy="16" r="2" fill="#fff"/><circle cx="50" cy="44" r="2" fill="#ffd23f"/>',
    robotworkshop: '<rect x="3" y="3" width="58" height="58" rx="12" fill="#ffe8cc"/><rect x="12" y="34" width="40" height="7" rx="3" fill="#c98b4b"/><rect x="16" y="41" width="5" height="12" fill="#8a5a2f"/><rect x="43" y="41" width="5" height="12" fill="#8a5a2f"/><circle cx="32" cy="20" r="11" fill="#4dabf7" stroke="#1971c2" stroke-width="2.5"/><rect x="25" y="15" width="14" height="9" rx="4" fill="#e7f5ff"/><circle cx="28.5" cy="19.5" r="2" fill="#1b3a6b"/><circle cx="35.5" cy="19.5" r="2" fill="#1b3a6b"/><rect x="24" y="30" width="16" height="8" rx="3" fill="#ffd43b" stroke="#f08c00" stroke-width="2"/><circle cx="32" cy="9" r="3" fill="#fa5252"/><line x1="32" y1="9" x2="32" y2="13" stroke="#495057" stroke-width="2"/>',
    blockworld: '<rect x="3" y="3" width="58" height="58" rx="11" fill="#8ed7ff"/><circle cx="48" cy="15" r="7" fill="#ffd45e"/><path d="M7 29h13v-5h10v5h10v-5h8v5h9v10H7z" fill="#b8e8ff"/><rect x="5" y="39" width="54" height="20" fill="#7a5234"/><rect x="5" y="36" width="54" height="8" fill="#52b84e"/><rect x="10" y="29" width="13" height="12" fill="#388e42"/><rect x="8" y="23" width="17" height="9" fill="#43a94a"/><rect x="13" y="17" width="8" height="10" fill="#5fc65d"/><rect x="15" y="31" width="4" height="10" fill="#8b5a34"/><rect x="31" y="45" width="12" height="12" fill="#4a9bea"/><rect x="33" y="40" width="8" height="7" fill="#f0bd8b"/><rect x="32" y="39" width="10" height="3" fill="#70442e"/><rect x="33" y="49" width="3" height="3" fill="#fff"/><rect x="39" y="49" width="3" height="3" fill="#fff"/><rect x="27" y="54" width="7" height="4" fill="#354a65"/><rect x="40" y="54" width="7" height="4" fill="#354a65"/>',
    internetquest: '<rect x="3" y="3" width="58" height="58" rx="11" fill="#172e55"/><circle cx="48" cy="14" r="8" fill="#ffd45e"/><path d="M7 39l12-13 9 8 10-15 19 20v15H7z" fill="#315e91"/><path d="M7 45l13-10 10 7 10-12 17 15v9H7z" fill="#43b9a5"/><rect x="12" y="15" width="40" height="27" rx="5" fill="#8ed7ff" stroke="#ffffff" stroke-width="2"/><rect x="16" y="19" width="32" height="19" rx="2" fill="#193b65"/><path d="M19 29l7-6 6 5 7-7 9 9v8H19z" fill="#52b84e"/><circle cx="34" cy="27" r="4" fill="#ffd45e"/><rect x="28" y="43" width="9" height="5" fill="#c4d9ed"/><rect x="23" y="48" width="19" height="4" rx="2" fill="#ffffff"/><path d="M15 20l8 12-1-6 5 2z" fill="#ffffff" stroke="#193b65" stroke-width="1.5"/><circle cx="48" cy="48" r="8" fill="#ff6b65"/><path d="M45 48l2 2 4-5" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="2" fill="#ffd45e"/><circle cx="54" cy="29" r="2" fill="#ffffff"/>',
    storycode: '<rect x="3" y="3" width="58" height="58" rx="12" fill="#1b2430"/><circle cx="32" cy="32" r="22" fill="#2b3a52" stroke="#5EC9E8" stroke-width="3"/><polygon points="32,14 38,28 52,32 38,36 32,50 26,36 12,32 26,28" fill="#ffd43b" stroke="#f08c00" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="32" r="5" fill="#5EC9E8" stroke="#1b3a6b" stroke-width="2"/><circle cx="14" cy="14" r="2" fill="#ffffff"/><circle cx="50" cy="50" r="2" fill="#7df9ff"/>',
    buzzblocks: '<rect x="3" y="3" width="58" height="58" rx="12" fill="#1b2430"/><circle cx="32" cy="32" r="22" fill="#2b3a52" stroke="#5EC9E8" stroke-width="3"/><path d="M32 13 C27 13 23 18 24 23 C17 21 12 26 14 32 C12 38 18 43 24 41 C23 48 28 52 32 51 C36 52 41 48 40 41 C47 43 52 38 50 32 C52 26 47 21 40 23 C41 18 37 13 32 13Z" fill="#ffd43b" stroke="#f08c00" stroke-width="2"/><ellipse cx="25" cy="29" rx="4" ry="6" fill="#ffffff"/><ellipse cx="39" cy="29" rx="4" ry="6" fill="#ffffff"/><circle cx="26" cy="30" r="2.2" fill="#1b2430"/><circle cx="38" cy="30" r="2.2" fill="#1b2430"/><path d="M27 38 Q32 43 37 38" fill="none" stroke="#1b2430" stroke-width="2" stroke-linecap="round"/><path d="M24 17 Q18 8 14 16 Q13 23 24 23Z" fill="#5EC9E8" stroke="#1b2430" stroke-width="1.5"/><path d="M40 17 Q46 8 50 16 Q51 23 40 23Z" fill="#5EC9E8" stroke="#1b2430" stroke-width="1.5"/><path d="M32 11 L32 6 M29 6 L35 6" stroke="#ffd43b" stroke-width="2" stroke-linecap="round"/><circle cx="14" cy="14" r="2" fill="#ffffff"/><circle cx="50" cy="50" r="2" fill="#7df9ff"/>',
  };

  /* Small line glyphs, 24x24 */
  var G = {
    back: '<path d="M15 5l-7 7 7 7"/><path d="M8 12h12"/>',
    up: '<path d="M12 20V5"/><path d="M5 12l7-7 7 7"/>',
    newfolder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10v6M9 13h6"/>',
    newnote: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M12 11v6M9 14h6"/>',
    rename: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    move: '<path d="M3 12h13"/><path d="M11 6l6 6-6 6"/><path d="M21 5v14"/>',
    paste: '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 13h6M9 17h4"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
    open: '<path d="M3 18V6a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v2"/><path d="M3 18l3-8h16l-3 8z"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4"/><rect x="8" y="13" width="8" height="7"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-4"/>',
    brush: '<path d="M18 3l3 3-9 9-3-3z"/><path d="M9 12c-3 0-5 2-5 5 0 2-1 3-2 4 4 1 9 0 10-4"/>',
    eraser: '<path d="M7 20h13"/><path d="M5 15l9-9 6 6-7 7H8z"/><path d="M10 10l6 6"/>',
    square: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
    circle: '<circle cx="12" cy="12" r="8"/>',
    triangle: '<path d="M12 4l9 16H3z"/>',
    star: '<path d="M12 3l2.7 6 6.3.6-4.8 4.2 1.5 6.2L12 16.8 6.3 20l1.5-6.2L3 9.6 9.3 9z"/>',
    newpage: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    clear: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/>',
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
    soundon: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M18.5 6.5a8 8 0 0 1 0 11"/>',
    soundoff: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>',
    check: '<path d="M4 12l5 5 11-11"/>',
    close: '<path d="M5 5l14 14M19 5L5 19"/>',
    min: '<path d="M5 18h14"/>',
    max: '<rect x="5" y="5" width="14" height="14" rx="1.5"/>',
    restore: '<rect x="4" y="8" width="12" height="12" rx="1.5"/><path d="M8 8V5h12v12h-4"/>',
    desktop: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 4v5h-5"/>',
    fill: '<path d="M5 19l6-14 8 8-10 6z"/><path d="M19 17c0 1.5-1 2.5-2 2.5s-2-1-2-2.5 2-3 2-3 2 1.5 2 3z"/>'
  };

  LCL.icons = {
    big: function (n) { return '<svg viewBox="0 0 64 64" aria-hidden="true">' + (BIG[n] || BIG.file) + '</svg>'; },
    g: function (n) {
      return '<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (G[n] || '') + '</svg>';
    }
  };
})();
