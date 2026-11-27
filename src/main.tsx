import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerPwa } from './pwa'
import { startVisitCount } from './visits'

registerPwa()
startVisitCount() // 접속자 수: 화면에는 보이지 않고 좋은웹월드에서만 본다

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
