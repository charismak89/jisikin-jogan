import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './labs.css'
import { LAB } from './lab'

// 7.10-beta.1(LAB): 아래 탭바. labs.css 의 [data-nav='bottom'] 이 포커스 가림 방지 여백과 토스트 위치를 맞춘다
if (LAB) document.documentElement.dataset.nav = 'bottom'

// 실험실(/labs/, 처음 이름 /stg/) 진입점. 메인(v6)과 같은 day.json·중계기·추종가를 쓰고, 화면만 따로 고친다(2026-11-26)
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
