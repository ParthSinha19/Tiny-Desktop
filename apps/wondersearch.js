(function () {
  'use strict';

  var LCL = window.LCL, el = LCL.el;

  /* ============================================================
     WonderSearch 2.0
     Single-file Little Computer app. Curated learning content works
     offline; optional manifest packs extend the search library.
     ============================================================ */
  var CONFIG = {
    manifestUrl: 'data/wondersearch/manifest.json',
    webAppId: 'webexplorer',
    fetchTimeoutMs: 6000,
    maxResults: 8,
    sampleQuery: 'dinosaurs',
    suggestions: ['Dinosaurs', 'Animals', 'Space', 'Ocean'],
    storageKey: 'wondersearch.progress.v1',
    journalKey: 'wondersearch.journal.v1',
    profileKey: 'wondersearch.profile.v1'
  };

  var SYNONYMS = {
    dino: ['dinosaur'], trex: ['dinosaur', 't-rex'], 't-rex': ['dinosaur'],
    tyrannosaurus: ['dinosaur', 't-rex'], fossil: ['dinosaur'], jurassic: ['dinosaur'],
    animal: ['creature', 'pet', 'wildlife'], creatures: ['animal'], creature: ['animal'],
    pet: ['animal'], pets: ['animal'], wildlife: ['animal'], puppy: ['dog'], kitten: ['cat'],
    bunny: ['rabbit'], space: ['planet', 'star', 'moon', 'rocket', 'galaxy'], planet: ['space'],
    planets: ['planet', 'space'], rocket: ['space'], moon: ['space'], star: ['space'],
    galaxy: ['space'], astronaut: ['space', 'rocket'], sun: ['star', 'space'], earth: ['planet'],
    ocean: ['sea', 'fish'], sea: ['ocean'], fish: ['ocean', 'sea'], whale: ['ocean', 'sea'],
    shark: ['ocean', 'fish'], dolphin: ['ocean', 'sea'], octopus: ['ocean', 'sea'],
    beach: ['sea', 'ocean'], underwater: ['ocean', 'sea'], habitat: ['home', 'environment'],
    home: ['habitat'], live: ['habitat'], lives: ['habitat'], eat: ['food'], eats: ['food'],
    diet: ['food'], robot: ['technology', 'machine'], robots: ['robot', 'technology'],
    computer: ['technology', 'machine'], machine: ['technology', 'robot'],
    flower: ['plant', 'nature'], flowers: ['plant', 'nature'], bee: ['pollination', 'nature'],
    bees: ['bee', 'pollination', 'nature'], volcano: ['earth', 'mountain'],
    mountain: ['earth', 'landform']
  };

  var STOP = {
    the: 1, a: 1, an: 1, of: 1, and: 1, is: 1, are: 1, to: 1, for: 1, in: 1, on: 1,
    about: 1, me: 1, show: 1, find: 1, what: 1, i: 1, my: 1, with: 1, some: 1,
    please: 1, where: 1, how: 1, do: 1, does: 1, can: 1, it: 1, that: 1, this: 1
  };

  var CATEGORIES = [
    { id: 'animals', title: 'Animal Kingdom', label: 'Animals', icon: '🐾', colour: '#e06b48', description: 'Discover creatures, pets and the places they call home.', search: 'animal wildlife penguin panda' },
    { id: 'space', title: 'Space Explorer', label: 'Space', icon: '✦', colour: '#6558c8', description: 'Travel between planets, stars and the Moon.', search: 'space planet moon' },
    { id: 'ocean', title: 'Ocean Explorer', label: 'Oceans', icon: '≈', colour: '#238da0', description: 'Meet ocean animals and explore underwater habitats.', search: 'ocean sea whale coral' },
    { id: 'nature', title: 'Nature Lab', label: 'Nature', icon: '❋', colour: '#47875b', description: 'Look closely at plants, pollination and our changing planet.', search: 'nature plant bees flower' },
    { id: 'technology', title: 'Inventors’ Workshop', label: 'Technology', icon: '⌘', colour: '#bb812a', description: 'Find out how robots, computers and machines work.', search: 'robot technology machine' },
    { id: 'world', title: 'World Explorer', label: 'Our World', icon: '◎', colour: '#3975a9', description: 'Explore landforms, places and the world around us.', search: 'earth volcano mountain' }
  ];

  /* Curated data keeps the core learning experience available offline. */
  var BUILTIN_ENTRIES = [
    { id: 'ws-penguin', title: 'Penguin Habitats', description: 'Penguins live in the Southern Hemisphere. Emperor penguins live in Antarctica, while other kinds live in places such as South Africa, Australia and South America.', keywords: ['penguin', 'habitat', 'antarctica', 'southern hemisphere', 'where penguins live', 'birds'], category: 'animals', website: 'animal-atlas', websiteName: 'Animal Atlas', page: 'penguin-habitats', icon: '🐧', facts: ['Penguins live naturally in the Southern Hemisphere.', 'Emperor penguins live in Antarctica.', 'Penguins are birds, but they cannot fly.'], vocabulary: ['habitat', 'Southern Hemisphere', 'flippers'] },
    { id: 'ws-panda', title: 'What Do Pandas Eat?', description: 'Giant pandas mostly eat bamboo. They spend many hours each day finding and eating it.', keywords: ['panda', 'food', 'bamboo', 'diet', 'what pandas eat', 'animal'], category: 'animals', website: 'animal-atlas', websiteName: 'Animal Atlas', page: 'panda-food', icon: '🐼', facts: ['Giant pandas mostly eat bamboo.', 'Pandas can spend many hours each day eating.', 'A panda has strong jaws for chewing tough bamboo.'], vocabulary: ['bamboo', 'diet', 'chew'] },
    { id: 'fb-lion', title: 'Lions: Kings of the Grass', description: 'Learn where lions live and what they eat.', keywords: ['animal', 'lion', 'big cat', 'africa', 'grassland', 'pride'], category: 'animals', website: 'animal-friends', websiteName: 'Animal Friends', page: 'lion', icon: '🦁', facts: ['A group of lions is called a pride.', 'Many wild lions live in Africa.', 'Lions are carnivores: they eat other animals.'], vocabulary: ['pride', 'grassland', 'carnivore'] },
    { id: 'fb-pets', title: 'Looking After Pets', description: 'How to be kind to cats, dogs and rabbits.', keywords: ['animal', 'pet', 'cat', 'dog', 'rabbit', 'care', 'kindness'], category: 'animals', website: 'animal-friends', websiteName: 'Animal Friends', page: 'pets', icon: '🐾', facts: ['Pets need clean water, suitable food and a safe place to rest.', 'Animals need gentle handling and regular care.', 'A pet should have space to move, play and explore.'], vocabulary: ['care', 'shelter', 'responsibility'] },
    { id: 'ws-turtle', title: 'Sea Turtles', description: 'Sea turtles live in warm and temperate oceans. They come onto beaches to lay their eggs.', keywords: ['turtle', 'sea turtle', 'ocean', 'beach', 'eggs', 'habitat'], category: 'ocean', website: 'Ocean Field Notes', page: 'sea-turtles', icon: '🐢', facts: ['Sea turtles live in oceans around the world.', 'Female sea turtles lay their eggs on beaches.', 'Sea turtles breathe air with lungs.'], vocabulary: ['shell', 'nest', 'lungs'] },
    { id: 'fb-whale', title: 'Blue Whales', description: 'The biggest animal in the world lives in the ocean.', keywords: ['ocean', 'sea', 'whale', 'big', 'blue whale', 'largest animal', 'krill', 'size'], category: 'ocean', website: 'ocean-explorer', websiteName: 'Ocean Explorer', page: 'whale', icon: '🐋', facts: ['The blue whale is the largest animal known to have lived on Earth.', 'Blue whales eat tiny animals called krill.', 'A blue whale is a mammal and breathes air.'], vocabulary: ['mammal', 'krill', 'largest'] },
    { id: 'fb-reef', title: 'Coral Reefs', description: 'A colourful underwater home for lots of fish.', keywords: ['ocean', 'sea', 'fish', 'coral', 'underwater', 'coral reef', 'habitat'], category: 'ocean', website: 'ocean-explorer', websiteName: 'Ocean Explorer', page: 'reef', icon: '🪸', facts: ['Coral reefs are underwater habitats.', 'Many fish and other animals find shelter in reefs.', 'Corals are animals, not rocks or plants.'], vocabulary: ['reef', 'coral', 'shelter'] },
    { id: 'fb-planets', title: 'The Planets', description: 'Visit all the planets that go around our Sun.', keywords: ['space', 'planet', 'sun', 'solar system', 'eight planets', 'earth'], category: 'space', website: 'space-station', websiteName: 'Space Station', page: 'planets', icon: '🪐', facts: ['There are eight planets in our Solar System.', 'Earth is the third planet from the Sun.', 'The planets travel around the Sun.'], vocabulary: ['orbit', 'solar system', 'planet'] },
    { id: 'fb-moon', title: 'The Moon', description: 'Why does the Moon change shape in the sky?', keywords: ['space', 'moon', 'night', 'astronaut', 'earth', 'orbit', 'satellite'], category: 'space', website: 'space-station', websiteName: 'Space Station', page: 'moon', icon: '🌙', facts: ['The Moon travels around Earth.', 'The Moon does not make its own light.', 'The Moon is Earth’s natural satellite.'], vocabulary: ['orbit', 'reflect', 'satellite'] },
    { id: 'ws-food-chain', title: 'Food Chains in Nature', description: 'A food chain shows how energy moves between living things. It can help explain how animals and plants depend on one another.', keywords: ['food', 'food chain', 'nature', 'animals', 'plants', 'eating'], category: 'nature', website: 'Little Nature Lab', page: 'food-chains', icon: '↗', facts: ['A food chain shows how living things are connected by what they eat.', 'Plants are often at the beginning of a food chain.', 'Different animals get energy by eating plants or other animals.'], vocabulary: ['food chain', 'energy', 'producer'] },
    { id: 'ws-sunflower', title: 'How Sunflowers Grow', description: 'Sunflowers are plants. They use light from the Sun, water and air to help make their food.', keywords: ['sunflower', 'plant', 'nature', 'sun', 'grow', 'flower'], category: 'nature', website: 'Little Nature Lab', page: 'sunflowers', icon: '🌻', facts: ['Plants need light, water and air to grow.', 'A sunflower is a flowering plant.', 'Roots take in water from the soil.'], vocabulary: ['roots', 'stem', 'growth'] },
    { id: 'ws-bees', title: 'Bees and Flowers', description: 'When bees visit flowers, pollen can stick to their bodies and move between flowers. This helps many plants make seeds.', keywords: ['bee', 'bees', 'flower', 'pollination', 'pollen', 'nature'], category: 'nature', website: 'Little Nature Lab', page: 'bees-and-flowers', icon: '🐝', facts: ['Bees can carry pollen from one flower to another.', 'Moving pollen between flowers is called pollination.', 'Many plants need pollination to make seeds.'], vocabulary: ['pollen', 'pollination', 'nectar'] },
    { id: 'ws-robot', title: 'How Robots Follow Instructions', description: 'A robot follows instructions written by people. Some robots use sensors to notice things around them.', keywords: ['robot', 'robots', 'technology', 'instructions', 'sensors', 'machine'], category: 'technology', website: 'Inventors’ Workshop', page: 'robot-instructions', icon: '🤖', facts: ['Robots follow instructions called programs.', 'Sensors help some robots notice things around them.', 'A robot does not think and feel in the same way a person does.'], vocabulary: ['program', 'sensor', 'instruction'] },
    { id: 'ws-computer', title: 'Inside a Computer', description: 'A computer follows instructions and works with information. It can store files, pictures and messages.', keywords: ['computer', 'technology', 'information', 'files', 'machine', 'memory'], category: 'technology', website: 'Inventors’ Workshop', page: 'inside-a-computer', icon: '▣', facts: ['A computer follows instructions called programs.', 'Computers can store information in files.', 'A computer uses memory while it works.'], vocabulary: ['program', 'memory', 'file'] },
    { id: 'ws-volcano', title: 'Inside a Volcano', description: 'A volcano is an opening in Earth’s crust. During an eruption, hot melted rock can reach the surface as lava.', keywords: ['volcano', 'earth', 'mountain', 'lava', 'eruption', 'geography'], category: 'world', website: 'World Explorer', page: 'volcanoes', icon: '🌋', facts: ['Hot melted rock below the surface is called magma.', 'Magma that reaches the surface is called lava.', 'An eruption can release ash, gas and lava.'], vocabulary: ['magma', 'lava', 'eruption'] },
    { id: 'ws-mountains', title: 'How Mountains Form', description: 'Many mountains form when huge pieces of Earth’s crust slowly push against one another.', keywords: ['mountain', 'mountains', 'earth', 'geography', 'landform', 'crust'], category: 'world', website: 'World Explorer', page: 'mountains', icon: '▲', facts: ['Some mountains form when pieces of Earth’s crust push together.', 'Mountains can take millions of years to form.', 'Mount Everest is the highest mountain above sea level.'], vocabulary: ['crust', 'landform', 'summit'] },
    { id: 'fb-trex', title: 'Meet the T. rex', description: 'Find out how big and strong the T. rex was.', keywords: ['dinosaur', 't-rex', 'trex', 'big', 'teeth', 'tyrannosaurus'], category: 'dinosaurs', website: 'dino-world', websiteName: 'Dino World', page: 'trex', icon: '🦖', facts: ['T. rex lived at the end of the Cretaceous Period.', 'T. rex had powerful jaws and sharp teeth.', 'T. rex was a carnivore.'], vocabulary: ['fossil', 'carnivore', 'Cretaceous'] },
    { id: 'fb-diplo', title: 'Long-Necked Dinosaurs', description: 'Meet the giant dinosaurs with very long necks.', keywords: ['dinosaur', 'long neck', 'sauropod', 'plant eater', 'diplodocus'], category: 'dinosaurs', website: 'dino-world', websiteName: 'Dino World', page: 'long-necks', icon: '🦕', facts: ['Sauropods were plant-eating dinosaurs.', 'Many sauropods had long necks and tails.', 'Diplodocus was a type of sauropod.'], vocabulary: ['sauropod', 'herbivore', 'fossil'] }
  ];

  var MISSIONS = [
    { id: 'penguin-home', title: 'Where do penguins live?', category: 'animals', level: 'Starter', task: 'find', intro: 'A penguin has arrived with a mystery. Can you find out where penguins live?', objective: 'Find a page that tells us where penguins live.', initialQuery: 'penguin habitat', suggestedKeywords: ['penguin habitat', 'penguins Antarctica', 'where penguins live'], targetId: 'ws-penguin', answer: 'Penguins live naturally in the Southern Hemisphere.', options: ['Penguins live naturally in the Southern Hemisphere.', 'Penguins live only at the North Pole.', 'Penguins live in hot deserts.'], hint: 'Look for a page about a penguin’s habitat.', journalPrompt: 'I discovered that penguins…', criteria: 'Choose a useful page and identify its habitat fact.' },
    { id: 'panda-menu', title: 'What is on a panda’s menu?', category: 'animals', level: 'Search builder', task: 'refine', intro: 'A panda is hungry! Find out what it likes to eat.', objective: 'Start with a broad search, then make it more specific.', initialQuery: 'panda', refinedQuery: 'panda food', requiredKeywords: ['food'], minWords: 2, suggestedKeywords: ['panda food', 'what pandas eat', 'panda bamboo'], targetId: 'ws-panda', answer: 'Giant pandas mostly eat bamboo.', options: ['Giant pandas mostly eat bamboo.', 'Giant pandas mostly eat fish.', 'Giant pandas mostly eat grass from the ocean.'], hint: 'Add a word that tells the search engine what you want to know about pandas.', journalPrompt: 'I discovered that pandas eat…', criteria: 'Use at least two useful words, including a word about food.' },
    { id: 'planet-or-moon', title: 'Planet or Moon?', category: 'space', level: 'Compare', task: 'compare', intro: 'Two space pages look interesting. Which one will help us learn how many planets orbit the Sun?', objective: 'Compare two results and choose the one that answers the question.', initialQuery: 'planet moon space', suggestedKeywords: ['eight planets', 'planets in our solar system'], targetId: 'fb-planets', comparisonIds: ['fb-planets', 'fb-moon'], answer: 'There are eight planets in our Solar System.', options: ['There are eight planets in our Solar System.', 'The Moon travels around Earth.', 'The Moon makes its own light.'], hint: 'Read both titles and descriptions. Which one is about planets?', journalPrompt: 'I discovered that our Solar System…', criteria: 'Compare two results and select the page about the eight planets.' },
    { id: 'whale-record', title: 'Ocean giant detective', category: 'ocean', level: 'Find a fact', task: 'find', intro: 'The ocean is full of amazing animals. Find the biggest one!', objective: 'Find the name of the largest animal known to have lived on Earth.', initialQuery: 'blue whale size', suggestedKeywords: ['blue whale', 'largest ocean animal'], targetId: 'fb-whale', answer: 'The blue whale is the largest animal known to have lived on Earth.', options: ['The blue whale is the largest animal known to have lived on Earth.', 'The sea turtle is the largest animal known to have lived on Earth.', 'The blue whale is a kind of fish.'], hint: 'Look for a result about the blue whale and its size.', journalPrompt: 'I discovered that the blue whale…', criteria: 'Find the result that answers the size mystery.' },
    { id: 'bee-helper', title: 'How do bees help flowers?', category: 'nature', level: 'Find a fact', task: 'find', intro: 'Flowers need a little help. Investigate what bees carry between flowers.', objective: 'Find out what bees move from one flower to another.', initialQuery: 'bees flowers pollen', suggestedKeywords: ['bees and pollen', 'flower pollination'], targetId: 'ws-bees', answer: 'Bees can carry pollen from one flower to another.', options: ['Bees can carry pollen from one flower to another.', 'Bees carry tiny stones between flowers.', 'Bees turn flowers into leaves.'], hint: 'The useful word is something that can stick to a bee.', journalPrompt: 'I discovered that bees help flowers by…', criteria: 'Find the page that explains pollen and pollination.' },
    { id: 'robot-senses', title: 'How can a robot notice things?', category: 'technology', level: 'Find a fact', task: 'find', intro: 'A robot needs information about the world around it. Search for the tool that helps.', objective: 'Find out what helps some robots notice things around them.', initialQuery: 'robot sensors', suggestedKeywords: ['robot sensors', 'how robots notice things'], targetId: 'ws-robot', answer: 'Sensors help some robots notice things around them.', options: ['Sensors help some robots notice things around them.', 'Shoelaces help robots understand the world.', 'Robots notice everything using feelings.'], hint: 'Look for a word that means a device that detects something.', journalPrompt: 'I discovered that robots use…', criteria: 'Find a useful explanation of robot sensors.' }
  ];

  var STAGES = ['Meet WonderSearch', "Let's Type", 'Find It!', 'Look Around', "Let's Explore", 'Your Turn'];
  var PRAISE = ['Great clicking! ', 'Nice typing! ', 'You found it! ', 'Sharp eyes! ', 'Wonderful! '];
  var LOGO_COLOURS = ['#4c6ef5', '#f03e3e', '#f59f00', '#37b24d', '#ae3ec9', '#1c7ed6', '#f76707', '#e64980', '#0ca678', '#4c6ef5', '#f03e3e', '#f59f00'];
  var CHIP_COLOURS = ['#4c6ef5', '#37b24d', '#f76707', '#ae3ec9', '#e64980', '#0ca678'];

  var BLEEP_SVG = '<svg viewBox="0 0 64 64" width="48" height="48" aria-hidden="true">' +
    '<line x1="32" y1="6" x2="32" y2="14" stroke="#868e96" stroke-width="3"/><circle cx="32" cy="6" r="4" fill="#ff6b6b"/>' +
    '<rect x="10" y="14" width="44" height="36" rx="12" fill="#74c0fc" stroke="#1c7ed7" stroke-width="3"/>' +
    '<circle cx="23" cy="30" r="6" fill="#fff"/><circle cx="41" cy="30" r="6" fill="#fff"/>' +
    '<circle cx="24" cy="31" r="3" fill="#212529"/><circle cx="42" cy="31" r="3" fill="#212529"/>' +
    '<path d="M23 41 Q32 48 41 41" fill="none" stroke="#1c7ed7" stroke-width="3" stroke-linecap="round"/>' +
    '<rect x="18" y="50" width="28" height="8" rx="4" fill="#4dabf7"/></svg>';

  var CSS = [
    '.ws{--ink:#20263a;--muted:#697187;--line:#e3e7ef;--paper:#fffdf8;--blue:#4058c9;--orange:#f28b35;position:relative;display:flex;flex-direction:column;height:100%;min-height:0;background:var(--paper);color:var(--ink);overflow:hidden;box-sizing:border-box;font-family:inherit}',
    '.ws *{box-sizing:border-box}',
    '.ws button,.ws input,.ws textarea{font:inherit}',
    '.ws button{cursor:pointer}',
    '.ws button:focus-visible,.ws input:focus-visible,.ws textarea:focus-visible,[tabindex]:focus-visible{outline:3px solid #f4b942;outline-offset:2px}',
    '.ws-top{display:flex;align-items:center;gap:8px;padding:7px 10px;background:#f2f4ff;border-bottom:1px solid #dfe4f7;flex-wrap:wrap;min-height:42px}',
    '.ws-steps{display:flex;gap:5px;align-items:center}',
    '.ws-dot{width:24px;height:24px;border-radius:50%;border:1px solid #b8c0e5;background:#fff;font-weight:800;font-size:11px;cursor:pointer;color:#4a52a5;padding:0}',
    '.ws-dot.done{background:#51a66c;border-color:#328351;color:#fff}',
    '.ws-dot.cur{background:#4058c9;border-color:#3448a9;color:#fff}',
    '.ws-dot[disabled]{opacity:.35;cursor:default}',
    '.ws-steplabel{font-size:12px;font-weight:700;flex:1;min-width:110px;color:#4b526a}',
    '.ws-guide{font-size:12px;border:1px solid #d6dced;background:#fff;border-radius:6px;padding:5px 9px;color:#424b69;font-weight:700}',
    '.ws-nav{display:flex;gap:4px;padding:6px 10px;background:#fff;border-bottom:1px solid var(--line);overflow-x:auto;flex-shrink:0}',
    '.ws-navbtn{border:0;background:transparent;border-radius:6px;padding:7px 11px;font-size:13px;font-weight:750;color:#626b80;white-space:nowrap}',
    '.ws-navbtn:hover{background:#f5f6fa;color:var(--ink)}',
    '.ws-navbtn.active{background:#e9edff;color:#3349b8}',
    '.ws-main{flex:1;min-height:0;overflow:auto;padding:14px 16px 18px;scroll-behavior:smooth}',
    '.ws-main::-webkit-scrollbar{width:8px}.ws-main::-webkit-scrollbar-thumb{background:#d8dce7;border-radius:10px}',
    '.ws-home{max-width:760px;margin:0 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100%;gap:13px;text-align:center;padding:12px 0}',
    '.ws-brandmark{font-size:clamp(34px,8vw,52px);font-weight:900;letter-spacing:-2px;line-height:1;margin:0}',
    '.ws-logo{font-size:24px;font-weight:900;letter-spacing:-1px;cursor:pointer;flex:0 0 auto;border:0;background:none;padding:0}',
    '.ws-tagline{font-size:clamp(15px,3vw,18px);color:#626b80;margin-top:-4px}',
    '.ws-home-kicker,.ws-kicker{font-size:11px;letter-spacing:1.5px;text-transform:uppercase;font-weight:850;color:#747d91}',
    '.ws-bar{display:flex;align-items:center;gap:8px;width:100%;max-width:610px;background:#fff;border:2px solid #adb9eb;border-radius:12px;padding:5px 6px 5px 15px;box-shadow:0 4px 0 #e4e8f9;cursor:text}',
    '.ws-input{flex:1;min-width:0;border:0!important;outline:0!important;box-shadow:none!important;font-size:clamp(17px,3.8vw,22px);background:transparent;padding:9px 0;color:#222;font-family:inherit}',
    '.ws-btn{border-radius:8px;font-size:15px;padding:10px 18px;cursor:pointer;background:#f28b35;color:#fff;border:0;font-weight:800;white-space:nowrap}',
    '.ws-btn:hover{background:#dd7422}',
    '.ws-chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}',
    '.ws-chip{border:1px solid;border-radius:6px;padding:7px 12px;font-size:13px;font-weight:750;cursor:pointer;background:#fff;font-family:inherit}',
    '.ws-chip:hover{background:#f8f9fc}',
    '.ws-status{font-size:12px;color:#81889a;min-height:16px}',
    '.ws-home-feature{width:min(100%,610px);display:flex;gap:12px;align-items:center;text-align:left;background:#fff7e8;border:1px solid #f2d5a5;border-left:5px solid #eca34a;border-radius:9px;padding:12px 14px;margin-top:5px}',
    '.ws-feature-icon{font-size:30px;flex:0 0 auto}',
    '.ws-feature-copy{flex:1;min-width:0}.ws-feature-copy strong{display:block;font-size:15px}.ws-feature-copy span{display:block;font-size:12px;color:#6e6870;margin-top:3px;line-height:1.4}',
    '.ws-feature-btn{background:#273b78;color:#fff;border:0;border-radius:6px;padding:8px 11px;font-weight:800;font-size:12px;white-space:nowrap}',
    '.ws-page-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin:2px 0 14px;flex-wrap:wrap}',
    '.ws-page-head h2{font-size:23px;letter-spacing:-.6px;margin:2px 0 4px;line-height:1.15}',
    '.ws-page-head p{font-size:13px;color:var(--muted);margin:0;line-height:1.45;max-width:600px}',
    '.ws-rhead{display:flex;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap}',
    '.ws-rhead .ws-bar{flex:1;min-width:210px;max-width:670px}',
    '.ws-list{max-width:760px;margin:0 auto}',
    '.ws-count{font-size:13px;color:#5c6478;margin:7px 0 10px;font-weight:700}',
    '.ws-notice{background:#fff4d9;border-left:4px solid #e7a343;border-radius:5px;padding:9px 12px;margin-bottom:11px;font-size:13px;line-height:1.4;color:#58482e}',
    '.ws-explain{display:none;flex-wrap:wrap;gap:7px;margin-bottom:11px;padding:8px;border-radius:8px;background:#f7f8fc}',
    '.ws-explain span{border-radius:5px;padding:5px 9px;font-size:11px;font-weight:750}',
    '.ws-card{display:flex;gap:12px;align-items:flex-start;background:#fff;border:1px solid #e2e5ee;border-radius:9px;padding:11px 12px;margin-bottom:9px;cursor:pointer;transition:border-color 160ms ease,transform 160ms ease,box-shadow 160ms ease}',
    '.ws-card:hover,.ws-card:focus{border-color:#8e9de0;outline:0;box-shadow:0 3px 12px rgba(43,55,100,.07);transform:translateY(-1px)}',
    '.ws-card-art{width:48px;height:48px;display:flex;align-items:center;justify-content:center;border-radius:8px;background:#f1f3fb;flex:0 0 auto;font-size:26px;overflow:hidden}',
    '.ws-card-art img,.ws-detail-art img{width:100%;height:100%;object-fit:cover}',
    '.ws-card-body{min-width:0;flex:1}',
    '.ws-site{display:flex;align-items:center;gap:6px;font-size:11px;color:#38714d;font-weight:800;flex-wrap:wrap}',
    '.ws-fav{width:17px;height:17px;border-radius:50%;color:#fff;font-size:10px;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}',
    '.ws-title{font-size:17px;color:#2649b5;font-weight:800;margin:3px 0 4px;line-height:1.22}',
    '.ws-hit{background:#fff0a8;color:inherit;border-radius:2px;padding:0 1px;font-weight:inherit;text-decoration:none}',
    '.ws-desc{font-size:13px;color:#545d70;line-height:1.45}',
    '.ws-meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}',
    '.ws-tag{font-size:10px;font-weight:750;color:#626b7e;background:#f0f2f7;padding:4px 7px;border-radius:4px}',
    '.ws-card-actions{display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap}',
    '.ws-small-btn{font-size:11px;font-weight:800;border:1px solid #dce1ee;border-radius:5px;background:#fff;color:#3c4b83;padding:6px 9px}',
    '.ws-small-btn.primary{background:#4058c9;border-color:#4058c9;color:#fff}',
    '.ws-small-btn:hover{filter:brightness(.97)}',
    '.ws-mission-banner{display:flex;align-items:flex-start;gap:10px;background:#f0f2ff;border:1px solid #dce2ff;border-radius:8px;padding:10px 12px;margin-bottom:12px}',
    '.ws-mission-banner .ws-mission-symbol{font-size:22px}',
    '.ws-mission-banner strong{display:block;font-size:13px}.ws-mission-banner p{font-size:12px;color:#5d6680;margin:3px 0 0;line-height:1.4}',
    '.ws-mission-banner .ws-chip{font-size:11px;padding:5px 8px;margin:5px 4px 0 0}',
    '.ws-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}',
    '.ws-category{display:flex;gap:12px;text-align:left;align-items:flex-start;background:#fff;border:1px solid var(--line);border-top:4px solid var(--cat,#4058c9);border-radius:8px;padding:13px;min-width:0}',
    '.ws-category-symbol{width:40px;height:40px;border-radius:8px;background:#f5f6fa;display:flex;align-items:center;justify-content:center;font-size:24px;flex:0 0 auto}',
    '.ws-category-copy{flex:1;min-width:0}.ws-category-copy h3{font-size:15px;margin:0 0 4px}.ws-category-copy p{font-size:12px;line-height:1.4;color:#697187;margin:0 0 9px}',
    '.ws-mission{background:#fff;border:1px solid var(--line);border-radius:9px;padding:13px;display:flex;flex-direction:column;gap:7px}',
    '.ws-mission-top{display:flex;justify-content:space-between;gap:8px;align-items:center}',
    '.ws-mission h3{font-size:16px;line-height:1.25;margin:0}.ws-mission p{font-size:12px;color:#606a7e;line-height:1.45;margin:0}',
    '.ws-level{font-size:10px;font-weight:850;letter-spacing:.5px;text-transform:uppercase;color:#727b91}',
    '.ws-done-pill{font-size:10px;font-weight:850;background:#e8f5eb;color:#2f7647;padding:4px 7px;border-radius:4px}',
    '.ws-mission .ws-small-btn{align-self:flex-start;margin-top:4px}',
    '.ws-msg{padding:15px;border-radius:8px;background:#f1f3ff;font-size:15px;line-height:1.45;margin-bottom:12px}',
    '.ws-bleep{display:flex;align-items:center;gap:9px;padding:7px 12px;background:#fff8e8;border-top:1px solid #f4e1bb;min-height:66px;flex:0 0 auto}',
    '.ws-bleepimg{flex:0 0 auto;line-height:0}',
    '.ws-bubble{background:#fff;border:1px solid #f1d89c;border-radius:8px;padding:7px 11px;font-size:12px;line-height:1.4;flex:1;min-width:0}',
    '.ws-btitle{font-size:10px;font-weight:900;color:#b66d12;text-transform:uppercase;letter-spacing:.8px;margin-bottom:2px}',
    '.ws-btext{color:#41475a}',
    '.ws-act{margin-top:5px;border-radius:5px;padding:5px 10px;font-size:11px;cursor:pointer;background:#4058c9;color:#fff;border:0;font-weight:800}',
    '.ws-hl{outline:3px solid #ffd45a;outline-offset:2px;box-shadow:0 0 0 5px rgba(255,212,59,.25)}',
    '.ws-mission-intro{max-width:700px;margin:0 auto;background:#fff;border:1px solid #e4e7f0;border-radius:10px;padding:16px}',
    '.ws-mission-intro h3{font-size:22px;margin:4px 0 8px;letter-spacing:-.5px}.ws-mission-intro p{font-size:14px;color:#5e677a;line-height:1.5}',
    '.ws-objective{padding:11px 13px;background:#f2f4ff;border-left:4px solid #5368cb;border-radius:5px;font-weight:750;font-size:14px;margin:12px 0}',
    '.ws-step-list{display:flex;gap:7px;flex-wrap:wrap;margin:13px 0}.ws-step-list span{font-size:11px;background:#f5f6fa;border:1px solid #e7e9ef;padding:6px 8px;border-radius:5px}',
    '.ws-detail{max-width:730px;margin:0 auto}',
    '.ws-back{border:0;background:transparent;color:#4058c9;font-size:12px;font-weight:850;padding:5px 0;margin-bottom:9px}',
    '.ws-detail-head{display:flex;gap:14px;align-items:flex-start;background:#fff;border:1px solid var(--line);border-radius:9px;padding:14px}',
    '.ws-detail-art{width:74px;height:74px;border-radius:9px;display:flex;align-items:center;justify-content:center;background:#f2f4fa;font-size:38px;overflow:hidden;flex:0 0 auto}',
    '.ws-detail-head h2{font-size:22px;line-height:1.2;margin:3px 0 6px;letter-spacing:-.5px}.ws-detail-head p{font-size:13px;line-height:1.45;color:#5c6579;margin:0}',
    '.ws-detail-section{background:#fff;border:1px solid var(--line);border-radius:8px;padding:13px;margin-top:10px}',
    '.ws-detail-section h3{font-size:14px;margin:0 0 9px}.ws-fact{display:flex;gap:8px;align-items:flex-start;padding:8px 0;border-top:1px solid #f0f1f5;font-size:13px;line-height:1.45;color:#4f586c}.ws-fact:first-of-type{border-top:0}.ws-fact-mark{width:20px;height:20px;background:#edf5ef;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;color:#2d8250;flex:0 0 auto;font-weight:900}',
    '.ws-choice-list{display:grid;gap:7px}.ws-choice{display:block;text-align:left;width:100%;border:1px solid #dfe3ed;background:#fff;border-radius:6px;padding:9px 11px;color:#424b60;font-size:12px;line-height:1.4}.ws-choice:hover{border-color:#7787cf;background:#f8f9ff}',
    '.ws-observe{width:100%;min-height:72px;resize:vertical;border:1px solid #d9deea;border-radius:6px;padding:9px;font-size:13px;color:#30384b;background:#fff}',
    '.ws-form-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}',
    '.ws-form-note{font-size:11px;color:#81899a;margin-top:5px}',
    '.ws-compare-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}',
    '.ws-compare-card{background:#fff;border:1px solid var(--line);border-radius:8px;padding:13px;min-width:0}',
    '.ws-compare-card h3{font-size:15px;margin:4px 0 7px}.ws-compare-card p{font-size:12px;color:#626c80;line-height:1.45}',
    '.ws-journal-card{display:grid;grid-template-columns:52px 1fr;gap:11px;background:#fff;border:1px solid var(--line);border-radius:8px;padding:12px;margin-bottom:9px}',
    '.ws-journal-art{height:52px;width:52px;display:flex;align-items:center;justify-content:center;background:#f3f4f8;border-radius:7px;font-size:26px}',
    '.ws-journal-copy h3{font-size:15px;margin:0 0 5px}.ws-journal-copy p{font-size:12px;line-height:1.45;color:#596276;margin:3px 0}.ws-journal-copy blockquote{border-left:3px solid #e6b25c;padding:4px 8px;margin:7px 0;font-size:12px;color:#454d60;background:#fffbf2}',
    '.ws-skill{margin:12px 0}.ws-skill-head{display:flex;justify-content:space-between;gap:10px;font-size:12px;font-weight:750;margin-bottom:5px}.ws-track{height:8px;border-radius:10px;background:#eceef4;overflow:hidden}.ws-fill{height:100%;background:#5a9a72;border-radius:10px;transition:width 180ms ease}',
    '.ws-stat-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}.ws-stat{background:#f4f5f9;border-radius:7px;padding:10px}.ws-stat strong{font-size:21px;display:block}.ws-stat span{font-size:10px;color:#6d768a;font-weight:750;text-transform:uppercase;letter-spacing:.4px}',
    '.ws-empty{padding:25px 15px;text-align:center;color:#697187;background:#fff;border:1px dashed #dce1eb;border-radius:8px}.ws-empty strong{display:block;color:#384158;font-size:15px;margin-bottom:5px}.ws-empty p{font-size:12px;line-height:1.5;margin:0 0 12px}',
    '.ws-compact .ws-bleepimg svg{width:38px;height:38px}.ws-compact .ws-main{padding:9px 10px}.ws-compact .ws-grid{grid-template-columns:1fr}.ws-compact .ws-category{padding:10px}.ws-compact .ws-home-feature{flex-wrap:wrap}.ws-compact .ws-compare-grid{grid-template-columns:1fr}',
    '@media(max-width:520px){.ws-grid{grid-template-columns:1fr}.ws-compare-grid{grid-template-columns:1fr}.ws-card{gap:9px;padding:9px}.ws-card-art{width:40px;height:40px;font-size:22px}.ws-title{font-size:15px}.ws-detail-art{width:58px;height:58px}.ws-detail-head h2{font-size:19px}.ws-stat strong{font-size:18px}}',
    '@media(prefers-reduced-motion:reduce){.ws *{scroll-behavior:auto!important;transition:none!important}}'
  ].join('\n');

  /* ---------- small pure helpers ---------- */
  function h(tag, cls, text, kids, style) {
    if (typeof kids === 'string') { style = kids; kids = null; }
    var n = el(tag, cls ? { 'class': cls } : {}, []);
    if (text !== null && text !== undefined && text !== '') n.textContent = text;
    if (style) n.setAttribute('style', style);
    if (Array.isArray(kids)) kids.forEach(function (k) { if (k) n.appendChild(k); });
    return n;
  }
  function clear(n) { while (n && n.firstChild) n.removeChild(n.firstChild); }
  function str(v, max) { return (typeof v === 'string' || typeof v === 'number') ? String(v).slice(0, max || 300) : ''; }
  function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function pretty(s) { return String(s || '').replace(/[-_]+/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
  function stem(t) { return (t.length > 3 && /s$/.test(t) && !/ss$/.test(t)) ? t.slice(0, -1) : t; }
  function tokens(q) {
    return String(q || '').toLowerCase().replace(/[.,!?;:"()\[\]{}]/g, ' ').split(/\s+/)
      .map(function (t) { return t.replace(/[^a-z0-9'-]/g, ''); })
      .filter(function (t) { return t && !STOP[t]; });
  }
  function lev(a, b) {
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }
  function parseFacts(value) {
    if (!Array.isArray(value)) return [];
    return value.map(function (f, i) {
      var text = typeof f === 'string' ? f : (f && typeof f === 'object' ? str(f.text || f.fact, 220) : '');
      return text ? { id: 'fact-' + i, text: text } : null;
    }).filter(Boolean).slice(0, 8);
  }
  function safeImage(value) {
    var src = str(value, 500).trim();
    if (!src || /^\s*javascript:/i.test(src) || /^data:/i.test(src)) return '';
    try {
      var u = new URL(src, document.baseURI);
      return (u.protocol === 'http:' || u.protocol === 'https:') ? src : '';
    } catch (e) { return ''; }
  }

  function normEntry(e, packId) {
    if (!e || typeof e !== 'object') return null;
    var kw = Array.isArray(e.keywords) ? e.keywords : (typeof e.keywords === 'string' ? e.keywords.split(/[,;]+/) : []);
    var vocab = Array.isArray(e.vocabulary) ? e.vocabulary : [];
    var o = {
      id: str(e.id, 80), title: str(e.title, 120), description: str(e.description, 400),
      keywords: kw.map(function (k) { return str(k, 60).toLowerCase().trim(); }).filter(Boolean).slice(0, 35),
      category: str(e.category, 40).toLowerCase(), website: str(e.website, 80), page: str(e.page, 80),
      siteName: str(e.websiteName || e.siteName, 60), pack: packId || '',
      facts: parseFacts(e.facts), vocabulary: vocab.map(function (v) { return str(v, 60); }).filter(Boolean).slice(0, 8),
      icon: str(e.icon, 8), image: safeImage(e.image || e.imageUrl || e.illustration)
    };
    if (!o.title || !o.website) return null;
    if (!o.id) o.id = o.website + '/' + (o.page || 'home');
    return o;
  }

  function parsePack(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.entries)) throw new Error('Bad pack format');
    var pid = str(data.packId, 60), sites = {};
    if (Array.isArray(data.websites)) {
      data.websites.forEach(function (w) {
        if (w && typeof w === 'object' && str(w.id, 80)) sites[str(w.id, 80)] = str(w.name, 60);
      });
    }
    var out = [];
    data.entries.forEach(function (e) {
      var n = normEntry(e, pid);
      if (n) { if (!n.siteName) n.siteName = sites[n.website] || ''; out.push(n); }
    });
    return { id: pid, entries: out };
  }

  function fetchJson(url) {
    var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, CONFIG.fetchTimeoutMs) : null;
    return fetch(url, { cache: 'no-cache', signal: ctl ? ctl.signal : undefined }).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }

  function entryWords(e) {
    var out = [];
    e.keywords.forEach(function (k) {
      out.push(k);
      k.split(/\s+/).forEach(function (p) { if (p) out.push(p); });
    });
    tokens(e.title).forEach(function (t) { out.push(t); });
    tokens(e.description).forEach(function (t) { out.push(t); });
    e.facts.forEach(function (f) { tokens(f.text).forEach(function (t) { out.push(t); }); });
    if (e.category) out.push(e.category);
    return out.map(stem);
  }

  function scoreEntry(e, terms, phrase) {
    var kws = entryWords(e), titleWords = tokens(e.title).map(stem);
    var cat = stem(e.category.toLowerCase()), desc = e.description.toLowerCase(), total = 0, matched = 0;
    if (phrase && norm(e.title).indexOf(phrase) > -1) total += 7;
    terms.forEach(function (t) {
      var x = t.term, sc = 0;
      if (kws.indexOf(x) > -1) sc = Math.max(sc, 5.5);
      if (titleWords.indexOf(x) > -1) sc = Math.max(sc, 6);
      if (cat === x) sc = Math.max(sc, 3);
      if (x.length >= 3) {
        kws.forEach(function (k) {
          if (k.indexOf(x) === 0 || (k.length >= 3 && x.indexOf(k) === 0)) sc = Math.max(sc, 3.5);
          else if (k.indexOf(x) > -1) sc = Math.max(sc, 2);
        });
        if (desc.indexOf(x) > -1) sc = Math.max(sc, 1.2);
      }
      if (sc > 0) matched++;
      total += sc * t.weight;
    });
    /* Reward results that cover more of the words in a multi-word search. */
    if (terms.length > 1) total += (matched / terms.length) * 2.5;
    return total;
  }

  function buildTerms(toks) {
    var seen = {}, out = [];
    function add(x, w) { if (!x || seen[x]) return; seen[x] = 1; out.push({ term: x, weight: w }); }
    toks.forEach(function (t) {
      var s = stem(t); add(s, 1);
      (SYNONYMS[s] || SYNONYMS[t] || []).forEach(function (syn) { add(stem(syn), 0.65); });
    });
    return out;
  }

  /* ============================================================
     Application
     ============================================================ */
  LCL.registerApp({
    id: 'wondersearch', title: 'WonderSearch', icon: 'wondersearch',
    w: 780, h: 590, minW: 380, minH: 380,
    help: 'Hi, I am Bleep! Search, investigate and save what you discover.',

    mount: function (root, ctx) {
      var S = {
        view: 'home', section: 'search', query: '', lastGood: '', firstQuery: null,
        tutorial: true, stage: 0, done: [false, false, false, false, false, false],
        praise: '', hint: false, justDone: false, extra: '', loadState: 'loading', failed: 0,
        entries: [], vocab: [], res: [], hasResults: false, destroyed: false, els: {},
        activeMission: null, compareIds: [], selectedEntry: null, factVerified: false,
        journal: [], profile: null, savedCurrent: false
      };

      function freshProfile() {
        return {
          skills: {
            keywords: { attempts: 0, successes: 0, score: 0 },
            refinement: { attempts: 0, successes: 0, score: 0 },
            relevance: { attempts: 0, successes: 0, score: 0 },
            comparison: { attempts: 0, successes: 0, score: 0 },
            retrieval: { attempts: 0, successes: 0, score: 0 },
            communication: { attempts: 0, successes: 0, score: 0 }
          },
          searches: 0, completedMissions: []
        };
      }

      function readStore(key, fallback) {
        try {
          var raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw) : fallback;
        } catch (e) { return fallback; }
      }
      function writeStore(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); return true; }
        catch (e) { return false; }
      }
      function load() {
        var old = readStore(CONFIG.storageKey, null);
        if (old && Array.isArray(old.done) && old.done.length === 6) S.done = old.done.map(Boolean);
        var first = S.done.indexOf(false); S.stage = first === -1 ? 5 : first;
        var journal = readStore(CONFIG.journalKey, []);
        S.journal = Array.isArray(journal) ? journal.filter(function (x) { return x && x.title; }).slice(0, 100) : [];
        var profile = readStore(CONFIG.profileKey, null), fresh = freshProfile();
        if (profile && typeof profile === 'object') {
          fresh.searches = Number(profile.searches) || 0;
          fresh.completedMissions = Array.isArray(profile.completedMissions) ? profile.completedMissions.filter(function (x) { return typeof x === 'string'; }) : [];
          if (profile.skills && typeof profile.skills === 'object') {
            Object.keys(fresh.skills).forEach(function (key) {
              var incoming = profile.skills[key];
              if (incoming && typeof incoming === 'object') {
                fresh.skills[key] = {
                  attempts: Math.max(0, Number(incoming.attempts) || 0),
                  successes: Math.max(0, Number(incoming.successes) || 0),
                  score: Math.max(0, Math.min(100, Number(incoming.score) || 0))
                };
              }
            });
          }
        }
        S.profile = fresh;
      }
      function saveProgress() { writeStore(CONFIG.storageKey, { done: S.done }); }
      function saveJournal() { writeStore(CONFIG.journalKey, S.journal); }
      function saveProfile() { writeStore(CONFIG.profileKey, S.profile); }
      function recordSkill(key, success) {
        if (!S.profile || !S.profile.skills[key]) return;
        var s = S.profile.skills[key]; s.attempts++;
        if (success) s.successes++;
        s.score = s.attempts ? Math.max(s.score, Math.round((s.successes / s.attempts) * 100)) : 0;
        saveProfile();
      }
      function missionById(id) {
        for (var i = 0; i < MISSIONS.length; i++) if (MISSIONS[i].id === id) return MISSIONS[i];
        return null;
      }
      function entryById(id) {
        for (var i = 0; i < S.entries.length; i++) if (S.entries[i].id === id) return S.entries[i];
        return null;
      }
      function categoryById(id) {
        for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return CATEGORIES[i];
        return null;
      }

      /* ---------- data packs ---------- */
      function buildIndex() {
        var v = {};
        S.entries.forEach(function (e) { entryWords(e).forEach(function (w) { if (w.indexOf(' ') < 0) v[w] = 1; }); });
        Object.keys(SYNONYMS).forEach(function (k) { v[k] = 1; });
        S.vocab = Object.keys(v);
      }
      function loadPacks() {
        /* Curated pages are already searchable; this only adds optional packs. */
        S.loadState = 'ready';
        var manifestUrl = new URL(CONFIG.manifestUrl, document.baseURI);
        fetchJson(manifestUrl.href).then(function (manifest) {
          var list = Array.isArray(manifest) ? manifest : (manifest && Array.isArray(manifest.packs) ? manifest.packs : null);
          if (!list) throw new Error('Bad manifest format: expected a packs array');
          var enabled = list.map(function (p) { return typeof p === 'string' ? { file: p } : p; }).filter(function (p) {
            return p && typeof p === 'object' && p.enabled !== false && (typeof p.file === 'string' || typeof p.url === 'string');
          });
          return Promise.all(enabled.map(function (pack) {
            var file = pack.file || pack.url, packUrl;
            try { packUrl = new URL(file, manifestUrl); }
            catch (e) { if (window.console) console.warn('[WonderSearch] invalid pack path', file, e); return Promise.resolve(null); }
            return fetchJson(packUrl.href).then(parsePack).catch(function (e) {
              if (window.console) console.warn('[WonderSearch] could not load pack', pack.id || file, e); return null;
            });
          }));
        }).catch(function (e) {
          if (window.console) console.warn('[WonderSearch] could not load manifest', manifestUrl.href, e);
          return [];
        }).then(function (packs) {
          if (S.destroyed) return;
          var ok = packs.filter(Boolean), all = [], seen = {};
          S.failed = packs.length - ok.length;
          /* Keep the curated mission catalogue available alongside data packs. */
          ok.forEach(function (p) { p.entries.forEach(function (e) { if (!seen[e.id]) { seen[e.id] = 1; all.push(e); } }); });
          BUILTIN_ENTRIES.forEach(function (e) {
            var n = normEntry(e, 'wondersearch-curated');
            if (n && !seen[n.id]) { seen[n.id] = 1; all.push(n); }
          });
          S.loadState = ok.length ? 'ready' : 'fallback';
          S.entries = all; buildIndex();
          if (S.els.status) S.els.status.textContent = statusText();
          if (S.view === 'results' || S.view === 'home') { if (S.view === 'results') fillResults(); refresh(); }
          if (S.section === 'discover' && S.view === 'discover') showDiscover();
        });
      }
      function statusText() {
        if (S.loadState === 'loading') return 'Getting extra discovery pages ready…';
        if (S.loadState === 'fallback') return 'The online library is taking a break. Your discovery books are ready offline.';
        if (S.failed > 0) return 'A few extra packs did not load, but the discovery library is ready.';
        return 'Your discovery library is ready.';
      }

      /* ---------- search ---------- */
      function rank(toks) {
        var terms = buildTerms(toks), scored = [], phrase = norm(toks.join(' '));
        S.entries.forEach(function (e) {
          var score = scoreEntry(e, terms, phrase);
          if (score > 0) scored.push({ entry: e, score: score });
        });
        scored.sort(function (a, b) { return b.score - a.score || (a.entry.title < b.entry.title ? -1 : 1); });
        return scored.slice(0, CONFIG.maxResults).map(function (x) { return x.entry; });
      }
      function correct(t) {
        var s = stem(t);
        if (SYNONYMS[s] || S.vocab.indexOf(s) > -1) return s;
        if (s.length >= 3 && S.vocab.some(function (w) { return w.indexOf(s) === 0; })) return s;
        var maxD = s.length <= 4 ? 1 : 2, best = null, bestD = 99;
        S.vocab.forEach(function (w) {
          if (Math.abs(w.length - s.length) > maxD) return;
          var d = lev(s, w); if (d <= maxD && d < bestD) { best = w; bestD = d; }
        });
        return best;
      }
      function search(q) {
        var toks = tokens(q);
        if (!toks.length) return { results: [], corrected: null };
        var r = rank(toks); if (r.length) return { results: r, corrected: null };
        var fixed = [], changed = false;
        toks.forEach(function (t) {
          var c = correct(t);
          if (c && c !== stem(t)) { changed = true; fixed.push(c); } else fixed.push(t);
        });
        if (changed) { r = rank(fixed); if (r.length) return { results: r, corrected: fixed.join(' ') }; }
        return { results: [], corrected: null };
      }
      function isMissionQueryReady(mission, query) {
        if (!mission || mission.task !== 'refine') return true;
        var words = tokens(query).map(stem);
        if (words.length < (mission.minWords || 2)) return false;
        return (mission.requiredKeywords || []).every(function (word) {
          var wanted = stem(word);
          return words.some(function (w) { return w === wanted || w.indexOf(wanted) === 0 || (SYNONYMS[w] || []).map(stem).indexOf(wanted) > -1; });
        });
      }
      function searchSuggestions(q) {
        var t = tokens(q).map(stem), out = [];
        var m = S.activeMission;
        if (m && m.suggestedKeywords) out = m.suggestedKeywords.slice();
        else if (t.length === 1) {
          var first = t[0];
          if (first === 'space' || first === 'planet') out = ['planets in our Solar System', 'how the Moon moves'];
          else if (first === 'panda') out = ['panda food', 'where pandas live'];
          else if (first === 'animal') out = ['animal habitats', 'what animals eat'];
          else if (first === 'ocean') out = ['ocean animals', 'coral reef habitat'];
          else out = [q + ' facts', q + ' habitat', q + ' how it works'];
        }
        return out.slice(0, 3);
      }

      /* ---------- Bleep and legacy guide ---------- */
      function say(text, title, action) {
        if (!S.els.bTitle) return;
        S.els.bTitle.textContent = title || 'Bleep says';
        S.els.bText.textContent = text;
        clear(S.els.bAct);
        if (action) {
          var b = h('button', 'ws-act', action.text); b.type = 'button'; b.addEventListener('click', action.fn); S.els.bAct.appendChild(b);
        }
      }
      function gentle(text) { say(text, 'No worries!'); }
      function stageMessage() {
        switch (S.stage) {
          case 0: return { t: 'Hi, I am Bleep! This is the search bar. Click inside it to begin.' };
          case 1: return { t: 'Type a useful word with the keyboard. Try dinosaurs, space or ocean!' };
          case 2: return { t: 'Press the orange Search button, or press Enter, to find some pages.' };
          case 3:
            if (S.loadState === 'loading') return { t: 'One moment, I am still getting the pages ready…' };
            if (!S.hasResults) return { t: 'I could not find pages for that word. Try another word, like dinosaurs.' };
            return { t: 'Look at the title, website and description. They give you clues about each result.', a: { text: 'I see them!', fn: function () { complete(3); } } };
          case 4: return { t: 'Choose a page that looks useful. You can investigate it or open its website.' };
          default:
            if (S.justDone) return { t: 'You did it all by yourself! You are a WonderSearch star. Keep investigating!', title: 'Hooray!' };
            if (S.hint) return { t: 'Try a new topic, search for it, then investigate a page that interests you.' };
            return { t: 'Your turn! Search for something new, investigate a page and save a discovery.', a: { text: 'Need a hint?', fn: function () { S.hint = true; refresh(); } } };
        }
      }
      function contextMessage() {
        if (S.view === 'home') return { t: 'Start with a word or a question. Then look at the titles and descriptions to decide which page is useful.' };
        if (S.view === 'results') {
          if (S.activeMission) {
            if (S.activeMission.task === 'refine' && !isMissionQueryReady(S.activeMission, S.query)) return { t: 'Good start. This search is still quite broad. Add a useful word from the mission, such as “food”, to make it more specific.' };
            if (S.activeMission.task === 'compare') return { t: 'Read two results carefully. Compare their titles and descriptions, then choose the page that answers our mystery.' };
            return { t: 'Look for a result that answers the mission question. Matching words are helpful, but read the description too.' };
          }
          if (!S.res.length) return { t: 'Try a different word or add one more detail to your search. A more specific search can help.' };
          if (tokens(S.query).length <= 1) return { t: 'This is a broad search. Add another useful word to help narrow the results.' };
          return { t: 'Which result is most useful for what you want to know? Read the description before opening it.' };
        }
        if (S.view === 'discover') return { t: 'Choose a mystery and I will help you investigate it. Some missions ask you to improve a search or compare pages.' };
        if (S.view === 'categories') return { t: 'Choose a discovery area. Each one uses the same search engine and has its own collection of topics.' };
        if (S.view === 'mission') return { t: 'Read the mission carefully. The question tells you what kind of information to look for.' };
        if (S.view === 'detail') {
          if (S.activeMission && S.selectedEntry && S.selectedEntry.id === S.activeMission.targetId && !S.factVerified) return { t: 'Read the facts. Which one answers our mission question? Choose it, then explain what you learned in your journal.' };
          if (S.activeMission && S.selectedEntry && S.selectedEntry.id !== S.activeMission.targetId) return { t: 'This page is interesting, but it does not answer our mission yet. Go back and look for a more relevant result.' };
          return { t: 'You found a page to investigate. Read a fact, put it into your own words and save it in your Wonder Journal.' };
        }
        if (S.view === 'compare') return { t: 'Compare the titles and descriptions. Which result gives the information needed for the question?' };
        if (S.view === 'journal') return { t: 'Your journal is a collection of discoveries. Revisit your notes whenever you like.' };
        if (S.view === 'progress') return { t: 'Your skills grow as you practise. Trying a different search is part of learning, not a mistake.' };
        return { t: 'Keep asking questions. Good searching is a way to learn, not just a way to find an answer.' };
      }

      function renderProgress() {
        var wrap = S.els.steps; clear(wrap);
        S.els.guideBtn.textContent = S.tutorial ? 'Guide: On' : 'Guide: Off';
        if (!S.tutorial) { S.els.stepLabel.textContent = 'Search and discovery'; return; }
        var reach = S.done.indexOf(false); if (reach === -1) reach = 5;
        STAGES.forEach(function (name, i) {
          var b = h('button', 'ws-dot' + (S.done[i] ? ' done' : '') + (i === S.stage ? ' cur' : ''), S.done[i] && i !== S.stage ? '✓' : String(i + 1));
          b.type = 'button'; b.setAttribute('aria-label', 'Guide stage ' + (i + 1) + ': ' + name); b.title = name;
          if (i > reach) b.disabled = true; else b.addEventListener('click', function () { goStage(i); });
          wrap.appendChild(b);
        });
        S.els.stepLabel.textContent = 'Getting started · ' + STAGES[S.stage];
      }
      function renderNav() {
        if (!S.els.nav) return;
        clear(S.els.nav);
        var items = [
          { id: 'search', label: 'Search' }, { id: 'discover', label: 'Search Detective' },
          { id: 'categories', label: 'Categories' }, { id: 'journal', label: 'Wonder Journal', count: S.journal.length },
          { id: 'progress', label: 'My Progress' }
        ];
        items.forEach(function (item) {
          var label = item.label + (item.count ? ' · ' + item.count : '');
          var b = h('button', 'ws-navbtn' + (S.section === item.id ? ' active' : ''), label);
          b.type = 'button'; b.setAttribute('aria-current', S.section === item.id ? 'page' : 'false');
          b.addEventListener('click', function () { navigate(item.id); }); S.els.nav.appendChild(b);
        });
      }
      function applyHighlight() {
        var old = root.querySelectorAll('.ws-hl'), i;
        for (i = 0; i < old.length; i++) old[i].classList.remove('ws-hl');
        if (!S.tutorial || S.section !== 'search') return;
        var target = null;
        if (S.stage === 0 || S.stage === 1) target = S.els.bar;
        else if (S.stage === 2) target = S.els.btn;
        else if (S.stage === 3) target = S.els.chips;
        else if (S.stage === 4) target = S.els.firstCard;
        if (target && target.style.display !== 'none') target.classList.add('ws-hl');
      }
      function refresh() {
        if (S.destroyed) return;
        renderProgress(); renderNav(); applyHighlight();
        var message;
        if (S.tutorial && S.section === 'search' && S.view !== 'detail' && !S.activeMission) message = stageMessage();
        else message = contextMessage();
        if (message) say((S.praise || '') + message.t + (S.extra ? ' ' + S.extra : ''), message.title || 'Bleep says', message.a);
        S.praise = ''; S.extra = '';
      }
      function complete(i) {
        if (!S.tutorial || S.stage !== i) return;
        S.done[i] = true; S.hint = false;
        if (i < 5) { S.stage = i + 1; S.praise = PRAISE[i % PRAISE.length]; }
        else { S.justDone = true; LCL.emit('wondersearch:challenge_completed', { query: S.query }); }
        saveProgress(); refresh();
      }
      function goStage(i) {
        S.stage = i; S.hint = false; S.praise = ''; S.justDone = false;
        if (i === 3 || i === 4) showResults(S.lastGood || CONFIG.sampleQuery); else showHome();
      }

      /* ---------- shared UI helpers ---------- */
      function makeButton(label, cls, fn) {
        var b = h('button', cls || 'ws-small-btn', label); b.type = 'button';
        if (fn) b.addEventListener('click', fn); return b;
      }
      function makeTag(label, colour) {
        var t = h('span', 'ws-tag', label);
        if (colour) t.style.background = colour;
        return t;
      }
      function highlightMatches(value, query) {
        var wrapper = h('span', ''), wanted = tokens(query).map(stem);
        String(value || '').split(/(\b[\w'-]+\b)/g).forEach(function (part) {
          if (!part) return;
          var key = stem(part.toLowerCase());
          wrapper.appendChild(h(wanted.indexOf(key) > -1 ? 'mark' : 'span', wanted.indexOf(key) > -1 ? 'ws-hit' : '', part));
        });
        return wrapper;
      }
      function addIllustration(parent, entry, className) {
        var art = h('div', className || 'ws-card-art');
        if (entry.image) {
          var img = document.createElement('img'); img.src = entry.image; img.alt = '';
          img.addEventListener('error', function () { if (img.parentNode) img.parentNode.removeChild(img); art.textContent = entry.icon || '✦'; });
          art.appendChild(img);
        } else art.textContent = entry.icon || '✦';
        parent.appendChild(art); return art;
      }
      function buildLogo(small) {
        var logo = h(small ? 'button' : 'div', small ? 'ws-logo' : 'ws-brandmark');
        'WonderSearch'.split('').forEach(function (c, i) { logo.appendChild(h('span', '', c, null, 'color:' + LOGO_COLOURS[i % LOGO_COLOURS.length])); });
        if (small) { logo.type = 'button'; logo.setAttribute('aria-label', 'WonderSearch home'); logo.addEventListener('click', showHome); }
        return logo;
      }
      function buildBar(prefill) {
        var bar = h('div', 'ws-bar'), input = document.createElement('input');
        input.type = 'search'; input.className = 'ws-input'; input.placeholder = 'Search for something you wonder about…';
        input.setAttribute('aria-label', 'Search for information'); input.setAttribute('autocomplete', 'off'); input.setAttribute('maxlength', '70'); input.value = prefill || '';
        var btn = h('button', 'ws-btn', 'Search'); btn.type = 'button';
        bar.appendChild(input); bar.appendChild(btn);
        bar.addEventListener('click', function (e) { if (e.target !== btn) input.focus(); });
        input.addEventListener('focus', function () {
          LCL.emit('wondersearch:focused');
          if (S.tutorial && S.stage === 0 && S.section === 'search' && !S.activeMission) complete(0);
        });
        input.addEventListener('input', function () {
          if (S.tutorial && S.stage === 1 && input.value.trim().length >= 1 && S.section === 'search' && !S.activeMission) complete(1);
        });
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); runSearch(input.value); } });
        btn.addEventListener('click', function () { runSearch(input.value); });
        S.els.bar = bar; S.els.input = input; S.els.btn = btn;
        return bar;
      }
      function buildChips(words) {
        var wrap = h('div', 'ws-chips');
        (words || CONFIG.suggestions).forEach(function (word, i) {
          var colour = CHIP_COLOURS[i % CHIP_COLOURS.length];
          var c = h('button', 'ws-chip', word, null, 'color:' + colour + ';border-color:' + colour);
          c.type = 'button';
          c.addEventListener('click', function () {
            if (S.tutorial && S.stage < 2 && !S.activeMission) { gentle('Let us go step by step. First click the search bar and type a word ourselves.'); return; }
            if (S.els.input) S.els.input.value = word;
            runSearch(word);
          });
          wrap.appendChild(c);
        });
        return wrap;
      }
      function pageHead(kicker, title, description) {
        return h('div', 'ws-page-head', null, [
          h('div', '', null, [h('div', 'ws-kicker', kicker), h('h2', '', title), h('p', '', description)])
        ]);
      }

      /* ---------- search views ---------- */
      function showHome() {
        S.section = 'search'; S.view = 'home'; S.els.chips = null; S.els.firstCard = null; S.els.list = null;
        clear(S.els.main);
        var status = h('div', 'ws-status', statusText()); S.els.status = status;
        var feature = h('div', 'ws-home-feature', null, [
          h('div', 'ws-feature-icon', '🔎'),
          h('div', 'ws-feature-copy', null, [h('strong', '', 'Try a Search Detective mission'), h('span', '', 'Solve a small mystery by searching, checking results and recording a discovery.')]),
          makeButton('Explore missions', 'ws-feature-btn', showDiscover)
        ]);
        S.els.main.appendChild(h('div', 'ws-home', null, [
          h('div', 'ws-home-kicker', 'A little curiosity goes a long way'),
          buildLogo(false),
          h('div', 'ws-tagline', 'What would you like to discover today?'),
          buildBar(''),
          buildChips(), feature, status
        ]));
        refresh();
      }
      function missionBanner() {
        var m = S.activeMission; if (!m) return null;
        var cat = categoryById(m.category);
        var box = h('div', 'ws-mission-banner', null, [
          h('div', 'ws-mission-symbol', cat ? cat.icon : '🔎'),
          h('div', '', null, [h('strong', '', 'MISSION · ' + m.title), h('p', '', m.objective)])
        ]);
        var chips = h('div', '');
        (m.suggestedKeywords || []).slice(0, 3).forEach(function (word) {
          var b = h('button', 'ws-chip', word); b.type = 'button';
          b.addEventListener('click', function () { if (S.els.input) S.els.input.value = word; runSearch(word); }); chips.appendChild(b);
        });
        box.lastChild.appendChild(chips);
        return box;
      }
      function showResults(q) {
        S.section = 'search'; S.view = 'results'; S.query = q; S.els.status = null; S.els.chips = null;
        clear(S.els.main); S.els.list = h('div', 'ws-list');
        S.els.main.appendChild(h('div', 'ws-rhead', null, [buildLogo(true), buildBar(q)]));
        if (S.activeMission) S.els.main.appendChild(missionBanner());
        S.els.main.appendChild(S.els.list);
        fillResults(); refresh();
      }
      function fillResults() {
        var list = S.els.list; if (!list) return;
        clear(list); S.hasResults = false; S.els.chips = null; S.els.firstCard = null;
        if (!S.entries.length && S.loadState === 'loading') { list.appendChild(h('div', 'ws-msg', 'Getting the discovery library ready… one moment please.')); return; }
        var out = search(S.query); S.res = out.results;
        if (S.loadState === 'fallback') list.appendChild(h('div', 'ws-notice', 'The online library is offline, so these results come from the built-in discovery books.'));
        if (!out.results.length) {
          list.appendChild(h('div', 'ws-msg', 'I could not find a page for “' + S.query + '”. Try another word or add a little more detail.'));
          list.appendChild(buildChips(searchSuggestions(S.query)));
          LCL.emit('wondersearch:results_viewed', { query: S.query, count: 0 }); return;
        }
        S.hasResults = true; S.lastGood = S.query;
        if (out.corrected) list.appendChild(h('div', 'ws-notice', 'I spotted a possible spelling. Here are results for “' + out.corrected + '”.'));
        list.appendChild(h('div', 'ws-count', 'I found ' + out.results.length + (out.results.length === 1 ? ' page' : ' pages') + ' for “' + S.query + '”'));
        var explain = h('div', 'ws-explain', null, [
          h('span', '', '1. Title · what the page is', null, 'background:#dbe4ff;color:#1a56db'),
          h('span', '', '2. Source · where it lives', null, 'background:#d3f9d8;color:#2f7d3a'),
          h('span', '', '3. Description · what is inside', null, 'background:#e9ecef;color:#495057')
        ]);
        S.els.chips = explain; list.appendChild(explain);
        var actions = h('div', 'ws-form-row');
        if (out.results.length >= 2) {
          var compare = makeButton('Compare selected (' + S.compareIds.length + '/2)', 'ws-small-btn' + (S.compareIds.length === 2 ? ' primary' : ''), function () {
            if (S.compareIds.length !== 2) { gentle('Choose two result cards using their Compare buttons first.'); return; }
            showCompare();
          });
          actions.appendChild(compare);
          list.appendChild(actions);
        }
        if (S.activeMission && S.activeMission.task === 'refine' && !isMissionQueryReady(S.activeMission, S.query)) {
          list.appendChild(h('div', 'ws-notice', 'This search is a good start. Add a word such as “food” to make it more useful for the mission.'));
          list.appendChild(buildChips(searchSuggestions(S.query)));
        } else if (!S.activeMission && tokens(S.query).length <= 1) {
          list.appendChild(h('div', 'ws-notice', 'Tip: one word can be broad. Add another useful word to narrow your search.'));
          list.appendChild(buildChips(searchSuggestions(S.query)));
        }
        out.results.forEach(function (entry, i) {
          var card = buildCard(entry);
          if (i === 0) S.els.firstCard = card;
          list.appendChild(card);
        });
        LCL.emit('wondersearch:results_viewed', { query: S.query, count: out.results.length });
      }
      function buildCard(entry) {
        var site = entry.siteName || pretty(entry.website);
        var colour = CHIP_COLOURS[(entry.website.length + entry.website.charCodeAt(0)) % CHIP_COLOURS.length];
        var card = h('article', 'ws-card');
        card.setAttribute('aria-label', entry.title + ' search result');
        card.setAttribute('data-entry-id', entry.id);
        addIllustration(card, entry, 'ws-card-art');
        var body = h('div', 'ws-card-body');
        body.appendChild(h('div', 'ws-site', null, [h('span', 'ws-fav', site.charAt(0).toUpperCase(), null, 'background:' + colour), h('span', '', site + (entry.page ? '  ›  ' + pretty(entry.page) : ''))]));
        body.appendChild(h('div', 'ws-title', null, [highlightMatches(entry.title, S.query)]));
        body.appendChild(h('div', 'ws-desc', null, [highlightMatches(entry.description, S.query)]));
        var meta = h('div', 'ws-meta');
        meta.appendChild(makeTag(pretty(entry.category || 'discovery')));
        (entry.keywords || []).slice(0, 2).forEach(function (word) { meta.appendChild(makeTag(word)); });
        body.appendChild(meta);
        var actions = h('div', 'ws-card-actions');
        actions.appendChild(makeButton('Investigate', 'ws-small-btn primary', function () { openResult(entry); }));
        actions.appendChild(makeButton(S.compareIds.indexOf(entry.id) > -1 ? 'Added to compare ✓' : 'Compare', 'ws-small-btn', function () { toggleCompare(entry); }));
        body.appendChild(actions); card.appendChild(body);
        card.addEventListener('click', function (e) {
          if (e.target && e.target.closest && e.target.closest('button')) return;
          openResult(entry);
        });
        return card;
      }
      function runSearch(raw) {
        var q = String(raw || '').replace(/\s+/g, ' ').trim();
        if (!q) { gentle('The search box is empty. Type a word or a question, then press Search.'); return; }
        if (S.tutorial && S.stage < 2 && !S.activeMission && S.section === 'search' && S.view === 'home') {
          gentle('Nice try! Let us go step by step. Click the search bar and type a word first.'); return;
        }
        if (S.tutorial && S.section === 'search' && S.stage === 1 && !S.activeMission) complete(1);
        var was = S.stage; S.justDone = false; S.query = q;
        if (tokens(q).length) {
          S.profile.searches++;
          recordSkill('keywords', search(q).results.length > 0);
          saveProfile();
        }
        if (S.activeMission && S.activeMission.task === 'refine' && isMissionQueryReady(S.activeMission, q)) recordSkill('refinement', true);
        LCL.emit('wondersearch:searched', { query: q, missionId: S.activeMission ? S.activeMission.id : null });
        showResults(q);
        if (S.tutorial && !S.activeMission && was === 2) { S.firstQuery = norm(q); complete(2); }
        else if (S.tutorial && !S.activeMission && was === 5 && S.firstQuery && norm(q) === S.firstQuery) gentle('That is the same word as before. Try a brand-new topic.');
      }

      /* ---------- detail, result exploration and journal ---------- */
      function navigateBackToResults() { showResults(S.query || CONFIG.sampleQuery); }
      function openResult(entry) {
        if (S.activeMission) {
          if (S.activeMission.task === 'refine' && !isMissionQueryReady(S.activeMission, S.query)) {
            gentle('Before opening a page, add a more specific word to your search. Try “' + (S.activeMission.refinedQuery || S.activeMission.suggestedKeywords[0]) + '”.'); return;
          }
          if (S.activeMission.task === 'compare') {
            gentle('This mission asks you to compare two pages. Add two results to your comparison first.'); return;
          }
          if (entry.id !== S.activeMission.targetId) {
            gentle('That page has some matching words, but does it answer our mystery? Look for a result about “' + S.activeMission.title + '”.'); return;
          }
          recordSkill('relevance', true);
        }
        S.selectedEntry = entry; S.factVerified = false; S.savedCurrent = false;
        LCL.emit('wondersearch:result_selected', { id: entry.id, title: entry.title, query: S.query, from: 'wondersearch' });
        showDetail(entry);
        if (S.tutorial && S.stage === 4 && !S.activeMission) complete(4);
      }
      function launchExplorer(entry) {
        var detail = { id: entry.id, website: entry.website, page: entry.page, title: entry.title, query: S.query, from: 'wondersearch' };
        var available = null;
        try {
          if (typeof LCL.hasApp === 'function') available = !!LCL.hasApp(CONFIG.webAppId);
          else if (typeof LCL.getApp === 'function') available = !!LCL.getApp(CONFIG.webAppId);
          else {
            var reg = LCL.apps || LCL.registry;
            if (Array.isArray(reg)) available = reg.some(function (a) { return a && a.id === CONFIG.webAppId; });
            else if (reg && typeof reg.has === 'function') available = !!reg.has(CONFIG.webAppId);
            else if (reg && typeof reg === 'object') available = CONFIG.webAppId in reg;
          }
        } catch (e) { available = null; }
        if (available === false) { gentle('The Web Explorer is not ready yet, but you can still read and save this discovery here.'); return false; }
        try { LCL.openApp(CONFIG.webAppId, detail); return true; }
        catch (e) { if (window.console) console.warn('[WonderSearch] could not open Web Explorer', e); gentle('The Web Explorer could not open this page just now. You can still investigate the facts here.'); return false; }
      }
      function showDetail(entry) {
        S.section = 'search'; S.view = 'detail'; S.selectedEntry = entry;
        clear(S.els.main);
        var wrap = h('div', 'ws-detail');
        wrap.appendChild(makeButton('← Back to results', 'ws-back', navigateBackToResults));
        var head = h('div', 'ws-detail-head'); addIllustration(head, entry, 'ws-detail-art');
        head.appendChild(h('div', '', null, [h('div', 'ws-kicker', pretty(entry.category || 'discovery') + ' · ' + (entry.siteName || pretty(entry.website))), h('h2', '', entry.title), h('p', '', entry.description)]));
        wrap.appendChild(head);
        var facts = h('section', 'ws-detail-section'); facts.appendChild(h('h3', '', 'Useful facts'));
        if (entry.facts && entry.facts.length) {
          entry.facts.forEach(function (fact, i) { facts.appendChild(h('div', 'ws-fact', null, [h('span', 'ws-fact-mark', String(i + 1)), h('span', '', fact.text)])); });
        } else facts.appendChild(h('p', 'ws-desc', 'Read the description carefully. Look for the sentence that gives you the information you need.'));
        wrap.appendChild(facts);
        if (entry.vocabulary && entry.vocabulary.length) {
          var vocab = h('section', 'ws-detail-section'); vocab.appendChild(h('h3', '', 'Words to know'));
          var tags = h('div', 'ws-meta'); entry.vocabulary.forEach(function (word) { tags.appendChild(makeTag(word)); }); vocab.appendChild(tags); wrap.appendChild(vocab);
        }
        var active = S.activeMission;
        var isTarget = active && entry.id === active.targetId;
        if (active && isTarget) {
          var quiz = h('section', 'ws-detail-section');
          quiz.appendChild(h('h3', '', 'Which fact answers our mission?'));
          quiz.appendChild(h('p', 'ws-desc', active.objective));
          if (!S.factVerified) {
            var choices = h('div', 'ws-choice-list');
            active.options.forEach(function (option) {
              choices.appendChild(makeButton(option, 'ws-choice', function () {
                if (norm(option) === norm(active.answer)) {
                  S.factVerified = true; recordSkill('retrieval', true); say('That fact answers the question. Now explain it in your own words and save your discovery.', 'Great discovery!');
                  showDetail(entry);
                } else { gentle('Not quite. Read the facts again and look for the sentence that answers the question directly.'); }
              }));
            });
            quiz.appendChild(choices);
          } else {
            quiz.appendChild(h('div', 'ws-notice', '✓ That is the useful fact. Now tell us what you discovered in your own words.'));
          }
          wrap.appendChild(quiz);
        } else if (active && !isTarget) {
          wrap.appendChild(h('div', 'ws-notice', 'This result is interesting, but it does not answer the current mission. Return to the results to find a better match.'));
        }
        if (!active || isTarget) {
          var journal = h('section', 'ws-detail-section'); journal.appendChild(h('h3', '', active ? 'Write your discovery' : 'Add this to your Wonder Journal'));
          journal.appendChild(h('p', 'ws-desc', active ? (active.journalPrompt || 'I discovered that…') : 'What would you tell a friend about this page? Put the discovery into your own words.'));
          var observation = document.createElement('textarea'); observation.className = 'ws-observe'; observation.setAttribute('aria-label', 'Write your discovery in your own words');
          observation.placeholder = active ? (active.journalPrompt || 'I discovered that…') : 'I discovered that…';
          journal.appendChild(observation); S.els.observation = observation;
          var row = h('div', 'ws-form-row');
          row.appendChild(makeButton(S.savedCurrent ? 'Saved ✓' : (active ? 'Save discovery & finish mission' : 'Save to Wonder Journal'), 'ws-small-btn primary', function () { saveCurrentDiscovery(entry); }));
          row.appendChild(makeButton('Open in Web Explorer ↗', 'ws-small-btn', function () {
            var ok = launchExplorer(entry);
            if (ok && S.tutorial && S.stage === 4 && !S.activeMission) complete(4);
            else if (ok && S.tutorial && S.stage === 5 && !S.activeMission) complete(5);
          }));
          journal.appendChild(row);
          journal.appendChild(h('div', 'ws-form-note', 'Your journal is saved on this device. You can come back to it later.'));
          wrap.appendChild(journal);
        } else {
          wrap.appendChild(makeButton('← Choose another result', 'ws-small-btn', navigateBackToResults));
        }
        S.els.main.appendChild(wrap); refresh();
      }
      function saveCurrentDiscovery(entry) {
        var m = S.activeMission, isTarget = m && entry.id === m.targetId;
        if (isTarget && !S.factVerified) { gentle('Choose the fact that answers the mission before saving your discovery.'); return; }
        var note = S.els.observation ? S.els.observation.value.replace(/\s+/g, ' ').trim() : '';
        if (note.length < 3) { gentle('Add a few words in your own words before saving. Even one short sentence is a good start.'); if (S.els.observation) S.els.observation.focus(); return; }
        var factText = isTarget ? m.answer : (entry.facts[0] ? entry.facts[0].text : entry.description);
        S.journal.unshift({ id: 'journal-' + Date.now() + '-' + Math.floor(Math.random() * 10000), entryId: entry.id, title: entry.title, icon: entry.icon, category: entry.category, fact: factText, observation: note, query: S.query, missionId: m ? m.id : '', savedAt: new Date().toISOString() });
        S.journal = S.journal.slice(0, 100); saveJournal(); recordSkill('communication', true); S.savedCurrent = true;
        LCL.emit('wondersearch:discovery_saved', { entryId: entry.id, missionId: m ? m.id : null });
        if (isTarget) {
          S.profile.completedMissions = S.profile.completedMissions || [];
          if (S.profile.completedMissions.indexOf(m.id) < 0) S.profile.completedMissions.push(m.id);
          saveProfile();
          LCL.emit('wondersearch:mission_completed', { missionId: m.id, query: S.query });
          S.activeMission = null; S.compareIds = []; S.factVerified = false;
          say('You solved the mystery and saved your discovery. Fantastic searching!', 'Mission complete!');
          showDiscover();
        } else {
          say('Saved! Your discovery is now in your Wonder Journal.', 'Nice work!');
          if (S.tutorial && S.stage === 5) complete(5);
          showDetail(entry);
        }
      }

      /* ---------- compare results ---------- */
      function toggleCompare(entry) {
        var index = S.compareIds.indexOf(entry.id);
        if (index > -1) S.compareIds.splice(index, 1);
        else {
          if (S.compareIds.length >= 2) S.compareIds.shift();
          S.compareIds.push(entry.id);
        }
        fillResults(); refresh();
      }
      function showCompare() {
        if (S.compareIds.length !== 2) { gentle('Choose two results to compare.'); return; }
        var a = entryById(S.compareIds[0]), b = entryById(S.compareIds[1]);
        if (!a || !b) { S.compareIds = []; navigateBackToResults(); return; }
        S.section = 'search'; S.view = 'compare'; clear(S.els.main);
        var wrap = h('div', 'ws-detail');
        wrap.appendChild(makeButton('← Back to results', 'ws-back', navigateBackToResults));
        wrap.appendChild(pageHead('LOOK CLOSER', 'Compare your results', 'Read both descriptions. Choose the one that is more useful for your question.'));
        var grid = h('div', 'ws-compare-grid');
        [a, b].forEach(function (entry) {
          var card = h('div', 'ws-compare-card'); addIllustration(card, entry, 'ws-card-art');
          card.appendChild(h('div', 'ws-kicker', pretty(entry.category)));
          card.appendChild(h('h3', '', entry.title)); card.appendChild(h('p', '', entry.description));
          card.appendChild(makeButton('This result is more useful', 'ws-small-btn primary', function () { chooseComparedResult(entry); }));
          grid.appendChild(card);
        });
        wrap.appendChild(grid); S.els.main.appendChild(wrap); refresh();
      }
      function chooseComparedResult(entry) {
        if (S.activeMission && S.activeMission.task === 'compare' && entry.id !== S.activeMission.targetId) {
          gentle('Good comparison attempt. Check the question again: we need the page about how many planets go around the Sun.'); return;
        }
        recordSkill('comparison', true); recordSkill('relevance', true); S.selectedEntry = entry; S.factVerified = false; S.savedCurrent = false;
        if (S.activeMission && S.activeMission.task === 'compare') openComparedMissionResult(entry);
        else { S.activeMission = null; showDetail(entry); }
      }
      function openComparedMissionResult(entry) {
        S.selectedEntry = entry; showDetail(entry);
      }

      /* ---------- Search Detective ---------- */
      function startMission(mission) {
        S.activeMission = mission; S.compareIds = []; S.factVerified = false; S.savedCurrent = false;
        S.query = mission.initialQuery; showResults(mission.initialQuery);
        LCL.emit('wondersearch:mission_started', { missionId: mission.id });
      }
      function recommendedMission() {
        var completed = S.profile.completedMissions;
        var refinement = S.profile.skills.refinement.score;
        var comparison = S.profile.skills.comparison.score;
        if (completed.indexOf('penguin-home') < 0) return 'penguin-home';
        if (refinement < 60 && completed.indexOf('panda-menu') < 0) return 'panda-menu';
        if (comparison < 60 && completed.indexOf('planet-or-moon') < 0 && completed.length >= 2) return 'planet-or-moon';
        for (var i = 0; i < MISSIONS.length; i++) if (completed.indexOf(MISSIONS[i].id) < 0) return MISSIONS[i].id;
        return MISSIONS[0].id;
      }
      function showDiscover() {
        S.section = 'discover'; S.view = 'discover'; S.els.status = null; clear(S.els.main);
        var wrap = h('div', ''); wrap.appendChild(pageHead('SEARCH DETECTIVE', 'Choose a mystery', 'Every mission starts with a question. Search for clues, decide which results are useful and record what you learn.'));
        var recommendedId = recommendedMission();
        var recommended = missionById(recommendedId);
        if (recommended && S.profile.completedMissions.length < MISSIONS.length) {
          wrap.appendChild(h('div', 'ws-notice', 'Bleep’s suggested next mission: ' + recommended.title + '. It gives you a chance to practise the next useful search skill.'));
        }
        var grid = h('div', 'ws-grid');
        MISSIONS.slice().sort(function (a, b) { return a.id === recommendedId ? -1 : (b.id === recommendedId ? 1 : 0); }).forEach(function (mission) {
          var done = S.profile.completedMissions.indexOf(mission.id) > -1;
          var cat = categoryById(mission.category);
          var card = h('article', 'ws-mission');
          card.appendChild(h('div', 'ws-mission-top', null, [h('span', 'ws-level', (cat ? cat.label + ' · ' : '') + mission.level), done ? h('span', 'ws-done-pill', 'SOLVED ✓') : (mission.id === recommendedId ? h('span', 'ws-done-pill', 'SUGGESTED') : h('span', '', ''))]));
          card.appendChild(h('h3', '', mission.title)); card.appendChild(h('p', '', mission.intro));
          card.appendChild(h('p', '', 'Your task: ' + mission.criteria));
          card.appendChild(makeButton(done ? 'Investigate again' : 'Start mission →', 'ws-small-btn primary', function () { S.activeMission = mission; S.compareIds = []; S.factVerified = false; showMissionIntro(mission); }));
          grid.appendChild(card);
        });
        wrap.appendChild(grid); S.els.main.appendChild(wrap); refresh();
      }
      function showMissionIntro(mission) {
        S.section = 'discover'; S.view = 'mission'; clear(S.els.main);
        var cat = categoryById(mission.category), wrap = h('div', 'ws-mission-intro');
        wrap.appendChild(makeButton('← All missions', 'ws-back', showDiscover));
        wrap.appendChild(h('div', 'ws-kicker', (cat ? cat.label : 'SEARCH DETECTIVE') + ' · ' + mission.level));
        wrap.appendChild(h('h3', '', mission.title)); wrap.appendChild(h('p', '', mission.intro));
        wrap.appendChild(h('div', 'ws-objective', mission.objective));
        wrap.appendChild(h('p', 'ws-desc', 'Suggested search words'));
        wrap.appendChild(buildChips(mission.suggestedKeywords));
        wrap.appendChild(h('div', 'ws-step-list', null, [h('span', '', '1 · Search'), h('span', '', '2 · Check results'), h('span', '', '3 · Explain your discovery')]));
        wrap.appendChild(makeButton('Start searching →', 'ws-small-btn primary', function () { startMission(mission); }));
        if (mission.hint) wrap.appendChild(h('div', 'ws-form-note', 'Bleep’s hint: ' + mission.hint));
        S.els.main.appendChild(wrap); refresh();
      }

      /* ---------- discovery categories ---------- */
      function showCategories() {
        S.section = 'categories'; S.view = 'categories'; clear(S.els.main);
        var wrap = h('div', ''); wrap.appendChild(pageHead('DISCOVERY AREAS', 'Follow your curiosity', 'Browse a topic, then use search to find the page that answers your question.'));
        var grid = h('div', 'ws-grid');
        CATEGORIES.forEach(function (cat) {
          var card = h('article', 'ws-category', null, null, '--cat:' + cat.colour);
          card.appendChild(h('div', 'ws-category-symbol', cat.icon));
          var copy = h('div', 'ws-category-copy'); copy.appendChild(h('h3', '', cat.title)); copy.appendChild(h('p', '', cat.description));
          var count = S.entries.filter(function (e) { return e.category === cat.id || (cat.id === 'animals' && e.category === 'dinosaurs'); }).length;
          copy.appendChild(h('div', 'ws-form-note', count + ' discovery pages in this area'));
          copy.appendChild(makeButton('Search this area →', 'ws-small-btn', function () { S.activeMission = null; S.compareIds = []; runSearch(cat.search); }));
          card.appendChild(copy); grid.appendChild(card);
        });
        wrap.appendChild(grid); S.els.main.appendChild(wrap); refresh();
      }

      /* ---------- Wonder Journal ---------- */
      function journalDate(value) {
        if (!value || typeof value !== 'string') return 'Date not recorded';
        var datePart = value.slice(0, 10);
        return /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart : 'Date not recorded';
      }
      function showJournal() {
        S.section = 'journal'; S.view = 'journal'; clear(S.els.main);
        var wrap = h('div', ''); wrap.appendChild(pageHead('YOUR COLLECTION', 'Wonder Journal', 'A scrapbook of the things you have investigated and the ideas you wrote in your own words.'));
        if (!S.journal.length) {
          wrap.appendChild(h('div', 'ws-empty', null, [h('strong', '', 'Your journal is waiting for its first discovery.'), h('p', '', 'Investigate a result, write what you learned and save it here.'), makeButton('Find a discovery', 'ws-small-btn primary', showHome)]));
        } else {
          S.journal.forEach(function (item) {
            var card = h('article', 'ws-journal-card'); card.appendChild(h('div', 'ws-journal-art', item.icon || '✦'));
            var copy = h('div', 'ws-journal-copy'); copy.appendChild(h('h3', '', item.title));
            copy.appendChild(h('p', '', item.fact || 'A saved discovery'));
            if (item.observation) copy.appendChild(h('blockquote', '', '“' + item.observation + '”'));
            copy.appendChild(h('p', '', 'Search: ' + (item.query || 'Not recorded') + ' · Saved: ' + journalDate(item.savedAt) + (item.missionId ? ' · Mission discovery' : '')));
            var row = h('div', 'ws-form-row');
            row.appendChild(makeButton('Read page again', 'ws-small-btn', function () { var e = entryById(item.entryId); if (e) { S.activeMission = null; showDetail(e); } else gentle('This page is no longer in the loaded library. Your journal note is still here.'); }));
            row.appendChild(makeButton('Remove', 'ws-small-btn', function () {
              S.journal = S.journal.filter(function (x) { return x.id !== item.id; }); saveJournal(); showJournal();
            }));
            copy.appendChild(row); card.appendChild(copy); wrap.appendChild(card);
          });
        }
        S.els.main.appendChild(wrap); refresh();
      }

      /* ---------- progress and skill assessment ---------- */
      var SKILL_LABELS = [
        ['keywords', 'Choosing useful keywords', 'Picking words that describe the thing you want to find.'],
        ['refinement', 'Making a search specific', 'Adding details that help narrow a broad search.'],
        ['relevance', 'Spotting useful results', 'Checking whether a page answers the question.'],
        ['comparison', 'Comparing pages', 'Using titles and descriptions to choose between results.'],
        ['retrieval', 'Finding information', 'Locating a fact that answers a question.'],
        ['communication', 'Explaining a discovery', 'Putting new information into your own words.']
      ];
      function showProgress() {
        S.section = 'progress'; S.view = 'progress'; clear(S.els.main);
        var wrap = h('div', ''); wrap.appendChild(pageHead('YOUR LEARNING JOURNEY', 'My Progress', 'This is about practice and discovery, not speed. Each useful search helps you build a skill.'));
        var done = S.profile.completedMissions.length;
        wrap.appendChild(h('div', 'ws-stat-row', null, [
          h('div', 'ws-stat', null, [h('strong', '', String(done)), h('span', '', 'Missions solved')]),
          h('div', 'ws-stat', null, [h('strong', '', String(S.journal.length)), h('span', '', 'Journal notes')]),
          h('div', 'ws-stat', null, [h('strong', '', String(S.profile.searches)), h('span', '', 'Searches tried')])
        ]));
        var skills = h('section', 'ws-detail-section'); skills.appendChild(h('h3', '', 'Your search skills'));
        SKILL_LABELS.forEach(function (item) {
          var skill = S.profile.skills[item[0]], box = h('div', 'ws-skill');
          box.appendChild(h('div', 'ws-skill-head', null, [h('span', '', item[1]), h('span', '', skill.score + '%')]));
          box.appendChild(h('div', 'ws-track', null, [h('div', 'ws-fill', null, null, 'width:' + skill.score + '%') ]));
          box.appendChild(h('div', 'ws-form-note', item[2] + ' · ' + skill.attempts + ' practice moments'));
          skills.appendChild(box);
        });
        wrap.appendChild(skills);
        var missions = h('section', 'ws-detail-section'); missions.appendChild(h('h3', '', 'Missions explored'));
        MISSIONS.forEach(function (m) {
          var solved = S.profile.completedMissions.indexOf(m.id) > -1;
          missions.appendChild(h('div', 'ws-fact', null, [h('span', 'ws-fact-mark', solved ? '✓' : '·'), h('span', '', m.title + (solved ? ' · Solved' : ' · Ready to try'))]));
        });
        wrap.appendChild(missions);
        wrap.appendChild(makeButton('Try another mission →', 'ws-small-btn primary', showDiscover));
        S.els.main.appendChild(wrap); refresh();
      }

      /* ---------- navigation and app lifecycle ---------- */
      function navigate(section) {
        S.activeMission = null; S.compareIds = []; S.factVerified = false;
        if (section === 'search') showHome();
        else if (section === 'discover') showDiscover();
        else if (section === 'categories') showCategories();
        else if (section === 'journal') showJournal();
        else if (section === 'progress') showProgress();
      }
      function fit() { S.els.wrap.classList.toggle('ws-compact', S.els.wrap.clientWidth < 520); }

      if (!document.getElementById('ws-style')) {
        var style = document.createElement('style'); style.id = 'ws-style'; style.textContent = CSS; document.head.appendChild(style);
      }
      var wrap = h('div', 'ws'); S.els.wrap = wrap;
      var top = h('div', 'ws-top');
      S.els.steps = h('div', 'ws-steps'); S.els.stepLabel = h('div', 'ws-steplabel');
      S.els.guideBtn = h('button', 'ws-guide', 'Guide: On'); S.els.guideBtn.type = 'button';
      S.els.guideBtn.addEventListener('click', function () { S.tutorial = !S.tutorial; S.hint = false; S.praise = ''; refresh(); });
      top.appendChild(S.els.steps); top.appendChild(S.els.stepLabel); top.appendChild(S.els.guideBtn);
      S.els.nav = h('nav', 'ws-nav'); S.els.nav.setAttribute('aria-label', 'WonderSearch sections');
      S.els.main = h('main', 'ws-main');
      var bleepImg = h('div', 'ws-bleepimg'); bleepImg.innerHTML = BLEEP_SVG;
      S.els.bTitle = h('div', 'ws-btitle', 'Bleep says'); S.els.bText = h('div', 'ws-btext'); S.els.bAct = h('div', 'ws-bact');
      var bleep = h('div', 'ws-bleep', null, [bleepImg, h('div', 'ws-bubble', null, [S.els.bTitle, S.els.bText, S.els.bAct])]);
      bleep.setAttribute('aria-live', 'polite');
      wrap.appendChild(top); wrap.appendChild(S.els.nav); wrap.appendChild(S.els.main); wrap.appendChild(bleep); root.appendChild(wrap);

      load();
      S.entries = BUILTIN_ENTRIES.map(function (e) { return normEntry(e, 'wondersearch-curated'); }).filter(Boolean);
      S.loadState = 'fallback'; buildIndex();
      showHome(); fit(); loadPacks();
      return {
        onOpen: function (args) {
          fit();
          if (args && typeof args.query === 'string' && args.query.trim()) {
            if (S.tutorial && S.stage < 2) { refresh(); return; }
            S.activeMission = null; runSearch(args.query);
          } else refresh();
        },
        onResize: function () { fit(); },
        destroy: function () {
          S.destroyed = true;
          if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
          if (!document.querySelector('.ws')) {
            var style = document.getElementById('ws-style'); if (style && style.parentNode) style.parentNode.removeChild(style);
          }
        }
      };
    }
  });
})();
