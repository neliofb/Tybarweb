// Regra de SistemaDeColeta.cs (Plano/Escolher) replicada no site, para mostrar a chance de cada recurso por perícia.
// Zona do ponto: a de menor área (mina ignora zona "floresta"; madeira ignora zona "mina"). Sem zona ou lista vazia: só o último da tabela (ferro / madeira comum).
// Pesos: algum peso > 0 = sorteio ponderado entre os liberados pela perícia (peso 0 não sai; se ninguém elegível, o comum).
// Todos 0 = clássico: do mais raro ao mais comum, chance (perícia - min) / (max - min + 1); sobrou, o comum.
import type { ZonaColeta, TiposColeta } from './coleta'

export const FAIXAS = [0, 40, 60, 80, 100]
export const CORES_MADEIRA: Record<string, string> = {
  OakLog: '#9c7a4a', PineLog: '#5fae6a', RedwoodLog: '#d2573c', GhostwoodLog: '#9fc9e8', EbonyLog: '#6b5a7a', HeartwoodLog: '#f0c040',
}
export const COR_MADEIRA_PADRAO = '#9c7a4a'

const area = (z: ZonaColeta) => z.retangulos.reduce((s, r) => s + r.largura * r.altura, 0)
export const dentroDe = (z: ZonaColeta, x: number, y: number) => z.retangulos.some(r => x >= r.x && y >= r.y && x < r.x + r.largura && y < r.y + r.altura)

export function zonaEm(zonas: ZonaColeta[], x: number, y: number, mina: boolean): ZonaColeta | null {
  let melhor: ZonaColeta | null = null, a = Infinity
  for (const z of zonas) {
    if (z.tipo === (mina ? 'floresta' : 'mina') || !dentroDe(z, x, y)) continue
    const az = area(z); if (az < a) { melhor = z; a = az }
  }
  return melhor
}

export interface Chance { tipo: string; nome: string; p: number }

/** Chance (0..1) de cada recurso da tabela num golpe, para a perícia dada, na zona (null = sem zona). */
export function chancesRecurso(tab: TiposColeta['minerios'], z: ZonaColeta | null, mina: boolean, pericia: number): Chance[] {
  const comum = tab[tab.length - 1]
  const lista = z ? (mina ? z.minerios : z.madeiras) : []
  const out = new Map<string, number>(tab.map(d => [d.tipo, 0]))
  const itens = tab.filter(d => lista.some(i => i.tipo === d.tipo)).map(d => {
    const it = lista.find(i => i.tipo === d.tipo)!
    const min = it.periciaMin ?? d.periciaMin
    return { d, it, min, max: Math.max(d.periciaMax, min) }
  })
  if (itens.length === 0) out.set(comum.tipo, 1)
  else if (itens.some(i => i.it.peso > 0)) {
    const el = itens.filter(i => pericia >= i.min && i.it.peso > 0)
    const total = el.reduce((s, i) => s + i.it.peso, 0)
    if (total > 0) for (const i of el) out.set(i.d.tipo, i.it.peso / total)
    else out.set(comum.tipo, 1)
  } else {
    let resto = 1
    for (const i of itens) {
      if (pericia < i.min) continue
      const c = Math.min(1, Math.max(0, (pericia - i.min) / (i.max - i.min + 1)))
      out.set(i.d.tipo, (out.get(i.d.tipo) ?? 0) + resto * c); resto *= 1 - c
    }
    out.set(comum.tipo, (out.get(comum.tipo) ?? 0) + resto)
  }
  return tab.map(d => ({ tipo: d.tipo, nome: d.nome, p: out.get(d.tipo) ?? 0 }))
}

/** Chance e perícia mínima de um extra na zona (não listado = padrão do jogo). */
export function chanceExtra(tipos: TiposColeta['extras'][number], z: ZonaColeta | null) {
  const e = z?.extras.find(x => x.id === tipos.id)
  return { chance: e ? e.chance : tipos.chance, periciaMin: e?.periciaMin ?? tipos.periciaMin, daZona: !!e }
}

/** Quanto a zona "tem" do recurso (0..1), para acender no filtro: fração do peso, ou chance com perícia 100 no modo clássico. */
export function fracaoRecurso(z: ZonaColeta, filtro: string, tipos: TiposColeta): number {
  const [grupo, id] = filtro.split(':')
  if (grupo === 'extra') {
    const e = z.extras.find(x => x.id === id); return e ? Math.max(.15, Math.min(1, e.chance / .2)) : 0
  }
  const mina = grupo === 'mina'
  if (!(mina ? z.minerios : z.madeiras).some(i => i.tipo === id) || z.tipo === (mina ? 'floresta' : 'mina')) return 0
  const c = chancesRecurso(mina ? tipos.minerios : tipos.madeiras, z, mina, 100).find(x => x.tipo === id)
  return Math.max(.15, c?.p ?? 0)
}

/** Recurso principal (maior peso; clássico: o mais raro listado) para colorir a floresta. */
export function madeiraPrincipal(z: ZonaColeta | null, tab: TiposColeta['madeiras']): string {
  if (!z || !z.madeiras.length) return 'OakLog'
  if (z.madeiras.some(i => i.peso > 0)) return [...z.madeiras].sort((a, b) => b.peso - a.peso)[0].tipo
  const ordem = tab.map(d => d.tipo); return [...z.madeiras].sort((a, b) => ordem.indexOf(a.tipo) - ordem.indexOf(b.tipo))[0].tipo
}

/** Os 2-3 recursos principais da zona, para o rótulo do mapa. */
export function principais(z: ZonaColeta, tipos: TiposColeta | null, n = 3): string[] {
  const nome = (tipo: string) => [...(tipos?.minerios ?? []), ...(tipos?.madeiras ?? [])].find(d => d.tipo === tipo)?.nome ?? tipo
  const ordem = (tab: { tipo: string }[] | undefined) => (l: { tipo: string; peso: number }[]) => {
    const o = (tab ?? []).map(d => d.tipo)
    return l.some(i => i.peso > 0) ? [...l].sort((a, b) => b.peso - a.peso) : [...l].sort((a, b) => o.indexOf(a.tipo) - o.indexOf(b.tipo))
  }
  const m = ordem(tipos?.minerios)(z.minerios), w = ordem(tipos?.madeiras)(z.madeiras)
  return [...m, ...w].slice(0, n).map(i => nome(i.tipo).replace(/^(Fragmento|Pedaço|Lenha|Coração) (de |do )?/, '').replace(/^Pedra de /, '')).filter(Boolean)
}
