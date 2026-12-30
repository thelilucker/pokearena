// Sequência de vitórias. Contra o bot, uma por dificuldade, guardada no
// navegador com o recorde; entre dois jogadores, vale enquanto o P2 estiver na mesa
// ou, online, na sala. Online, player sou sempre eu.

const KEY = 'pokearena-sequencia';

let solo = {};
try { const saved = JSON.parse(localStorage.getItem(KEY)); if (saved && typeof saved === 'object') solo = saved; } catch { /* sem armazenamento */ }

const duo = { player: 0, rival: 0 };
const num = (v) => (Number.isInteger(v) && v > 0 ? v : 0);

export function resetDuo() { duo.player = duo.rival = 0; }

// vitórias seguidas de cada lado, para o menu
export function streaks(versus, difficulty) {
  return versus ? { ...duo } : { player: num(solo[difficulty]?.now), rival: 0 };
}

// anota o fim de uma partida e devolve a sequência de quem venceu
export function addResult({ versus, online, playerWin, difficulty }) {
  if (versus || online) {
    const w = playerWin ? 'player' : 'rival';
    duo[playerWin ? 'rival' : 'player'] = 0;
    return { now: ++duo[w], best: 0, isRecord: false };
  }
  if (difficulty.id === 'treino') return null; // bot parado não conta
  const old = solo[difficulty.id], before = num(old?.best), now = playerWin ? num(old?.now) + 1 : 0, best = Math.max(before, now);
  solo[difficulty.id] = { now, best };
  try { localStorage.setItem(KEY, JSON.stringify(solo)); } catch { /* sem armazenamento */ }
  return { now, best, isRecord: now > before && now > 1 };
}
