import * as THREE from 'three';
import { TYPES } from './config.js';
import { clamp, formatTime } from './utils.js';
import { icon } from './ui-icons.js';
import { settings } from './settings.js';
import { actionLabel } from './pads.js';

// HUD de luta: vida e efeitos do jogador embaixo à esquerda, golpes embaixo à
// direita, relógio e vida do rival no alto. Só números e ícones.
const _proj = new THREE.Vector3();

const fighterHTML = (k) => `<div class="unit ${k === 'p' ? 'me' : 'foe'}" id="hud-${k}">
  <div class="unit-face"><img alt="" draggable="false"></div>
  <div class="unit-main">
    <div class="unit-top"><b class="unit-hp"></b><span class="unit-fx"></span></div>
    <div class="hp"><i class="hp-lag"></i><i class="hp-fill"></i></div>
    <div class="guard"><i></i></div>
    <div class="ward"><i></i></div>
  </div>
</div>`;

const skillHTML = (slot, key, ico, color, title, cls = '') => `<div class="skill ${cls}" data-slot="${slot}" style="--ac:${color}" title="${title}">
  <div class="skill-box"><i class="skill-cd"></i>${icon(ico)}<b></b></div><kbd>${key}</kbd>
</div>`;

// efeitos ativos: ícone com o tempo restante em volta
const FX = [['speed', 'speed', '#ffe14d'], ['damage', 'claw', '#ff9a4d'], ['guard', 'guard', '#b79bff'], ['slow', 'vortex', '#8fb7ff']];

// tecla ou botão de cada golpe, conforme o que o jogador está usando
const SLOT_ACTIONS = ['dash', 'a1', 'a2', 'a3', 'a4'];

// ponto logo acima da cabeça
const aboveHead = (a) => a.pos.y + (a.rig?.top || 2) + 0.38;

function ping(el) {
  el.classList.remove('ready-ping');
  void el.offsetWidth;
  el.classList.add('ready-ping');
}

export const hudMethods = {
  buildHud() {
    const R = this.refs, hud = R.hud;
    hud.innerHTML = `
      <div class="hud-top"><div class="clock-row"><span class="wins"></span><div class="clock" id="hud-timer"></div><span class="wins foe"></span></div><span class="ping"></span>${fighterHTML('r')}</div>
      ${fighterHTML('p')}
      <div class="combo" id="hud-combo"><span></span></div>
      <div class="combo two" id="hud-combo-2"><span></span></div>
      <div class="skills" id="hud-abilities"></div>
      <div class="skills two" id="hud-abilities-2"></div>`;
    R.hudTop = hud.querySelector('.hud-top');
    R.tags = ['P1', 'P2'].map((t, i) => { const el = document.createElement('div'); el.className = `tag t${i + 1} off`; el.textContent = t; R.worldUi.appendChild(el); return el; });
    for (const k of ['p', 'r']) {
      const root = document.getElementById(`hud-${k}`), q = (c) => root.querySelector(c);
      R[k] = { root, img: q('img'), hp: q('.unit-hp'), fx: q('.unit-fx'), fill: q('.hp-fill'), lag: q('.hp-lag'), guard: q('.guard'), guardFill: q('.guard i'), ward: q('.ward i') };
    }
    R.wins = [...hud.querySelectorAll('.wins')];
    R.timer = document.getElementById('hud-timer');
    R.combos = ['hud-combo', 'hud-combo-2'].map((id) => document.getElementById(id));
    R.abilities = ['hud-abilities', 'hud-abilities-2'].map((id) => document.getElementById(id));
    hud.addEventListener('mousedown', (e) => e.stopPropagation());
  },

  setupFight(battle) {
    const R = this.refs, { me: p, foe: r } = battle;
    this.battle = battle;
    this.hideCutscene?.();
    for (const [k, actor] of [['p', p], ['r', r]]) {
      const u = R[k];
      u.img.src = this.portraits[actor.charId] || '';
      u.img.alt = actor.char.name;
      u.root.classList.remove('dead', 'low');
      u.root.style.setProperty('--tc', TYPES[actor.char.type].color);
      u.root.style.setProperty('--seg', `${(1000 / actor.maxHp).toFixed(3)}%`); // um bloco a cada 10 de vida
      u.fx.innerHTML = ''; u.guard.className = 'guard';
      u.fill.style.width = u.lag.style.width = '100%';
    }
    // a dois, cada jogador tem vida e golpes no seu canto; contra o bot, o rival fica no alto
    R.hud.classList.toggle('duo', battle.versus);
    R.hud.classList.toggle('online', !!battle.online);
    (battle.versus ? R.hud : R.hudTop).appendChild(R.r.root);
    for (const el of R.wins) el.innerHTML = battle.rounds > 1 ? '<i></i>'.repeat(battle.need) : '';
    this.skills = [];
    R.abilities[1].innerHTML = '';
    (battle.versus ? [p, r] : [p]).forEach((a, who) => {
      const ch = a.char, c = TYPES[ch.type], box = R.abilities[who];
      box.innerHTML = skillHTML('dash', 'Shift', 'dash', c.glow, 'Esquiva', 'small')
        + ch.abilities.map((ab, i) => skillHTML(i, ab.key, ab.icon, ab.color || c.color, ab.name)).join('');
      // cada golpe: elemento, tempo restante e recarga total
      [...box.children].forEach((el, i) => {
        const slot = el.dataset.slot, n = Number(slot), key = el.querySelector('kbd');
        const [left, total] = slot === 'dash' ? [() => a.dashCooldown, 1.15] : [() => a.cooldowns[n], ch.abilities[n].cooldown || 1];
        this.skills.push({ el, a, who, key, action: SLOT_ACTIONS[i], num: el.querySelector('b'), left, total, raw: 0, ratio: 0, text: '' });
      });
    });

    this.clearFloaters();
    clearTimeout(this._bannerTimer);
    R.banner.className = '';
    for (const el of R.combos) el.classList.remove('show', 'pop');
    for (const el of R.tags) el.classList.add('off');
    R.hud.classList.remove('hidden', 'dimmed');
    R.worldUi.classList.remove('hidden');
    R.result.classList.add('hidden');
    R.pause.classList.add('hidden');
    R.reticle.classList.add('off');
    R.reticle.style.setProperty('--rc', TYPES[r.type].color);
    this.lag = { p: 100, r: 100 };
    this.cache = { p: { fxMax: {} }, r: { fxMax: {} }, timer: '', wins: '', low: null, keysRev: '', combos: [{ n: -1, on: false }, { n: -1, on: false }], reticleOn: null, reticleX: -999, reticleY: -999 };
  },

  _syncFighter(k, a, step) {
    const u = this.refs[k], c = this.cache[k], pct = clamp(a.hp / a.maxHp, 0, 1) * 100;
    this.lag[k] = Math.max(pct, this.lag[k] + (pct - this.lag[k]) * (1 - Math.exp(-3.4 * step)));
    const set = (key, value, fn) => { if (c[key] !== value) { c[key] = value; fn(value); } };
    set('hp', pct.toFixed(1), (v) => { u.fill.style.width = `${v}%`; });
    set('lag', this.lag[k].toFixed(1), (v) => { u.lag.style.width = `${v}%`; });
    set('num', Math.ceil(a.hp), (v) => { u.hp.textContent = v; });
    set('low', pct <= 28 && !a.dead, (v) => u.root.classList.toggle('low', v));
    set('dead', a.dead, (v) => u.root.classList.toggle('dead', v));

    const g = clamp(a.guardMeter / (a.guardMax || 100), 0, 1) * 100, state = a.guardBreakTimer > 0 ? ' broken' : a.guardActive ? ' active' : '';
    set('guard', g.toFixed(1), (v) => { u.guardFill.style.width = `${v}%`; });
    set('guardState', `guard${state || g < 99.5 ? ' show' : ''}${state}`, (v) => { u.guard.className = v; });
    set('ward', (clamp((a.shield || 0) / a.maxHp, 0, 1) * 100).toFixed(1), (v) => { u.ward.style.width = `${v}%`; });

    // efeitos: refaz os ícones só quando a lista muda; o anel anda sozinho
    const on = FX.filter(([key]) => a.buffs[key] > 0 && !a.dead);
    set('fx', on.map(([key]) => key).join(), () => { u.fx.innerHTML = on.map(([, ico, col]) => `<i style="--fx:${col}">${icon(ico)}</i>`).join(''); });
    for (const [key] of FX) if (!(a.buffs[key] > 0)) c.fxMax[key] = 0;
    on.forEach(([key], i) => { c.fxMax[key] = Math.max(c.fxMax[key] || 0, a.buffs[key]); u.fx.children[i]?.style.setProperty('--t', (a.buffs[key] / c.fxMax[key]).toFixed(2)); });
  },

  sync(battle, dt = 0) {
    const p = battle.me, r = battle.foe;
    if (!p || !r || !this.cache) return;
    this.battle = battle;
    const c = this.cache, R = this.refs, step = Math.max(0, dt);
    this._syncFighter('p', p, step);
    this._syncFighter('r', r, step);

    const time = formatTime(battle.timeLeft);
    if (time !== c.timer) { c.timer = time; R.timer.textContent = time; }
    const score = p === battle.player ? battle.wins : [battle.wins[1], battle.wins[0]], wins = score.join();
    if (wins !== c.wins) { c.wins = wins; R.wins.forEach((el, k) => [...el.children].forEach((x, i) => x.classList.toggle('on', i < score[k]))); }
    const low = battle.timeLeft <= 10.5 && battle.phase === 'fight';
    if (low !== c.low) { c.low = low; R.timer.classList.toggle('low', low); }

    // ------------------------------------------------------------ recargas
    const device = battle.input.device, pads = [battle.input.padOf(1), battle.input.padOf(2)], rev = `${device}${settings.rev}|${pads.map((x) => x?.index + x?.style)}`;
    if (rev !== c.keysRev) { c.keysRev = rev; for (const s of this.skills) s.key.textContent = actionLabel(s.action, s.who ? 'pad' : device, pads[s.who]); }
    for (const s of this.skills) {
      const left = Math.max(0, s.left()), ratio = clamp(left / s.total, 0, 1);
      if (Math.abs(ratio - s.ratio) > 0.003 || (!ratio && s.ratio)) { s.ratio = ratio; s.el.style.setProperty('--cd', ratio.toFixed(3)); }
      const text = left > 0.05 ? String(Math.ceil(left)) : '';
      if (text !== s.text) { s.text = text; s.num.textContent = text; s.el.classList.toggle('cooling', !!text); }
      if (s.raw > 0 && !left && !s.a.dead && battle.phase === 'fight') ping(s.el);
      s.raw = left;
    }

    // --------------------------------------------------------------- combo
    (battle.versus ? [p, r] : [p]).forEach((a, i) => {
      const el = R.combos[i], k = c.combos[i], n = a.combo.count, on = !a.dead && n >= 2 && a.combo.timer > 0;
      if (on !== k.on) { k.on = on; el.classList.toggle('show', on); }
      if (n === k.n) return;
      k.n = n;
      if (on) { el.firstChild.textContent = n; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    });
    // a dois: P1 e P2 sobre a cabeça de cada um
    if (battle.versus) [p, r].forEach((a, i) => {
      _proj.set(a.pos.x, aboveHead(a), a.pos.z).project(battle.camera);
      const el = R.tags[i];
      el.classList.toggle('off', a.dead || _proj.z > 1 || battle.phase === 'cinematic' || battle.phase === 'result');
      el.style.transform = `translate3d(${((_proj.x * 0.5 + 0.5) * window.innerWidth).toFixed(1)}px, ${((-_proj.y * 0.5 + 0.5) * window.innerHeight).toFixed(1)}px, 0) translate(-50%, -100%)`;
    });

    // ------------------------------------------------------------- retícula
    const showRet = battle.locked && !battle.versus && !r.dead && (battle.phase === 'fight' || battle.phase === 'finish' || battle.phase === 'intro');
    let on = false;
    let sx = 0;
    let sy = 0;
    if (showRet) {
      _proj.set(r.pos.x, aboveHead(r), r.pos.z).project(battle.camera);
      if (_proj.z < 1 && _proj.z > -1 && Math.abs(_proj.x) < 1.12 && Math.abs(_proj.y) < 1.12) {
        on = true;
        sx = (_proj.x * 0.5 + 0.5) * window.innerWidth;
        sy = (-_proj.y * 0.5 + 0.5) * window.innerHeight;
      }
    }
    if (on) {
      if (Math.abs(sx - c.reticleX) > 0.2 || Math.abs(sy - c.reticleY) > 0.2) {
        c.reticleX = sx;
        c.reticleY = sy;
        R.reticle.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
      }
    }
    if (on !== c.reticleOn) {
      c.reticleOn = on;
      R.reticle.classList.toggle('off', !on);
    }
    // --------------------------------------------------- números flutuantes
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= step;
      if (f.life <= 0) {
        f.el.remove();
        this.floaters.splice(i, 1);
        continue;
      }
      f.pos.y += f.rise * step;
      f.pos.x += f.vx * step;
      _proj.copy(f.pos).project(battle.camera);
      if (_proj.z > 1 || _proj.z < -1 || Math.abs(_proj.x) > 1.35 || Math.abs(_proj.y) > 1.35) {
        f.el.style.opacity = '0';
        continue;
      }
      const x = (_proj.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-_proj.y * 0.5 + 0.5) * window.innerHeight;
      const t = 1 - f.life / f.maxLife;
      const pop = t < 0.16 ? 0.55 + (t / 0.16) * 0.68 : 1.23 - Math.min(0.23, (t - 0.16) * 1.1);
      f.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${pop.toFixed(3)})`;
      f.el.style.opacity = clamp(f.life / (f.maxLife * 0.42), 0, 1).toFixed(2);
    }
  },
};
