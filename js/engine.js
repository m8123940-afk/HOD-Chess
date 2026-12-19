// Обёртка над Stockfish 17.1 lite (WASM, один поток) в Web Worker.
// Важно: для анализа всегда полная сила (Skill Level 20), оценка приводится к точке зрения белых,
// берётся только итоговая строка нужной глубины без lowerbound/upperbound.
let worker = null, ready = null, queue = Promise.resolve();
function init() {
  if (ready) return ready;
  ready = new Promise((res, rej) => {
    try { worker = new Worker('engine/stockfish-17.1-lite-single-03e3232.js'); } catch (e) { rej(e); return; }
    const t = setTimeout(() => rej(new Error('engine timeout')), 25000);
    worker.onmessage = (e) => { const s = String(e.data); if (s.startsWith('uciok')) { worker.postMessage('setoption name Hash value 32'); worker.postMessage('isready'); } if (s === 'readyok') { clearTimeout(t); res(); } };
    worker.onerror = (e) => { clearTimeout(t); ready = null; rej(e); };
    worker.postMessage('uci');
  });
  return ready;
}
function run(cmds, fen) {
  const job = queue.then(() => init()).then(() => new Promise((res) => {
    let last = null, second = null; const stm = fen.split(' ')[1];
    worker.onmessage = (e) => {
      const s = String(e.data);
      if (s.startsWith('info') && s.includes(' pv ') && !/lowerbound|upperbound/.test(s)) {
        const mpv = +((s.match(/ multipv (\d+)/) || [])[1] || 1);
        const m = s.match(/score (cp|mate) (-?\d+)/); const d = +((s.match(/ depth (\d+)/) || [])[1] || 0);
        if (m && mpv <= 2) { let v = m[1] === 'mate' ? { mate: +m[2] } : { cp: +m[2] }; if (stm === 'b') v = v.mate !== undefined ? { mate: -v.mate } : { cp: -v.cp };
          const o = { ...v, depth: d, pv: s.split(' pv ')[1].trim().split(' ') }; if (mpv === 1) last = o; else second = o; }
      }
      if (s.startsWith('bestmove')) res({ move: s.split(' ')[1], score: last, eval: last, second });
    };
    cmds.forEach(c => worker.postMessage(c));
  }));
  queue = job.catch(() => {});
  return job;
}
// Ход бота. skill 0..20; score приводится к белым
export function bestMove(fen, { skill = 20, movetime = 600, depth = null } = {}) {
  return run([`setoption name Skill Level value ${skill}`, 'setoption name MultiPV value 1', 'position fen ' + fen, depth ? `go depth ${depth}` : `go movetime ${movetime}`], fen);
}
// Анализ позиции: всегда полная сила. Возвращает {cp|mate (за белых), depth, pv, move}
// multipv=2 — ещё и второй лучший ход (нужен, чтобы находить «единственные» ходы); movetime — потолок по времени
export async function analyse(fen, { depth = 14, multipv = 1, movetime = 0 } = {}) {
  const r = await run(['setoption name Skill Level value 20', `setoption name MultiPV value ${multipv}`, 'position fen ' + fen, `go depth ${depth}${movetime ? ' movetime ' + movetime : ''}`], fen);
  return { ...(r.eval || { cp: 0 }), move: r.move, second: r.second || null };
}
export function newGame() { return init().then(() => worker.postMessage('ucinewgame')); }
export const engineAvailable = () => init().then(() => true, () => false);
