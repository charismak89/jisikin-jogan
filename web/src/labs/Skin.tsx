// 실험실 스킨 바꾸기(2026-12-23 KK, 스펙 docs/specs/2026-12-23-lab-skin.md). 모양은 skin.css 가 <html data-skin="glass"> 로 정하고,
// 여기서는 고른 값을 적고 기억만 한다. 처음 그리기 전에 labs.html 이 같은 키를 읽어 단다
import { useState } from 'react'
import { Button } from './components/ui/button'
import { useToast } from './components/ui/toast'

const KEY = 'jj-skin'

export function SkinButton() {
  const [glass, setGlass] = useState(() => document.documentElement.dataset.skin === 'glass')
  const toast = useToast()
  const flip = () => {
    const g = !glass
    setGlass(g)
    if (g) document.documentElement.dataset.skin = 'glass'; else delete document.documentElement.dataset.skin
    try { localStorage.setItem(KEY, g ? 'glass' : 'base') } catch { /* 저장 불가 */ }
    toast(g ? '글래스 스킨으로 바꿨어요.' : '기본 스킨으로 바꿨어요.')
  }
  return <Button variant="assistive" size="small" onClick={flip} aria-label={`스킨 바꾸기, 지금은 ${glass ? '글래스' : '기본'}`}
    className="relative after:absolute after:-inset-1.5">스킨</Button>
}
