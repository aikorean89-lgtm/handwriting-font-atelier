# 접속자 수(숨김) 흐름: 하루 한 번 visit, 보고 있는 동안 ping, 화면에는 숫자 없음
# 실행 전: npm run build && node --experimental-strip-types tests/devserver.ts 4180
import sys, json
from playwright.sync_api import sync_playwright
def ok(c,m):
    print(('ok  ' if c else 'FAIL'),m)
    if not c: sys.exit(1)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--host-resolver-rules=MAP fontgongbang.test 127.0.0.1'])
    ctx=b.new_context(viewport={'width':1280,'height':900}); pg=ctx.new_page(); sent=[]; errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    def api(route):
        sent.append(json.loads(route.request.post_data or '{}')); route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
    ctx.route('**/api/visit', api)
    pg.goto('http://fontgongbang.test:4180/'); pg.wait_for_timeout(2500)
    ok(sum(1 for s in sent if s.get('t')=='visit')==1, 'first open → one visit')
    ok(any(s.get('t')=='ping' and s.get('id') for s in sent), 'online ping sent')
    body=pg.locator('body').inner_text()
    ok('접속' not in body and '방문' not in body, 'no visitor number on the home screen')
    pg.reload(); pg.wait_for_timeout(2000)
    ok(sum(1 for s in sent if s.get('t')=='visit')==1, 'reload same day → not counted again')
    pg.goto('http://fontgongbang.test:4180/#gallery'); pg.wait_for_timeout(1500)
    ok('접속자' not in pg.locator('body').inner_text(), 'no visitor number in the gallery')
    # 저장소가 아직 연결되지 않았을 때(ok:false)는 '셌음'으로 적지 않는다
    ctx2=b.new_context(); pg2=ctx2.new_page(); sent2=[]
    ctx2.route('**/api/visit', lambda r: (sent2.append(json.loads(r.request.post_data or '{}')), r.fulfill(status=200, content_type='application/json', body='{"ok":false,"enabled":false}')))
    pg2.goto('http://fontgongbang.test:4180/'); pg2.wait_for_timeout(2000); pg2.reload(); pg2.wait_for_timeout(2000)
    ok(sum(1 for s in sent2 if s.get('t')=='visit')==2, 'not marked when the store did not count')
    # 내 컴퓨터(localhost)에서는 세지 않는다
    pg3=ctx.new_page(); n0=len(sent); pg3.goto('http://localhost:4180/'); pg3.wait_for_timeout(1500)
    ok(len(sent)==n0, 'localhost not counted')
    ok(not errs, f'no page errors {errs[:2]}')
    b.close()
print('VISITFLOW OK')
