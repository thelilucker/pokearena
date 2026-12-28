import * as THREE from 'three';
import { ARENAS, ARENA_ORDER, CHARACTERS, CHARACTER_ORDER, DIFFICULTIES, DEFAULT_SELECTION, TYPES } from './config.js';
import { formatTime } from './utils.js';
import { icon } from './ui-icons.js';
import { audio } from './audio.js';
import { hudMethods } from './ui-hud.js';
import { settingsMethods } from './ui-settings.js';
import { padLabel } from './settings.js';

const STAT_ICONS = { velocidade: ['speed', 'Velocidade'], ataque: ['claw', 'Ataque'], alcance: ['range', 'Alcance'], vida: ['heal', 'Vida'] };
const TYPE_ICONS = {
  eletrico: 'bolt', fogo: 'flame', agua: 'water', planta: 'vine',
  normal: 'normal', lutador: 'fist', voador: 'wing', veneno: 'venom', terrestre: 'ground', inseto: 'bug',
  pedra: 'rock', fantasma: 'ghost', aco: 'steel', psiquico: 'mind', gelo: 'ice', dragao: 'dragon',
  sombrio: 'dark', fada: 'fairy',
};
const gearHTML = `<button class="tool" type="button" data-gear title="Configurações" aria-label="Configurações">${icon('gear')}</button>`;

const infoHTML = (char) => `
  <div class="stats">${Object.entries(char.stats).map(([k, v]) => `<div title="${STAT_ICONS[k][1]}">${icon(STAT_ICONS[k][0])}<i class="pips">${[1, 2, 3, 4, 5].map((n) => `<b class="${n <= v ? 'on' : ''}"></b>`).join('')}</i></div>`).join('')}</div>`;

const sideHTML = (side) => `<section class="side ${side}" id="side-${side}">
  <button type="button" class="side-id side-picker" data-side="${side}" title="Selecionar lutador P${side === 'player' ? '1' : '2'}">
    <span class="side-type"></span><h2></h2>
  </button>
  <div class="side-info"></div>
</section>`;

const sharedRosterHTML = () => `<section class="shared-roster" id="shared-roster">
  <button type="button" class="pick p1" data-select-side="player" title="Escolher o lutador do P1">P1<i></i></button>
  <div class="roster-bar">
    <div class="roster shared">
      <div class="roster-row">${CHARACTER_ORDER.slice(0, 12).map((id) => `<button type="button" class="face" data-char="${id}" style="--tc:${TYPES[CHARACTERS[id].type].color}" title="${CHARACTERS[id].name}" aria-label="${CHARACTERS[id].name}"><img alt="" draggable="false"></button>`).join('')}</div>
      <div class="roster-row">${CHARACTER_ORDER.slice(12).map((id) => `<button type="button" class="face" data-char="${id}" style="--tc:${TYPES[CHARACTERS[id].type].color}" title="${CHARACTERS[id].name}" aria-label="${CHARACTERS[id].name}"><img alt="" draggable="false"></button>`).join('')}<button type="button" class="face random-char" id="random-char" title="Pokémon aleatório" aria-label="Pokémon aleatório">${icon('dice')}</button></div>
    </div>
  </div>
  <button type="button" class="pick p2" data-select-side="rival" title="Escolher o lutador do P2">P2<i></i></button>
  <div class="join" id="join"></div>
</section>`;

export class GameUI {
  constructor() {
    this.portraits = {};
    this.selected = { ...DEFAULT_SELECTION };
    this.selectionSide = 'player';
    this.versus = false;              // jogador 2 local
    this.padOn = false;               // há controle ligado
    this.cursor = { p1: null, p2: null }; // item destacado por teclado ou controle
    this.battle = null;
    this.floaters = [];
    this.cache = null;

    // callbacks preenchidos por main.js
    for (const k of ['onStart', 'onChange', 'onRematch', 'onLobby', 'onPause', 'onResume', 'onRestart', 'onQuit', 'onToggleMute']) this[k] = null;

    const byId = (id) => document.getElementById(id);
    this.refs = {
      menu: byId('menu'), pause: byId('pause'), result: byId('result'), hud: byId('hud'), worldUi: byId('world-ui'),
      reticle: byId('lock-reticle'), damageLayer: byId('damage-layer'), banner: byId('floating-banner'), vignette: byId('vignette'),
      cutscene: byId('cutscene'), csTitle: byId('cs-title'), loading: byId('loading'), ldBg: byId('ld-bg'), ldLabel: byId('ld-label'), ldPct: byId('ld-pct'), ldFill: byId('ld-fill'),
    };

    this.buildMenu();
    this.buildPause();
    this.buildHud();
    this.buildSettings();
    this.bindResultButtons();
  }

  // ============================================================= carregamento
  setLoading(value, label) {
    const R = this.refs;
    R.ldFill.style.transform = `scaleX(${value})`;
    R.ldPct.textContent = Math.round(value * 100);
    R.ldLabel.textContent = label;
  }

  finishLoading() {
    this.refs.loading.classList.add('done');
    setTimeout(() => this.refs.loading.remove(), 600);
  }

  // ==================================================================== seleção
  buildMenu() {
    const R = this.refs, menu = R.menu;
    menu.innerHTML = `
      <div class="sel-shade" aria-hidden="true"></div>
      <div class="sel-wipe" id="sel-wipe" aria-hidden="true"></div>
      <header class="sel-top">
        <h1 class="brand">POKÉ<b>ARENA</b></h1>
        <div class="tools">
          <kbd class="trig" data-trig="6"></kbd>
          <div class="diffs" id="diff-opts">${Object.values(DIFFICULTIES).map((d) => `<button type="button" data-diff="${d.id}">${d.name}</button>`).join('')}</div>
          <kbd class="trig" data-trig="7"></kbd>
          ${gearHTML}
        </div>
      </header>
      ${sideHTML('player')}
      ${sideHTML('rival')}
      ${sharedRosterHTML()}
      <footer class="sel-bottom">
        <div class="go-row">
          <h3 class="arena-name" id="arena-name"></h3>
          <button class="go" id="btn-start" type="button">LUTAR</button>
        </div>
        <div class="maps" id="arena-opts">${ARENA_ORDER.map((id) => `<button type="button" class="map" data-arena="${id}" style="--ac:${ARENAS[id].color}" title="${ARENAS[id].name}" aria-label="${ARENAS[id].name}"><i></i></button>`).join('')}</div>
      </footer>`;
    const byId = (id) => document.getElementById(id);
    R.arenaName = byId('arena-name'); R.wipe = byId('sel-wipe');
    menu.addEventListener('click', (e) => {
      const el = e.target.closest('button');
      if (el) this.activate(el, this.selectionSide);
    });
    window.addEventListener('pointerdown', () => this.setCursor('p1', null));
    byId('btn-start').addEventListener('click', () => { audio.resume(); audio.ui(); this.onStart?.(); });
    this.renderMenu();
  }

  pick(key, id) {
    if (this.selected[key] === id) return;
    this.selected[key] = id;
    audio.resume();
    if (key === 'player' || key === 'rival') audio.select(); else audio.ui();
    this.renderMenu();
    this.onChange?.();
  }

  // executa um item do menu; side é o lado que recebe o lutador escolhido
  activate(el, side) {
    const d = el.dataset;
    if (d.char) this.select(side, d.char);
    else if (el.id === 'random-char') this.randomChar(side);
    else if (d.selectSide || d.side) this.setSelectionSide(d.selectSide || d.side);
    else if (d.arena) this.selectArena(d.arena);
    else if (d.diff) this.selectDifficulty(d.diff);
    else if ('gear' in d) this.openSettings();
    else return false;
    return true;
  }

  randomChar(side) {
    const others = CHARACTER_ORDER.filter((id) => id !== this.selected[side]);
    this.select(side, others[Math.floor(Math.random() * others.length)]);
  }

  // =============================================== navegação sem mouse
  // linhas de itens da tela aberta no momento, de cima para baixo
  navRows() {
    const R = this.refs, all = (root, q) => [...root.querySelectorAll(q)].filter((el) => el.offsetParent !== null);
    if (this.settingsOpen) return [...R.settings.querySelectorAll('.set-top, .set-row, .bind-row, .bind-foot')].map((row) => all(row, 'button, input')).filter((row) => row.length);
    for (const root of [R.pause, R.result]) if (!root.classList.contains('hidden')) return [all(root, 'button')];
    if (R.menu.classList.contains('hidden')) return [];
    const picks = this.versus ? [[], []] : [all(R.menu, '.pick.p1'), all(R.menu, '.pick.p2')];
    const rows = [...R.menu.querySelectorAll('.roster-row')].map((row) => [...picks[0], ...all(row, 'button'), ...picks[1]]);
    return [all(R.menu, '.sel-top button'), all(R.menu, '#btn-start'), ...rows, all(R.menu, '.map')].filter((row) => row.length);
  }

  cursorSide(who) { return who === 'p2' ? 'rival' : this.versus ? 'player' : this.selectionSide; }

  setCursor(who, el) {
    this.cursor[who]?.classList.remove(`cur-${who}`);
    this.cursor[who] = el;
    el?.classList.add(`cur-${who}`);
    if (this.settingsOpen) el?.scrollIntoView({ block: 'nearest' });
  }

  // mostra o cursor num ponto de partida; devolve false se ele já estava na tela
  ensureCursor(who, rows = this.navRows()) {
    if (!rows.length || rows.some((row) => row.includes(this.cursor[who]))) return false;
    if (this.settingsOpen) { this.setCursor(who, this.refs.settings.querySelector('.tabs .on')); return true; }
    const face = this.refs.menu.querySelector(`.face[data-char="${this.selected[this.cursorSide(who)]}"]`);
    this.setCursor(who, rows.some((row) => row.includes(face)) ? face : rows[0][0]);
    return true;
  }

  navigate(who, dx, dy) {
    const rows = this.navRows();
    if (!rows.length || this.ensureCursor(who, rows)) return;
    const cur = this.cursor[who], mid = (el) => { const b = el.getBoundingClientRect(); return b.left + b.width / 2; };
    if (dx && cur.dataset.vol) { this.setVolume(cur.dataset.vol, Number(cur.value) + dx * 5); return; }
    let y = rows.findIndex((row) => row.includes(cur)), to;
    if (dx) { const row = rows[y]; to = row[(row.indexOf(cur) + dx + row.length) % row.length]; }
    else {
      // P1 e P2 ocupam as duas linhas da lista: sai delas de uma vez
      do y += dy; while (rows[y]?.includes(cur));
      if (!rows[y]) return;
      const x = mid(cur);
      to = rows[y].reduce((a, b) => (Math.abs(mid(b) - x) < Math.abs(mid(a) - x) ? b : a));
    }
    if (to === cur) return;
    this.setCursor(who, to);
    if (dx && to.dataset.tab) this.openTab(to.dataset.tab);
    audio.ui();
  }

  // aciona o item destacado; false se não havia cursor
  confirm(who) {
    const el = this.cursor[who];
    if (!el || !this.navRows().some((row) => row.includes(el))) return false;
    if (!this.activate(el, this.cursorSide(who))) el.click();
    return true;
  }

  // controle ligado = joga como P1 contra o bot; versus = P2 local
  setPads(on) {
    if (on === this.padOn) return; // chamado a cada quadro
    this.padOn = on;
    this.renderMenu();
  }

  setVersus(on) {
    this.versus = on;
    this.selectionSide = 'player';
    this.renderMenu();
    if (on) this.ensureCursor('p2'); else this.setCursor('p2', null);
    audio.select();
  }

  // os dois lados podem escolher o mesmo lutador
  select(side, charId) { if (CHARACTERS[charId]) this.pick(side, charId); }
  setSelectionSide(side) {
    if (side !== 'player' && side !== 'rival') return;
    this.selectionSide = side;
    this.renderMenu();
    audio.resume();
  }

  selectArena(id) { if (ARENAS[id]) this.pick('arena', id); }
  selectDifficulty(id) { if (DIFFICULTIES[id]) this.pick('difficulty', id); }

  // gatilhos do controle: um nível abaixo ou acima, parando nas pontas
  stepDifficulty(d) {
    const ids = Object.keys(DIFFICULTIES), next = ids[ids.indexOf(this.selected.difficulty) + d];
    if (next && !this.versus) this.selectDifficulty(next);
  }

  setPortraits(portraits) {
    Object.assign(this.portraits, portraits);
    this.refs.menu.querySelectorAll('.face').forEach((el) => { const src = this.portraits[el.dataset.char]; if (src) el.firstElementChild.src = src; });
  }

  setArenaThumb(id, src) {
    this.refs.menu.querySelector(`.map[data-arena="${id}"] i`).style.backgroundImage = `url(${src})`;
    const el = document.createElement('div');
    el.style.backgroundImage = `url(${src})`;
    this.refs.ldBg.appendChild(el);
    if (this.refs.ldBg.children.length > 2) this.refs.ldBg.firstChild.remove();
  }

  // troca de cenário por trás de uma faixa que cruza a tela
  wipe(swap) {
    const el = this.refs.wipe;
    clearTimeout(this._wipe);
    el.classList.remove('run');
    void el.offsetWidth;
    el.classList.add('run');
    this._wipe = setTimeout(swap, 170);
  }

  renderMenu() {
    const sel = this.selected, menu = this.refs.menu;
    for (const side of ['player', 'rival']) {
      const char = CHARACTERS[sel[side]], root = document.getElementById(`side-${side}`);
      menu.style.setProperty(side === 'player' ? '--tp' : '--tr', TYPES[char.type].color);
      if (root.dataset.char !== char.id) {
        root.dataset.char = char.id;
        root.style.setProperty('--tc', TYPES[char.type].color);
        root.querySelector('h2').textContent = char.name;
        root.querySelector('.side-type').innerHTML = icon(TYPE_ICONS[char.type]);
        root.querySelector('.side-type').title = TYPES[char.type].name;
        root.querySelector('.side-info').innerHTML = infoHTML(char);
        const id = root.querySelector('.side-id'); id.classList.remove('in'); void id.offsetWidth; id.classList.add('in');
      }
    }
    const shared = document.getElementById('shared-roster');
    if (shared) {
      shared.querySelectorAll('.face').forEach((el) => {
        const isPlayer = el.dataset.char === sel.player;
        const isRival = el.dataset.char === sel.rival;
        el.classList.toggle('on-player', isPlayer);
        el.classList.toggle('on-rival', isRival);
        el.classList.toggle('on', isPlayer || isRival);
        el.setAttribute('aria-pressed', isPlayer || isRival);
      });
      shared.querySelectorAll('[data-select-side]').forEach((el) => { const on = el.dataset.selectSide === this.selectionSide; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); });
      menu.dataset.picking = this.selectionSide;
      shared.querySelector('.pick.p1 i').innerHTML = icon(this.padOn && !this.versus ? 'pad' : 'keys');
      shared.querySelector('.pick.p2 i').innerHTML = icon(this.versus ? 'pad' : 'bot');
      document.getElementById('join').innerHTML = this.padOn ? `<kbd>${padLabel(9)}</kbd>${this.versus ? 'P2 sai' : 'P2 entra'}` : '';
      menu.classList.toggle('duo', this.versus);
      menu.classList.toggle('pad', this.padOn);
      menu.querySelectorAll('[data-trig]').forEach((el) => { el.textContent = padLabel(Number(el.dataset.trig)); });
    }
    menu.querySelectorAll('.map').forEach((el) => { const on = el.dataset.arena === sel.arena; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); });
    menu.querySelectorAll('[data-diff]').forEach((el) => { const on = el.dataset.diff === sel.difficulty; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); });
    this.refs.arenaName.textContent = ARENAS[sel.arena].name;
  }

  showMenu() {
    const R = this.refs;
    R.menu.classList.remove('hidden');
    for (const k of ['hud', 'worldUi', 'pause', 'result']) R[k].classList.add('hidden');
    this.hideCutscene();
    R.vignette.className = '';
    clearTimeout(this._bannerTimer);
    R.banner.className = '';
    R.reticle.classList.add('off');
    this.clearFloaters();
    this.cache = null;
  }

  hideMenu() { this.refs.menu.classList.add('hidden'); }

  // ===================================================================== pausa
  buildPause() {
    this.refs.pause.innerHTML = `
      <div class="sheet">
        <h2>Pausa</h2>
        <div class="sheet-actions">
          <button class="btn main" id="btn-resume" type="button">Continuar</button>
          <button class="btn" id="btn-restart" type="button">Reiniciar</button>
          <button class="btn" id="btn-quit" type="button">Sair</button>
          ${gearHTML}
        </div>
      </div>`;
    this.refs.pause.querySelector('[data-gear]').addEventListener('click', () => this.openSettings());
    document.getElementById('btn-resume').addEventListener('click', () => this.onResume?.());
    document.getElementById('btn-restart').addEventListener('click', () => this.onRestart?.());
    document.getElementById('btn-quit').addEventListener('click', () => this.onQuit?.());
    this.refs.pause.addEventListener('mousedown', (e) => {
      if (e.target === this.refs.pause) this.onResume?.();
    });
  }

  showPause() {
    this.refs.pause.classList.remove('hidden');
    this.refs.pause.classList.remove('is-leaving');
  }

  hidePause() {
    this.refs.pause.classList.add('hidden');
  }

  // =============================================================== avisos 3D→UI
  banner(text, kind = 'mini', duration = 1, sub = '') {
    const el = this.refs.banner;
    clearTimeout(this._bannerTimer);
    el.className = '';
    el.innerHTML = `<div class="banner-card"><span class="banner-text">${text}</span>${sub ? `<span class="banner-sub">${sub}</span>` : ''}</div>`;
    void el.offsetWidth;
    el.className = `show kind-${kind}`;
    this._bannerTimer = setTimeout(() => el.classList.remove('show'), Math.max(140, duration * 1000));
  }

  damage(worldPos, text, kind = 'hit', big = false) {
    const layer = this.refs.damageLayer;
    if (!layer) return;
    const el = document.createElement('div');
    el.className = `dmg dmg-${kind}${big ? ' big' : ''}`;
    const sign = { dodge: 'dash', block: 'guard', parry: 'guard', broken: 'broken' }[kind];
    if (sign) el.innerHTML = icon(sign); else el.textContent = text;
    if (kind === 'hit' || kind === 'crit' || kind === 'taken') this._lastHit = el;
    layer.appendChild(el);
    const jit = kind === 'dodge' ? 0.15 : 0.55;
    const pos = new THREE.Vector3(
      worldPos.x + (Math.random() - 0.5) * jit,
      worldPos.y + (kind === 'dodge' ? 0.4 : 0),
      worldPos.z + (Math.random() - 0.5) * jit,
    );
    const life = kind === 'dodge' ? 0.85 : big ? 1.15 : 0.9;
    this.floaters.push({
      el, pos, life, maxLife: life,
      rise: kind === 'dodge' ? 0.5 : 1.55,
      vx: kind === 'dodge' ? 0 : (Math.random() - 0.5) * 0.5,
    });
    if (this.floaters.length > 30) {
      const old = this.floaters.shift();
      old.el.remove();
    }
  }

  clearFloaters() {
    if (!this.floaters) {
      this.floaters = [];
      return;
    }
    for (const f of this.floaters) f.el.remove();
    this.floaters.length = 0;
  }

  // vantagem de tipo: seta para cima ou para baixo ao lado do dano
  affinity(mult) { this._lastHit?.classList.add(mult > 1 ? 'up' : 'down'); }

  vignette(kind) {
    if (this.battle?.versus) return; // tela dividida entre dois: o clarão seria de quem?
    const colors = {
      hit: 'rgba(255,238,190,.30)', 'hit-heavy': 'rgba(255,214,120,.46)',
      shield: 'rgba(110,220,255,.34)', hurt: 'rgba(255,70,96,.42)', 'hurt-heavy': 'rgba(255,60,90,.62)',
    };
    const v = this.refs.vignette;
    v.style.setProperty('--vig', colors[kind] || colors.hit);
    v.classList.remove('flash');
    void v.offsetWidth;
    v.classList.add('flash');
    clearTimeout(this._vigTimer);
    this._vigTimer = setTimeout(() => v.classList.remove('flash'), 400);
  }

  // ============================================================ cutscene 3D
  showCutscene(move) {
    const R = this.refs;
    R.csTitle.textContent = move || '';
    R.cutscene.classList.toggle('quiet', !move);
    clearTimeout(this._bannerTimer);
    if (R.banner) R.banner.classList.remove('show');
    R.cutscene.classList.remove('hidden', 'flash');
    void R.cutscene.offsetWidth;
    R.cutscene.classList.add('active');
  }

  hideCutscene() {
    const el = this.refs.cutscene;
    if (!el) return;
    el.classList.remove('active', 'flash', 'entrance', 'quiet');
    el.classList.add('hidden');
  }

  // cutscene de entrada: esconde o HUD e mostra a dica de pular
  entranceMode(on) {
    const R = this.refs;
    R.hud.classList.toggle('dimmed', on);
    R.worldUi.classList.toggle('hidden', on);
    R.cutscene.classList.toggle('entrance', on);
    if (on) R.reticle.classList.add('off');
  }

  cutsceneFlash(color = '#ffffff') {
    const el = this.refs.cutscene;
    if (!el || el.classList.contains('hidden')) return;
    el.style.setProperty('--cs-color', color);
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }

  // ==================================================================== resultado
  showResult(result) {
    const R = this.refs, win = result.playerWin, a = result.player, b = result.rival;
    R.hud.classList.add('dimmed');
    this.hideCutscene();
    const rows = [['Dano', 'damageDealt'], ['Combo', 'maxCombo'], ['Esquivas', 'dodges'], ['Guardas', 'blocks']].map(([label, k]) => {
      const x = Math.round(a.stats[k]), y = Math.round(b.stats[k]), t = x + y || 1;
      return `<div class="cmp"><b>${x}</b><i style="--v:${(x / t) * 100}%"></i><span>${label}</span><i class="r" style="--v:${(y / t) * 100}%"></i><b>${y}</b></div>`;
    }).join('');
    const face = (s) => `<img class="${s.isWinner ? 'won' : ''}" src="${this.portraits[s.charId] || ''}" alt="${s.name}" style="--tc:${TYPES[CHARACTERS[s.charId].type].color}">`;
    R.result.innerHTML = `
      <div class="sheet result ${win || result.versus ? 'win' : 'lose'}">
        <h2>${result.versus ? `P${win ? 1 : 2} venceu` : win ? 'Vitória' : 'Derrota'}</h2>
        <div class="versus">${face(a)}<span>${formatTime(result.timeUsed)}</span>${face(b)}</div>
        ${rows}
        <div class="sheet-actions">
          <button class="btn main" type="button" data-action="rematch">Revanche</button>
          <button class="btn" type="button" data-action="lobby">Trocar</button>
        </div>
      </div>`;
    R.result.classList.remove('hidden');
  }

  hideResult() {
    this.refs.result.classList.add('hidden');
    this.refs.hud.classList.remove('dimmed');
  }

  bindResultButtons() {
    this.refs.result.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      audio.resume();
      audio.ui();
      if (btn.dataset.action === 'rematch') this.onRematch?.();
      else if (btn.dataset.action === 'lobby') this.onLobby?.();
    });
  }
}

Object.assign(GameUI.prototype, hudMethods, settingsMethods);
