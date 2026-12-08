import json,random,chess
random.seed(7)
raw=json.load(open('puzzles_raw_1000.json'))+json.load(open('puzzles_raw_5000.json'))
VAL={1:1,2:3,3:3,4:5,5:9,6:100}
seen=set();out=[]
for p in raw:
    k=p['fen'].split(' ')[0]
    if k in seen: continue
    seen.add(k)
    b=chess.Board(p['fen']); mv=chess.Move.from_uci(p['line'][0])
    if mv not in b.legal_moves: continue
    th=p['theme']
    if not th.startswith('mate'):
        piece=b.piece_at(mv.from_square); b2=b.copy(); b2.push(mv)
        tg=0
        for sq in b2.attacks(mv.to_square):
            q=b2.piece_at(sq)
            if q and q.color!=piece.color and (q.piece_type==6 or VAL[q.piece_type]>VAL[piece.piece_type] or not b2.attackers(q.color,sq)): tg+=1
        if tg>=2: th='fork'
    base={'mate1':550,'hanging':700,'capture':900,'check':1050,'fork':1050,'tactic':1250,'promotion':1100,'mate2':1300}[th]
    quiet=not b.is_capture(mv) and not b.gives_check(mv)
    r=base+(220 if quiet else 0)-40*max(0,len(p['accept'])-1)+len(b.piece_map())*6+random.randint(-90,90)
    p['theme']=th; p['r']=max(300,r); out.append(p)
from collections import Counter
print(Counter(x['theme'] for x in out))
quota={'mate1':320,'mate2':200,'hanging':140,'capture':120}
sel=[];c=Counter()
random.shuffle(out)
for p in out:
    q=quota.get(p['theme'],999)
    if c[p['theme']]<q: sel.append(p); c[p['theme']]+=1
sel.sort(key=lambda x:x['r'])
res=[dict(id='p%d'%i,fen=p['fen'],line=p['line'],accept=sorted(set(p['accept'])),theme=p['theme'],r=p['r']) for i,p in enumerate(sel)]
print(len(res),Counter(x['theme'] for x in res))
js='// Задачи сгенерированы из партий Stockfish и проверены движком (см. tools/gen_puzzles.py)\nexport const PUZZLES = '+json.dumps(res,ensure_ascii=False,separators=(',',':'))+';\nexport const PUZZLE_BY_ID = Object.fromEntries(PUZZLES.map(p => [p.id, p]));\n'
open('/home/claude/HOD/js/puzzles.js','w').write(js)
