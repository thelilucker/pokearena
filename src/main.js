import '@fontsource/bungee';
import '@fontsource-variable/outfit';
import './style.css';
import * as THREE from 'three';
import { ARENAS, ARENA_ORDER, CHARACTERS, CHARACTER_ORDER, TYPES } from './game/config.js';
import { createWorld } from './game/world.js';
import { Effects } from './game/effects.js';
import { Input } from './game/input.js';
import { Battle } from './game/battle.js';
import { GameUI } from './game/ui.js';
import { Online, takeInvite } from './game/online.js';
import { loadIcons, renderPortraits } from './game/portraits.js';
import { audio } from './game/audio.js';
import { settings, normCode } from './game/settings.js';
import { backButton, okButton } from './game/pads.js';
import { createCharacterModel, poseModelIdle, preloadCharacterModels, getGLBStatus } from './game/characters.js';
import { loadPokeball, loadTrainerModel } from './game/trainer-models.js';
import { buildTrainer } from './game/trainers.js';
import { CAST_ORDER } from './game/trainer-cast.js';
import { clamp } from './game/utils.js';

const LOBBY_FOV = 42;
let resScale = 1;
let slow = 0;

// Lutadores em destaque na seleção: jogador à esquerda, rival à direita.
const LOBBY_SLOT_DEF = {
  player: { fx: 0.345, z: 0, yaw: 0.42, phase: 0 },
  rival: { fx: 0.655, z: 0, yaw: -0.42, phase: 1.7 },
};

// Treinadores: atrás e por fora; x em fração da meia largura no plano dos lutadores.
const TRAINER_SLOT = { x: 0.86, z: -3.4 };

function showFatal(message) {
  const el = document.getElementById('fatal-error');
  const menu = document.getElementById('menu');
  if (menu) menu.classList.add('hidden');
  if (!el) return;
  el.innerHTML = `<div class="fatal-card">
    <h2>Não foi possível iniciar a arena 3D</h2>
    <p>${message}</p>
    <p>Verifique se o WebGL está habilitado no navegador (e se a aceleração de hardware está ativa) e recarregue a página.</p>
  </div>`;
  el.classList.remove('hidden');
}

function init() {
  const canvas = document.getElementById('game-canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    showFatal('Seu navegador não conseguiu criar um contexto WebGL.');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * resScale);
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(LOBBY_FOV, window.innerWidth / window.innerHeight, 0.1, 800);

  let world, effects, input, ui, battle;
  try {
    world = createWorld(scene, renderer, camera);
    effects = new Effects(scene);
    input = new Input(canvas);
    ui = new GameUI();
    battle = new Battle({ scene, camera, effects, world, input, ui });
  } catch (err) {
    console.error(err);
    showFatal(`Erro durante a inicialização: ${err?.message || err}`);
    return;
  }

  // =========================================================== estado geral
  const state = { mode: 'loading', paused: false };
  let elapsed = 0;
  let last = performance.now();
  let loading = null;

  // ===================================================== showcase do lobby
  const lobby = new THREE.Group();
  lobby.name = 'lobby-showcase';
  scene.add(lobby);

  const RING_GEO = new THREE.TorusGeometry(1.12, 0.032, 8, 64);
  const DISC_GEO = new THREE.CircleGeometry(1.06, 56);
  // um modelo por lutador e por lado, montados no carregamento: trocar é instantâneo
  const lobbyModels = { player: {}, rival: {} };
  const lobbyRings = {};

  function buildLobby() {
    for (const side of ['player', 'rival']) {
      for (const id of CHARACTER_ORDER) {
        const root = createCharacterModel(id);
        root.visible = false;
        lobby.add(root);
        lobbyModels[side][id] = root;
      }
      const mat = (opacity) => new THREE.MeshBasicMaterial({ transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const group = new THREE.Group(), ring = new THREE.Mesh(RING_GEO, mat(0.7)), disc = new THREE.Mesh(DISC_GEO, mat(0.11));
      ring.rotation.x = disc.rotation.x = -Math.PI / 2;
      // rente ao piso: mais alto, o brilho passa por cima dos dedos e o pé parece enterrado
      ring.scale.z = 0.25; ring.position.y = 0.012; disc.position.y = 0.006;
      group.add(ring, disc);
      lobby.add(group);
      lobbyRings[side] = { group, ring: ring.material, disc: disc.material };
    }
  }

  const shown = {};
  const swapAt = { player: 0, rival: 0 };
  function refreshLobbyModels() {
    for (const side of ['player', 'rival']) {
      const id = ui.selected[side];
      if (shown[side] === id) continue;
      // os outros saem da cena: escondidos, ainda custariam cálculo a cada quadro
      for (const [key, root] of Object.entries(lobbyModels[side])) {
        root.visible = key === id;
        if (key === id) lobby.add(root); else root.removeFromParent();
      }
      shown[side] = id;
      swapAt[side] = performance.now();
      lobbyModels[side][id].userData.greet = true; // cumprimenta quem o escolheu
      const { ring, disc } = lobbyRings[side];
      ring.color.set(TYPES[CHARACTERS[id].type].color); disc.color.copy(ring.color);
    }
  }

  // treinadores escolhidos, atrás dos lutadores
  const lobbyTrainers = { player: { models: {} }, rival: { models: {} } };
  async function refreshTrainers() {
    await Promise.all(['player', 'rival'].map(async (side) => {
      const slot = lobbyTrainers[side], id = ui.selected[`${side}Trainer`];
      if (slot.id === id) return;
      const greet = !!slot.id;
      slot.id = id;
      try {
        await world.trainers.set(side, id);
        slot.models[id] ||= await buildTrainer(id, 0);
      } catch { return; }
      world.react('names'); // telão e letreiros do Estádio
      if (slot.id !== id) return; // escolheram outro enquanto carregava
      slot.group?.removeFromParent();
      const { wrapper, body } = slot.models[id];
      slot.group = wrapper.parent;
      slot.body = body;
      slot.busy = greet ? body.play('cheer') : 0; // comemora quando é escolhido
      lobby.add(slot.group);
    }));
  }

  const _look = new THREE.Vector3();

  function updateLobby(time, dt = 0) {
    if (camera.fov !== LOBBY_FOV) {
      camera.fov = LOBBY_FOV;
      camera.updateProjectionMatrix();
    }
    camera.position.set(Math.sin(time * 0.23) * 0.22, 1.5 + Math.sin(time * 0.31) * 0.05, 6.6 + Math.sin(time * 0.17) * 0.12);
    camera.lookAt(_look.set(0, 0.7, 0));
    camera.updateMatrixWorld();

    // lugar fixo no chão: a câmera respira, os lutadores não escorregam com ela
    const halfWidth = Math.tan((LOBBY_FOV * Math.PI) / 360) * camera.aspect * 6.65, at = (fx) => (fx * 2 - 1) * halfWidth;
    const x = { player: at(LOBBY_SLOT_DEF.player.fx), rival: at(LOBBY_SLOT_DEF.rival.fx) };
    for (const side of ['player', 'rival']) {
      const slot = lobbyTrainers[side], s = side === 'player' ? -1 : 1;
      if (!slot.group) continue;
      slot.group.position.set(s * halfWidth * TRAINER_SLOT.x, 0, TRAINER_SLOT.z);
      slot.group.rotation.y = -s * 0.32;
      slot.busy = Math.max(0, slot.busy - dt);
      slot.body.update(dt, time + s, slot.busy > 0, 0);
    }
    // os dois na mesma régua: o mais alto enche o quadro, o outro fica proporcional
    const tops = ['player', 'rival'].map((side) => lobbyModels[side][shown[side]].userData.rig?.top || 2);
    const fit = clamp((x.rival - x.player) / 2, 0.5, 1.12) * clamp(2.15 / Math.max(...tops), 0.4, 1.5);
    for (const side of ['player', 'rival']) {
      const root = lobbyModels[side][shown[side]], def = LOBBY_SLOT_DEF[side], ring = lobbyRings[side], top = root.userData.rig?.top || 2, scale = Math.max(fit, 0.62 / top), wide = clamp(top * scale / 2, 0.42, 1.1);
      const k = clamp((performance.now() - swapAt[side]) / 420, 0, 1), e = 1 - (1 - k) ** 3;
      root.position.set(x[side], 0, def.z);
      root.scale.setScalar(scale);
      root.rotation.y = def.yaw + Math.sin(time * 0.3 + def.phase) * 0.05;
      poseModelIdle(root, time, 1);
      const pulse = 0.72 + Math.sin(time * 2.2 + def.phase) * 0.22;
      ring.ring.opacity = 0.72 * pulse * e;
      ring.disc.opacity = 0.11 * pulse * e;
      ring.group.position.set(x[side], 0, def.z);
      ring.group.scale.setScalar(wide * (0.85 + 0.15 * e));
    }
  }

  // ============================================================== fluxo de jogo
  function startBattle() {
    if (state.mode === 'loading') return;
    const sel = { ...ui.selected };
    world.setArena(sel.arena);
    audio.scene(sel.arena);
    state.mode = 'battle';
    world.obstacles.visible = true;
    state.paused = false;
    document.activeElement?.blur?.();
    lobby.removeFromParent();
    ui.hideMenu();
    ui.hidePause();
    ui.hideResult();
    input.enabled = true;
    input.reset();
    input.lockPointer();
    audio.resume();
    battle.start(sel.player, sel.rival, sel.difficulty, { versus: ui.versus, rounds: sel.rounds });
    battle.setPaused(false);
    audio.ui();
  }

  function pauseGame(note = '') {
    if (state.mode !== 'battle' || state.paused || (battle.online && battle.phase === 'result')) return;
    if (!battle.online && battle.phase !== 'fight' && battle.phase !== 'intro' && battle.phase !== 'cinematic') return;
    state.paused = true;
    if (!battle.online) battle.setPaused(true); // online o menu abre por cima e a luta segue
    input.enabled = false;
    input.reset();
    input.unlockPointer();
    ui.showPause(note);
    audio.uiBack();
  }

  function resumeGame() {
    if (state.mode !== 'battle' || !state.paused) return;
    state.paused = false;
    document.activeElement?.blur?.();
    battle.setPaused(false);
    ui.hidePause();
    input.enabled = true;
    input.reset();
    input.lockPointer();
    audio.resume();
    audio.ui();
  }

  function returnToLobby() {
    state.mode = 'lobby';
    audio.scene(null);
    state.paused = false;
    document.activeElement?.blur?.();
    input.enabled = false;
    input.unlockPointer();
    input.reset();
    battle.clearBattle();
    battle.onResult = null;
    battle.onFinish = null;
    ui.showMenu();
    scene.add(lobby);
    world.obstacles.visible = false;
    refreshLobbyModels();
    audio.uiBack();
  }

  // =================================================================== online
  // um passo da luta online; o cenário anda junto, porque objetos quebrados renascem
  const online = new Online({
    ui, input, battle,
    step: (dt) => { elapsed += dt; world.update(elapsed, dt); battle.update(dt); },
    begin: () => startBattle(),
    toLobby: () => returnToLobby(),
    inBattle: () => state.mode === 'battle',
  });
  ui.onRoom = (what, code) => { if (what === 'create') online.create(); else if (what === 'join') online.join(code); else online.leave(); };
  // no menu de uma sala online, começar é avisar que está pronto
  const play = () => { if (online.on) online.toggleReady(); else startBattle(); };
  // com a janela escondida ou coberta o navegador para de desenhar; a luta online segue por este relógio
  let drawnAt = 0;
  const clock = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 16)'], { type: 'text/javascript' })));
  clock.onmessage = () => { const now = performance.now(); if (online.match && now - drawnAt > 120) tick(now, false); };

  // fechou o jogo: o rival fica sabendo na hora
  window.addEventListener('pagehide', () => online.leave(true));

  function toggleMute() {
    audio.resume();
    const muted = audio.toggleMute();
    ui.syncSettings();
    if (!muted) audio.ui();
  }

  // ================================================================ callbacks UI
  ui.onChange = () => {
    refreshLobbyModels();
    refreshTrainers();
    online.sendPick();
    if (world.arenaId !== ui.selected.arena) ui.wipe(() => world.setArena(ui.selected.arena));
  };
  ui.onStart = () => play();
  ui.onRematch = () => play();
  ui.onLobby = () => returnToLobby();
  ui.onPause = () => pauseGame();
  ui.onResume = () => resumeGame();
  ui.onRestart = () => {
    ui.hidePause();
    startBattle();
  };
  ui.onQuit = () => {
    ui.hidePause();
    if (online.on) online.quitMatch();
    returnToLobby();
  };
  ui.onToggleMute = () => toggleMute();
  // botão ao lado do P2: entra com o controle que não é do P1, ou com o único que há
  ui.onJoin = () => {
    if (online.on) { ui.openOnline(); return; }
    if (input.p2Pad !== null) { setP2(null); return; }
    const pads = [...input.pads.values()], pad = pads.find((p) => p.index !== input.p1Pad) || pads[0];
    if (pad) setP2(pad.index);
  };

  // ================================================================== eventos
  input.onLockLost = () => {
    if (state.mode === 'battle' && !state.paused) pauseGame();
  };
  input.onBlur = () => {
    if (!battle.online && state.mode === 'battle' && !state.paused && (battle.phase === 'fight' || battle.phase === 'intro')) pauseGame();
  };

  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const inMenu = () => state.mode === 'lobby' || (state.mode === 'battle' && (state.paused || battle.phase === 'result'));
  window.addEventListener('keydown', (e) => {
    if (ARROWS[e.code] && inMenu()) {
      e.preventDefault();
      ui.navigate('p1', ...ARROWS[e.code]);
      return;
    }
    if (e.repeat) return;
    if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && inMenu() && ui.confirm('p1')) {
      e.preventDefault();
      return;
    }
    if (e.code === 'Escape') {
      if (ui.settingsOpen) { ui.closeSettings(); return; }
      if (ui.onlineOpen) { ui.closeOnline(); return; }
      if (state.mode === 'lobby') ui.setList('pokemon');
      if (state.mode === 'battle') {
        if (state.paused) resumeGame();
        else pauseGame();
      }
      return;
    }
    if (settings.kbd.mute.includes(normCode(e.code))) {
      toggleMute();
      return;
    }
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && state.mode === 'lobby' && !ui.settingsOpen && !ui.onlineOpen) {
      const tag = document.activeElement?.tagName;
      if (tag !== 'BUTTON') {
        audio.resume();
        play();
      }
    }
  });

  window.addEventListener('pointerdown', () => audio.resume());

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !battle.online && state.mode === 'battle' && !state.paused) pauseGame();
  });

  function updateResolutionMode(w = window.innerWidth, h = window.innerHeight) {
    const app = document.getElementById('app');
    if (!app) return;
    app.style.setProperty('--viewport-w', `${w}px`);
    app.style.setProperty('--viewport-h', `${h}px`);
    // interface desenhada para 1920x1080 e encolhida por igual em janela
    const k = Math.min(w / 1920, h / 1080);
    app.style.setProperty('--u', `${k.toFixed(4)}px`);
    app.style.setProperty('--z', Math.max(0.68, k).toFixed(4));
    app.classList.remove('res-720', 'res-1080', 'res-1440', 'res-ultrawide', 'res-16-10', 'res-16-9', 'res-21-9');
    if (w / h >= 21 / 9) app.classList.add('res-ultrawide', 'res-21-9');
    else if (w / h >= 1.72) app.classList.add('res-16-9');
    else if (w / h >= 1.58) app.classList.add('res-16-10');
    if (h >= 2100) app.classList.add('res-1440');
    else if (h >= 900) app.classList.add('res-1080');
    else app.classList.add('res-720');
  }

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * resScale);
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    updateResolutionMode(w, h);
  });
  updateResolutionMode();

  // Exposição para depuração / testes automatizados
  window.__pokearena = {
    battle, ui, audio, input, camera, renderer, scene, world, state,
    online, startBattle, pauseGame, resumeGame, returnToLobby, getGLBStatus,
    modelsReady: () => loading,
  };

  // ================================================================ pré-carga
  // Monta tudo antes do menu: modelos, as oito arenas, efeitos e retratos. Cada
  // arena é desenhada uma vez aqui, então nada precisa ser criado durante o jogo.
  const breathe = () => new Promise((done) => { let ok = false; const go = () => { if (!ok) { ok = true; setTimeout(done, 0); } }; window.requestAnimationFrame(go); setTimeout(go, 40); });

  async function preload() {
    const steps = 2 + ARENA_ORDER.length * 2;
    let step = 0;
    const next = async (label) => { ui.setLoading(++step / steps, label); await breathe(); await breathe(); };
    const models = preloadCharacterModels().catch((err) => { console.warn('[PokéArena] modelos GLB indisponíveis; usando os procedurais', err); return []; });
    // Pokébolas da cutscene de entrada (fechadas para o arremesso, abertas para o estouro)
    const pokeballs = Promise.allSettled(['poke', 'great'].flatMap((kind) => [loadPokeball(kind, false), loadPokeball(kind, true)]));
    ui.setLoading(0.02, 'Lutadores');
    await models;
    await pokeballs;
    await Promise.allSettled(CAST_ORDER.map(loadTrainerModel));
    await refreshTrainers();
    buildLobby();
    try { ui.setPortraits(renderPortraits(320)); } catch (err) { console.warn('[PokéArena] retratos indisponíveis', err); }
    ui.setPortraits(await loadIcons());
    for (const root of Object.values(lobbyModels.player)) root.visible = true; // os shaders deles entram na conta
    await next('Arenas');

    camera.fov = 50; camera.updateProjectionMatrix();
    const thumb = document.createElement('canvas'); thumb.width = 480; thumb.height = 270;
    const draw = () => renderer.render(scene, camera);
    for (const id of ARENA_ORDER) {
      world.prepare(id);
      await next(ARENAS[id].name);
      lobby.visible = true;
      world.obstacles.visible = true;
      renderer.setViewport(0, 0, 32, 18); // desenho minúsculo: só para enviar os dados
      world.warm(id, draw);
      renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
      // miniatura tirada da própria arena
      lobby.visible = world.obstacles.visible = false;
      camera.position.set(0, 4.6, 21); camera.lookAt(0, 7, -40); camera.updateMatrixWorld();
      world.update(3, 1 / 60);
      draw();
      const src = renderer.domElement, k = Math.min(src.width / 16, src.height / 9);
      thumb.getContext('2d').drawImage(src, (src.width - k * 16) / 2, (src.height - k * 9) / 2, k * 16, k * 9, 0, 0, 480, 270);
      ui.setArenaThumb(id, thumb.toDataURL('image/jpeg', 0.86));
      await next(ARENAS[id].name);
    }
    effects.warm(draw);
    for (const root of Object.values(lobbyModels.player)) root.visible = false;
    world.setArena(ui.selected.arena);
    refreshLobbyModels();
    lobby.visible = true;
    updateLobby(0);
    draw();
    await next('');
    state.mode = 'lobby';
    last = performance.now();
    ui.showMenu();
    ui.finishLoading();
    const invite = takeInvite();
    if (invite) { ui.openOnline(); online.join(invite); }
  }
  loading = preload().catch((err) => {
    console.error(err);
    showFatal(`Erro durante o carregamento: ${err?.message || err}`);
  });

  const perf = { frames: 0, updateMs: 0, renderMs: 0, frameMs: 0, lastReport: nowMs() };
  function nowMs() { return performance.now(); }

  // ============================================================== controles
  function setP2(index) {
    input.p2Pad = index;
    ui.setVersus(index !== null);
  }

  function updatePads(dt) {
    input.pollPads(dt);
    ui.setPads(input);
    if (ui.mapper) { ui.updateMapper(input.pads, dt); for (const p of input.pads.values()) p.buffer.clear(); return; }
    // controle do P2 desligado: na luta, pausa; no menu, volta a ser contra o bot
    if (input.p2Pad !== null && !input.pads.has(input.p2Pad)) {
      if (state.mode === 'lobby') setP2(null);
      else {
        if (!state.paused) pauseGame('Controle do P2 desligado. Religue e aperte um botão.');
        // ao religar, o aparelho pode voltar com outro número: vale o que apertar
        const back = [...input.pads.values()].find((p) => p.index !== input.p1Pad && p.buffer.size);
        if (back) { input.p2Pad = back.index; back.buffer.clear(); }
      }
    }
    if (input.p1Pad !== null && !input.pads.has(input.p1Pad)) {
      if (state.mode === 'battle' && input.device === 'pad' && !state.paused) pauseGame('Controle do P1 desligado.');
      if (state.mode !== 'battle' || state.paused || input.device !== 'pad') input.p1Pad = null;
    }
    for (const pad of [...input.pads.values()]) {
      const two = pad.index === input.p2Pad, who = two ? 'p2' : 'p1', hit = (b) => input.padHit(pad, b), ok = okButton(pad), back = backButton(pad);
      if (!inMenu()) { if (hit(9)) pauseGame(); continue; }
      if (ui.capture) { for (const b of [...pad.buffer.keys()]) ui.capturePad(b); pad.buffer.clear(); continue; }
      if (pad.nav) ui.navigate(who, ...pad.nav);
      if (ui.onlineOpen) {
        if (hit(back) || hit(9)) ui.closeOnline();
        else if (hit(ok) && !ui.confirm(who)) ui.ensureCursor(who);
      } else if (ui.settingsOpen) {
        if (hit(back) || hit(9)) ui.closeSettings();
        else if (hit(4)) ui.stepTab(-1);
        else if (hit(5)) ui.stepTab(1);
        else if (hit(ok) && !ui.confirm(who)) ui.ensureCursor(who);
      } else if (state.mode === 'lobby') {
        // Start entra ou sai como jogador 2; com o P2 na mesa, o Start do P1 começa a luta
        if (hit(9)) {
          if (online.on) { audio.resume(); play(); if (state.mode !== 'lobby') return; }
          else if (two || input.p2Pad === null) setP2(two ? null : pad.index);
          else { audio.resume(); startBattle(); return; }
        } else if (ui.list === 'trainers' && hit(back)) ui.setList('pokemon');
        else if (two && hit(back)) setP2(null);
        else if (hit(4) && !ui.versus) ui.setSelectionSide('player');
        else if (hit(5) && !ui.versus) ui.setSelectionSide('rival');
        else if (hit(6)) ui.stepDifficulty(-1);
        else if (hit(7)) ui.stepDifficulty(1);
        else if (hit(2)) ui.stepRounds();
        else if (hit(8)) ui.toggleTrainers(ui.cursorSide(who));
        else if (hit(3)) ui.random(ui.cursorSide(who));
        else if (hit(ok) && !ui.confirm(who)) ui.ensureCursor(who);
      } else if (state.paused) {
        if (hit(9) || hit(back)) resumeGame();
        else if (hit(ok) && !ui.confirm(who)) ui.ensureCursor(who);
      } else if (hit(back)) returnToLobby();
      else if (hit(ok) && !ui.confirm(who)) ui.ensureCursor(who);
      pad.buffer.clear();
    }
  }

  // F3: quadros por segundo, tempo de processador, resolução e placa de vídeo
  let meter = null;
  const gpuName = () => { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), t = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; return (/ANGLE \([^,]*, ([^,(]+)/.exec(t)?.[1] || t).replace(/ (Direct3D|OpenGL|Vulkan).*/, '').trim(); };
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'F3') return;
    e.preventDefault();
    if (meter) { meter.remove(); meter = null; return; }
    meter = document.createElement('div'); meter.id = 'meter'; meter.textContent = '…';
    document.getElementById('app').appendChild(meter);
  });

  function frame(now) { requestAnimationFrame(frame); drawnAt = performance.now(); tick(now); }

  function tick(now, draw = true) {
    const raw = (now - last) / 1000;
    last = now;
    if (state.mode === 'loading') return;
    const dt = Math.min(Math.max(raw, 0), 0.05);

    updatePads(dt);

    const tA = nowMs();
    world.trainers.show(state.mode !== 'lobby');
    // online, a luta anda em passos fixos, no ritmo dos dois PCs
    if (!(state.mode === 'battle' && online.frame(Math.min(Math.max(raw, 0), 0.1)))) {
      elapsed += dt;
      world.update(elapsed, dt);
      if (state.mode === 'lobby') updateLobby(elapsed, dt);
      else battle.update(dt);
    }
    if (battle.online && state.paused && battle.phase === 'result') { state.paused = false; ui.hidePause(); }
    input.endFrame();
    const tB = nowMs();
    if (!draw) return;
    renderer.render(scene, camera);
    const tC = nowMs();
    perf.frames++;
    perf.updateMs += tB - tA;
    perf.renderMs += tC - tB;
    perf.frameMs += Math.min(raw * 1000, 2000);
    if (tC - perf.lastReport >= 1000) {
      const span = (tC - perf.lastReport) / 1000;
      // resolução adaptativa: baixa um degrau após 3 s abaixo de 48 quadros
      if (!document.hidden && perf.frames > 5) {
        const fps = perf.frames / span;
        slow = fps < 48 ? slow + 1 : 0;
        if (slow >= 3 && resScale > 0.6) { resScale = Math.max(0.6, resScale - 0.15); slow = 0; window.dispatchEvent(new Event('resize')); }
      }
      state.perf = {
        fps: Math.round((perf.frames / span) * 10) / 10,
        updateMs: Math.round((perf.updateMs / perf.frames) * 100) / 100,
        renderMs: Math.round((perf.renderMs / perf.frames) * 100) / 100,
        frameMs: Math.round((perf.frameMs / perf.frames) * 10) / 10,
      };
      if (meter) meter.textContent = `${Math.round(state.perf.fps)} fps · ${(state.perf.updateMs + state.perf.renderMs).toFixed(1)} ms · ${window.innerWidth}×${window.innerHeight} · ${Math.round(resScale * 100)}% · ${gpuName()}`;
      perf.frames = 0; perf.updateMs = 0; perf.renderMs = 0; perf.frameMs = 0; perf.lastReport = tC;
    }
  }
  last = performance.now();
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
