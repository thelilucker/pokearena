// Painel da sala online: criar, entrar com o código e convidar. Métodos
// misturados em GameUI (ui.js); quem decide o que acontece é online.js.
import { icon } from './ui-icons.js';
import { audio } from './audio.js';
import { CODE_LEN, LETTERS, cleanCode } from './net.js';
import { inviteLink } from './online.js';

export const onlineMethods = {
  buildOnline() {
    const root = document.createElement('div');
    root.id = 'online';
    root.className = 'overlay hidden';
    document.getElementById('settings').before(root);
    this.refs.online = root;
    this.onlineOpen = false;
    this.onlineSide = null; // meu lado, quando há rival na sala
    this.ready = { me: false, foe: false };
    this.room = { step: 'idle', code: '', note: '' };
    this.typed = '';
    this.renderOnline();

    root.addEventListener('click', (e) => {
      if (e.target === root) { this.closeOnline(); return; }
      const d = e.target.closest('button')?.dataset;
      if (!d) return;
      audio.resume();
      if ('close' in d) this.closeOnline();
      else if ('create' in d) { audio.ui(); this.onRoom?.('create'); }
      else if ('join' in d) { audio.ui(); this.onRoom?.('join', this.typed); }
      else if ('leave' in d) { audio.uiBack(); this.onRoom?.('leave'); }
      else if ('copy' in d) this.copyInvite(e.target.closest('button'));
      else if (d.cell) this.stepLetter(Number(d.cell), 1);
    });
    root.addEventListener('contextmenu', (e) => e.preventDefault());

    // com o painel aberto, as letras são do código e não dos atalhos
    window.addEventListener('keydown', (e) => {
      if (!this.onlineOpen || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[a-z]$/i.test(e.key)) { if (this.room.step === 'idle' && this.typed.length < CODE_LEN) this.setTyped(this.typed + e.key); }
      else if (e.key === 'Backspace') this.setTyped(this.typed.slice(0, -1));
      else if (e.key === 'Enter' && this.room.step === 'idle' && this.typed.length === CODE_LEN && !this.cursor.p1) this.onRoom?.('join', this.typed);
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
    window.addEventListener('paste', (e) => {
      if (!this.onlineOpen || this.room.step !== 'idle') return;
      const text = e.clipboardData?.getData('text').trim() || '';
      this.setTyped(/sala=([a-z]+)/i.exec(text)?.[1] || text);
    });
  },

  setTyped(text) {
    const next = cleanCode(text);
    if (next === this.typed) return;
    this.typed = next;
    audio.ui();
    this.renderCells();
  },

  // pelo controle: cima e baixo trocam a letra
  stepLetter(i, d) {
    const letters = [...this.typed.padEnd(CODE_LEN, ' ')], at = LETTERS.indexOf(letters[i]);
    letters[i] = LETTERS[at < 0 ? (d > 0 ? 0 : LETTERS.length - 1) : (at + d + LETTERS.length) % LETTERS.length];
    for (let k = 0; k < i; k++) if (letters[k] === ' ') letters[k] = LETTERS[0];
    this.typed = letters.join('').trimEnd();
    audio.ui();
    this.renderCells();
  },

  renderCells() {
    const R = this.refs.online;
    R.querySelectorAll('[data-cell]').forEach((el, i) => { el.textContent = this.typed[i] || ''; el.classList.toggle('next', i === this.typed.length); });
    const go = R.querySelector('[data-join]');
    if (go) go.classList.toggle('main', this.typed.length === CODE_LEN);
  },

  // step: idle, busy, wait (sala criada), on (rival na sala)
  setRoom({ step, code = '', note = '' }) {
    this.room = { step, code, note };
    this.renderOnline();
    this.renderMenu();
  },

  renderOnline() {
    const { step, code, note } = this.room, root = this.refs.online;
    const letters = (text) => `<div class="code">${[...text].map((c) => `<b>${c}</b>`).join('')}</div>`;
    const body = {
      idle: () => `<div class="on-row"><button type="button" class="btn main" data-create>Criar sala</button></div>
        <div class="on-row"><div class="code">${Array.from({ length: CODE_LEN }, (_, i) => `<button type="button" data-cell="${i}" aria-label="Letra ${i + 1}"></button>`).join('')}</div><button type="button" class="btn" data-join>Entrar</button></div>`,
      busy: () => `${code ? letters(code) : ''}<p class="on-wait">Conectando</p><div class="on-row"><button type="button" class="btn" data-leave>Cancelar</button></div>`,
      wait: () => `${letters(code)}<p class="on-wait">Esperando o rival</p><div class="on-row"><button type="button" class="btn main" data-copy>Copiar convite</button><button type="button" class="btn" data-leave>Fechar sala</button></div>`,
      on: () => `${letters(code)}<p class="on-wait still"><span class="ping"></span></p><div class="on-row"><button type="button" class="btn" data-leave>Sair da sala</button></div>`,
    }[step];
    const held = ['p1', 'p2'].filter((who) => root.contains(this.cursor[who]));
    root.innerHTML = `<div class="on-sheet"><div class="on-top"><h2>Online</h2><button type="button" class="tool" data-close title="Voltar (Esc)" aria-label="Voltar">${icon('close')}</button></div>
      ${note ? `<p class="sheet-note">${note}</p>` : ''}${body()}</div>`;
    if (step === 'idle') this.renderCells();
    for (const who of held) this.setCursor(who, root.querySelector('.on-row button'));
  },

  openOnline() {
    if (this.onlineOpen) return;
    this.closeSettings();
    this.onlineOpen = true;
    this.refs.online.classList.remove('hidden');
    for (const who of ['p1', 'p2']) if (this.cursor[who]) this.setCursor(who, this.refs.online.querySelector('.on-row button'));
    audio.resume();
    audio.ui();
  },

  closeOnline() {
    if (!this.onlineOpen) return;
    this.onlineOpen = false;
    if (this.room.note) this.setRoom({ ...this.room, note: '' });
    this.refs.online.classList.add('hidden');
    const back = this.navRows().flat().find((el) => 'online' in el.dataset);
    for (const who of ['p1', 'p2']) if (this.cursor[who]) this.setCursor(who, back || null);
    document.activeElement?.blur?.();
    audio.uiBack();
  },

  async copyInvite(btn) {
    try { await navigator.clipboard.writeText(inviteLink(this.room.code)); btn.textContent = 'Copiado'; audio.select(); } catch { btn.textContent = this.room.code; }
  },

  // ------------------------------------------------------- menu e luta online
  setOnline(side) {
    this.onlineSide = side;
    this.setList('pokemon', true);
    this.setVersus(false);
    this.selectionSide = side || 'player';
    this.ready = { me: false, foe: false };
    this.renderMenu();
  },

  setReady(ready) {
    if (ready.me !== this.ready.me || ready.foe !== this.ready.foe) audio.ui();
    this.ready = { ...ready };
    this.renderMenu();
    this.renderRematch();
  },

  renderRematch() {
    const btn = this.refs.result.querySelector('[data-action="rematch"]');
    if (!btn || !this.onlineSide) return;
    btn.classList.toggle('main', !this.ready.me);
    btn.innerHTML = this.ready.me ? 'Esperando o rival' : `Revanche${this.ready.foe ? ` ${icon('check')}` : ''}`;
  },

  setPing(ms) {
    const text = `${Math.round(ms)} ms`, level = ms < 80 ? 'good' : ms < 160 ? 'fair' : 'bad';
    document.querySelectorAll('.ping').forEach((el) => { el.textContent = text; el.dataset.level = level; });
    this.ping = { text, level };
  },

  // a luta parou à espera dos comandos do outro
  setWaiting(on) {
    if (on === this.waiting) return;
    this.waiting = on;
    this.refs.waitRival.classList.toggle('hidden', !on);
  },

  toast(text) {
    const el = this.refs.toast;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this._toast);
    this._toast = setTimeout(() => el.classList.remove('show'), 3200);
  },
};
