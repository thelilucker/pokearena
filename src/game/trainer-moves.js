// Toca no modelo os movimentos do treinador, sempre partindo da pose em que o
// corpo está. Quem faz o quê fica em trainer-cast.js; as poses, em trainer-clips.js.
import { makeClip, newPose, samplePose, mixPose, armTravel, applyBody } from './trainer-body.js';
import { CLIPS } from './trainer-clips.js';
import { TrainerFace } from './trainer-face.js';

export const THROW_RELEASE = 0.92; // a bola sai da mão, em qualquer arremesso

const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export class TrainerBody {
  constructor(root, cast, front) {
    this.root = root;
    this.cast = cast;
    this.front = front;
    this.clips = {};
    this.turns = {};
    this.now = newPose(); this.from = newPose(); this.next = newPose();
    this.aim = 0;
    this.low = false; // Pokémon quase caindo: esperas mais tensas
    this.face = new TrainerFace(root, cast); // antes de sair do repouso
    applyBody(root, this.now, front, 0, 0, 0); // mede o corpo em repouso
    this.wait();
    this.blend = 0;
  }

  // cada movimento é ajustado ao corpo na primeira vez que aparece
  clip(id) { return this.clips[id] ||= makeClip(this.root, this.front, CLIPS[id], this.cast); }

  // o próximo da lista, sem repetir o anterior
  turn(key, list) {
    const i = this.turns[key] = this.turns[key] === undefined ? Math.floor(Math.random() * list.length) : (this.turns[key] + 1) % list.length;
    return list[i];
  }

  start(clip, blend) {
    mixPose(this.now, this.now, 0, this.from);
    this.clipNow = clip;
    this.t = 0;
    this.blend = blend;
  }

  // devolve a duração do movimento escolhido
  play(name) {
    const id = this.turn(name, this.cast[name]), clip = this.clip(id);
    this.face.play(id);
    this.waiting = false;
    // golpes pedem resposta rápida: a antecipação já começa durante a mistura
    // e o braço que vem de longe ganha uns quadros a mais
    this.start(clip, 0.13 + 0.14 * armTravel(this.now, samplePose(clip, 0.13, this.next)));
    return clip.end;
  }

  wait() {
    const id = this.turn(this.low ? 'low' : 'waits', this.low ? this.cast.low : this.cast.waits), clip = this.clip(id);
    this.start(clip, this.waiting ? 0.75 : 0.45);
    this.face.play(id, this.low);
    this.waiting = true;
    this.waitFor = clip.end || 3.2 + Math.random() * 3;
  }

  // arremesso da entrada, com o tempo ditado pela cena
  scrub(t, dt, time) {
    this.waiting = false;
    this.face.play(this.cast.throw);
    this.face.update(dt, time, t);
    this.clipNow = this.clip(this.cast.throw);
    samplePose(this.clipNow, t, this.now);
    return this.now;
  }

  update(dt, time, busy, aim) {
    this.t += dt;
    if (!busy && (!this.waiting || this.t > this.waitFor)) this.wait();
    samplePose(this.clipNow, this.t, this.next);
    this.face.update(dt, time, this.t);
    mixPose(this.from, this.next, this.blend ? smooth(this.t / this.blend) : 1, this.now);
    this.aim += (Math.max(-0.7, Math.min(0.7, aim)) - this.aim) * (1 - Math.exp(-4 * dt));
    applyBody(this.root, this.now, this.front, time, this.aim);
  }
}
