// Aba "Onde upar" do /mapa (também em /onde-upar): faixas de PERÍCIA DE COMBATE (1 Mão/Tactics) por região (GET /api/fauna/niveis) cruzadas com
// as criaturas do /api/fauna/mapa. Cores: verde fácil → amarelo → laranja → vermelho difícil.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { editarPonto, PontoDeInteresse, getFaixasNivel, FaixaNivel, MapaFauna as Mapa, PERICIA_MAX, ROTULO_HORARIO, Horario } from '../api/fauna'
import MapaFauna from '../components/MapaFauna'
import { useSessao } from '../auth'
import { Carregando, Erro, useDados } from '../components/ui'
interface Criatura { tipo: string; nome: string; perigoso: boolean; horarios: Set<Horario>; jogadores: number }

/** criaturas dos biomas (grade 8x8) e das zonas que cruzam a região */
function criaturasDa(m: Mapa, f: FaixaNivel): Criatura[] {
  const ids = new Set<number>(), out = new Map<string, Criatura>()
  const add = (tipo: string, nome: string, perigoso: boolean, h: Horario, jog?: number) => {
    const c = out.get(tipo) ?? { tipo, nome, perigoso, horarios: new Set<Horario>(), jogadores: 1 }
    c.horarios.add(h); c.perigoso ||= perigoso; c.jogadores = Math.max(c.jogadores, jog ?? 1); out.set(tipo, c)
  }
  for (const r of f.retangulos) {
    const passo = Math.max(1, Math.floor(Math.max(r.largura, r.altura) / m.celula / 60)) // no máximo ~60x60 amostras
    for (let cy = Math.floor(r.y / m.celula); cy < Math.ceil((r.y + r.altura) / m.celula); cy += passo)
      for (let cx = Math.floor(r.x / m.celula); cx < Math.ceil((r.x + r.largura) / m.celula); cx += passo) {
        if (cx < 0 || cy < 0 || cx >= m.colunas || cy >= m.linhas) continue
        const id = m.grade[cy * m.colunas + cx]; if (id) ids.add(id)
      }
    for (const z of m.zonas)
      if (z.retangulos.some(q => q.x < r.x + r.largura && q.x + q.largura > r.x && q.y < r.y + r.altura && q.y + q.altura > r.y))
        add(z.criatura, z.nomeCriatura, z.perigoso, z.horario, z.jogadores)
  }
  for (const b of m.biomas) if (ids.has(b.id)) for (const c of b.criaturas) add(c.tipo, c.nome, c.perigoso, c.horario, c.jogadores)
  return [...out.values()].sort((a, b) => Number(b.perigoso) - Number(a.perigoso) || a.nome.localeCompare(b.nome, 'pt'))
}

// ===== 19/12/2026 (dono): UX nova — a página responde "onde eu caço agora?" =====
// Cada região pintada pela staff tem partes separadas no mapa (áreas). Cada área tem um peso tirado do registro
// de combate (14–19/12): 1 = dá para ir sozinho, 2 = melhor em dupla/trio, 3 = grupo de 3–5. Motivos: v = monstros
// com muita vida, m = morre muita gente, g = a maioria caça em grupo, p = poucos dados. Sem dado: 60+ vale 2.
const AREAS_LOG: Record<string, [number, string]> = {"r1:2696,1032":[1,""],"r1:2744,1480":[1,""],"r2:2584,1144":[1,""],"r3:3152,968":[1,""],"r3:3304,1328":[1,""],"r4:2888,728":[3,"vm"],"r4:3296,952":[1,""],"r4:1936,1096":[1,""],"r5:2248,672":[3,"vmp"],"r5:1872,1008":[2,"g"],"r5:1072,1448":[2,"m"],"r6:1640,1376":[1,""],"r6:1912,1784":[2,"m"],"r9:3032,1120":[1,""],"r9:3144,1256":[1,""],"r9:2096,1416":[1,""]}

type Ret = { x: number; y: number; largura: number; altura: number }
interface Area { id: string; f: FaixaNivel; rets: Ret[]; nome: string; peso: number; motivos: string; cx: number; cy: number; maior: Ret }

function partes(f: FaixaNivel): Ret[][] {
  const rs = f.retangulos, p = rs.map((_, i) => i)
  const raiz = (i: number): number => { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i] } return i }
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    const a = rs[i], b = rs[j]
    if (a.x <= b.x + b.largura && b.x <= a.x + a.largura && a.y <= b.y + b.altura && b.y <= a.y + a.altura) p[raiz(i)] = raiz(j)
  }
  const g = new Map<number, Ret[]>()
  rs.forEach((r, i) => { const k = raiz(i); g.set(k, [...(g.get(k) ?? []), r]) })
  return [...g.values()]
}

function ondeFica(cx: number, cy: number, L: number, A: number): string {
  if (cy < 960) return 'norte gelado'
  const dx = cx - L / 2, dy = cy - A / 2
  if (Math.abs(dx) < L * .12 && Math.abs(dy) < A * .12) return 'centro'
  const ns = dy < -A * .08 ? 'norte' : dy > A * .08 ? 'sul' : '', lo = dx < -L * .08 ? 'oeste' : dx > L * .08 ? 'leste' : ''
  return ns && lo ? ns + '-' + lo : ns || lo || 'centro'
}

function montarAreas(faixas: FaixaNivel[], L: number, A: number): Area[] {
  const out: Area[] = []
  for (const f of faixas) {
    const ps = partes(f)
    for (const rets of ps) {
      const area = rets.reduce((s, r) => s + r.largura * r.altura, 0)
      if (area < 1500) continue // retalhos minúsculos
      const x = Math.min(...rets.map(r => r.x)), y = Math.min(...rets.map(r => r.y))
      const cx = rets.reduce((s, r) => s + (r.x + r.largura / 2) * r.largura * r.altura, 0) / area
      const cy = rets.reduce((s, r) => s + (r.y + r.altura / 2) * r.largura * r.altura, 0) / area
      const log = AREAS_LOG[f.id + ':' + x + ',' + y]
      const maior = rets.reduce((m, q) => (q.largura * q.altura > m.largura * m.altura ? q : m), rets[0])
      out.push({ id: f.id + ':' + x + ',' + y, f, rets, cx, cy, maior, peso: log ? log[0] : f.min >= 60 ? 2 : 1, motivos: log ? log[1] : 'p',
        nome: f.nome + (ps.length > 1 ? ' · ' + ondeFica(cx, cy, L, A) : '') })
    }
  }
  return out
}

type Grupo = 1 | 2 | 4
type Veredito = 'bom' | 'desafio' | 'evite' | 'facil' | 'neutro'
const COR: Record<Veredito, string> = { bom: '#3fae5a', desafio: '#e0b23a', evite: '#c8463c', facil: '#7d828c', neutro: '#5a6a7a' }
const ROTULO: Record<Veredito, string> = { bom: 'Bom para você', desafio: 'Desafio', evite: 'Evite', facil: 'Fácil demais', neutro: '' }
const SELO: Record<Veredito, string> = { bom: 'selo-ok', desafio: 'selo-pendente', evite: 'selo-mal', facil: 'selo-neutro', neutro: 'selo-neutro' }
const PRECISA = [0, 1, 2, 4] // jogadores para o peso 1/2/3
const TEXTO_GRUPO: Record<number, string> = { 1: 'Sozinho', 2: 'Em dupla', 4: 'Em grupo (3–5)' }
const TEXTO_PESO = ['', 'Dá para ir sozinho', 'Melhor em dupla ou trio', 'Vá em grupo de 3 a 5']
const MOTIVO: Record<string, string> = {
  v: 'Os monstros daqui têm muito mais vida do que o normal para essa perícia.',
  m: 'Morre bastante gente aqui.',
  g: 'Quem caça aqui costuma ir acompanhado.',
  p: 'Ainda temos poucos registros desta área; a recomendação é uma estimativa.',
}

function veredito(a: Area, pericia: number, grupo: Grupo): Veredito {
  if (!pericia) return 'neutro'
  if (pericia > a.f.max + 10) return 'facil'
  const falta = Math.max(0, a.f.min - pericia) // pontos abaixo da faixa
  const precisa = PRECISA[a.peso]
  if (falta > 20) return 'evite'
  if (falta > 10) return grupo >= precisa + 2 ? 'desafio' : 'evite'
  if (grupo >= precisa) return falta > 0 ? 'desafio' : 'bom'
  return precisa - grupo <= 1 && falta === 0 ? 'desafio' : 'evite'
}

export default function OndeUpar({ mapa }: { mapa: Mapa }) {
  const d = useDados(getFaixasNivel)
  const faixas = d.dados ?? []
  const [pericia, setPericia] = useState(0)
  const [grupo, setGrupo] = useState<Grupo>(1)
  const [sel, setSel] = useState<string | null>(null)
  const [comoFunciona, setComoFunciona] = useState(false)
  // camadas que se sobrepõem: áreas de caça e dungeons
  const [verAreas, setVerAreas] = useState(true)
  const [verPontos, setVerPontos] = useState(true)
  const [listaDg, setListaDg] = useState(false)
  const [ponto, setPonto] = useState<number | null>(null)
  const [mudancas, setMudancas] = useState<Record<number, { nome?: string; oculto?: boolean }>>({})
  const [nomeEd, setNomeEd] = useState('')
  const [salvando, setSalvando] = useState('')
  const { staff } = useSessao()
  // mapa cabe na tela sem rolagem: altura = janela - onde o mapa começa (sem rodapé nesta página)
  const caixaRef = useRef<HTMLDivElement>(null)
  const [alturaTela, setAlturaTela] = useState(600)
  useEffect(() => { document.body.classList.add('sem-rodape'); return () => document.body.classList.remove('sem-rodape') }, [])
  useLayoutEffect(() => {
    const medir = () => { const el = caixaRef.current; if (el) setAlturaTela(Math.max(380, window.innerHeight - el.getBoundingClientRect().top - window.scrollY - 14)) }
    medir(); window.addEventListener('resize', medir); const t = setTimeout(medir, 300)
    return () => { window.removeEventListener('resize', medir); clearTimeout(t) }
  })
  const pontos: PontoDeInteresse[] = useMemo(() => mapa.pontos.map(p => (p.id != null && mudancas[p.id] ? { ...p, ...mudancas[p.id] } : p)), [mapa, mudancas])
  const areas = useMemo(() => montarAreas(faixas, mapa.largura, mapa.altura), [faixas, mapa])
  const area = areas.find(a => a.id === sel) ?? null
  const criaturas = useMemo(() => (area && staff ? criaturasDa(mapa, { ...area.f, retangulos: area.rets }) : []), [mapa, area, staff])
  const melhores = useMemo(() => !pericia ? [] : areas.filter(a => veredito(a, pericia, grupo) === 'bom')
    .sort((a, b) => Math.abs((a.f.min + a.f.max) / 2 - pericia) - Math.abs((b.f.min + b.f.max) / 2 - pericia)).slice(0, 5), [areas, pericia, grupo])

  if (d.carregando) return <Carregando />
  if (d.erro) return <Erro erro={d.erro} tentar={d.carregar} />

  const tocar = (x: number, y: number) => {
    const ip = verPontos ? pontos.findIndex(p => (staff || !p.oculto) && Math.hypot(p.x - x, p.y - y) <= Math.max(p.raio, 40)) : -1
    setPonto(ip >= 0 ? ip : null); if (ip >= 0) setNomeEd(pontos[ip].nome)
    const a = areas.find(a => a.rets.some(r => x >= r.x && x < r.x + r.largura && y >= r.y && y < r.y + r.altura))
    setSel(a?.id ?? null)
  }
  const escolherPonto = (i: number) => { setPonto(i); setNomeEd(pontos[i].nome); const p = pontos[i]; setSel(areas.find(a => a.rets.some(r => p.x >= r.x && p.x < r.x + r.largura && p.y >= r.y && p.y < r.y + r.altura))?.id ?? null) }

  const vis = pontos.map((p, i) => ({ p, i })).filter(({ p }) => staff || !p.oculto)
  const proc = vis.filter(v => v.p.tipo === 'procedural').sort((a, b) => (a.p.min ?? 0) - (b.p.min ?? 0))
  const abert = vis.filter(v => v.p.tipo !== 'procedural').sort((a, b) => a.p.nome.localeCompare(b.p.nome, 'pt'))
  const itemDg = ({ p, i }: { p: PontoDeInteresse; i: number }) => (
    <li key={i}><button aria-pressed={i === ponto} onClick={() => escolherPonto(i)} style={p.oculto ? { opacity: .5 } : undefined}>
      <span style={{ flex: 1 }}>{p.nome}</span>{p.min != null && <strong>{p.min}–{p.max}</strong>}
    </button></li>)

  return (
    <div className="upar-layout" ref={caixaRef} style={{ ["--altura" as any]: alturaTela + "px" }}>
      <div className="upar-mapa">
        <div className="upar-camadas" role="group" aria-label="Camadas do mapa">
          <button className={verAreas ? 'ligada' : ''} aria-pressed={verAreas} onClick={() => setVerAreas(v => !v)}>🗺 Onde caçar</button>
          <button className={verPontos ? 'ligada' : ''} aria-pressed={verPontos} onClick={() => setVerPontos(v => !v)}>◆ Dungeons</button>
        </div>
        <MapaFauna mapa={mapa} rotulo="Mapa de onde caçar e dungeons" mostrarBiomas={false} mostrarZonas={false} aoTocar={tocar} altura="100%">
          {s => (
            <g>
              {areas.map(a => {
                const v = verAreas ? veredito(a, pericia, grupo) : 'neutro', escolhida = a.id === sel
                const cor = v === 'neutro' ? (verAreas ? a.f.cor : '#8a7a60') : COR[v], op = !verAreas ? .1 : v === 'facil' ? .25 : v === 'neutro' ? .45 : .6
                return (
                  <g key={a.id}>
                    {a.rets.map((r, i) => (
                      <rect key={i} x={r.x} y={r.y} width={r.largura} height={r.altura} fill={cor} fillOpacity={escolhida ? Math.max(op, .5) + .2 : op}
                        stroke={escolhida ? '#fff' : cor} strokeOpacity={escolhida ? 1 : verAreas ? .5 : .2} strokeWidth={(escolhida ? 4 : 1) / s} />
                    ))}
                  </g>
                )
              })}
              {verAreas && areas.map(a => {
                const r = a.maior, fonte = Math.min(18 / s, r.largura / 5, r.altura / 1.6)
                if (fonte * s < 9) return null
                return (
                  <text key={a.id + 't'} x={r.x + r.largura / 2} y={r.y + r.altura / 2} textAnchor="middle" dominantBaseline="middle"
                    fontSize={fonte} fontFamily="Cinzel, serif" fontWeight={700} fill="#fff" stroke="#000" strokeWidth={fonte / 7} paintOrder="stroke"
                    opacity={verPontos ? .75 : 1} style={{ pointerEvents: 'none' }}>
                    {a.f.min}–{a.f.max}{a.peso > 1 ? (a.peso === 3 ? ' · grupo' : ' · dupla') : ''}
                  </text>
                )
              })}
              {verPontos && pontos.map((p, i) => {
                if (p.oculto && !staff) return null
                const pr = p.tipo === 'procedural', cor = pr ? '#b48cff' : '#ff9c4a', r = Math.max(p.raio, 14 / s), esc = i === ponto
                return (
                  <g key={'p' + i} style={{ cursor: 'pointer' }}>
                    <circle cx={p.x} cy={p.y} r={r} fill={cor} fillOpacity={p.oculto ? .05 : esc ? .35 : .18} stroke={p.oculto ? '#777' : esc ? '#fff' : cor} strokeWidth={(esc ? 3 : 2) / s} strokeDasharray={`${6 / s} ${4 / s}`} />
                    <text x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize={18 / s} fill="#fff" stroke="#000" strokeWidth={3 / s} paintOrder="stroke" style={{ pointerEvents: 'none' }}>{pr ? '◆' : '⚔'}</text>
                  </g>
                )
              })}
            </g>
          )}
        </MapaFauna>
        {faixas.length === 0 && <p className="discreto" style={{ marginTop: 8 }}>A staff ainda não marcou as regiões no mapa.</p>}
      </div>

      <aside className="upar-lado">
        {verAreas && (
          <section className="painel painel-fino">
            <div className="meu-nivel">
              <label htmlFor="meu-nivel"><strong>Sua perícia de combate</strong></label>
              <input id="meu-nivel" type="range" min={0} max={PERICIA_MAX} value={pericia} onChange={e => setPericia(+e.target.value)} aria-valuetext={pericia ? 'perícia ' + pericia : 'nenhuma'} />
              <span className="valor" aria-hidden="true">{pericia || '—'}</span>
            </div>
            <small className="discreto">A menor entre a da arma e Tactics.</small>
            <div className="linha" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              {([1, 2, 4] as Grupo[]).map(g => (
                <button key={g} className={grupo === g ? 'btn btn-p' : 'btn btn-2 btn-p'} aria-pressed={grupo === g} onClick={() => setGrupo(g)}>{TEXTO_GRUPO[g]}</button>
              ))}
            </div>
            <div className="linha" style={{ gap: 10, marginTop: 10, flexWrap: 'wrap', fontSize: 12 }}>
              {(['bom', 'desafio', 'evite', 'facil'] as Veredito[]).map(v => (
                <span key={v} className="linha" style={{ gap: 4 }}><span className="amostra" style={{ background: COR[v] }} aria-hidden="true" />{ROTULO[v]}</span>
              ))}
            </div>
            {!pericia && <p className="discreto" style={{ margin: '8px 0 0' }}>Escolha a sua perícia para o mapa mostrar onde caçar.</p>}
          </section>
        )}

        {ponto !== null && pontos[ponto] && verPontos && (() => { const p = pontos[ponto]; return (
          <section className="painel painel-fino upar-cartao-dg">
            <h3 style={{ marginBottom: 2 }}>{p.tipo === 'procedural' ? '◆ ' : '⚔ '}{p.nome}</h3>
            <div className="discreto">{p.tipo === 'procedural' ? 'Dungeon procedural (muda a cada entrada)' : 'Dungeon aberta'}{p.min != null ? ' · perícia ' + p.min + '–' + p.max : ''}</div>
            <p className="texto-2" style={{ margin: '8px 0' }}>{p.raio > 0 ? 'A entrada fica em algum lugar dentro do círculo. Explore a área para achá-la.' : 'Posição exata (staff).'}</p>
            {staff && p.id != null && (
              <div style={{ borderTop: '1px solid var(--couro-borda)', paddingTop: 8, marginTop: 4 }}>
                <label className="discreto">Nome (muda também no Ateliê)</label>
                <div className="linha" style={{ gap: 6, marginTop: 4 }}>
                  <input value={nomeEd} onChange={e => setNomeEd(e.target.value)} maxLength={80} style={{ flex: 1, minWidth: 0 }} />
                  <button className="btn btn-p" disabled={!!salvando || !nomeEd.trim() || nomeEd.trim() === p.nome} onClick={async () => {
                    setSalvando('nome'); try { await editarPonto(p.id!, { nome: nomeEd.trim() }); setMudancas(m => ({ ...m, [p.id!]: { ...m[p.id!], nome: nomeEd.trim() } })) } catch { alert('Não foi possível salvar.') } setSalvando('') }}>Salvar</button>
                </div>
                <button className={p.oculto ? 'btn btn-2 btn-p' : 'btn btn-perigo btn-p'} style={{ marginTop: 8 }} disabled={!!salvando} onClick={async () => {
                  const oc = !p.oculto; setSalvando('oc'); try { await editarPonto(p.id!, { oculto: oc }); setMudancas(m => ({ ...m, [p.id!]: { ...m[p.id!], oculto: oc } })) } catch { alert('Não foi possível salvar.') } setSalvando('') }}>
                  {p.oculto ? 'Mostrar no site' : 'Esconder do site'}</button>
                <p className="discreto" style={{ margin: '6px 0 0' }}>{p.oculto ? 'Escondido: só a staff vê (cinza).' : 'Esconder não apaga nada no Ateliê.'}</p>
              </div>
            )}
            <button className="btn-link" onClick={() => setPonto(null)}>fechar</button>
          </section>) })()}

        {verAreas && (
          <section className="painel painel-fino" aria-live="polite">
            {!area ? (
              <><h3>Toque no mapa</h3><p className="texto-2">Mostramos se a área serve para você, com quantas pessoas ir e por quê{verPontos ? ', e as dungeons de perto' : ''}.</p></>
            ) : (
              <>
                <h3 style={{ marginBottom: 2 }}>{area.nome}</h3>
                <div className="discreto">Para perícia {area.f.min} a {area.f.max}</div>
                {pericia > 0 && (() => { const v = veredito(area, pericia, grupo); return <span className={'selo ' + SELO[v]} style={{ marginTop: 8, fontSize: 15 }}>{ROTULO[v]} · {TEXTO_GRUPO[grupo].toLowerCase()}</span> })()}
                <p style={{ margin: '10px 0 4px' }}><strong>{TEXTO_PESO[area.peso]}.</strong></p>
                {pericia > 0 && (
                  <ul className="lista-fauna" style={{ marginTop: 4 }}>
                    {([1, 2, 4] as Grupo[]).map(g => { const v = veredito(area, pericia, g); return (
                      <li key={g}><span>{TEXTO_GRUPO[g]}</span><span className={'selo ' + SELO[v]}>{ROTULO[v]}</span></li>) })}
                  </ul>
                )}
                {area.motivos && <ul style={{ margin: '8px 0', paddingLeft: 18 }}>{[...area.motivos].map(c => <li key={c} className="texto-2">{MOTIVO[c]}</li>)}</ul>}
                {verPontos && (() => {
                  const perto = vis.filter(({ p }) => area.rets.some(r => p.x >= r.x - 60 && p.x < r.x + r.largura + 60 && p.y >= r.y - 60 && p.y < r.y + r.altura + 60))
                  return perto.length > 0 && <><h4 style={{ margin: '10px 0 4px' }}>Dungeons nesta área</h4><ul className="lista-faixas">{perto.map(itemDg)}</ul></>
                })()}
                {staff && <><h4>Criaturas por aqui (staff)</h4>
                {criaturas.length === 0 ? <p className="texto-2">Nenhuma criatura conhecida nesta área.</p> : (
                  <ul className="lista-fauna">
                    {criaturas.map(c => (
                      <li key={c.tipo}>
                        <span>{c.nome}</span>
                        <span className="linha" style={{ gap: 4 }}>
                          <span className="selo selo-neutro">{c.horarios.has('sempre') || c.horarios.size > 1 ? ROTULO_HORARIO.sempre : ROTULO_HORARIO[[...c.horarios][0]]}</span>
                          {c.perigoso ? <span className="selo selo-mal">Perigoso</span> : <span className="selo selo-ok">Pacífico</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}</>}
              </>
            )}
          </section>
        )}

        {verAreas && pericia > 0 && (
          <section className="painel painel-fino">
            <h3>Melhores lugares para você</h3>
            {melhores.length === 0 ? <p className="texto-2">Nenhuma área ideal para esse grupo. Tente ir com mais gente.</p> : (
              <ul className="lista-faixas">
                {melhores.map(a => (
                  <li key={a.id}><button aria-pressed={a.id === sel} onClick={() => setSel(a.id)}>
                    <span className="amostra ponto-cor" style={{ background: COR.bom }} aria-hidden="true" />
                    <span style={{ flex: 1 }}>{a.nome}</span><strong>{a.f.min}–{a.f.max}</strong>
                  </button></li>
                ))}
              </ul>
            )}
          </section>
        )}

        {verPontos && (
          <section className="painel painel-fino">
            <button className="btn-link" onClick={() => setListaDg(!listaDg)} aria-expanded={listaDg}>{listaDg ? '▾' : '▸'} Todas as dungeons ({vis.length})</button>
            <div className="linha" style={{ gap: 12, marginTop: 6, flexWrap: 'wrap', fontSize: 12 }}>
              <span><span style={{ color: '#b48cff' }}>◆</span> Procedural (muda a cada entrada)</span>
              <span><span style={{ color: '#ff9c4a' }}>⚔</span> Aberta (fixa)</span>
            </div>
            {listaDg && <>
              <h4 style={{ margin: '10px 0 4px' }}>◆ Procedurais ({proc.length})</h4><ul className="lista-faixas">{proc.map(itemDg)}</ul>
              <h4 style={{ margin: '10px 0 4px' }}>⚔ Abertas ({abert.length})</h4><ul className="lista-faixas">{abert.map(itemDg)}</ul>
            </>}
          </section>
        )}

        <section className="painel painel-fino">
          <button className="btn-link" onClick={() => setComoFunciona(!comoFunciona)} aria-expanded={comoFunciona}>{comoFunciona ? '▾' : '▸'} Como funciona?</button>
          {comoFunciona && (
            <div className="texto-2" style={{ marginTop: 6 }}>
              <p>Os monstros que nascem numa área lutam no nível dela. Com a perícia da área, cada um leva cerca de 30 segundos sozinho e você ainda aprende; dois ou três juntos já são perigosos.</p>
              <p>Abaixo da faixa você erra muito e se arrisca; bem acima dela, quase não sobe perícia.</p>
              <p>Algumas áreas pedem companhia: os monstros têm mais vida ou morre mais gente lá. Isso vem do registro real das caçadas e é revisto com o tempo.</p>
              <p>Os círculos das dungeons mostram só a região da entrada, não o ponto exato.</p>
            </div>
          )}
        </section>
      </aside>
    </div>
  )
}
