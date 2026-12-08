import chess, chess.engine, random, json, sys, multiprocessing as mp
SF=["node","/home/claude/dl/sf/package/src/stockfish-17.1-lite-single-03e3232.js"]
VAL={chess.PAWN:1,chess.KNIGHT:3,chess.BISHOP:3,chess.ROOK:5,chess.QUEEN:9,chess.KING:0}
def sc(info,turn):
    s=info["score"].pov(turn)
    if s.is_mate(): m=s.mate(); return (100000-m*10) if m>0 else (-100000-m*10)
    return s.score()
def theme(board,mv,best,second,mate):
    if mate: return "mate%d"%mate
    b2=board.copy(); piece=board.piece_at(mv.from_square); cap=board.piece_at(mv.to_square) or (chess.Piece(chess.PAWN,not board.turn) if board.is_en_passant(mv) else None)
    gives=board.gives_check(mv); b2.push(mv)
    att=[s for s in b2.attacks(mv.to_square) if b2.piece_at(s) and b2.piece_at(s).color!=board.turn and (VAL[b2.piece_at(s).piece_type]>=3 or b2.piece_at(s).piece_type==chess.KING)]
    if mv.promotion: return "promotion"
    if len(att)>=2 and not cap: return "fork"
    if cap and not b2.is_attacked_by(b2.turn,mv.to_square): return "hanging"
    if cap: return "capture"
    if gives: return "check"
    return "tactic"
def worker(seed):
    random.seed(seed); out=[]
    eng=chess.engine.SimpleEngine.popen_uci(SF)
    try:
      for g in range(6):
        board=chess.Board(); prev=0
        for ply in range(110):
            if board.is_game_over(): break
            infos=eng.analyse(board,chess.engine.Limit(depth=9),multipv=3)
            infos=[i for i in infos if "pv" in i]
            if not infos: break
            best=sc(infos[0],board.turn); second=sc(infos[1],board.turn) if len(infos)>1 else -100000
            ok=False
            if ply>=8:
                m=infos[0]["score"].pov(board.turn).mate()
                if m and m>0 and m<=2 and (second<90000 or m==1):
                    ok=True
                elif not m and best>=180 and best-second>=220 and best<1200 and abs(prev)<150:
                    ok=True
                if ok:
                    mv=infos[0]["pv"][0]
                    acc=[i["pv"][0].uci() for i in infos if sc(i,board.turn)>=best-30 and (not m or i["score"].pov(board.turn).mate()==m)]
                    if m==1: acc=[x.uci() for x in board.legal_moves if (lambda b:(b.push(x),b.is_checkmate())[1])(board.copy())]
                    line=[x.uci() for x in infos[0]["pv"][: (2*m-1 if m else 3)]]
                    out.append(dict(fen=board.fen(),line=line,accept=acc,theme=theme(board,mv,best,second,m),eval=best,ply=ply))
            # choose move: weakened play
            r=random.random()
            if r<0.12: mv=random.choice(list(board.legal_moves))
            else:
                w=[0.55,0.28,0.17][:len(infos)]; mv=random.choices(infos,weights=w)[0]["pv"][0]
            prev=-best
            board.push(mv)
    finally: eng.quit()
    return out
if __name__=="__main__":
    n=int(sys.argv[1]); 
    with mp.Pool(2) as p: res=p.map(worker,range(int(sys.argv[2]),int(sys.argv[2])+n))
    allp=[x for r in res for x in r]
    seen=set(); uniq=[]
    for x in allp:
        k=x["fen"].split(" ")[0]
        if k in seen: continue
        seen.add(k); uniq.append(x)
    json.dump(uniq,open("/home/claude/tools/puzzles_raw_%s.json"%sys.argv[2]+"","w"))
    from collections import Counter; print(len(uniq),Counter(x["theme"] for x in uniq))
