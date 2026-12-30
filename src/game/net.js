// Ligação entre dois computadores. A PeerJS só apresenta um ao outro, pelo
// código da sala; depois os dados vão direto, de um PC para o outro (WebRTC).
// Texto é JSON (sala e escolhas); binário é o que se joga a cada quadro.

const PREFIX = 'arena3d-sala-';
export const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sem I e O, fáceis de confundir
export const CODE_LEN = 4;
const SILENCE = 12000; // ms sem notícia até dar o rival por perdido
const JOIN_WAIT = 20000;

const newCode = () => Array.from({ length: CODE_LEN }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = (text) => [...String(text || '').toUpperCase()].filter((c) => LETTERS.includes(c)).join('').slice(0, CODE_LEN);

const REASONS = {
  'peer-unavailable': 'Sala não encontrada',
  'browser-incompatible': 'Este navegador não faz ligação direta',
};
const reason = (err) => REASONS[err?.type] || 'Sem conexão com o serviço de salas';

export class Room {
  // on: { code, open, message, data, ping, lost, error }
  constructor(on) {
    this.on = on;
    this.code = '';
    this.isHost = false;
    this.peer = null;
    this.conn = null;
    this.rtt = 0;     // ida e volta, em ms, suavizada
    this.jitter = 0;  // quanto ela varia
    this.closed = false;
  }

  async host() {
    this.isHost = true;
    const { Peer } = await import('peerjs');
    if (this.closed) return;
    this.code = newCode();
    const peer = this.peer = new Peer(PREFIX + this.code);
    peer.on('open', () => this.on.code?.(this.code));
    peer.on('connection', (conn) => {
      // a sala é de dois
      if (this.conn) { conn.on('open', () => { conn.send('{"t":"cheia"}'); setTimeout(() => conn.close(), 500); }); return; }
      this.use(conn);
    });
    this.watch(peer, () => { peer.destroy(); this.host(); });
  }

  async join(code) {
    this.code = code;
    const { Peer } = await import('peerjs');
    if (this.closed) return;
    const peer = this.peer = new Peer();
    peer.on('open', () => { if (!this.conn) this.use(peer.connect(PREFIX + code, { reliable: false, serialization: 'raw' })); });
    this.watch(peer);
    this.joinTimer = setTimeout(() => { if (!this.ready) this.fail('Não deu para ligar os dois PCs'); }, JOIN_WAIT);
  }

  watch(peer, retry) {
    peer.on('error', (err) => {
      if (this.closed || peer !== this.peer) return;
      if (err.type === 'unavailable-id' && retry) { retry(); return; } // código em uso: sorteia outro
      if (this.ready) return; // já ligados, o serviço de salas não faz falta
      this.fail(reason(err));
    });
    // a apresentação pode cair; o anfitrião volta para continuar recebendo gente
    peer.on('disconnected', () => { if (!this.closed && !peer.destroyed && peer === this.peer) setTimeout(() => { if (!this.closed && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); });
  }

  use(conn) {
    this.conn = conn;
    const giveUp = setTimeout(() => { if (this.conn === conn && !conn.open) this.drop(conn); }, JOIN_WAIT);
    conn.on('open', () => {
      clearTimeout(giveUp); clearTimeout(this.joinTimer);
      if (this.conn !== conn || this.closed) return;
      this.ready = true;
      this.rtt = this.jitter = 0;
      this.heard = performance.now();
      if (conn.dataChannel) conn.dataChannel.binaryType = 'arraybuffer';
      clearInterval(this.beat);
      this.beat = setInterval(() => this.pulse(), 500);
      this.pulse();
      this.on.open?.();
    });
    conn.on('data', (data) => {
      if (this.conn !== conn) return;
      this.heard = performance.now();
      if (typeof data !== 'string') { this.on.data?.(data); return; }
      let msg;
      try { msg = JSON.parse(data); } catch { return; }
      if (msg.t === 'ping') this.send({ t: 'pong', at: msg.at });
      else if (msg.t === 'pong') this.measure(performance.now() - msg.at);
      else this.on.message?.(msg);
    });
    conn.on('close', () => this.drop(conn));
    conn.on('error', () => this.drop(conn));
  }

  pulse() {
    if (performance.now() - this.heard > SILENCE) { this.drop(this.conn); return; }
    this.send({ t: 'ping', at: performance.now() });
  }

  measure(ms) {
    if (!(ms >= 0) || ms > 5000) return;
    this.jitter = this.rtt ? this.jitter * 0.8 + Math.abs(ms - this.rtt) * 0.2 : 0;
    this.rtt = this.rtt ? this.rtt * 0.8 + ms * 0.2 : ms;
    this.on.ping?.(this.rtt);
  }

  send(msg) { if (this.conn?.open) this.conn.send(JSON.stringify(msg)); }
  sendData(buffer) { if (this.conn?.open) this.conn.send(buffer); }

  // o outro saiu ou a ligação caiu; quem criou a sala continua nela
  drop(conn) {
    if (!conn || this.conn !== conn || this.closed) return;
    clearInterval(this.beat);
    const was = this.ready;
    this.ready = false;
    this.conn = null;
    conn.close();
    if (was) this.on.lost?.(); else if (!this.isHost) this.fail('Não deu para ligar os dois PCs');
  }

  fail(text) { if (this.closed) return; this.close(); this.on.error?.(text); }

  close() {
    this.closed = true;
    this.ready = false;
    clearInterval(this.beat);
    clearTimeout(this.joinTimer);
    this.conn?.close();
    this.conn = null;
    this.peer?.destroy();
    this.peer = null;
  }
}
