// Tela de configurações: som, controles e créditos. Abre pela engrenagem do
// menu e da pausa; métodos misturados em GameUI (ui.js).
import { ACTIONS, VOLUMES, settings, canBind, keyLabel, normCode } from './settings.js';
import { PAD_STYLES, PadMapper, detectStyle, padLabel } from './pads.js';
import { icon } from './ui-icons.js';
import { audio } from './audio.js';

const TABS = { som: 'Som', controles: 'Controles', creditos: 'Créditos' };

const SAMPLE = { master: () => audio.select(), ambient: () => audio.propBreak(), hits: () => audio.hit() };

const CREDITS = [
  ['Criação', 'Luiz C. "lilucker"'],
  ['Código, arena e sons', 'auxiliados por Claude e OpenCode'],
  ['Modelos dos lutadores', 'Pokemon-3D-api/assets'],
  ['Músicas das arenas', 'Pokeli'],
  ['Texturas de piso e rocha', 'Pokémon Scarlet / Violet'],
  ['Motor 3D', 'Three.js'],
  ['Ferramentas', 'Vite · Draco · PeerJS'],
  ['Fontes', 'Outfit · Bungee'],
];

const soundHTML = () => Object.entries(VOLUMES).map(([id, name]) => `
  <div class="set-row vol"><span>${name}</span><input type="range" min="0" max="100" step="5" data-vol="${id}" aria-label="${name}"><b></b></div>`).join('')
  + '<div class="set-row"><span>Mudo</span><button type="button" class="switch" data-mute aria-label="Mudo"><i></i></button></div>';

const slotHTML = (id, slot) => `<button type="button" class="slot" data-bind="${id}" data-slot="${slot}"></button>`;
const fixedHTML = (name, kbd, pad) => `<div class="bind-row"><span>${name}</span><em>${kbd}</em><em></em><em>${pad}</em></div>`;

const bindsHTML = () => {
  const row = ([id, a]) => `<div class="bind-row"><span>${a.name}</span>${slotHTML(id, 0)}${slotHTML(id, 1)}${id in settings.pad ? slotHTML(id, 'pad') : `<em>${id === 'mute' ? '' : 'Alavanca esq.'}</em>`}</div>`;
  const list = Object.entries(ACTIONS);
  return `<div class="pad-list"></div>
    <div class="bind-row bind-head"><span></span><i>${icon('keys')}</i><i>alternativa</i><i>${icon('pad')}</i></div>
    ${list.slice(0, 4).map(row).join('')}
    ${fixedHTML('Câmera', 'Mouse', 'Alavanca dir.')}
    ${list.slice(4).map(row).join('')}
    ${fixedHTML('Agarrão', 'Guarda + Combo', 'Guarda + Combo')}
    ${fixedHTML('Pausa', 'Esc', '<u data-start></u>')}
    <div class="bind-foot"><button type="button" class="btn" data-reset>Restaurar padrão</button></div>`;
};

// um controle ligado: de quem é, que legendas usa e o mapeamento guiado
const padRowHTML = (p) => `<div class="bind-row pad-row" data-pad="${p.index}">
  <span>${icon('pad')}<b></b></span>
  <button type="button" class="slot" data-pad-style title="Legendas dos botões"></button>
  <button type="button" class="slot" data-pad-map title="Ensinar ao jogo onde fica cada botão">Mapear</button>
</div>`;

const creditsHTML = () => `<dl class="credits">${CREDITS.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
  <p class="credits-note">Projeto de fã, sem fins comerciais. Pokémon e seus personagens pertencem à Nintendo, Creatures Inc. e GAME FREAK inc.</p>`;

export const settingsMethods = {
  buildSettings() {
    const root = document.createElement('div');
    root.id = 'settings';
    root.className = 'overlay hidden';
    root.innerHTML = `<div class="set-sheet">
      <div class="set-top">
        <div class="tabs">${Object.entries(TABS).map(([id, name]) => `<button type="button" data-tab="${id}">${name}</button>`).join('')}</div>
        <button type="button" class="tool" data-close title="Voltar (Esc)" aria-label="Voltar">${icon('close')}</button>
      </div>
      <div class="set-body"></div>
      <p class="set-hint" aria-live="polite"></p>
      <div class="mapper hidden"><strong></strong><i class="mapper-wait"></i><span></span></div>
    </div>`;
    this.refs.menu.after(root);
    this.refs.settings = root;
    this.refs.setBody = root.querySelector('.set-body');
    this.refs.setHint = root.querySelector('.set-hint');
    this.refs.mapper = root.querySelector('.mapper');
    this.settingsOpen = false;
    this.mapper = null;  // mapeamento guiado de um controle em curso
    this.capture = null; // { id, slot, el } enquanto espera a nova tecla
    this.openTab('som');

    root.addEventListener('click', (e) => {
      const el = e.target.closest('button');
      if (!el) { if (e.target === root) this.closeSettings(); return; }
      const d = el.dataset;
      if (d.tab) { this.openTab(d.tab); audio.ui(); }
      else if ('close' in d) this.closeSettings();
      else if ('mute' in d) this.onToggleMute?.();
      else if ('reset' in d) { settings.resetBinds(); this.syncSettings(); audio.select(); }
      else if ('padStyle' in d) this.stepPadStyle(this.padOfRow(el));
      else if ('padMap' in d) this.startMapper(this.padOfRow(el));
      else if (d.bind) this.startCapture(el);
    });
    root.addEventListener('input', (e) => { if (e.target.dataset.vol) this.setVolume(e.target.dataset.vol, Number(e.target.value)); });

    // Enquanto espera a nova tecla, nada chega ao resto do jogo.
    const grab = (e, code) => {
      if (this.mapper && !code.startsWith('Mouse')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (code === 'Escape') this.endMapper(false); else if (code === 'Space' && !e.repeat) this.mapper.next();
        return;
      }
      if (!this.capture) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (code === 'Escape') this.endCapture();
      else if (code === 'Backspace') this.endCapture(null);
      else if (this.capture.slot === 'pad') return;
      else if (canBind(code)) this.endCapture(normCode(code));
      else this.refs.setHint.textContent = 'Essa tecla é do navegador · escolha outra';
    };
    window.addEventListener('keydown', (e) => grab(e, e.code), true);
    window.addEventListener('mousedown', (e) => {
      if (!this.capture) return;
      const onPad = this.capture.slot === 'pad';
      this.eatClick = true; // o clique que vem junto não deve apertar o botão embaixo
      setTimeout(() => { this.eatClick = false; }, 350);
      if (onPad) { e.preventDefault(); e.stopImmediatePropagation(); this.endCapture(); } else grab(e, `Mouse${e.button}`);
    }, true);
    window.addEventListener('click', (e) => { if (this.eatClick) { this.eatClick = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  },

  openSettings() {
    if (this.settingsOpen) return;
    this.settingsOpen = true;
    this.refs.settings.classList.remove('hidden');
    this.syncSettings();
    const tab = this.refs.settings.querySelector('.tabs .on');
    for (const who of ['p1', 'p2']) if (this.cursor[who]) this.setCursor(who, tab);
    audio.resume();
    audio.ui();
  },

  closeSettings() {
    if (!this.settingsOpen) return;
    this.endMapper(false);
    this.endCapture();
    this.settingsOpen = false;
    this.refs.settings.classList.add('hidden');
    const gear = this.navRows().flat().find((el) => 'gear' in el.dataset);
    for (const who of ['p1', 'p2']) if (this.cursor[who]) this.setCursor(who, gear);
    document.activeElement?.blur?.();
    audio.uiBack();
  },

  openTab(id) {
    this.endCapture();
    this.endMapper(false);
    this.tab = id;
    this.refs.settings.querySelectorAll('[data-tab]').forEach((el) => el.classList.toggle('on', el.dataset.tab === id));
    this.refs.setBody.innerHTML = { som: soundHTML, controles: bindsHTML, creditos: creditsHTML }[id]();
    this.refs.setBody.scrollTop = 0;
    this.syncSettings();
  },

  stepTab(d) {
    const ids = Object.keys(TABS), id = ids[(ids.indexOf(this.tab) + d + ids.length) % ids.length];
    this.openTab(id);
    const tab = this.refs.settings.querySelector(`[data-tab="${id}"]`);
    for (const who of ['p1', 'p2']) if (this.cursor[who]) this.setCursor(who, tab);
    audio.ui();
  },

  // põe na tela o que está guardado
  syncSettings() {
    const body = this.refs.setBody;
    this.syncPadList();
    body.querySelectorAll('[data-vol]').forEach((el) => {
      const v = settings.volume[el.dataset.vol];
      el.value = v;
      el.style.setProperty('--v', `${v}%`);
      el.nextElementSibling.textContent = v;
    });
    body.querySelector('[data-mute]')?.classList.toggle('on', audio.muted);
    body.classList.toggle('is-muted', audio.muted);
    body.querySelectorAll('[data-bind]').forEach((el) => {
      const v = settings.get(el.dataset.bind, el.dataset.slot === 'pad' ? 'pad' : Number(el.dataset.slot)), text = el.dataset.slot === 'pad' ? padLabel(v) : keyLabel(v);
      el.textContent = text || '—';
      el.classList.toggle('empty', !text);
    });
    const start = body.querySelector('[data-start]');
    if (start) start.textContent = padLabel(9);
    this.refs.setHint.textContent = '';
  },

  // ------------------------------------------------------ controles ligados
  syncPadList() {
    const list = this.refs.setBody.querySelector('.pad-list');
    if (!list) return;
    const key = this.pads.map((p) => p.index).join();
    if (list.dataset.key !== key) { list.dataset.key = key; list.innerHTML = this.pads.map(padRowHTML).join(''); }
    this.pads.forEach((p, i) => {
      const row = list.children[i], own = settings.pads[p.id]?.style;
      row.querySelector('b').textContent = this.versus ? (p.index === this.p2Index ? 'P2' : 'P1') : `Controle ${i + 1}`;
      row.querySelector('[data-pad-style]').textContent = own ? PAD_STYLES[own] : `Auto · ${PAD_STYLES[detectStyle(p.raw)]}`;
    });
  },

  padOfRow(el) { return this.pads.find((p) => p.index === Number(el.closest('[data-pad]').dataset.pad)); },

  // automático, depois cada estilo, e volta ao começo
  stepPadStyle(pad) {
    if (!pad) return;
    const ids = [undefined, ...Object.keys(PAD_STYLES)];
    settings.setPad(pad.id, { style: ids[(ids.indexOf(settings.pads[pad.id]?.style) + 1) % ids.length] });
    audio.select(); // as legendas mudam sozinhas no próximo quadro (setPads)
  },

  startMapper(pad) {
    if (!pad) return;
    this.mapper = new PadMapper(pad.id);
    this.mapper.index = pad.index;
    this.refs.mapper.classList.remove('hidden');
    this.refs.mapper.lastElementChild.textContent = 'Espaço pula · Esc cancela';
    audio.select();
  },

  // chamado a cada quadro por main.js enquanto houver mapeamento
  updateMapper(pads, dt) {
    const m = this.mapper, pad = pads.get(m.index);
    if (!pad) { this.endMapper(false); return; }
    const step = m.step;
    m.update(pad.raw, dt);
    if (m.step !== step) audio.ui();
    if (m.done) { this.endMapper(true); return; }
    this.refs.mapper.firstElementChild.textContent = m.prompt;
    this.refs.mapper.style.setProperty('--w', m.wait.toFixed(3));
  },

  endMapper(keep) {
    const m = this.mapper;
    if (!m) return;
    this.mapper = null;
    this.refs.mapper.classList.add('hidden');
    // sem nenhum botão reconhecido, fica como estava
    if (keep && m.map.b.some(Boolean)) { settings.setPad(m.id, { map: m.map }); audio.select(); }
  },

  setVolume(id, value) {
    const v = Math.max(0, Math.min(100, value));
    settings.volume[id] = v;
    settings.save();
    audio.resume();
    audio.applyVolume();
    this.syncSettings();
    const now = performance.now();
    if (now - (this.sampleAt || 0) > 130) { this.sampleAt = now; SAMPLE[id]?.(); }
  },

  startCapture(el) {
    this.endCapture();
    const slot = el.dataset.slot === 'pad' ? 'pad' : Number(el.dataset.slot);
    this.capture = { id: el.dataset.bind, slot, el };
    el.classList.add('wait');
    el.textContent = '…';
    this.refs.setHint.textContent = `${slot !== 'pad' ? 'Aperte uma tecla ou botão do mouse' : this.padOn ? 'Aperte um botão do controle' : 'Ligue um controle e aperte um botão'} · Esc cancela · Backspace limpa`;
  },

  // sem valor cancela; null deixa a ação sem tecla
  endCapture(value) {
    const c = this.capture;
    if (!c) return;
    this.capture = null;
    c.el.classList.remove('wait');
    if (value !== undefined) { settings.bind(c.id, c.slot, value); audio.select(); }
    this.syncSettings();
  },

  // botão do controle apertado durante a espera (main.js); Start cancela
  capturePad(button) {
    if (button === 9) this.endCapture();
    else if (this.capture?.slot === 'pad' && button !== 16) this.endCapture(button);
  },
};
