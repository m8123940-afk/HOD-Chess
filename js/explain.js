// Объяснение ошибки: почему ход не работает (по правилам, без движка — мгновенно)
import { game, uciMove, VAL } from './rules.js';

const NAME = { p: 'пешку', n: 'коня', b: 'слона', r: 'ладью', q: 'ферзя', k: 'короля' };
const NAME1 = { p: 'пешка', n: 'конь', b: 'слон', r: 'ладья', q: 'ферзь', k: 'король' };
const val = (t) => (VAL && VAL[t]) || { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }[t];

function attackedBy(ch, sq, color) { try { return ch.attackers(sq, color).length; } catch { return ch.isAttacked(sq, color) ? 1 : 0; } }

// Вернёт { text, reply } — reply в формате uci (ход соперника, который опровергает) или null
export function explainWrong(fen, uci, { mate = false } = {}) {
  const ch = game(fen); if (!ch) return null;
  const me = ch.turn(), opp = me === 'w' ? 'b' : 'w';
  const mv = uciMove(ch, uci); if (!mv) return { text: 'Так ходить нельзя по правилам.', reply: null };
  const replies = ch.moves({ verbose: true });
  if (!replies.length) return { text: ch.isStalemate() ? '<b>Это пат!</b> У соперника нет ходов, но и шаха нет — значит, ничья. Нужен ход с шахом.' : null, reply: null };
  // 1) соперник ставит мат
  for (const r of replies) { ch.move(r); const m = ch.isCheckmate(); ch.undo(); if (m) return { text: `После этого хода <b>соперник ставит мат</b>: ${r.san}. Сначала проверь, что угрожает твоему королю.`, reply: r.from + r.to + (r.promotion || '') }; }
  // 2) задача на мат: ход не матует
  if (mate) {
    if (!ch.inCheck()) {
      const r = replies.find(x => x.captured) || replies[0];
      return { text: `Это не шах — у соперника есть свободный ход, например <b>${r.san}</b>. Мат всегда начинается с шаха.`, reply: r.from + r.to + (r.promotion || '') };
    }
    const k = replies.find(x => x.piece === 'k'), cap = replies.find(x => x.captured && x.to === mv.to), blk = replies.find(x => x.piece !== 'k' && !x.captured);
    const r = cap || k || blk || replies[0];
    const how = cap ? `твою фигуру забирают: <b>${r.san}</b>` : k ? `король уходит: <b>${r.san}</b>` : `соперник закрывается: <b>${r.san}</b>`;
    return { text: `Шах есть, но это не мат — ${how}. Ищи шах, от которого не спастись.`, reply: r.from + r.to + (r.promotion || '') };
  }
  // 3) соперник выигрывает материал
  let best = null;
  for (const r of replies) {
    if (!r.captured) continue;
    ch.move(r); const defended = attackedBy(ch, r.to, me) > 0; ch.undo();
    const gain = val(r.captured) - (defended ? val(r.piece) : 0);
    if (gain > 0 && (!best || gain > best.gain)) best = { r, gain };
  }
  if (best) {
    const r = best.r; const moved = r.to === mv.to;
    return { text: moved ? `Эта фигура остаётся без защиты: соперник забирает ${NAME[r.captured]} — <b>${r.san}</b>.` : `Пока ты делал этот ход, соперник забирает ${NAME[r.captured]}: <b>${r.san}</b>. Проверяй, что у тебя под боем.`, reply: r.from + r.to + (r.promotion || '') };
  }
  // 4) ход просто слабый
  const quiet = replies.find(x => x.piece !== 'p' && !x.captured) || replies[0];
  const what = mv.captured ? `Взятие ${NAME[mv.captured]} — неплохо, но есть ход сильнее.` : ch.inCheck() ? 'Шах — хорошая идея, но после него соперник спокойно защищается.' : `${NAME1[mv.piece][0].toUpperCase() + NAME1[mv.piece].slice(1)} сходил, но угрозы нет.`;
  return { text: `${what} Соперник ответит, например, <b>${quiet.san}</b>. Ищи ход с шахом, взятием или двойным нападением.`, reply: quiet.from + quiet.to + (quiet.promotion || '') };
}
