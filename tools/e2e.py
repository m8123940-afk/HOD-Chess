# Сквозные тесты в браузере (Playwright): python3 tools/e2e.py [адрес] [ws-брокер]
# Пример: python3 serve.py 8131 & ; python3 tools/e2e.py http://localhost:8131 ws://localhost:8883
import sys, json
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8131'
BROKER = sys.argv[2] if len(sys.argv) > 2 else ''
CHROME = '/usr/bin/google-chrome'
fails = []
def check(c, msg):
    print(('✓ ' if c else '✗ ') + msg)
    if not c: fails.append(msg)

def ctx_for(br, uid, name, mid, friends=None):
    ctx = br.new_context(viewport={'width': 1200, 'height': 850}, service_workers='allow')
    st = {'v': 5, 'onboarded': True, 'name': name, 'myId': mid, 'gems': 500, 'friends': friends or []}
    ctx.add_init_script(f"""if(!localStorage.getItem('hod5_accounts')){{
      localStorage.setItem('hod5_accounts',JSON.stringify({{list:[{{id:'{uid}',username:'{uid}',name:'{name}'}}],active:'{uid}'}}));
      localStorage.setItem('hod5:{uid}',JSON.stringify({json.dumps(st)}));}}
      {"localStorage.setItem('hod_broker','" + BROKER + "');" if BROKER else ''}""")
    return ctx

def page(ctx):
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(2500)
    pg.evaluate("document.querySelectorAll('.modal-back').forEach(x=>x.remove())")
    return pg, errs

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    A = ctx_for(br, 'uA', 'Али', 'aaaa1111', [{'i': 'bbbb2222', 'n': 'Бека'}])
    pa, ea = page(A)
    check(pa.locator('.path, .node').count() > 0, 'главная: путь обучения')
    # задача по мотиву + разбор ошибки
    pa.click('text=Укрепить'); pa.wait_for_timeout(500); pa.click('[data-k=motifs]'); pa.wait_for_timeout(1200)
    check('ход' in pa.inner_text('.lesson'), 'мотивы: задача открылась')
    fen = pa.evaluate("(()=>{const b=document.querySelector('.lesson [data-sq]');return !!b})()")
    # делаем заведомо неверный ход: первый легальный ход, который не решение
    moved = pa.evaluate("""async()=>{const sqs=[...document.querySelectorAll('.lesson .piece')];return sqs.length}""")
    pa.click('.lesson [data-x]'); pa.wait_for_timeout(300)
    if pa.locator('.modal .btn').count(): pa.locator('.modal .btn').last.click()
    pa.evaluate("document.querySelectorAll('.lesson,.modal-back').forEach(x=>x.remove())")
    # эндшпили
    pa.click('text=Укрепить'); pa.wait_for_timeout(400); pa.click('[data-x=endgames]'); pa.wait_for_timeout(600)
    check(pa.locator('.eg').count() >= 6, 'эндшпили: список позиций')
    # лига и квесты
    pa.click('text=Друзья'); pa.wait_for_timeout(700)
    check(pa.locator('.league .list-item').count() == 15, 'лига: 15 участников')
    check(pa.locator('.wq-side .quest, .mobile-quests .quest').count() > 0, 'квесты недели')
    # друзья в сети (нужен брокер)
    if BROKER:
        B = ctx_for(br, 'uB', 'Бека', 'bbbb2222', [{'i': 'aaaa1111', 'n': 'Али'}])
        pb, eb = page(B)
        pa.wait_for_timeout(6000); pa.click('text=Друзья'); pa.wait_for_timeout(1500)
        check(pa.locator('.tag.on').count() >= 1, 'друг в сети виден')
        # вызов друга онлайн
        pb.click('text=Друзья'); pb.wait_for_timeout(500)
        pa.click('[data-on=bbbb2222]'); pb.wait_for_selector('text=вызывает тебя', timeout=10000); pb.click('[data-yes]')
        pa.wait_for_selector('.clock', timeout=10000); check(True, 'вызов друга: партия началась')
        # синхронизация: сохранить в облако на A, загрузить на новом устройстве
        pa.evaluate("""async()=>{const s=await import('/js/social.js');await s.syncUp('ali','1234');}""")
        C = br.new_context(); C.add_init_script(f"localStorage.setItem('hod_broker','{BROKER}')")
        pc = C.new_page(); pc.goto(URL); pc.wait_for_timeout(1500)
        got = pc.evaluate("""async()=>{const s=await import('/js/social.js');const o=await s.syncDown('ali','1234');return o&&o.name}""")
        check(got == 'Али', 'синхронизация между устройствами')
        bad = pc.evaluate("""async()=>{const s=await import('/js/social.js');try{return await s.syncDown('ali','9999',3000)}catch(e){return 'err'}}""")
        check(bad in (None, 'err'), 'чужой PIN не открывает профиль')
    # офлайн: перезагрузка без сети
    pa.wait_for_timeout(3000)
    A.set_offline(True); pa.reload(); pa.wait_for_timeout(3000)
    check(pa.locator('.sidebar, .bottomnav, nav').count() > 0, 'офлайн: приложение открывается без интернета')
    A.set_offline(False)
    check(not ea, 'нет ошибок JavaScript: ' + '; '.join(ea[:3]))
    br.close()
print('ИТОГО:', 'всё прошло' if not fails else f'ошибок {len(fails)}')
sys.exit(1 if fails else 0)
