// Sala online: junta a ligação (net.js), a luta em passos iguais (netplay.js) e
// o menu (ui-online.js). Quem cria a sala é o P1 e escolhe arena e rounds; quem
// entra é o P2. A luta começa quando os dois estão prontos.
import { Room, CODE_LEN, cleanCode } from './net.js';
import { Match } from './netplay.js';
import { settings } from './settings.js';
import { ARENAS, CHARACTERS } from './config.js';
import { CAST } from './trainer-cast.js';

/* global __BUILD__ */
const BUILD = typeof __BUILD__ === 'undefined' ? 'dev' : __BUILD__; // os dois precisam do mesmo jogo, senão as lutas não batem
const HOST_KEYS = ['arena', 'rounds'];

export class Online {
  constructor({ ui, input, battle, step, begin, toLobby, inBattle }) {
    Object.assign(this, { ui, input, battle, step, begin, toLobby, inBattle });
    this.room = null;
    this.match = null;
    this.on = false;      // há rival na sala
    this.side = 'player';
    this.ready = { me: false, foe: false };
    this.matchId = 0;
    this.seen = 0;
  }

  get other() { return this.side === 'player' ? 'rival' : 'player'; }
  get isHost() { return this.side === 'player'; }

  // ------------------------------------------------------------------- sala
  open(isHost) {
    this.leave(true);
    this.early = null;
    this.side = isHost ? 'player' : 'rival';
    const room = this.room = new Room({
      code: (code) => this.ui.setRoom({ step: 'wait', code }),
      open: () => this.greet(),
      message: (msg) => this.message(msg),
      data: (data) => this.match?.receive(data),
      ping: (ms) => this.ui.setPing(ms),
      lost: () => this.lost('O rival saiu da sala'),
      error: (text) => { if (this.room !== room) return; this.room = null; this.ui.setRoom({ step: 'idle', note: text }); },
    });
    return room;
  }

  create() { this.ui.setRoom({ step: 'busy' }); this.open(true).host().catch(() => this.leave()); }

  join(text) {
    const code = cleanCode(text);
    if (code.length < CODE_LEN) return;
    this.ui.setRoom({ step: 'busy', code });
    this.open(false).join(code).catch(() => this.leave());
  }

  greet() { this.seen = 0; this.room.send({ t: 'oi', build: BUILD }); }

  // os dois se reconheceram: cada um vai para o seu lado do menu
  enter() {
    const { ui } = this, sel = ui.selected;
    this.on = true;
    this.ready = { me: false, foe: false };
    this.matchId = 0;
    this.before = { ...sel };
    if (!this.isHost) { sel.rival = this.before.player; sel.rivalTrainer = this.before.playerTrainer; }
    this.input.p2Pad = null; // o controle do P2 local volta a ser meu
    ui.setOnline(this.side);
    ui.setRoom({ step: 'on', code: this.room.code });
    ui.closeOnline();
    this.sendPick();
    if (this.early) this.message(this.early); // a rede pode trocar a ordem
    this.early = null;
  }

  // quiet: só limpa, sem mexer na tela
  leave(quiet = false) {
    this.room?.close();
    this.room = null;
    this.end();
    if (!quiet) this.ui.setRoom({ step: 'idle' });
  }

  end() {
    const was = this.on;
    this.on = false;
    this.match = null;
    this.ui.setWaiting(false);
    if (!was) return;
    // meu Pokémon volta para o lado do P1; o do rival, ao que estava antes
    const { ui } = this, sel = ui.selected, { rival, rivalTrainer } = this.before;
    Object.assign(sel, { player: sel[this.side], playerTrainer: sel[`${this.side}Trainer`], rival, rivalTrainer });
    ui.setOnline(null);
    if (this.inBattle()) this.toLobby(); else ui.onChange?.();
    this.battle.online = null;
  }

  lost(text) {
    const host = this.isHost && !this.room.closed, code = this.room.code;
    if (!host) { this.room.close(); this.room = null; }
    this.end();
    this.ui.setRoom(host ? { step: 'wait', code, note: text } : { step: 'idle', note: text });
    this.ui.openOnline();
  }

  // -------------------------------------------------------------- escolhas
  sendPick() {
    if (!this.on) return;
    const s = this.ui.selected, pick = { char: s[this.side], trainer: s[`${this.side}Trainer`] };
    if (this.isHost) for (const k of HOST_KEYS) pick[k] = s[k];
    const key = JSON.stringify(pick);
    if (key === this.lastPick?.key && this.lastPick.room === this.room.conn) return;
    this.lastPick = { key, room: this.room.conn };
    this.room.send({ t: 'escolha', n: ++this.sent || (this.sent = 1), ...pick });
  }

  takePick(m) {
    const s = this.ui.selected, before = JSON.stringify(s);
    if (Object.hasOwn(CHARACTERS, m.char)) s[this.other] = m.char;
    if (Object.hasOwn(CAST, m.trainer)) s[`${this.other}Trainer`] = m.trainer;
    if (!this.isHost) {
      if (Object.hasOwn(ARENAS, m.arena)) s.arena = m.arena;
      if ([1, 3, 5].includes(m.rounds)) s.rounds = m.rounds;
    }
    if (JSON.stringify(s) === before) return;
    this.ui.renderMenu();
    this.ui.onChange?.();
  }

  toggleReady() {
    if (!this.on || this.match) return;
    this.setReady(!this.ready.me);
  }

  setReady(on) {
    this.ready.me = on;
    this.room.send({ t: 'pronto', on, luta: this.matchId });
    this.ui.setReady(this.ready);
    this.tryStart();
  }

  // só o anfitrião dá a largada, com as escolhas que ele tem na mão
  tryStart() {
    if (!this.isHost || this.match || !this.ready.me || !this.ready.foe) return;
    const { player, rival, playerTrainer, rivalTrainer, arena, rounds } = this.ui.selected;
    const msg = { t: 'luta', m: this.matchId + 1, sel: { player, rival, playerTrainer, rivalTrainer, arena, rounds } };
    this.room.send(msg);
    this.startMatch(msg);
  }

  startMatch({ m, sel, resume = null }) {
    this.matchId = m;
    this.ready = { me: false, foe: false };
    Object.assign(this.ui.selected, sel);
    this.ui.setReady(this.ready);
    this.ui.closeSettings();
    this.ui.closeOnline();
    this.battle.online = { side: this.side, commands: (s) => this.match.commands(s), yaw: (s) => this.match.yaw(s), skip: () => this.match.skip() };
    if (resume) this.battle.resumeRound(resume); else this.begin();
    this.match = new Match({ id: m, side: this.side, room: this.room, input: this.input, battle: this.battle, step: this.step, onDesync: () => this.room.send({ t: 'refaz', m }) });
  }

  // as lutas ficaram diferentes: o anfitrião refaz o round, com o placar dele
  redo() {
    const b = this.battle, wins = [...b.wins];
    // round que tinha acabado de terminar só de um lado volta a ser disputado
    if ((b.phase === 'finish' || b.phase === 'result') && b.winner) wins[b.winner === b.player ? 0 : 1]--;
    const msg = { t: 'luta', m: this.matchId + 1, sel: {}, resume: { wins, round: wins[0] + wins[1] + 1 } };
    this.room.send(msg);
    this.match = null;
    this.startMatch(msg);
  }

  // sair da luta sem sair da sala
  quitMatch() {
    this.room.send({ t: 'saiu', m: this.matchId });
    this.stopMatch();
  }

  stopMatch() {
    this.match = null;
    this.battle.online = null;
    this.ui.setWaiting(false);
    this.ready = { me: false, foe: false };
    this.ui.setReady(this.ready);
  }

  // -------------------------------------------------------------- mensagens
  message(m) {
    if (m.t === 'cheia') { this.fail('A sala já está cheia'); return; }
    if (m.t === 'oi') {
      if (m.build !== BUILD) { this.fail('Versões diferentes do jogo. Atualizem os dois'); return; }
      if (!this.on) this.enter();
      return;
    }
    if (!this.on) { if (m.t === 'escolha') this.early = m; return; }
    if (m.t === 'escolha') { if (m.n > this.seen) { this.seen = m.n; this.takePick(m); } }
    else if (m.t === 'pronto') {
      if (m.luta !== this.matchId) return;
      this.ready.foe = !!m.on;
      this.ui.setReady(this.ready);
      this.tryStart();
    } else if (m.t === 'luta') { if (!this.isHost && m.m > this.matchId) this.startMatch(m); }
    else if (m.t === 'est') this.match?.state(m);
    else if (m.t === 'refaz') { if (this.isHost && m.m === this.matchId) { if (this.match || this.battle.phase === 'result') this.redo(); else this.room.send({ t: 'saiu', m: m.m }); } }
    else if (m.t === 'saiu' && m.m === this.matchId && this.match) {
      this.stopMatch();
      this.toLobby();
      this.ui.toast('O rival saiu da luta');
    }
  }

  fail(text) {
    const { room } = this;
    // dá tempo de o outro lado receber o mesmo aviso
    this.room = null;
    setTimeout(() => room?.close(), 400);
    this.end();
    this.ui.setRoom({ step: 'idle', note: text });
    this.ui.openOnline();
  }

  // ------------------------------------------------------------------ quadro
  // devolve false quando a luta não é online e segue o caminho normal
  frame(dt) {
    if (!this.match || this.match.over) {
      // acabou: o resultado segue animado, cada PC no seu ritmo
      if (this.match?.over && this.battle.phase === 'result') { this.match = null; this.ui.setWaiting(false); this.ui.setReady(this.ready); this.tryStart(); }
      return !!this.match;
    }
    this.match.frame(dt);
    this.ui.setWaiting(this.match?.stalled > 0.35);
    return true;
  }
}

// o endereço do convite já leva o código
export function inviteLink(code) {
  if (!/^https?:$/.test(location.protocol)) return code;
  const url = new URL(location.href);
  url.search = `?sala=${code}`;
  url.hash = '';
  return url.href;
}

export function takeInvite() {
  const code = cleanCode(new URLSearchParams(location.search).get('sala'));
  if (code) history.replaceState(null, '', location.pathname);
  return code;
}
