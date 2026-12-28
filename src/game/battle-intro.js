// Cutscene de entrada da batalha: cada treinador arremessa a bola e o lutador
// sai dela num clarão no ar, cai e se apresenta. Pode ser pulada com clique,
// Espaço/Enter ou o botão A do controle.
//
// Tempos de cada lado (segundos a partir do seu corte):
//   0,00 preparo   0,92 solta a bola   1,22 corte para o lutador
//   1,86 a bola abre no ar   ~2,3 pousa   3,25 próximo lado
import * as THREE from 'three';
import { clamp, lerp } from './utils.js';
import { audio } from './audio.js';
import { loadPokeball, cloneTrainerScene } from './trainer-models.js';
import { THROW_RELEASE } from './trainer-moves.js';
import { handGrip } from './trainer-body.js';
import { BurstFx } from './burst-fx.js';
import { updateActorVisual } from './actor.js';

const SIDE_LEN = 3.25;        // duração de cada lado
const CUT = THROW_RELEASE + 0.30;
const FLIGHT = 0.94;          // tempo de voo da bola
const BURST = THROW_RELEASE + FLIGHT;
const BALL_G = 15;            // gravidade da bola: arco alto e legível
const HAND_SIZE = 0.62;       // na mão a bola é menor; ela cresce ao ser lançada
const BALL_SIZE = 0.52;
const GLOW = { player: ['#6fe3ff', '#ff8fe0'], rival: ['#7fc4ff', '#c79bff'] };

const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const easeOut = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;
const outBack = (x) => { x = clamp(x, 0, 1) - 1; return 1 + 2.4 * x ** 3 + 1.4 * x * x; };
const _p = new THREE.Vector3(), _look = new THREE.Vector3();

export const entranceMethods = {
  // ------------------------------------------------------------------ início
  beginEntrance() {
    this.cleanupEntrance();
    this.phase = 'entrance';
    this.phaseTime = 0;
    this.time = 0;
    this.introCam = 1;
    this.introIndex = 0;
    this.input.reset();
    this.world.trainers.reset();
    this.arenaReact('start', this.player);

    const group = new THREE.Group();
    group.name = 'entrance-cutscene';
    this.scene.add(group);
    const ent = { group, shake: 0 };
    ['player', 'rival'].forEach((side, i) => {
      const actor = this[side], top = actor.rig?.top || 2;
      actor.root.visible = false;
      const ball = new THREE.Group();
      ball.visible = false;
      group.add(ball);
      ent[side] = {
        start: i * SIDE_LEN, actor, top, ball,
        dir: Math.sign(actor.pos.z) || 1, // o treinador fica deste lado do eixo Z
        fx: new BurstFx(group, ...GLOW[side]),
        from: new THREE.Vector3(), vel: new THREE.Vector3(),
        // a bola abre no ar, acima de onde o lutador vai pousar
        target: new THREE.Vector3(actor.pos.x, top * 0.5 + 1.25, actor.pos.z),
        called: false, released: false, burst: false, landed: false,
      };
    });
    this.entrance = ent;
    this._loadEntranceBalls(ent);
    this.ui.entranceMode(true);
    // já começa com os dois na posição, sem um quadro parado antes
    for (const side of ['player', 'rival']) this.world.trainers.throwAt(side, 0);
    this.world.trainers.update(0, 0, null);
    this._entranceCamera(0, 0);
    this._entranceSide('player', ent.player, 0, 0);
  },

  _loadEntranceBalls(ent) {
    for (const side of ['player', 'rival']) {
      const holder = ent[side].ball;
      const fit = (root, size) => {
        const clone = cloneTrainerScene(root);
        const wrap = new THREE.Group();
        // o modelo vem deitado com a tampa vermelha para -Z; +90° em X deixa a
        // Pokébola em pé (vermelho para cima)
        wrap.rotation.order = 'YXZ';
        wrap.rotation.set(Math.PI / 2, 0, 0);
        wrap.add(clone);
        wrap.updateMatrixWorld(true);
        // mede a forma já com os ossos aplicados
        const raw = new THREE.Box3().setFromObject(wrap, true);
        const rs = raw.getSize(new THREE.Vector3());
        wrap.scale.setScalar(size / Math.max(rs.x, rs.y, rs.z, 0.001));
        wrap.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(wrap, true);
        const c = box.getCenter(new THREE.Vector3());
        wrap.position.set(-c.x, -c.y, -c.z);
        holder.add(wrap);
      };
      loadPokeball(side === 'rival' ? 'great' : 'poke', false)
        .then((root) => { if (this.entrance === ent) fit(root, BALL_SIZE); })
        .catch(() => { if (this.entrance === ent) this._fallbackBall(holder, side); });
    }
  },

  // caso os arquivos da Pokébola não carreguem, uma esfera simples garante a cena
  _fallbackBall(holder, side) {
    const mat = new THREE.MeshStandardMaterial({ color: side === 'rival' ? '#3f6fd8' : '#e8503a', roughness: 0.55 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 14), mat);
    holder.add(mesh);
  },

  _handPos(side, out) {
    const t = this.world.trainers.list[side];
    if (t.realModel && handGrip(t.realModel, BALL_SIZE * HAND_SIZE * 0.5, out)) return out;
    const dir = side === 'player' ? -1 : 1;
    return out.set(-0.55 * dir, 2.55, t.group.position.z + dir * 0.85);
  },

  // --------------------------------------------------------------------- loop
  updateEntrance(dt) {
    const ent = this.entrance;
    if (!ent) { this._finishEntrance(); return; }
    const t = this.phaseTime;

    // pulo: clique, Espaço/Enter ou botão A/B do controle (ignora o primeiro instante)
    let skip = false;
    if (t > 0.12) {
      const inp = this.input;
      skip = inp.consumePressed('Space') || inp.consumePressed('Enter')
        || inp.consumePressed('Mouse0') || inp.consumePressed('Mouse2');
      for (const pad of inp.pads.values()) if (inp.padHit(pad, 0) || inp.padHit(pad, 1)) skip = true;
    }
    if (skip || t >= SIDE_LEN * 2) { this._finishEntrance(); return; }

    this._entranceCamera(t, dt);
    for (const side of ['player', 'rival']) this._entranceSide(side, ent[side], t - ent[side].start, dt);
  },

  _entranceSide(side, e, t, dt) {
    // o treinador que espera a vez já fica na posição inicial
    this.world.trainers.throwAt(side, Math.max(0, t));
    if (t < 0) return;
    const { actor, ball, fx } = e;

    if (!e.called) {
      e.called = true;
      this.ui.showCutscene(`Vai, ${actor.char.name}!`);
    }

    // ------------------------------------------------ bola: mão, voo e abertura
    if (!e.released) {
      this._handPos(side, ball.position);
      ball.visible = true;
      ball.scale.setScalar(HAND_SIZE);
      ball.rotation.set(0.35, 0, 0.2);
      if (t >= THROW_RELEASE) {
        e.released = true;
        e.from.copy(ball.position);
        // velocidade que leva a bola da mão ao alvo exatamente em FLIGHT segundos
        e.vel.subVectors(e.target, e.from).divideScalar(FLIGHT);
        e.vel.y += 0.5 * BALL_G * FLIGHT;
        audio.swing(0);
        audio.jump();
      }
      // o rastro começa já no chicote do braço
      if (t > THROW_RELEASE - 0.1) fx.updateTrail(ball.position, this.camera, 0.07);
    }
    if (e.released && !e.burst) {
      const k = t - THROW_RELEASE;
      ball.position.copy(e.from).addScaledVector(e.vel, k);
      ball.position.y -= 0.5 * BALL_G * k * k;
      ball.scale.setScalar(lerp(HAND_SIZE, 1, smooth(k / 0.2)));
      ball.rotation.set(-e.dir * k * 21, 0.3, 0.2);
      fx.updateTrail(ball.position, this.camera, 0.17);
      if (t >= BURST) this._entranceBurst(side, e);
    } else if (e.burst) fx.updateTrail(null, this.camera, 0.17);
    fx.update(dt, this.camera);

    // ---------------------------------------- lutador: nasce em luz, cai e pousa
    if (!e.burst) return;
    const age = t - BURST;
    if (age < 0.1) return;
    if (!e.out) {
      e.out = true;
      actor.root.visible = true;
      actor.pos.y = e.target.y - e.top * 0.5;
      actor.vy = 3.2;
      actor.grounded = false;
    }
    const grow = clamp((age - 0.1) / 0.2, 0, 1);
    if (age < 0.6) actor.flash = 0.12 * (1 - smooth((age - 0.2) / 0.4)) + dt; // branco que se desfaz
    actor.moveDir.set(0, 0, 0);
    this.updateActor(actor, dt);
    if (e.landed) {
      // amassa no pouso e volta passando um pouco do ponto
      const q = age - e.landAge, j = Math.exp(-q * 9) * Math.cos(q * 24) * 0.17;
      actor.root.scale.set(1 + j * 0.7, 1 - j, 1 + j * 0.7);
      actor.victory = q > 0.3 && q < 1.05; // apresentação antes de assumir a guarda
    } else {
      const g = 0.25 + 0.75 * outBack(grow), stretch = clamp(-actor.vy * 0.012, 0, 0.14);
      actor.root.scale.set(g * (1 - stretch * 0.6), g * (1 + stretch), g * (1 - stretch * 0.6));
      if (actor.grounded) {
        e.landed = true;
        e.landAge = age;
        this.entrance.shake = 0.05 + 0.05 * clamp((e.top - 1.4) / 1.2, 0, 1);
        audio.land();
        this.effects.ring({ x: actor.pos.x, y: actor.pos.y + 0.04, z: actor.pos.z }, {
          color: '#ffffff', startRadius: 0.4, endRadius: 2.4, life: 0.35, thickness: 0.08, opacity: 0.4,
        });
        this.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + 0.12, z: actor.pos.z }, {
          count: 14, colors: ['#ffffff', '#e8e0cf'], speed: [1.4, 3.4], size: [0.07, 0.18], life: [0.25, 0.55], radius: 0.5, gravity: 3, drag: 3,
        });
      }
    }
  },

  _entranceBurst(side, e) {
    e.burst = true;
    e.ball.visible = false;
    e.fx.burst(e.target, clamp(e.top / 1.9, 0.9, 1.5));
    this.entrance.shake = 0.07;
    audio.impact('generic');
    this.arenaReact('special', e.actor, e.actor.char.name);
    this.ui.showCutscene('');
  },

  // ------------------------------------------------------------------- câmera
  _entranceCamera(t, dt) {
    const ent = this.entrance, side = t < SIDE_LEN ? 'player' : 'rival', e = ent[side], s = e.dir;
    t -= e.start;
    const cam = this.camera, z0 = this.world.trainers.list[side].group.position.z;
    let fov;
    // posições relativas: `out` à frente do treinador, `lat` para o lado esquerdo dele
    const put = (v, x, z, lat, y, out) => v.set(x - s * lat, y, z - s * out);
    if (t < CUT) {
      // três quartos pelo lado do braço que arremessa: aproxima no preparo e é
      // empurrada para trás no arremesso, com a bola passando pela lente
      const inn = smooth(t / 0.75), back = easeOut((t - THROW_RELEASE + 0.1) / 0.45);
      put(cam.position, 0, z0, lerp(-4.0, -3.5, inn) - back * 0.5, lerp(1.7, 1.3, inn), lerp(5.3, 4.7, inn) + back * 1.0);
      put(_look, 0, z0, 0, lerp(1.95, 2.0, inn) - back * 0.15, lerp(0.35, 0.5, inn) + back * 0.55);
      fov = lerp(47, 44, inn) + back * 6;
    } else {
      // lutador em primeiro plano, com o treinador ao fundo
      const k = t - CUT, m = clamp(0.45 + e.top * 0.3, 0.68, 1.85), a = e.actor.pos;
      const fall = smooth((t - BURST - 0.12) / 0.5), push = smooth(k / (SIDE_LEN - CUT));
      put(cam.position, a.x, a.z, lerp(3.3, 2.5, push) * m, lerp(1.55, 1.2, push) * m, lerp(5.5, 4.6, push) * m);
      put(_look, a.x, a.z, 0, lerp(e.target.y + 0.15, e.top * 0.58, fall), 0);
      // no começo o olhar busca a bola que vem chegando
      if (!e.burst && e.released) _look.lerp(e.ball.position, 0.35 * (1 - smooth(k / 0.6)));
      fov = lerp(48, 44, push);
    }
    ent.shake *= Math.exp(-9 * dt);
    const w = this.phaseTime;
    cam.position.x += Math.sin(w * 1.3) * 0.025 + Math.sin(w * 71) * ent.shake;
    cam.position.y += Math.sin(w * 1.9) * 0.02 + Math.sin(w * 83 + 1) * ent.shake;
    cam.lookAt(_look);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  },

  // --------------------------------------------------------------- encerramento
  _finishEntrance() {
    for (const a of this.actors) {
      a.root.visible = true;
      a.root.scale.setScalar(1);
      a.pos.y = 0;
      a.vy = 0;
      a.grounded = true;
      a.victory = false;
      a.flash = 0;
      updateActorVisual(a, 0);
    }
    this.cleanupEntrance();
    this.ui.entranceMode(false);
    this.ui.hideCutscene();
    this.phase = 'intro';
    this.phaseTime = 0;
    this.introIndex = 0;
    this.introCam = 1;
    this.time = 0;
    this.input.reset();
    this.snapCamera();
  },

  cleanupEntrance() {
    const ent = this.entrance;
    if (!ent) return;
    ent.player.fx.dispose();
    ent.rival.fx.dispose();
    ent.group.removeFromParent();
    ent.group.traverse((o) => { if (o.isMesh) o.material?.dispose?.(); });
    this.world.trainers.throwAt('player', null);
    this.world.trainers.throwAt('rival', null);
    this.entrance = null;
  },
};
