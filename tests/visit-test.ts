// 접속자 수 API 시험 (가짜 Upstash 서버): node --experimental-strip-types tests/visit-test.ts
import { createServer } from 'node:http'
import { commands, dayKST, handle } from '../api/visit.ts'

const ok = (c: boolean, m: string) => { if (!c) { console.error('FAIL', m); process.exit(1) } console.log('ok', m) }
const got: { auth?: string; body: string[][] }[] = []
const srv = createServer((req, res) => {
  let b = ''
  req.on('data', (c) => { b += c })
  req.on('end', () => { got.push({ auth: req.headers.authorization, body: JSON.parse(b) }); res.writeHead(req.url === '/pipeline' ? 200 : 404, { 'content-type': 'application/json' }); res.end('[{"result":1},{"result":1}]') })
})
await new Promise<void>((r) => srv.listen(0, r))
const port = (srv.address() as { port: number }).port
const env = { url: `http://127.0.0.1:${port}`, token: 'tok' }
const post = (body: unknown, e: { url?: string; token?: string } = env) => handle(new Request('https://x.test/api/visit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), e)

// 한국 시간 날짜: UTC 11월 26일 15:30 = 한국 11월 27일 00:30
ok(dayKST(Date.UTC(2026, 10, 26, 15, 30)) === '20261127', 'day uses Korea time')
ok(JSON.stringify(commands({ t: 'visit' }, Date.UTC(2026, 10, 27, 1))) === JSON.stringify([['INCR', 'fw:day:20261127'], ['INCR', 'fw:total']]), 'visit keys match the portal (fw:day:{n}, fw:total)')
ok(commands({ t: 'ping', id: '<script>' })![0][3] === 'script', 'ping id cleaned')
ok(commands({ t: 'ping', id: '' }) === null && commands({ t: 'nope' }) === null, 'bad input rejected')

let r = await post({ t: 'visit' }); ok(r.status === 200 && (await r.json()).ok === true, 'visit ok')
ok(got[0].auth === 'Bearer tok' && got[0].body[0][0] === 'INCR' && got[0].body[0][1].startsWith('fw:day:'), 'sent INCR with token')
r = await post({ t: 'ping', id: 'abc123' }); ok((await r.json()).ok === true && got[1].body[0][1] === 'fw:online', 'ping writes fw:online')
r = await post({ t: 'zzz' }); ok(r.status === 400, 'unknown type 400')
r = await handle(new Request('https://x.test/api/visit')); ok(r.status === 405, 'GET not allowed')
r = await post({ t: 'visit' }, {}); ok((await r.json()).enabled === false, 'no store → enabled:false (site still works)')
r = await post({ t: 'visit' }, { url: 'http://127.0.0.1:1', token: 't' }); ok(r.status === 200 && (await r.json()).ok === false, 'store down → ok:false, no crash')
srv.close()
console.log('VISIT OK')
