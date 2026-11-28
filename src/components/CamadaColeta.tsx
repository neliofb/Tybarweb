// Camadas de coleta sobre o mapa (dentro de <MapaFauna camadas>): terreno minerável, florestas (cor pela madeira da zona)
// e hachura onde não há zona. Dados: coleta_camada.png (bloco 8x8 = 1 pixel). Filtro por recurso acende só as zonas que têm o recurso.
import { useEffect, useMemo, useRef } from 'react'
import type { ZonaColeta, TiposColeta } from '../api/coleta'
import type { CamadaDados } from '../api/coletaCamada'
import { CORES_MADEIRA, COR_MADEIRA_PADRAO, fracaoRecurso, madeiraPrincipal } from '../api/coletaChance'

interface Props { camada: CamadaDados | null; zonas: ZonaColeta[]; tipos: TiposColeta | null; mina: boolean; floresta: boolean; semZona: boolean; filtro: string }
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))

export default function CamadaColeta({ camada, zonas, tipos, mina, floresta, semZona, filtro }: Props) {
  const cv = useRef<HTMLCanvasElement>(null), hx = useRef<HTMLCanvasElement>(null)
  // zona de cada bloco (menor área vence): uma grade para mina, outra para madeira (-1 = sem zona)
  const grades = useMemo(() => {
    if (!camada) return null
    const { w, h } = camada
    const gm = new Int16Array(w * h).fill(-1), gw = new Int16Array(w * h).fill(-1)
    const area = zonas.map(z => z.retangulos.reduce((s, r) => s + r.largura * r.altura, 0))
    const ordem = zonas.map((_, i) => i).sort((a, b) => area[b] - area[a]) // grandes primeiro; as menores sobrescrevem
    for (const i of ordem) {
      const z = zonas[i]
      for (const r of z.retangulos) {
        const x0 = Math.max(0, Math.ceil((r.x - 4) / 8)), x1 = Math.min(w - 1, Math.floor((r.x + r.largura - 1 - 4) / 8))
        const y0 = Math.max(0, Math.ceil((r.y - 4) / 8)), y1 = Math.min(h - 1, Math.floor((r.y + r.altura - 1 - 4) / 8))
        for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
          if (z.tipo !== 'floresta') gm[cy * w + cx] = i
          if (z.tipo !== 'mina') gw[cy * w + cx] = i
        }
      }
    }
    return { gm, gw }
  }, [camada, zonas])

  useEffect(() => {
    const c = cv.current, h2 = hx.current; if (!c || !h2 || !camada || !grades || !tipos) return
    const { w, h, data } = camada
    c.width = w; c.height = h; h2.width = w * 4; h2.height = h * 4
    const ctx = c.getContext('2d')!, img = ctx.createImageData(w, h)
    const hctx = h2.getContext('2d')!, himg = hctx.createImageData(w * 4, h * 4)
    const frac = filtro ? zonas.map(z => fracaoRecurso(z, filtro, tipos)) : null
    const [fg] = filtro.split(':')
    const corMad = (zi: number) => rgb(CORES_MADEIRA[madeiraPrincipal(zi >= 0 ? zonas[zi] : null, tipos.madeiras)] ?? COR_MADEIRA_PADRAO)
    for (let i = 0; i < w * h; i++) {
      const m = data[i * 4] ? (data[i * 4] + 1) / 4 : 0, a = data[i * 4 + 1] ? (data[i * 4 + 1] + 1) / 4 : 0
      const zm = grades.gm[i], zw = grades.gw[i], o = i * 4
      let semMina = false, semMad = false
      if (mina && m > 0) {
        let al = .18 + .3 * (m / 64), cor = [205, 150, 75]
        if (frac && fg !== 'madeira') { const f = zm >= 0 ? frac[zm] : 0; if (f > 0) { al = .35 + .5 * f; cor = rgb(zonas[zm].cor) } else al = .04 }
        img.data[o] = cor[0]; img.data[o + 1] = cor[1]; img.data[o + 2] = cor[2]; img.data[o + 3] = al * 255
        if (zm < 0) semMina = true
      }
      if (floresta && a > 0) {
        let al = .3 + .5 * (a / 64), cor = corMad(zw)
        if (frac && fg !== 'mina') { const f = zw >= 0 ? frac[zw] : 0; if (f > 0) { al = .35 + .5 * f } else al = .04 }
        if (img.data[o + 3] < al * 255) { img.data[o] = cor[0]; img.data[o + 1] = cor[1]; img.data[o + 2] = cor[2]; img.data[o + 3] = al * 255 }
        if (zw < 0) semMad = true
      }
      if (semZona && (semMina || semMad) && zm < 0 && zw < 0) {
        const cx = i % w, cy = (i / w) | 0
        for (let py = 0; py < 4; py++) for (let px = 0; px < 4; px++) {
          if ((px + py) % 4 !== 0) continue
          const q = ((cy * 4 + py) * w * 4 + cx * 4 + px) * 4
          himg.data[q] = 255; himg.data[q + 1] = 255; himg.data[q + 2] = 255; himg.data[q + 3] = 120
        }
      }
    }
    ctx.putImageData(img, 0, 0); hctx.putImageData(himg, 0, 0)
  }, [camada, grades, zonas, tipos, mina, floresta, semZona, filtro])

  const est: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 6144, height: 4096, imageRendering: 'pixelated', pointerEvents: 'none' }
  return <>
    <canvas ref={cv} aria-hidden="true" style={est} />
    <canvas ref={hx} aria-hidden="true" style={{ ...est, display: semZona ? undefined : 'none' }} />
  </>
}
