// Luta online. Os dois PCs rodam a mesma luta em passos iguais de 1/60 s e só
// trocam comandos: cada um manda os seus com alguns passos de antecedência, para
// o golpe sair no mesmo passo dos dois lados. O anfitrião também manda posição e
// vida de tempos em tempos, para corrigir qualquer diferença.

const STEP = 1 / 60;
const TAU = Math.PI * 2;
const BTN = { jump: 1, dash: 2, basic: 4, a1: 8, a2: 16, a3: 32, a4: 64, lock: 128, guard: 256, skip: 512 };
const EDGES = ['jump', 'dash', 'a1', 'a2', 'a3', 'a4', 'lock'];
const HOLD = 10;        // passos que um toque espera para ser usado, como nos controles
const MIN_DELAY = 2, MAX_DELAY = 9;
const PER_PACKET = 40;  // comandos por pacote; repete os que o outro ainda não confirmou
const HEAD = 15, SIZE = 6;
const CHECK = 15;       // passos entre as conferências do anfitrião
const MEMORY = 600;
const NONE = { f: 0, s: 0, yaw: 0, b: 0 };

const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

// comandos de um lutador, no formato que battle.updateHumanInput espera
class NetPad {
  constructor() { this.now = NONE; this.wait = {}; this.basics = 0; }

  clear() { this.wait = {}; this.basics = 0; }

  feed(cmd) {
    this.now = cmd;
    for (const k of EDGES) {
      if (cmd.b & BTN[k]) this.wait[k] = HOLD;
      else if (this.wait[k] > 0) this.wait[k]--;
    }
    if (cmd.b & BTN.basic) this.basics = Math.min(3, this.basics + 1);
  }

  hit(k) { const on = this.wait[k] > 0; this.wait[k] = 0; return on; }
  get yaw() { return (this.now.yaw / 65536) * TAU; }

  commands() {
    const { f, s, b } = this.now;
    return {
      f: f / 100, s: s / 100, guard: !!(b & BTN.guard),
      jump: () => this.hit('jump'), dash: () => this.hit('dash'), lock: () => this.hit('lock'),
      ability: (i) => this.hit(`a${i + 1}`),
      basic: () => { if (!this.basics) return false; this.basics--; return true; },
    };
  }
}

export class Match {
  // side: 'player' para quem criou a sala, 'rival' para quem entrou
  constructor({ id, side, room, input, battle, step, onDesync }) {
    Object.assign(this, { id, side, room, input, battle, step, onDesync });
    this.other = side === 'player' ? 'rival' : 'player';
    this.pads = { player: new NetPad(), rival: new NetPad() };
    this.tick = 0;
    this.mine = [];        // meus comandos, um por passo
    this.theirs = [];
    this.got = 0;          // passos seguidos já recebidos
    this.acked = 0;        // passos meus que o outro já tem
    this.acc = 0;
    this.latch = { f: 0, s: 0, b: 0 };
    this.lead = 0;         // quantos passos estou à frente, na minha conta
    this.theirLead = 0;    // e na conta do outro
    this.spare = 0;
    this.stalled = 0;      // segundos esperando o outro
    this.sentAt = 0;
    this.log = new Map();
    this.pending = new Map();
    this.fixes = 0;
    this.worst = 0;
    this.over = false;
    for (let i = 0; i <= this.wantDelay(); i++) this.mine.push(NONE);
    this.flush();
  }

  wantDelay() {
    const ms = this.room.rtt / 2 + this.room.jitter;
    return clampN(Math.ceil(ms / (STEP * 1000)) + 1, MIN_DELAY, MAX_DELAY);
  }

  // ------------------------------------------------------- comandos locais
  // chamado a cada quadro: guarda os toques até o próximo passo
  sample() {
    const L = this.latch, { input } = this;
    if (!input.enabled) { L.f = L.s = 0; L.b = 0; return; }
    if (this.battle.phase === 'entrance') {
      L.f = L.s = 0;
      if (input.skipPressed()) L.b |= BTN.skip;
      return;
    }
    const cmd = input.commands(1);
    L.f = Math.round(clampN(cmd.f, -1, 1) * 100);
    L.s = Math.round(clampN(cmd.s, -1, 1) * 100);
    L.b = cmd.guard ? L.b | BTN.guard : L.b & ~BTN.guard;
    for (const k of ['jump', 'dash', 'lock', 'basic']) if (cmd[k]()) L.b |= BTN[k];
    for (let i = 0; i < 4; i++) if (cmd.ability(i)) L.b |= BTN[`a${i + 1}`];
  }

  commit() {
    const L = this.latch, yaw = this.battle.cam.yaw;
    this.mine.push({ f: L.f, s: L.s, b: L.b, yaw: Math.round((((yaw % TAU) + TAU) % TAU) / TAU * 65536) & 65535 });
    L.b &= BTN.guard;
  }

  // ------------------------------------------------------------------ rede
  flush() {
    const from = this.acked, n = Math.min(PER_PACKET, this.mine.length - from);
    const buf = new ArrayBuffer(HEAD + n * SIZE), v = new DataView(buf);
    v.setUint8(0, this.id & 255);
    v.setUint32(1, this.tick);
    v.setUint32(5, this.got);
    v.setInt8(9, clampN(Math.round(this.lead * 8), -127, 127));
    v.setUint32(10, from);
    v.setUint8(14, n);
    for (let i = 0, o = HEAD; i < n; i++, o += SIZE) {
      const c = this.mine[from + i];
      v.setInt8(o, c.f); v.setInt8(o + 1, c.s); v.setUint16(o + 2, c.yaw); v.setUint16(o + 4, c.b);
    }
    this.room.sendData(buf);
    this.sentAt = performance.now();
  }

  receive(data) {
    const v = ArrayBuffer.isView(data) ? new DataView(data.buffer, data.byteOffset, data.byteLength) : new DataView(data);
    if (v.byteLength < HEAD || v.getUint8(0) !== (this.id & 255)) return;
    const from = v.getUint32(10), n = v.getUint8(14);
    if (v.byteLength < HEAD + n * SIZE) return;
    this.acked = Math.max(this.acked, Math.min(v.getUint32(5), this.mine.length));
    const lead = this.tick - (v.getUint32(1) + this.room.rtt / 2 / (STEP * 1000));
    this.lead += (lead - this.lead) * 0.1;
    this.theirLead += (v.getInt8(9) / 8 - this.theirLead) * 0.1;
    for (let i = 0, o = HEAD; i < n; i++, o += SIZE) {
      const at = from + i;
      if (at < this.got || at > this.tick + 600) continue;
      this.theirs[at] ||= { f: v.getInt8(o), s: v.getInt8(o + 1), yaw: v.getUint16(o + 2), b: v.getUint16(o + 4) };
    }
    while (this.theirs[this.got]) this.got++;
  }

  // ------------------------------------------------------------------ passo
  // devolve quantos passos a luta andou neste quadro
  frame(dt) {
    if (this.over) return 0;
    this.sample();
    // quem está à frente anda um pouco mais devagar, até os dois se acertarem
    const ahead = (this.lead - this.theirLead) / 2;
    this.acc = Math.min(this.acc + dt * (1 - clampN((ahead - 0.5) * 0.02, 0, 0.08)), STEP * 7);
    let ran = 0;
    // folga de 3 ms: numa tela de 60 Hz, sempre um passo por quadro
    while (!this.over && this.acc >= STEP - 0.003) {
      if (this.got <= this.tick) break;
      this.acc -= STEP;
      const spare = this.mine.length - this.tick - 1, want = this.wantDelay();
      this.spare = spare > want ? this.spare + 1 : 0;
      if (this.spare > 90 && spare > 0) this.spare = 0; // rede melhorou: encurta o atraso em um passo
      else { this.commit(); if (spare < want) this.commit(); }
      this.advance();
      ran++;
    }
    if (ran) { this.stalled = 0; this.flush(); } else if (this.got <= this.tick) {
      this.stalled += dt;
      this.acc = Math.min(this.acc, STEP);
      if (performance.now() - this.sentAt > 80) this.flush();
    }
    return ran;
  }

  advance() {
    const { battle, pads, tick } = this;
    pads[this.side].feed(this.mine[tick]);
    pads[this.other].feed(this.theirs[tick]);
    if (battle.phase !== 'fight') { pads.player.clear(); pads.rival.clear(); }
    this.step(STEP);
    this.tick++;
    if (battle.phase === 'result') { this.over = true; return; }
    this.check(tick);
  }

  commands(side) { return this.pads[side].commands(); }
  yaw(side) { return this.pads[side].yaw; }
  skip() { return !!((this.pads.player.now.b | this.pads.rival.now.b) & BTN.skip); }

  // ------------------------------------------------------------ conferência
  snapshot() {
    const b = this.battle;
    return {
      k: `${b.phase}|${b.round}|${b.wins}|${+b.player.dead}${+b.rival.dead}`,
      n: [b.timeLeft, ...b.actors.flatMap((a) => [a.pos.x, a.pos.y, a.pos.z, a.yaw, a.hp, a.guardMeter, a.shield])],
    };
  }

  check(tick) {
    if (tick % CHECK) return;
    const snap = this.snapshot();
    if (this.side === 'player') { this.room.send({ t: 'est', m: this.id, tick, ...snap }); return; }
    this.log.set(tick, snap);
    this.log.delete(tick - MEMORY);
    const theirs = this.pending.get(tick);
    if (theirs) { this.pending.delete(tick); this.compare(tick, theirs); }
  }

  // recebido pelo convidado
  state(msg) {
    if (msg.m !== this.id || this.over) return;
    if (this.log.has(msg.tick)) this.compare(msg.tick, msg); else if (msg.tick >= this.tick) this.pending.set(msg.tick, msg);
  }

  compare(tick, theirs) {
    const own = this.log.get(tick), b = this.battle;
    if (own.k !== theirs.k) { this.over = true; this.onDesync?.(); return; }
    const d = theirs.n.map((v, i) => v - own.n[i]), off = Math.max(...d.map(Math.abs));
    this.worst = Math.max(this.worst, off);
    if (off < 1e-9 || b.phase !== 'fight') return;
    this.fixes++;
    b.timeLeft += d[0];
    b.actors.forEach((a, i) => {
      const o = 1 + i * 7;
      a.pos.x += d[o]; a.pos.y = Math.max(0, a.pos.y + d[o + 1]); a.pos.z += d[o + 2]; a.yaw += d[o + 3];
      if (!a.dead) a.hp = clampN(a.hp + d[o + 4], 1, a.maxHp);
      a.guardMeter = clampN(a.guardMeter + d[o + 5], 0, a.guardMax);
      a.shield = Math.max(0, a.shield + d[o + 6]);
    });
    // as próximas conferências já contam com a correção
    for (const [t, s] of this.log) if (t >= tick) s.n = s.n.map((v, i) => v + d[i]);
  }
}
