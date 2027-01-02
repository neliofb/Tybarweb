import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useTitulo } from '../components/ui'
import './guerra.css'
import { useSessao } from '../auth'

// Tabuleiro: hexmapa.json (público) + estado vivo de /api/guerra/estado.
// O mapa pintado cobre o mundo 5120x4096; hexes de topo chato, raio R.

type Hex = { id: number; q: number; r: number; x: number; y: number; terreno: string; vizinhos: number[]; regiao: string | null; lugar?: string; tipo?: string; casa?: string }
type Regiao = { nome: string; tipo: string; casa: string; x: number; y: number; hex: number }
type Alc = { id: number; escalar: boolean; ordens?: number; chegada?: string }
type MinhaHoste = { senhor: number; familia: string; personagem: string; cargo?: string; territorio: number; homens: number; lider: number; voto?: number; subida?: { alvo: number; faltam: number } | null; ordens: { tipo: string; alvo: number; ordens?: number }[]; alcance1: Alc[]; alcance2: Alc[]; origem2: number }
const NOME_ORDEM: Record<string, string> = { Nenhuma: 'sem ordem', Marchar: 'marchar', Atacar: 'atacar', Guarnecer: 'guarnecer', Sitiar: 'sitiar', Forragear: 'forragear', Intrigar: 'intrigar' }
type HexMapa = { raio: number; largura: number; altura: number; regioes: Regiao[]; hexes: Hex[] }
type Territorio = { id: number; nome: string; tipo: string; x: number; y: number; dono: string; casa: string; lorde: number; fortificacao: number; cerco: number }
type Lado = { lado: string; cofre: string; espiado?: { banco: number; homens: number; madeira: number; ferro: number; algodao: number; comida: number; reagentes: number } }
type Hoste = { senhor: number; nomeSenhor: string; familia: string; casa: string; homens: number; tropa?: string; moral: number; prestigio: number; territorio: number; comitiva: number; lider?: number; titulo?: string; encontro?: number; cor?: string }
type Estado = { ranking?: { familia: string; senhor: string; casa: string; pontos: number; prestigio: number; guerra: number; dominio: number; acampamento: number; tropa: number }[]; ciclo: number; proximo: string; casas: { nome: string; poder: number }[]; territorios: Territorio[]; hostes: Hoste[]; decreto: { pergunta: string; contexto?: string; aberto: boolean; resultado: string; votaram?: number; grande?: boolean; opcoes: { texto: string; votos: number }[] } }
// Visão da staff (/api/staff/guerra, GameMaster+): números, ordens e taxa de cada família, plano das tropas do servidor, tropas de evento e ordens forçadas.
type HosteGM = { senhor: number; familia: string; nomeSenhor: string; casa: string; ia: boolean; territorio: number; origem: number; homens: number; feridos: number; moral: number; prestigio: number; equipamento: number; comitiva: number; lider: number; distancia: number; taxa: number; falta: number; distanciaDepois: number; taxaDepois: number; suprimento: number; tesouro: number; material: number[]; reagentes: number; escalada: number; escaladaAlvo: number; faltam?: number; votou: boolean; ordens: { tipo: string; alvo: number }[]; barracas: string[]; plano?: string | null; rumo?: number; forcada?: boolean; destino?: number; evento?: Evento | null }
type Evento = { nome: string; chefe: string; aparencia: string; conduta: string; homens: number; territorio: number; rodadas: number; sai: number }
type Opcao = { chave: string; nome: string }
type DadosGM = { hostes: HosteGM[]; extrato: Extrato[]; espera?: Evento[]; media?: number; aparencias?: Opcao[]; condutas?: Opcao[] }
const TROPA_VAZIA = { nome: '', artigo: 'os', chefe: '', aparencia: 'goblins', conduta: 'parada', homens: 1500, rodadas: 1, alvo: 0 }
type Extrato = { ciclo: number; senhor: number; lugar: string; distancia: number; taxa: number; suprimento: number; tesouro: number; material: number; casa: number; faltou: number; desertores: number }
const nOrdens = (n: number) => n === 1 ? '1 ordem' : `${n} ordens`
const diaMes = (d?: string) => d ? new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' }) : ''
const moedas = (c: number) => { const o = Math.floor(c / 100), p = Math.floor((c % 100) / 10), k = c % 10; return [o && `${o} ouro`, p && `${p} prata`, k && `${k} cobre`].filter(Boolean).join(', ') || 'nada' }
type Ciclo = { ciclo: number; data: string; cronica: string[] }

const CORES: Record<string, string> = {
  Rothenien: '#b3242c', Khumarin: '#d9a520', Hyvithorian: '#2f7fc4', Zanshirden: '#3f9a52', Asanien: '#8a4fbf',
  'Manopla Dourada': '#f0c43a', Mesumbeiros: '#7a0f16', 'Velas Livres': '#1c1c22', Aquilranos: '#d98a3a', 'A Raiz': '#5a7a1e', 'Avanço do Norte': '#9fd4e8',
}
// Facções que o servidor joga (GuerraIA.cs): base fixa no mapa, aparecem mesmo sem dados ao vivo
const FACCOES = [
  { nome: 'Manopla Dourada', x: 2250, y: 1152 }, { nome: 'Mesumbeiros', x: 1432, y: 1559 },
  { nome: 'Velas Livres', x: 353, y: 979 }, { nome: 'Aquilranos', x: 4724, y: 2396 },
  { nome: 'A Raiz', x: 4233, y: 1460 }, { nome: 'Avanço do Norte', x: 3159, y: 428 },
]
// cor das tropas de evento, que só existem no estado vivo
const pintar = (hs?: Hoste[]) => hs?.forEach(h => { if (h.cor) CORES[h.casa] = h.cor })
const cor = (casa?: string) => (casa && CORES[casa]) || '#c9b48a'

const hexPts = (cx: number, cy: number, R: number) =>
  Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i; return `${cx + R * Math.cos(a)},${cy + R * Math.sin(a)}` }).join(' ')

function useContagem(alvo?: string) {
  const [agora, setAgora] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t) }, [])
  if (!alvo) return ''
  let s = Math.max(0, Math.floor((new Date(alvo).getTime() - agora) / 1000))
  const d = Math.floor(s / 86400); s %= 86400
  const h = Math.floor(s / 3600); s %= 3600
  const m = Math.floor(s / 60); s %= 60
  return `${d}d ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function GuerraPage() {
  useTitulo('Guerra dos Dois Tronos')
  const [mapa, setMapa] = useState<HexMapa>()
  const [estado, setEstado] = useState<Estado>()
  const [erro, setErro] = useState(false)
  const [sel, setSel] = useState<number>()
  const [grade, setGrade] = useState(true)
  const [aba, setAba] = useState<'casas' | 'ranking' | 'decreto' | 'cronica' | 'ordens' | 'espioes' | 'staff'>('casas')
  const sessao = useSessao()
  const [minhas, setMinhas] = useState<MinhaHoste[]>([])
  const [modo, setModo] = useState<{ senhor: number; slot: number; tipo: 'Marchar' | 'Atacar' }>()
  const [msgOrdem, setMsgOrdem] = useState<string>()
  const [lados, setLados] = useState<Lado[]>([])
  const [logado, setLogado] = useState(false)
  const [precoEspiao, setPrecoEspiao] = useState(300)
  const [podeEspiar, setPodeEspiar] = useState(false)
  const [msgEspiao, setMsgEspiao] = useState<string>()
  const [cronica, setCronica] = useState<Ciclo>()
  const [gm, setGm] = useState<DadosGM>()
  const [erroGm, setErroGm] = useState<string>()
  const [famGm, setFamGm] = useState<number>()
  // Ensaio da staff: ordens de mentira numa cópia da hoste (/api/staff/guerra/ensaio). Nada é gravado.
  const [ensaio, setEnsaio] = useState<{ hoste: MinhaHoste; passos: string[]; fim: number; erro?: string | null }>()
  const ensaiar = (senhor: number, ordens: { tipo: string; alvo: number }[]) => {
    const [a, b] = [ordens[0] ?? { tipo: 'Nenhuma', alvo: 0 }, ordens[1] ?? { tipo: 'Nenhuma', alvo: 0 }]
    api.get(`/api/staff/guerra/ensaio?senhor=${senhor}&tipo1=${a.tipo}&alvo1=${a.alvo}&tipo2=${b.tipo}&alvo2=${b.alvo}`)
      .then(r => { setEnsaio(r.data); setModo(undefined); setErroGm(undefined) })
      .catch(e => setErroGm(e.response?.data?.error || 'O ensaio falhou.'))
  }
  const fecharEnsaio = () => { setEnsaio(undefined); setModo(undefined) }
  const ordenarEnsaio = (slot: number, tipo: string, alvo: number) => {
    if (!ensaio) return
    const o = ensaio.hoste.ordens.map(x => ({ tipo: x.tipo, alvo: x.alvo }))
    o[slot] = { tipo, alvo }
    if (slot === 0) o[1] = { tipo: 'Nenhuma', alvo: 0 }   // como no jogo: a 2ª depende de onde a 1ª deixa a tropa
    ensaiar(ensaio.hoste.senhor, o)
  }
  // Mão da staff no tabuleiro (POST /api/staff/guerra): criar tropa, levar, forçar ordens. Cada ação devolve a visão inteira.
  const [criando, setCriando] = useState<typeof TROPA_VAZIA>()
  const [levando, setLevando] = useState<{ senhor: number; alvo: number }>()
  const [escolhendo, setEscolhendo] = useState<'criar' | 'levar'>()
  const [msgGm, setMsgGm] = useState<string>()
  const [homensGm, setHomensGm] = useState('')
  const [ocupadoGm, setOcupadoGm] = useState(false)
  const largarStaff = () => { setEscolhendo(undefined); setLevando(undefined); setCriando(undefined); setMsgGm(undefined) }
  const mexer = (corpo: Record<string, unknown>, feito: string) => {
    if (ocupadoGm) return
    setOcupadoGm(true); setErroGm(undefined); setMsgGm(undefined)
    api.post('/api/staff/guerra', corpo)
      .then(r => { setGm(r.data); largarStaff(); fecharEnsaio(); setMsgGm(feito)
        api.get('/api/guerra/estado').then(e => e.data?.decreto && setEstado(e.data)).catch(() => {}) })
      .catch(e => setErroGm(e.response?.data?.error || 'A ordem não chegou ao tabuleiro.'))
      .finally(() => setOcupadoGm(false))
  }
  const escolherHex = (id: number) => {
    if (escolhendo === 'criar') setCriando(c => c && { ...c, alvo: id })
    if (escolhendo === 'levar') setLevando(l => l && { ...l, alvo: id })
    setEscolhendo(undefined)
  }
  const abrirStaff = () => {
    setAba('staff'); setErroGm(undefined)
    api.get('/api/staff/guerra').then(r => setGm(r.data)).catch(e => setErroGm(e.response?.data?.error || 'Não consegui ler os dados da staff.'))
  }
  const [vista, setVista] = useState({ x: 0, y: 0, z: 1 })
  const arrasto = useRef<{ x: number; y: number; vx: number; vy: number }>()
  const caixa = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/guerra/hexmapa.json').then(r => r.json()).then(setMapa).catch(() => setErro(true))
    api.get('/api/guerra/estado').then(r => r.data?.decreto ? setEstado(r.data) : setErro(true)).catch(() => setErro(true))
    if (localStorage.getItem('token')) api.get('/api/guerra/minha').then(r => {
      const hs: MinhaHoste[] = r.data?.hostes ?? []
      setMinhas(hs); if (hs.length) setAba('ordens')
      setLados(r.data?.lados ?? []); setPrecoEspiao(r.data?.precoEspiao ?? 300); setPodeEspiar(r.data?.podeEspiar !== false); setLogado(true)
    }).catch(() => {})
    // página aberta durante a rodada mostrava o caminho velho: relê sozinha a cada minuto e ao voltar para a aba
    const reler = () => {
      if (document.hidden) return
      api.get('/api/guerra/estado').then(r => r.data?.decreto && setEstado(r.data)).catch(() => {})
      if (localStorage.getItem('token')) api.get('/api/guerra/minha').then(r => setMinhas(r.data?.hostes ?? [])).catch(() => {})
    }
    const relogio = setInterval(reler, 60000)
    document.addEventListener('visibilitychange', reler)
    return () => { clearInterval(relogio); document.removeEventListener('visibilitychange', reler) }
  }, [])

  const espionar = (lado: string) => {
    setMsgEspiao(undefined)
    api.post('/api/guerra/espionar', { lado })
      .then(r => { setLados(r.data?.lados ?? []); setMsgEspiao('Seu espião voltou com o relatório de ' + lado + '.') })
      .catch(e => setMsgEspiao(e.response?.data?.error || 'O espião não voltou.'))
  }
  const [popupFechado, setPopupFechadoS] = useState(false)
  const [msgVoto, setMsgVoto] = useState<string>()
  const votar = (senhor: number, opcao: number) => {
    setMsgVoto(undefined)
    api.post('/api/guerra/votar', { senhor, opcao })
      .then(r => { setMinhas(r.data?.hostes ?? []); setMsgVoto('Voto registrado. Dá para mudar até a rodada do ciclo.') })
      .catch(e => setMsgVoto(e.response?.data?.error || 'O voto não chegou.'))
  }
  const senhores = minhas.filter(m => !m.lider && (m.cargo ?? 'Senhor') === 'Senhor')
  // popup do decreto sobre o mapa: para todos enquanto a votação está aberta; fechou, só volta num decreto novo
  const chavePopup = 'gr-decreto-visto:' + (estado?.decreto.pergunta ?? '')
  const jaViu = typeof sessionStorage !== 'undefined' && sessionStorage.getItem(chavePopup) === '1'
  const setPopupFechado = (v: boolean) => { if (v) sessionStorage.setItem(chavePopup, '1'); setPopupFechadoS(v) }
  const faltaVotar = !!estado?.decreto.aberto && senhores.some(m => (m.voto ?? -1) < 0)
  const arteDecreto = estado?.decreto.grande ? '/guerra/decreto_ouro.png' : '/guerra/decreto_prata.png'
  /** Bloco de voto: um por hoste de Senhor da conta. */
  const Votacao = () => estado?.decreto.aberto && senhores.length > 0 ? <div className="gr-meu-voto">
    {senhores.map(m => <div key={m.senhor}>
      <b>Família {m.familia}</b> <small>({m.personagem})</small>
      <div className="gr-opcoes-voto">{estado.decreto.opcoes.map((o, i) => (
        <button key={i} className={m.voto === i ? 'on' : ''} onClick={() => votar(m.senhor, i)}>{m.voto === i ? '✓ ' : ''}{o.texto}</button>))}</div>
    </div>)}
    {msgVoto && <p className="gr-msg">{msgVoto}</p>}
  </div> : null
  const forca = (o: Hoste) => o.homens >= 0 ? (o.homens / 1000).toFixed(1) + 'k' : (o.tropa ?? '?')
  const darOrdem = (senhor: number, slot: number, tipo: string, alvo: number) => {
    if (ensaio) { ordenarEnsaio(slot, tipo, alvo); return }
    setMsgOrdem(undefined)
    api.post('/api/guerra/ordem', { senhor, slot, tipo, alvo })
      .then(r => { setMinhas(r.data?.hostes ?? []); setModo(undefined); 
        const o = (r.data?.hostes as MinhaHoste[] ?? []).find(h => h.senhor === senhor)?.ordens[slot]
        setMsgOrdem((o?.ordens ?? 1) > 1 ? `Ordem registrada. A subida leva ${nOrdens(o!.ordens!)}, contando esta: repita o destino nas próximas ordens.` : 'Ordem registrada. Ela vale na próxima rodada.') })
      .catch(e => setMsgOrdem(e.response?.data?.error || e.response?.data?.erro || 'O mensageiro não chegou ao acampamento.'))
  }
  const hosteModo = modo ? ensaio ? ensaio.hoste : minhas.find(m => m.senhor === modo.senhor) : undefined
  const alcModo = hosteModo ? (modo!.slot === 0 ? hosteModo.alcance1 : hosteModo.alcance2) : []
  useEffect(() => {
    if (!estado || estado.ciclo < 1) return
    api.get(`/api/guerra/ciclo/${estado.ciclo}`).then(r => r.data?.cronica && setCronica(r.data)).catch(() => {})
  }, [estado])

  pintar(estado?.hostes)
  const noMapa = ensaio ? [ensaio.hoste] : minhas
  const contagem = useContagem(estado?.proximo)
  const terrPorId = useMemo(() => new Map((estado?.territorios ?? []).map(t => [t.id, t])), [estado])
  const hexPorId = useMemo(() => new Map((mapa?.hexes ?? []).map(h => [h.id, h])), [mapa])
  const nomeHex = (id: number) => { const h = hexPorId.get(id); return terrPorId.get(id)?.nome ?? h?.lugar ?? h?.regiao ?? (h?.terreno === 'mar' ? 'alto-mar' : 'terras sem nome') }
  const hostesPorHex = useMemo(() => {
    const m = new Map<number, Hoste[]>()
    for (const h of (estado?.hostes ?? []).filter(x => !x.lider)) m.set(h.territorio, [...(m.get(h.territorio) ?? []), h])
    return m
  }, [estado])

  const roda = (e: WheelEvent) => {
    e.preventDefault()
    const r = caixa.current!.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height
    setVista(v => {
      const z = Math.min(4, Math.max(1, v.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15)))
      const k = z / v.z
      const x = px - (px - v.x) * k, y = py - (py - v.y) * k
      return limita({ x, y, z })
    })
  }
  const limita = (v: { x: number; y: number; z: number }) => ({ z: v.z, x: Math.min(0, Math.max(1 - v.z, v.x)), y: Math.min(0, Math.max(1 - v.z, v.y)) })

  const rodaRef = useRef(roda); rodaRef.current = roda
  useEffect(() => {
    const el = caixa.current; if (!el) return
    const f = (e: WheelEvent) => rodaRef.current(e)
    el.addEventListener('wheel', f, { passive: false })
    return () => el.removeEventListener('wheel', f)
  }, [])

  const hexSel = sel ? hexPorId.get(sel) : undefined
  const terrSel = sel ? terrPorId.get(sel) : undefined
  const nomeSel = terrSel?.nome ?? hexSel?.lugar ?? (hexSel?.regiao ? String(hexSel.regiao) : undefined)
  const totalVotos = estado?.decreto?.opcoes.reduce((a, o) => a + o.votos, 0) || 1
  const maxPoder = Math.max(1, ...(estado?.casas ?? []).map(c => c.poder))

  return (
    <div className="gr">
      {estado?.decreto.aberto && (faltaVotar || !jaViu) && !popupFechado && estado && <div className="gr-popup-fundo" onClick={() => setPopupFechado(true)}>
        <div className={'gr-popup' + (estado.decreto.grande ? ' ouro' : '')} onClick={e => e.stopPropagation()}>
          <img src={arteDecreto} alt="" />
          <h3>{estado.decreto.grande ? 'Decreto de grande impacto' : 'Decreto aberto'}</h3>
          <p className="gr-perg">{estado.decreto.pergunta}</p>
          {estado.decreto.contexto && <p>{estado.decreto.contexto}</p>}
          {senhores.length > 0
            ? <p>{faltaVotar ? 'Você ainda não votou.' : 'Seu voto está registrado; dá para mudar até a rodada.'} O voto do Senhor vale 5, e cada pessoa da comitiva soma 1.</p>
            : <p>Os Lordes em guerra votam: no Intendente, no jogo, ou aqui no site. {estado.decreto.votaram ?? 0} já votaram. O resultado sai na rodada do ciclo e muda o tabuleiro.</p>}
          {senhores.length === 0 && <ul className="gr-popup-opcoes">{estado.decreto.opcoes.map((o, i) => <li key={i}>{o.texto}</li>)}</ul>}
          <Votacao />
          <button className="gr-popup-fechar" onClick={() => setPopupFechado(true)}>{faltaVotar ? 'Votar depois' : 'Fechar'}</button>
        </div>
      </div>}
      <header className="gr-topo">
        <div className="gr-titulo">
          <span className="gr-sobre">Ano 484 · Os herdeiros disputam o trono de Zharkia</span>
          <h1>Guerra dos Dois Tronos</h1>
          <div className="gr-duelo">
            <span style={{ color: cor('Khumarin') }}>Kael de Khumarin</span>
            <em>contra</em>
            <span style={{ color: cor('Rothenien') }}>Selvana de Rothenien</span>
          </div>
        </div>
        <div className="gr-relogio">
          <small>Ciclo {estado?.ciclo ?? '—'} termina em</small>
          <b>{contagem || '—'}</b>
          <small>a cada 15 dias, às 21h</small>
        </div>
      </header>

      {erro && <p className="gr-aviso">Os mensageiros não voltaram do front. Tente de novo em instantes.</p>}

      <div className="gr-corpo">
        <div className="gr-mapa" ref={caixa}
          onMouseDown={e => { arrasto.current = { x: e.clientX, y: e.clientY, vx: vista.x, vy: vista.y } }}
          onMouseMove={e => {
            const a = arrasto.current; if (!a) return
            const r = caixa.current!.getBoundingClientRect()
            setVista(v => limita({ z: v.z, x: a.vx + (e.clientX - a.x) / r.width, y: a.vy + (e.clientY - a.y) / r.height }))
          }}
          onMouseUp={() => { arrasto.current = undefined }} onMouseLeave={() => { arrasto.current = undefined }}>
          <div className="gr-palco" style={{ transform: `translate(${vista.x * 100}%, ${vista.y * 100}%) scale(${vista.z})` }}>
            <img src="/guerra/mapa.jpg" alt="Mapa de guerra de Tybar" draggable={false} />
            {mapa && (
              <svg viewBox={`0 0 ${mapa.largura} ${mapa.altura}`} preserveAspectRatio="none">
                <defs>
                  <filter id="brilho"><feGaussianBlur stdDeviation="14" /></filter>
                </defs>
                {mapa.hexes.filter(h => h.terreno !== 'mar').map(h => {
                  const t = terrPorId.get(h.id)
                  const dono = t?.casa || h.casa
                  return (
                    <polygon key={h.id} points={hexPts(h.x, h.y, mapa.raio - 2)}
                      className={`gr-hex ${grade ? '' : 'sem'} ${sel === h.id ? 'sel' : ''} ${t?.cerco ? 'cerco' : ''}`}
                      style={{ fill: dono ? cor(dono) : 'transparent', fillOpacity: dono ? 0.22 : 0 }}
                      onClick={() => setSel(h.id)} />
                  )
                })}
                {hexSel && hexSel.vizinhos.map(v => { const n = hexPorId.get(v); return n && n.terreno !== 'mar' &&
                  <polygon key={'v' + v} points={hexPts(n.x, n.y, mapa.raio - 6)} className="gr-viz" /> })}
                {mapa.regioes.map(r => (
                  <g key={r.nome} className={`gr-lugar ${r.tipo}`} onClick={() => setSel(r.hex)}>
                    {r.tipo !== 'regiao' && <circle cx={r.x} cy={r.y} r={r.tipo === 'capital' ? 46 : 34} fill={cor(r.casa)} filter="url(#brilho)" opacity=".8" />}
                    <circle cx={r.x} cy={r.y} r={r.tipo === 'regiao' ? 9 : r.tipo === 'capital' ? 22 : 16} fill={r.tipo === 'regiao' ? '#e8dcc0' : cor(r.casa)} stroke="#120d08" strokeWidth="5" />
                    <text x={r.x} y={r.y - (r.tipo === 'regiao' ? 22 : 40)}>{r.nome}</text>
                  </g>
                ))}
                {FACCOES.map(f => (
                  <g key={f.nome} className="gr-faccao">
                    <circle cx={f.x} cy={f.y} r="70" fill={cor(f.nome)} opacity=".35" filter="url(#brilho)" />
                    <path d={`M${f.x - 26},${f.y - 70} h52 v56 l-26,22 l-26,-22 z`} fill={cor(f.nome)} stroke="#e8d3a0" strokeWidth="5" />
                    <text x={f.x} y={f.y + 52}>{f.nome}</text>
                  </g>
                ))}
                {[...hostesPorHex.entries()].map(([id, hs]) => {
                  const h = hexPorId.get(id); if (!h) return null
                  return hs.map((o, i) => (
                    <g key={o.senhor} className="gr-hoste" transform={`translate(${h.x + i * 110 - (hs.length - 1) * 55},${h.y + 20}) scale(2)`} onClick={() => setSel(id)}>
                      <path d="M0,-58 L0,4" stroke="#1a120a" strokeWidth="6" />
                      <path d="M0,-58 L48,-50 L36,-38 L48,-26 L0,-30 Z" fill={cor(o.casa)} stroke="#1a120a" strokeWidth="4" />
                      <text y="34">{forca(o)}</text>
                    </g>
                  ))
                })}
                {noMapa.filter(m => !m.lider).map(m => {
                  const pts = [m.territorio, ...m.ordens.filter(o => o.tipo === 'Marchar' || o.tipo === 'Atacar').map(o => o.alvo)]
                    .map(id => hexPorId.get(id)).filter(Boolean) as Hex[]
                  return pts.length > 1 && <g key={'t' + m.senhor} className="gr-trajeto">
                    {pts.slice(1).map((b, i) => { const a = pts[i]; return <g key={i}>
                      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
                      <circle cx={b.x} cy={b.y} r="26" /><text x={b.x} y={b.y + 9}>{i + 1}</text></g> })}
                  </g>
                })}
                {aba === 'staff' && !ensaio && gm?.hostes.filter(m => !m.lider && (!famGm || famGm === m.senhor)).map(m => {
                  const veio = m.origem && m.origem !== m.territorio ? [hexPorId.get(m.origem), hexPorId.get(m.territorio)] : []
                  const pts = [m.territorio, ...m.ordens.filter(o => o.tipo === 'Marchar' || o.tipo === 'Atacar').map(o => o.alvo)].map(id => hexPorId.get(id)).filter(Boolean) as Hex[]
                  // plano das tropas do servidor em vermelho; o fim pontilhado é para onde querem chegar nas rodadas seguintes
                  const ate = hexPorId.get(m.destino || m.rumo || 0), ult = pts[pts.length - 1]
                  return <g key={'gm' + m.senhor} className={'gr-trajeto' + (m.ia ? ' ia' : '')}>
                    {ate && ult && ate.id !== ult.id && <line className="gr-rumo" x1={ult.x} y1={ult.y} x2={ate.x} y2={ate.y} />}
                    {veio[0] && veio[1] && <line className="gr-veio" x1={veio[0].x} y1={veio[0].y} x2={veio[1].x} y2={veio[1].y} />}
                    {pts.slice(1).map((b, i) => <g key={i}><line x1={pts[i].x} y1={pts[i].y} x2={b.x} y2={b.y} />
                      <circle cx={b.x} cy={b.y} r="26" /><text x={b.x} y={b.y + 9}>{i + 1}</text></g>)}
                  </g>
                })}
                {!modo && noMapa.filter(m => !m.lider && m.subida).map(m => {
                  const a = hexPorId.get(m.territorio), b = hexPorId.get(m.subida!.alvo)
                  return a && b && <g key={'s' + m.senhor} className="gr-subida">
                    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
                    <text x={b.x} y={b.y - 6}>subindo</text><text x={b.x} y={b.y + 26}>{m.subida!.faltam === 1 ? 'falta' : 'faltam'} {nOrdens(m.subida!.faltam)}</text>
                  </g>
                })}
                {escolhendo && mapa.hexes.map(h => <polygon key={'e' + h.id} points={hexPts(h.x, h.y, mapa.raio - 4)} className="gr-escolhe"
                  onClick={e => { e.stopPropagation(); escolherHex(h.id) }}><title>{nomeHex(h.id)}</title></polygon>)}
                {!escolhendo && [criando?.alvo, levando?.alvo].map(id => { const h = id ? hexPorId.get(id) : undefined; return h && <polygon key={'m' + h.id} points={hexPts(h.x, h.y, mapa.raio - 4)} className="gr-marcado" /> })}
                {modo && alcModo.filter(a => modo.tipo === 'Atacar' || a.id !== (modo.slot === 0 ? hosteModo?.territorio : hosteModo?.origem2)).map(a => { const h = hexPorId.get(a.id); return h && <g key={'a' + a.id} className="gr-alvo">
                  <polygon points={hexPts(h.x, h.y, mapa.raio - 4)} className={`gr-alc ${a.escalar ? 'escalar' : ''}`}
                    onClick={e => { e.stopPropagation(); darOrdem(modo.senhor, modo.slot, modo.tipo, a.id) }}>
                    <title>{(h.lugar || h.regiao || (h.terreno === 'mar' ? 'Mar aberto (a tropa vai de navio)' : 'Terras sem nome')) + (a.ordens ? `: ${nOrdens(a.ordens)}, chega em ${diaMes(a.chegada)}` : '')}</title>
                  </polygon>
                  {!!a.ordens && <><text x={h.x} y={h.y - 4}>{nOrdens(a.ordens)}</text><text className="dia" x={h.x} y={h.y + 28}>{diaMes(a.chegada)}</text></>}
                </g> })}
              </svg>
            )}
          </div>
          {escolhendo && <div className="gr-modo">Clique no território {escolhendo === 'criar' ? 'onde a tropa vai aparecer' : 'para onde a tropa vai'}. <button onClick={() => setEscolhendo(undefined)}>cancelar</button></div>}
          {modo && <div className="gr-modo">Clique num território aceso para a ordem {modo.slot + 1} ({NOME_ORDEM[modo.tipo]}). O número diz quantas ordens leva e a data, quando a tropa entra. Laranja = montanha ou neve: repita o destino até chegar. No mar, a tropa vai de navio. <button onClick={() => setModo(undefined)}>cancelar</button></div>}
          <div className="gr-ctrl">
            <button onClick={() => setVista(v => limita({ ...v, z: Math.min(4, v.z * 1.3) }))}>+</button>
            <button onClick={() => setVista(v => limita({ ...v, z: Math.max(1, v.z / 1.3) }))}>−</button>
            <button onClick={() => setVista({ x: 0, y: 0, z: 1 })}>⟲</button>
            <button className={grade ? 'on' : ''} onClick={() => setGrade(g => !g)}>⬡</button>
          </div>
          {sel && (
            <div className="gr-ficha">
              <button className="gr-x" onClick={() => setSel(undefined)}>×</button>
              <h3>{nomeSel ?? 'Terras sem nome'}</h3>
              <p className="gr-tag">{terrSel?.tipo ?? hexSel?.tipo ?? hexSel?.terreno}{!terrSel && hexSel?.casa ? ` · ${hexSel.casa}` : ''}{terrSel?.dono ? ` · ${terrSel.dono}` : ''}</p>
              {terrSel && <ul>
                {terrSel.fortificacao > 0 && <li>Fortificação {terrSel.fortificacao}</li>}
                {terrSel.cerco > 0 && <li className="gr-perigo">Sob cerco ({terrSel.cerco})</li>}
              </ul>}
              {(hostesPorHex.get(sel) ?? []).map(o => (
                <div key={o.senhor} className="gr-hc" style={{ borderColor: cor(o.casa) }}>
                  <b>{o.titulo ? `${o.titulo} ` : ''}{o.nomeSenhor}</b> <small>{o.senhor < 0 ? o.familia : `família ${o.familia}`}</small>
                  {o.encontro ? <div className="gr-perigo">Encontro: unir forças ou disputa política</div> : null}
                  {(estado?.hostes ?? []).filter(s => s.lider === o.senhor).map(s => <div key={s.senhor}>↳ aliada: família {s.familia}, {s.nomeSenhor} ({forca(s)})</div>)}
                  <div>Tropa: {forca(o)} · prestígio {o.prestigio} · comitiva {o.comitiva}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <aside className="gr-lado">
          <nav className="gr-abas">
            <button className={aba === 'casas' ? 'on' : ''} onClick={() => { fecharEnsaio(); largarStaff(); setAba('casas') }}>Casas</button>
            <button className={aba === 'ranking' ? 'on' : ''} onClick={() => { fecharEnsaio(); largarStaff(); setAba('ranking') }}>Ranking</button>
            <button className={aba === 'decreto' ? 'on' : ''} onClick={() => { fecharEnsaio(); largarStaff(); setAba('decreto') }}>Decreto</button>
            <button className={aba === 'cronica' ? 'on' : ''} onClick={() => { fecharEnsaio(); largarStaff(); setAba('cronica') }}>Crônica</button>
            {logado && <button className={aba === 'espioes' ? 'on' : ''} onClick={() => { fecharEnsaio(); largarStaff(); setAba('espioes') }}>Espiões</button>}
            {sessao.staff && <button className={aba === 'staff' ? 'on' : ''} onClick={abrirStaff}>Staff</button>}
            {sessao.staff && <a className="gr-aba-link" href="/guerra/decretos">Staff: decretos ↗</a>}
            {minhas.length > 0 && <button className={aba === 'ordens' ? 'on' : ''} onClick={() => { fecharEnsaio(); largarStaff(); setAba('ordens') }}>Ordens</button>}
          </nav>

          {aba === 'ordens' && <div className="gr-ordens">
            {minhas.map(m => (
              <div key={m.senhor} className="gr-hc">
                <b>Família {m.familia}</b> <small>{m.personagem} · {m.homens.toLocaleString('pt-BR')} homens</small>
                <div className="gr-onde" onClick={() => setSel(m.territorio)}>Está em {nomeHex(m.territorio)}</div>
                {m.subida && <p className="gr-subindo">Subindo para {nomeHex(m.subida.alvo)}: {m.subida.faltam === 1 ? 'falta' : 'faltam'} {nOrdens(m.subida.faltam)}. A tropa e o acampamento só mudam de lugar quando a subida termina. Mande marchar para lá de novo; outro destino perde a subida.</p>}
                {m.lider ? <p>Sua hoste marcha sob outro estandarte: quem dá as ordens é o Barão da aliança.</p> : [0, 1].map(slot => {
                  const o = m.ordens[slot]
                  const alvo = o.alvo ? nomeHex(o.alvo) : ''
                  return <div key={slot} className="gr-ordem">
                    <span>Ordem {slot + 1}: <b>{NOME_ORDEM[o.tipo] ?? o.tipo}{alvo ? ' → ' + alvo : ''}</b>{(o.ordens ?? 1) > 1 ? ` (sobe; são ${nOrdens(o.ordens!)} até entrar, contando esta)` : ''}</span>
                    <div>
                      <button onClick={() => setModo({ senhor: m.senhor, slot, tipo: 'Marchar' })}>Marchar</button>
                      <button onClick={() => setModo({ senhor: m.senhor, slot, tipo: 'Atacar' })}>Atacar</button>
                      <button onClick={() => darOrdem(m.senhor, slot, 'Guarnecer', 0)}>Guarnecer</button>
                    </div>
                  </div>
                })}
              </div>
            ))}
            <Link className="gr-aba-link" to="/guerra/familia">Gerir a família: cargos, barracas e tropa</Link>
            {msgOrdem && <p className="gr-msg">{msgOrdem}</p>}
            <small>Só você vê as suas ordens. Marchar para um território ocupado gera encontro (unir ou disputar); só Atacar gera batalha. A ordem 2 parte de onde a ordem 1 deixar a hoste.</small>
          </div>}

          {aba === 'staff' && <div className="gr-staff">
            <small>Só a staff vê. No mapa: linha azul é de onde a tropa veio, linha dourada são as ordens da próxima rodada e linha vermelha é o plano das tropas do servidor.</small>
            {erroGm && <p className="gr-msg">{erroGm}</p>}
            {msgGm && <p className="gr-msg ok">{msgGm}</p>}
            {gm && !criando && <button className="gr-btn" onClick={() => { fecharEnsaio(); largarStaff(); setCriando({ ...TROPA_VAZIA }) }}>Criar tropa de evento</button>}
            {gm && criando && <div className="gr-ensaio gr-form">
              <h4>Nova tropa de evento</h4>
              <label>Nome <span><select value={criando.artigo} onChange={e => setCriando({ ...criando, artigo: e.target.value })}>{['os', 'as', 'o', 'a'].map(a => <option key={a}>{a}</option>)}</select>
                <input value={criando.nome} maxLength={20} placeholder="Goblins da Serra" onChange={e => setCriando({ ...criando, nome: e.target.value })} /></span></label>
              <label>Chefe <input value={criando.chefe} maxLength={30} placeholder="opcional" onChange={e => setCriando({ ...criando, chefe: e.target.value })} /></label>
              <label>Criaturas <select value={criando.aparencia} onChange={e => setCriando({ ...criando, aparencia: e.target.value })}>{gm.aparencias?.map(a => <option key={a.chave} value={a.chave}>{a.nome}</option>)}</select></label>
              <label>Conduta <select value={criando.conduta} onChange={e => setCriando({ ...criando, conduta: e.target.value })}>{gm.condutas?.map(a => <option key={a.chave} value={a.chave}>{a.nome}</option>)}</select></label>
              {!!gm.media && <small>Hoje as famílias têm em média {gm.media.toLocaleString('pt-BR')} homens.</small>}
              <label>Homens <input type="number" min={100} max={10000} step={100} value={criando.homens} onChange={e => setCriando({ ...criando, homens: Number(e.target.value) })} /></label>
              <label>Rodadas <input type="number" min={0} max={12} value={criando.rodadas} onChange={e => setCriando({ ...criando, rodadas: Number(e.target.value) })} /></label>
              <small>Rodadas de que ela participa antes de sumir. Zero: fica até você tirar.</small>
              <button className="gr-btn" onClick={() => setEscolhendo('criar')}>{criando.alvo ? `Lugar: ${nomeHex(criando.alvo)} (trocar)` : 'Escolher o lugar no mapa'}</button>
              <div>
                <button className="gr-btn" disabled={!criando.alvo || !criando.nome.trim() || ocupadoGm} onClick={() => mexer({ acao: 'criar', ...criando, quando: 'agora' }, 'A tropa já está no mapa.')}>Aparece agora</button>{' '}
                <button className="gr-btn" disabled={!criando.alvo || !criando.nome.trim() || ocupadoGm} onClick={() => mexer({ acao: 'criar', ...criando, quando: 'rodada' }, 'A tropa aparece na próxima rodada. Até lá, só a staff sabe.')}>Aparece na próxima rodada</button>{' '}
                <button className="gr-btn" onClick={largarStaff}>Cancelar</button>
              </div>
            </div>}
            {gm?.espera?.map(e => <div key={'esp' + e.nome} className="gr-hc">
              <b>{e.nome}</b> <small>na espera: aparece na próxima rodada em {nomeHex(e.territorio)}, com {e.homens.toLocaleString('pt-BR')} homens</small>
              <div><button className="gr-btn" disabled={ocupadoGm} onClick={() => mexer({ acao: 'cancelar', nome: e.nome }, 'Tropa cancelada.')}>Cancelar</button></div>
            </div>)}
            {!gm && !erroGm && <p className="gr-vazio">Lendo os relatórios...</p>}
            {gm?.hostes.slice().sort((a, b) => Number(a.ia) - Number(b.ia) || Number(!!b.evento) - Number(!!a.evento) || b.falta - a.falta || b.distancia - a.distancia).map((h, pos, todas) => {
              const aberta = famGm === h.senhor
              const ordens = h.ordens.filter(o => o.tipo !== 'Nenhuma')
              return <div key={h.senhor}>{h.ia && !todas[pos - 1]?.ia && <h4>Tropas do servidor</h4>}<div className="gr-hc" style={{ borderColor: cor(h.casa) }}>
                <button className="gr-fam" onClick={() => { fecharEnsaio(); largarStaff(); setHomensGm(String(h.homens)); setFamGm(aberta ? undefined : h.senhor); setSel(aberta ? undefined : h.territorio) }}>
                  <b>{h.familia}</b><em className={h.falta > 0 ? 'gr-perigo' : ''}>{h.ia ? `${h.homens.toLocaleString('pt-BR')} homens` : h.taxa ? moedas(h.taxa) : 'sem taxa'}</em>
                  <small>{h.nomeSenhor} · {nomeHex(h.territorio)}{h.ia ? '' : h.distancia ? ` · ${h.distancia} de casa` : ' · em casa'}{h.forcada ? ' · ordem da staff' : ''}{h.falta > 0 ? ` · faltam ${moedas(h.falta)}` : ''}</small>
                  {h.plano && <small>Plano: {h.plano}</small>}
                </button>
                {aberta && <div className="gr-gm">
                  {h.forcada && <p><b>Ordem da staff:</b> {h.destino ? `vai direto para ${nomeHex(h.destino)} na próxima rodada.` : 'quem comanda não troca as ordens até a próxima rodada.'} <button className="gr-btn" disabled={ocupadoGm} onClick={() => mexer({ acao: 'liberar', senhor: h.senhor }, 'Comando devolvido.')}>Devolver o comando</button></p>}
                  {h.evento && <p><b>Tropa de evento:</b> {h.evento.sai ? `some no fim do ciclo ${h.evento.sai}.` : 'fica até você tirar.'} <select value={h.evento.conduta} disabled={ocupadoGm} onChange={e => mexer({ acao: 'conduta', senhor: h.senhor, conduta: e.target.value }, 'Conduta trocada.')}>{gm?.condutas?.map(c => <option key={c.chave} value={c.chave}>{c.nome}</option>)}</select>{' '}
                    <button className="gr-btn" disabled={ocupadoGm} onClick={() => mexer({ acao: 'remover', senhor: h.senhor }, 'A tropa saiu do mapa.')}>Tirar do mapa</button></p>}
                  {!h.lider && (levando?.senhor === h.senhor ? <div className="gr-ensaio">
                    <h4>Levar a tropa direto</h4>
                    <button className="gr-btn" onClick={() => setEscolhendo('levar')}>{levando.alvo ? `Destino: ${nomeHex(levando.alvo)} (trocar)` : 'Escolher o destino no mapa'}</button>
                    {levando.alvo > 0 && <div>
                      <button className="gr-btn" disabled={ocupadoGm} onClick={() => mexer({ acao: 'levar', senhor: h.senhor, alvo: levando.alvo, quando: 'agora' }, 'A tropa já está lá.')}>Agora</button>{' '}
                      <button className="gr-btn" disabled={ocupadoGm} onClick={() => mexer({ acao: 'levar', senhor: h.senhor, alvo: levando.alvo, quando: 'rodada' }, 'A tropa chega na próxima rodada.')}>Na próxima rodada</button>{' '}
                      <button className="gr-btn" disabled={ocupadoGm} onClick={() => mexer({ acao: 'levar', senhor: h.senhor, alvo: levando.alvo, quando: 'rodada', ataca: 1 }, 'A tropa chega atacando na próxima rodada.')}>Na próxima rodada, atacando</button>
                    </div>}
                    <button className="gr-btn" onClick={largarStaff}>Cancelar</button>
                  </div> : <button className="gr-btn" onClick={() => { fecharEnsaio(); largarStaff(); setLevando({ senhor: h.senhor, alvo: 0 }) }}>Levar para outro território</button>)}
                  <p><b>Homens:</b> <input type="number" min={100} max={10000} step={100} value={homensGm} onChange={e => setHomensGm(e.target.value)} /> <button className="gr-btn" disabled={ocupadoGm || !Number(homensGm)} onClick={() => mexer({ acao: 'homens', senhor: h.senhor, homens: Number(homensGm) }, 'Tropa ajustada.')}>Mudar</button></p>
                  {ensaio?.hoste.senhor === h.senhor ? <div className="gr-ensaio">
                    <h4>Ensaio: nada é gravado enquanto você não forçar</h4>
                    {[0, 1].map(slot => { const o = ensaio.hoste.ordens[slot]; return <div key={slot} className="gr-ordem">
                      <span>Ordem {slot + 1}: <b>{NOME_ORDEM[o.tipo] ?? o.tipo}{o.alvo ? ' → ' + nomeHex(o.alvo) : ''}</b></span>
                      <div>
                        <button onClick={() => setModo({ senhor: h.senhor, slot, tipo: 'Marchar' })}>Marchar</button>
                        <button onClick={() => setModo({ senhor: h.senhor, slot, tipo: 'Atacar' })}>Atacar</button>
                        <button onClick={() => ordenarEnsaio(slot, 'Guarnecer', 0)}>Guarnecer</button>
                        <button onClick={() => ordenarEnsaio(slot, 'Sitiar', 0)}>Sitiar</button>
                        {!h.ia && <button onClick={() => ordenarEnsaio(slot, 'Forragear', 0)}>Forragear</button>}
                        <button onClick={() => ordenarEnsaio(slot, 'Nenhuma', 0)}>Limpar</button>
                      </div>
                    </div> })}
                    {ensaio.erro && <p className="gr-msg">{ensaio.erro}</p>}
                    <ol>{ensaio.passos.map((p, i) => <li key={i}>{p}</li>)}</ol>
                    {!h.lider && <button className="gr-btn" disabled={ocupadoGm} onClick={() => mexer({ acao: 'forcar', senhor: h.senhor, tipo1: ensaio.hoste.ordens[0].tipo, alvo1: ensaio.hoste.ordens[0].alvo, tipo2: ensaio.hoste.ordens[1].tipo, alvo2: ensaio.hoste.ordens[1].alvo }, 'Ordens forçadas: valem na próxima rodada.')}>Forçar estas ordens na próxima rodada</button>}{' '}
                    <button className="gr-btn" onClick={() => ensaiar(h.senhor, h.ordens)}>Voltar às ordens reais</button> <button className="gr-btn" onClick={fecharEnsaio}>Fechar o ensaio</button>
                  </div> : <button className="gr-btn" onClick={() => { largarStaff(); ensaiar(h.senhor, h.ordens) }}>Ensaiar ou forçar ordens</button>}
                  {!h.ia && <>
                  <p><b>Taxa da próxima rodada:</b> {h.taxa ? moedas(h.taxa) : 'nada, está a até 2 territórios de casa'}.{h.taxa > 0 && (h.falta > 0 ? ` O cofre não cobre: faltam ${moedas(h.falta)}. Sem isso, perde 20% da tropa e 15 de moral.` : ' O cofre cobre.')}</p>
                  {h.taxaDepois !== h.taxa && <p><b>Na rodada seguinte,</b> se as ordens derem certo: {moedas(h.taxaDepois)} ({h.distanciaDepois} de casa).</p>}
                  <p><b>Cofre:</b> {moedas(h.tesouro)} em moedas, mantimentos {h.suprimento}, madeira {h.material[0]}, metal {h.material[1]}, tecido {h.material[2]}, reagentes {h.reagentes}</p>
                  </>}
                  <p><b>Tropa:</b> {h.homens.toLocaleString('pt-BR')} homens, {h.feridos} feridos, moral {h.moral}, equipamento {h.equipamento}, comitiva {h.comitiva}</p>
                  <p><b>Ordens:</b> {ordens.length ? ordens.map(o => (NOME_ORDEM[o.tipo] ?? o.tipo) + (o.alvo ? ' → ' + nomeHex(o.alvo) : '')).join('; ') : 'nenhuma ainda'}</p>
                  {h.escalada > 0 && <p><b>Escalando</b> rumo a {nomeHex(h.escaladaAlvo)} ({h.faltam === 1 ? 'falta' : 'faltam'} {nOrdens(h.faltam ?? 1)})</p>}
                  {!h.ia && <>
                  <p><b>Barracas:</b> {h.barracas.join(', ') || 'só a de Comando'}</p>
                  <p><b>Decreto:</b> {h.votou ? 'já votou' : 'ainda não votou'}</p>
                  <h4>Rodadas pagas</h4>
                  {gm.extrato.filter(e => e.senhor === h.senhor).map((e, i) => <p key={i}>Ciclo {e.ciclo}, {e.lugar}: {e.taxa ? moedas(e.taxa) : 'sem taxa'}{e.casa > 0 ? `, a Casa ajudou com ${moedas(e.casa)}` : ''}{e.desertores > 0 ? `, ${e.desertores} desertaram` : ''}</p>)}
                  {!gm.extrato.some(e => e.senhor === h.senhor) && <p className="gr-vazio">Nenhuma registrada ainda.</p>}
                  </>}
                </div>}
              </div></div>
            })}
          </div>}

          {aba === 'casas' && <div className="gr-casas">
            {(estado?.casas ?? []).slice().sort((a, b) => b.poder - a.poder).map(c => (
              <div key={c.nome} className="gr-casa">
                <span className="gr-brasao" style={{ background: cor(c.nome) }} />
                <div>
                  <b>{c.nome}</b>
                  <div className="gr-barra"><i style={{ width: `${(c.poder / maxPoder) * 100}%`, background: cor(c.nome) }} /></div>
                </div>
                <em>{c.poder}</em>
              </div>
            ))}
            <h4>Hostes em campo</h4>
            {(estado?.hostes ?? []).length === 0 && <p className="gr-vazio">Nenhum senhor ergueu estandarte ainda. Fale com o Intendente da Guerra no jogo.</p>}
            {(estado?.hostes ?? []).slice().sort((a, b) => b.prestigio - a.prestigio).map(o => (
              <button key={o.senhor} className="gr-linha" onClick={() => setSel(o.territorio)}>
                <span style={{ background: cor(o.casa) }} />{o.lider ? '↳ ' : ''}{o.senhor < 0 ? o.familia : o.nomeSenhor}<em>{forca(o)}</em>
              </button>
            ))}
          </div>}

          {aba === 'ranking' && <div className="gr-ranking">
            {(estado?.ranking ?? []).length === 0 && <p className="gr-vazio">Nenhum estandarte erguido ainda.</p>}
            {(estado?.ranking ?? []).map((r, i) => (
              <div key={r.familia} className="gr-hc" style={{ borderColor: cor(r.casa) }}>
                <b>{i + 1}º {r.familia}</b><em>{r.pontos}</em>
                <small>{r.senhor} · Casa {r.casa}<br />prestígio {r.prestigio} · guerra {r.guerra} · domínio {r.dominio} · acampamento {r.acampamento} · tropa {r.tropa}</small>
              </div>
            ))}
            <small>Batalhas, territórios, barracas e o serviço no acampamento contam pontos. O primeiro de cada Casa pode governar a cidade dela.</small>
          </div>}

          {aba === 'espioes' && <div className="gr-espioes">
            <small>Tesouros e tropas são segredo. De fora se vê só o volume do cofre; um espião ({precoEspiao} cobre) traz os números até a próxima rodada.{!podeEspiar && ' Só quem lidera uma hoste ou está na comitiva de uma contrata espiões.'}</small>
            {lados.map(l => (
              <div key={l.lado} className="gr-hc">
                <b>{l.lado}</b> <small>cofre {l.cofre}</small>
                {l.espiado ? <div>Banco {l.espiado.banco.toLocaleString('pt-BR')} cobre · {l.espiado.homens.toLocaleString('pt-BR')} homens<br />Madeira {l.espiado.madeira} · Metal {l.espiado.ferro} · Tecido {l.espiado.algodao} · Comida {l.espiado.comida} · Reagentes {l.espiado.reagentes}</div>
                  : podeEspiar && <div><button onClick={() => espionar(l.lado)}>Espionar</button></div>}
              </div>
            ))}
            {msgEspiao && <p className="gr-msg">{msgEspiao}</p>}
          </div>}

          {aba === 'decreto' && estado && <div className="gr-decreto">
            <img className="gr-selo" src={arteDecreto} alt={estado.decreto.grande ? 'Decreto de grande impacto' : 'Decreto'} />
            <p className="gr-perg">{estado.decreto.pergunta}</p>
            {estado.decreto.contexto && <p>{estado.decreto.contexto}</p>}
            <Votacao />
            {estado.decreto.opcoes.map(o => (
              <div key={o.texto} className="gr-voto">
                <div><span>{o.texto}</span>{!estado.decreto.aberto && <b>{o.votos}</b>}</div>
                {!estado.decreto.aberto && <div className="gr-barra"><i style={{ width: `${(o.votos / totalVotos) * 100}%` }} /></div>}
              </div>
            ))}
            <small>{estado.decreto.aberto ? `Votação aberta: ${estado.decreto.votaram ?? 0} Senhor(es) já votaram. Os votos só aparecem na rodada do ciclo.` : estado.decreto.resultado}</small>
          </div>}

          {aba === 'cronica' && <div className="gr-cronica">
            {!cronica && <p className="gr-vazio">O primeiro ciclo ainda não rolou. A crônica será escrita quando as tropas marcharem.</p>}
            {cronica?.cronica.map((l, i) => <p key={i} style={{ animationDelay: `${i * 60}ms` }}>{l}</p>)}
          </div>}
        </aside>
      </div>


      <section className="gr-como">
        <div><b>Erga sua hoste</b><p>A partir de 30 moedas de ouro, mil homens sob seu estandarte. Quem chega com pouco ganha vantagem nos dados.</p></div>
        <div><b>Duas ordens por ciclo</b><p>Marchar, atacar, sitiar, fortificar ou tramar. Tudo se resolve junto, a cada quinze dias.</p></div>
        <div><b>O acampamento</b><p>Suas barracas aparecem no mundo, nas cores da família. Ferreiros, caçadores e oradores sustentam a tropa.</p></div>
        <div><b>O trono</b><p>Cidadelas mudam de dono. Zharkia e Aghaja não caem. O voto decide quem senta.</p></div>
      </section>
    </div>
  )
}
