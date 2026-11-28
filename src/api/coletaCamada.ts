// Camada offline gerada por tools/site/gerar_camada_coleta.py: PNG 768x512 (1 pixel = bloco 8x8 do mapa).
// R = tiles mineráveis do bloco (x4), G = tiles de árvore (x4), B = 255 se há construção. Carregada uma vez.
import { useEffect, useState } from 'react'

export interface CamadaDados { w: number; h: number; data: Uint8ClampedArray }
let cache: Promise<CamadaDados | null> | null = null
export function carregarCamada(): Promise<CamadaDados | null> {
  return cache ??= new Promise(res => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
      const ctx = c.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(img, 0, 0)
      res({ w: img.width, h: img.height, data: ctx.getImageData(0, 0, img.width, img.height).data })
    }
    img.onerror = () => res(null)
    img.src = '/media/mapa/coleta_camada.png'
  })
}
export function useCamada() {
  const [d, setD] = useState<CamadaDados | null>(null)
  useEffect(() => { let vivo = true; carregarCamada().then(x => vivo && setD(x)); return () => { vivo = false } }, [])
  return d
}
export const celulaDe = (c: CamadaDados, x: number, y: number) => {
  const cx = Math.floor(x / 8), cy = Math.floor(y / 8)
  if (cx < 0 || cy < 0 || cx >= c.w || cy >= c.h) return { mine: 0, arv: 0, cons: false }
  const o = (cy * c.w + cx) * 4
  const n = (v: number) => v ? (v + 1) / 4 : 0
  return { mine: n(c.data[o]), arv: n(c.data[o + 1]), cons: c.data[o + 2] > 0 }
}
