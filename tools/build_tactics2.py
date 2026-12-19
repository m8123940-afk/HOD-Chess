# Собирает js/puzzles_tactics2.js из сгенерированных задач (tools: самоигра Stockfish + синтетические связки/рентгены)
import json, sys, glob
new = []; seen = set()
for f in sorted(glob.glob('/tmp/gen/out*.jsonl')) + sorted(glob.glob('/tmp/gen/syn1.jsonl')):
    for l in open(f):
        p = json.loads(l); k = p['fen'].split(' ')[0] + p['fen'].split(' ')[1]
        if k in seen: continue
        seen.add(k); t = p['tags'][0]
        if t in ('mate1', 'mate2'): continue
        new.append({'fen': p['fen'], 'line': p['line'], 'accept': p['accept'], 'theme': 'm-' + t, 'r': p['r'], 'sac': 'sacrifice' in p['tags']})
new.sort(key=lambda p: p['r'])
for i, p in enumerate(new): p['id'] = 't2-%d' % i
old = json.load(open('/tmp/gen/old_tags.json'))
tagged = {}
for o in old:
    tagged.setdefault(o['tags'][0], []).append(o['id'])
    if 'sacrifice' in o['tags'] and o['tags'][0] != 'sacrifice': tagged.setdefault('sacrifice', []).append(o['id'])
from collections import Counter
print(Counter(p['theme'] for p in new), {k: len(v) for k, v in tagged.items()}, file=sys.stderr)
open('/home/claude/HOD/js/puzzles_tactics2.js', 'w').write('// Задачи на тактические приёмы: найдены самоигрой Stockfish и проверены движком (своя база ХОД).\n'
  '// theme: m-fork, m-pin, m-skewer, m-discovered, m-doublecheck, m-defender, m-backrank, m-smothered, m-sacrifice, m-mate3\n'
  'export const TACT2 = ' + json.dumps(new, separators=(',', ':')) + ';\n'
  '// старые задачи из банка, у которых распознан приём\nexport const OLD_TAGGED = ' + json.dumps(tagged, separators=(',', ':')) + ';\n')
