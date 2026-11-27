// 접속자 수(숨김): 폰트공방 화면에는 아무것도 보이지 않는다.
// 진짜 사이트 주소에서만 /api/visit 로 알리고, 숫자는 좋은웹월드에서 본다.
// 같은 브라우저는 하루(한국 시간) 한 번만 센다. 화면을 보고 있는 동안은 1분마다 '지금 접속' 신호를 보낸다.
import { inPreviewFrame } from './platform'

const SEEN = 'fontgongbang.visit-day'

export function startVisitCount() {
  try {
    if (!/^https?:$/.test(location.protocol) || /claude|localhost|127\.0\.0\.1/.test(location.hostname) || inPreviewFrame()) return
    const api = `${import.meta.env.BASE_URL}api/visit`.replace('./', '/')
    const post = (o: object) => fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o), keepalive: true })
      .then((r) => r.json()).catch(() => null) as Promise<{ ok?: boolean } | null>
    const day = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10)
    let seen: string | null = null
    try { seen = localStorage.getItem(SEEN) } catch { /* 저장소를 못 쓰는 브라우저 */ }
    // 저장소에 실제로 들어갔을 때만 '오늘 셌음'으로 적는다 (인터넷이 끊겼던 날도 다음에 열면 센다)
    const mark = () => { try { localStorage.setItem(SEEN, day) } catch { /* 무시 */ } }
    if (seen !== day) post({ t: 'visit' }).then((r) => { if (r?.ok) mark() })
    const id = Math.random().toString(36).slice(2, 12) + Date.now().toString(36)
    const ping = () => { if (!document.hidden && navigator.onLine !== false) post({ t: 'ping', id }) }
    ping()
    setInterval(ping, 60_000)
    document.addEventListener('visibilitychange', ping)
  } catch { /* 세기가 안 돼도 폰트공방은 그대로 */ }
}
