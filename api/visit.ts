// 폰트공방 접속자 수 세기 — 폰트공방 화면에는 보이지 않고, 좋은웹월드(접속자 수 탭·관리자 통합 관리)에서만 본다.
// 다른 게임들과 같은 Upstash 저장소(cheongdo-escape-tree)에 쌓는다. 열쇠:
//   fw:day:20261127  그날 접속자 (한국 시간)
//   fw:total         누적 접속자
//   fw:online        지금 보고 있는 탭 (점수 = 마지막 신호 시각, 좋은웹월드는 150초 안에 신호를 보낸 탭만 센다)
// POST {"t":"visit"}            → 오늘·누적 +1 (같은 브라우저는 하루 한 번만 보낸다)
// POST {"t":"ping","id":"..."}  → 지금 접속 신호 (임의 번호, 10분 뒤 지운다)
// 이름·사진·글씨 같은 개인 정보는 받지 않는다.

const PREFIX = 'fw'

export function dayKST(now = Date.now()): string {
  return new Date(now + 9 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, '')
}

type Env = { url?: string; token?: string }
const envOf = (): Env => ({
  url: process.env.TOKYO_KV_REST_API_URL || process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.TOKYO_KV_REST_API_TOKEN || process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
})
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

/** 저장소에 보낼 명령 (시험에서 확인하기 쉽게 따로 만든다) */
export function commands(body: { t?: unknown; id?: unknown }, now = Date.now()): string[][] | null {
  if (body.t === 'visit') return [['INCR', `${PREFIX}:day:${dayKST(now)}`], ['INCR', `${PREFIX}:total`]]
  if (body.t === 'ping') {
    const id = String(body.id ?? '').replace(/[^A-Za-z0-9]/g, '').slice(0, 24)
    if (!id) return null
    return [['ZADD', `${PREFIX}:online`, String(now), id], ['ZREMRANGEBYSCORE', `${PREFIX}:online`, '0', String(now - 10 * 60 * 1000)], ['EXPIRE', `${PREFIX}:online`, '900']]
  }
  return null
}

export async function handle(req: Request, env: Env = envOf()): Promise<Response> {
  if (req.method !== 'POST') return json({ ok: false }, 405)
  if (!env.url || !env.token) return json({ ok: false, enabled: false })
  const body = (await req.json().catch(() => ({}))) as { t?: unknown; id?: unknown }
  const cmds = commands(body ?? {})
  if (!cmds) return json({ ok: false }, 400)
  try {
    const r = await fetch(`${env.url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cmds),
    })
    if (!r.ok) throw new Error(`store ${r.status}`)
    return json({ ok: true })
  } catch (e) {
    console.error('[visit api]', e)
    return json({ ok: false })
  }
}

export const POST = (req: Request) => handle(req)
export const GET = (req: Request) => handle(req)
