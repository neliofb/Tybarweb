import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { CabecalhoPagina, Carregando, useTitulo } from '../../components/ui'
import '../guerra.css'

type Efeito = { tipo: string; a: string; b: string; n: number }
type Opcao = { texto: string; efeitos: Efeito[] }
type Decreto = { id: string; pergunta: string; descricao: string; contexto?: string; grande?: boolean; opcoes: Opcao[] }
type Dados = {
  decretos: Decreto[]; ativo: string; aberto: boolean; trono: string
  casas: string[]; lados: string[]; recursos: string[]; territorios: { id: number; nome: string }[]
  relacoes: { par: string; v: number }[]; bloqueios: { territorio: number; ciclos: number }[]
}

// Cada efeito vira uma frase. Pedaços entre {a}, {b} e {n} viram caixinhas de escolha.
type Campo = 'casa' | 'lado' | 'quem' | 'tesouro' | 'recurso' | 'territorio' | 'capital' | 'faccao' | 'decreto' | 'texto' | 'numero' | 'excecoes'
type Modelo = { tipo: string; grupo: string; botao: string; frase: string; a?: Campo; b?: Campo; n?: string }
const MODELOS: Modelo[] = [
  { tipo: 'trono', grupo: 'Trono e lados', botao: 'Alguém senta no trono', frase: 'O trono de Zharkia fica com {a}.', a: 'lado' },
  { tipo: 'lado', grupo: 'Trono e lados', botao: 'Uma cidade escolhe lado', frase: 'A cidade {a} passa a seguir {b}.', a: 'casa', b: 'lado' },
  { tipo: 'lado_todas', grupo: 'Trono e lados', botao: 'Todas as cidades escolhem lado', frase: 'Todas as cidades passam a seguir {a}, menos: {b}.', a: 'lado', b: 'excecoes' },
  { tipo: 'sortear_lados', grupo: 'Trono e lados', botao: 'O reino racha (cada cidade escolhe lado)', frase: 'O reino racha entre {a} e {b}. As outras cidades juram lado na próxima rodada, pelo voto dos seus Lordes no Intendente; sem voto, seguem Khumarin.', a: 'lado', b: 'lado' },
  { tipo: 'independente', grupo: 'Trono e lados', botao: 'Uma cidade se separa', frase: 'A cidade {a} rompe com a coroa: vira cidade à parte, inimiga das outras, e para de pagar imposto à capital.', a: 'casa' },
  { tipo: 'aliar', grupo: 'Amigos e inimigos', botao: 'Dois lados viram amigos', frase: '{a} e {b} viram aliados (não se atacam e podem juntar tropas).', a: 'quem', b: 'quem' },
  { tipo: 'inimigos', grupo: 'Amigos e inimigos', botao: 'Dois lados viram inimigos', frase: '{a} e {b} viram inimigos (podem se atacar, mesmo sendo da mesma Casa).', a: 'quem', b: 'quem' },
  { tipo: 'neutros', grupo: 'Amigos e inimigos', botao: 'Desfazer amizade ou inimizade', frase: '{a} e {b} voltam ao normal (nem aliados, nem inimigos por decreto).', a: 'quem', b: 'quem' },
  { tipo: 'homens', grupo: 'Tropas', botao: 'Ganhar ou perder soldados (%)', frase: 'As tropas de {a} mudam em {n}% de soldados.', a: 'quem', n: '%' },
  { tipo: 'homens_fixo', grupo: 'Tropas', botao: 'Ganhar ou perder soldados (número)', frase: 'Cada tropa de {a} ganha {n} soldados (use negativo para tirar).', a: 'quem', n: 'soldados' },
  { tipo: 'moral', grupo: 'Tropas', botao: 'Mudar a moral', frase: 'A moral das tropas de {a} muda em {n}.', a: 'quem', n: 'moral' },
  { tipo: 'prestigio', grupo: 'Tropas', botao: 'Mudar o prestígio', frase: 'O prestígio dos Lordes de {a} muda em {n}.', a: 'quem', n: 'prestígio' },
  { tipo: 'faccao_some', grupo: 'Tropas', botao: 'Uma facção NPC some', frase: '{a} sai do mapa por {n} rodada(s) e depois volta com a força de sempre.', a: 'faccao', n: 'rodadas' },
  { tipo: 'territorio_casa', grupo: 'Mapa', botao: 'Um lugar muda de dono', frase: '{a} passa a ser da cidade {b}.', a: 'territorio', b: 'casa' },
  { tipo: 'fortificar', grupo: 'Mapa', botao: 'Mudar as muralhas de um lugar', frase: 'As muralhas de {a} ficam no nível {n} (0 a 3).', a: 'territorio', n: 'nível' },
  { tipo: 'bloquear', grupo: 'Mapa', botao: 'Fechar um lugar', frase: 'Ninguém entra em {a} por {n} rodada(s) (0 = até alguém reabrir).', a: 'territorio', n: 'rodadas' },
  { tipo: 'desbloquear', grupo: 'Mapa', botao: 'Reabrir um lugar', frase: '{a} volta a ser aberto.', a: 'territorio' },
  { tipo: 'recurso', grupo: 'Tesouro', botao: 'Dar ou tirar recursos', frase: 'O tesouro de {a} ganha {n} de {b} (use negativo para tirar).', a: 'tesouro', b: 'recurso', n: 'quantidade' },
  { tipo: 'banco', grupo: 'Tesouro', botao: 'Dar ou tirar dinheiro', frase: 'O banco de {a} ganha {n} cobres (use negativo para tirar).', a: 'tesouro', n: 'cobres' },
  { tipo: 'capital', grupo: 'Tesouro', botao: 'Mudar para quem a cidade paga imposto', frase: 'A cidade {a} passa a mandar os 10% para {b}.', a: 'casa', b: 'capital' },
  { tipo: 'cronica', grupo: 'História', botao: 'Escrever na crônica', frase: 'A crônica conta: {a}', a: 'texto' },
  { tipo: 'proximo_decreto', grupo: 'História', botao: 'Depois, outra votação', frase: 'Logo depois, abre a votação: {a}', a: 'decreto' },
]
const modelo = (t: string) => MODELOS.find(m => m.tipo === t)
const GRUPOS = [...new Set(MODELOS.map(m => m.grupo))]
const QUEM_FIXO: [string, string][] = [['todos', 'todo mundo'], ['jogadores', 'todos os Lordes jogadores'], ['faccoes', 'todas as facções NPC'], ['lado:Rothenien', 'quem segue Rothenien'], ['lado:Khumarin', 'quem segue Khumarin']]

const idDe = (p: string) => (p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) || 'decreto') + '_' + Date.now().toString(36).slice(-4)
const novoDecreto = (pergunta = ''): Decreto => ({ id: idDe(pergunta || 'decreto'), pergunta, descricao: '', opcoes: [{ texto: '', efeitos: [] }, { texto: '', efeitos: [] }] })

function Caixa({ campo, valor, onChange, d, eu }: { campo: Campo; valor: string; onChange: (v: string) => void; d: Dados; eu: string }) {
  const sel = (ops: [string, string][]) => (
    <select className="dec-caixa" value={valor} onChange={e => onChange(e.target.value)}>
      <option value="">escolha…</option>{ops.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
    </select>)
  const par = (l: string[]) => l.map(x => [x, x] as [string, string])
  switch (campo) {
    case 'casa': return sel(par(d.casas))
    case 'lado': return sel([['Rothenien', 'Rothenien (Selvana)'], ['Khumarin', 'Khumarin (Kael)'], ...par(d.casas.filter(c => c !== 'Rothenien' && c !== 'Khumarin'))])
    case 'quem': return sel([...QUEM_FIXO, ...par(d.casas), ...par(d.lados.filter(l => !d.casas.includes(l)))])
    case 'tesouro': case 'faccao': return sel(par(campo === 'faccao' ? d.lados.filter(l => !d.casas.includes(l) && l !== 'Zharkia' && l !== 'Aghaja') : d.lados))
    case 'recurso': return sel([['madeira', 'madeira'], ['ferro', 'metal'], ['algodao', 'tecido'], ['comida', 'comida'], ['reagentes', 'reagentes']])
    case 'territorio': return sel(d.territorios.map(t => [String(t.id), t.nome] as [string, string]))
    case 'capital': return sel([['Zharkia', 'Zharkia'], ['Aghaja', 'Aghaja'], ['nenhuma', 'ninguém (cidade livre)']])
    case 'decreto': return sel(d.decretos.filter(x => x.id !== eu).map(x => [x.id, x.pergunta || '(sem pergunta)'] as [string, string]))
    case 'excecoes': return <input className="dec-caixa" value={valor} onChange={e => onChange(e.target.value)} placeholder="ninguém (ou ex.: Rothenien)" />
    default: return <input className="dec-caixa dec-longa" value={valor} onChange={e => onChange(e.target.value)} placeholder="escreva aqui" />
  }
}

/** Frase do efeito com as caixinhas no meio do texto. */
function Frase({ ef, d, eu, mudar }: { ef: Efeito; d: Dados; eu: string; mudar: (f: (e: Efeito) => void) => void }) {
  const m = modelo(ef.tipo)
  if (!m) return <span>Efeito desconhecido: {ef.tipo}</span>
  return <span className="dec-frase">{m.frase.split(/(\{[abn]\})/).map((p, i) => {
    if (p === '{a}' && m.a) return <Caixa key={i} campo={m.a} valor={ef.a} d={d} eu={eu} onChange={v => mudar(e => { e.a = v })} />
    if (p === '{b}' && m.b) return <Caixa key={i} campo={m.b} valor={ef.b} d={d} eu={eu} onChange={v => mudar(e => { e.b = v })} />
    if (p === '{n}') return <input key={i} type="number" className="dec-caixa dec-num" value={ef.n} onChange={e => { const v = parseInt(e.target.value) || 0; mudar(x => { x.n = v }) }} />
    return <span key={i}>{p}</span>
  })}</span>
}

export default function DecretosStaffPage({ embutido }: { embutido?: boolean } = {}) {
  useTitulo(embutido ? 'Guerra dos Dois Tronos' : 'Decretos da guerra')
  const [d, setD] = useState<Dados>()
  const [lista, setLista] = useState<Decreto[]>([])
  const [sel, setSel] = useState(0)
  const [msg, setMsg] = useState<string>()
  const [escolhendo, setEscolhendo] = useState<number>()   // opção que está escolhendo um efeito novo
  const [sujo, setSujo] = useState(false)

  const aplicar = (r: Dados) => { setD(r); setLista(r.decretos); setSujo(false) }
  useEffect(() => { api.get('/api/staff/decretos').then(r => aplicar(r.data)).catch(e => setMsg(e.response?.data?.error || 'Sem acesso: entre com uma conta da staff.')) }, [])

  if (!d) return <div className={embutido ? '' : 'pagina'}>{!embutido && <CabecalhoPagina sobre="Staff" titulo="Decretos da guerra" />}{msg ? <p>{msg}</p> : <Carregando />}</div>
  const dd: Dados = { ...d, decretos: lista }
  const dec = lista[sel]
  const mudar = (f: (x: Decreto) => void) => { setSujo(true); setLista(l => l.map((x, i) => { if (i !== sel) return x; const c: Decreto = JSON.parse(JSON.stringify(x)); f(c); return c })) }
  const pergunta = (id: string) => lista.find(x => x.id === id)?.pergunta

  const salvar = (depois?: () => Promise<any>) => {
    setMsg(undefined)
    return api.post('/api/staff/decretos', { decretos: lista })
      .then(r => depois ? depois() : r)
      .then(r => { aplicar(r.data); setMsg(depois ? 'Votação aberta! O resultado sai na próxima rodada da guerra.' : 'Pronto, salvo.') })
      .catch(e => setMsg(e.response?.data?.error || 'Não deu para salvar.'))
  }
  const abrir = () => {
    if (!dec || !confirm(`Abrir a votação agora?\n\n"${dec.pergunta}"\n\nSe já houver outra votação aberta, ela é contada agora.`)) return
    salvar(() => api.post('/api/staff/decretos/abrir', { id: dec.id }))
  }
  const criarSeguinte = (oi: number) => {
    const novo = novoDecreto('')
    setSujo(true)
    setLista(l => [...l.map((x, i) => { if (i !== sel) return x; const c: Decreto = JSON.parse(JSON.stringify(x)); c.opcoes[oi].efeitos.push({ tipo: 'proximo_decreto', a: novo.id, b: '', n: 0 }); return c }), novo])
    setSel(lista.length)
    setMsg('Decreto seguinte criado e ligado. Escreva a pergunta dele.')
  }
  const vemDe = dec ? lista.flatMap(x => x.opcoes.map((o, oi) => ({ x, o, oi }))).filter(({ o }) => o.efeitos.some(e => e.tipo === 'proximo_decreto' && e.a === dec.id)) : []

  return (
    <div className={embutido ? 'dec' : 'pagina dec'}>
      {!embutido && <CabecalhoPagina sobre="Guerra dos Dois Tronos · Staff" titulo="Decretos da guerra" />}
      {!embutido && <p><a href="/guerra">← voltar ao mapa da guerra</a></p>}
      <ol className="dec-passos">
        <li><b>Escreva a pergunta</b> que os Lordes vão votar.</li>
        <li><b>Escreva cada resposta</b> e, embaixo dela, o que acontece na guerra se ela ganhar.</li>
        <li><b>Salve.</b> Quando quiser começar, clique em <b>Abrir votação</b>. Na próxima rodada da guerra os votos são contados e tudo acontece sozinho.</li>
      </ol>
      <p className="dec-agora">
        Votação agora: <b>{d.aberto ? (pergunta(d.ativo) ?? 'um decreto antigo') : 'nenhuma'}</b> · Trono: <b>{d.trono || 'vago'}</b>
        {d.relacoes.length > 0 && <> · {d.relacoes.map(r => r.par.replace('|', ' e ') + (r.v > 0 ? ' são aliados' : ' são inimigos')).join('; ')}</>}
        {d.bloqueios.length > 0 && <> · Fechados: {d.bloqueios.map(b => d.territorios.find(t => t.id === b.territorio)?.nome ?? b.territorio).join(', ')}</>}
      </p>

      <div className="dec-corpo">
        <aside className="dec-lista">
          <h4>Decretos</h4>
          {lista.map((x, i) => (
            <button key={x.id} className={i === sel ? 'on' : ''} onClick={() => { setSel(i); setEscolhendo(undefined) }}>
              {x.pergunta || '(sem pergunta)'}{d.ativo === x.id && d.aberto ? <em> · em votação</em> : null}
            </button>))}
          <button className="dec-novo" onClick={() => { setLista(l => [...l, novoDecreto()]); setSel(lista.length); setSujo(true) }}>+ Novo decreto</button>
        </aside>

        {dec && <section className="dec-editor">
          {vemDe.length > 0 && <p className="dec-vem">Esta votação abre sozinha quando, em “{vemDe[0].x.pergunta}”, ganhar “{vemDe[0].o.texto || 'resposta ' + (vemDe[0].oi + 1)}”.</p>}
          <label className="dec-pergunta">Pergunta<input value={dec.pergunta} placeholder="Ex.: Quem deve suceder ao trono de Zharkia?" onChange={e => mudar(x => { x.pergunta = e.target.value })} /></label>
          <div className="dec-tipo">
            <span>Tipo do decreto:</span>
            <button className={!dec.grande ? 'on prata' : 'prata'} onClick={() => mudar(x => { x.grande = false })}><img src="/guerra/decreto_prata.png" alt="" />Secundário (prata)</button>
            <button className={dec.grande ? 'on ouro' : 'ouro'} onClick={() => mudar(x => { x.grande = true })}><img src="/guerra/decreto_ouro.png" alt="" />Grande impacto (dourado)</button>
          </div>
          <label>Texto para quem vota (opcional)<input value={dec.contexto ?? ''} onChange={e => mudar(x => { x.contexto = e.target.value })} /></label>
          <label>Anotação só para a staff (opcional)<input value={dec.descricao} onChange={e => mudar(x => { x.descricao = e.target.value })} /></label>

          {dec.opcoes.map((o, oi) => (
            <div key={oi} className="dec-opcao">
              <div className="dec-se">Se ganhar a resposta {oi + 1}:</div>
              <input className="dec-resposta" value={o.texto} placeholder="Escreva a resposta que aparece na votação" onChange={e => mudar(x => { x.opcoes[oi].texto = e.target.value })} />
              <div className="dec-entao">então acontece:</div>
              {o.efeitos.length === 0 && <p className="dec-vazio">Nada muda na guerra. Adicione o que acontece abaixo.</p>}
              <ul className="dec-efeitos">
                {o.efeitos.map((ef, ei) => (
                  <li key={ei}>
                    <span className="dec-num-ef">{ei + 1}.</span>
                    <Frase ef={ef} d={dd} eu={dec.id} mudar={f => mudar(x => f(x.opcoes[oi].efeitos[ei]))} />
                    {ef.tipo === 'proximo_decreto' && ef.a && <button className="dec-link" onClick={() => setSel(lista.findIndex(x => x.id === ef.a))}>abrir esse decreto →</button>}
                    <button className="dec-x" title="Tirar" onClick={() => mudar(x => { x.opcoes[oi].efeitos.splice(ei, 1) })}>✕</button>
                  </li>))}
              </ul>
              {escolhendo === oi
                ? <div className="dec-menu">
                    {GRUPOS.map(g => <div key={g}><b>{g}</b>{MODELOS.filter(m => m.grupo === g).map(m => (
                      <button key={m.tipo} onClick={() => { mudar(x => { x.opcoes[oi].efeitos.push({ tipo: m.tipo, a: '', b: '', n: 0 }) }); setEscolhendo(undefined) }}>{m.botao}</button>))}</div>)}
                    <div><b>Ligar votações</b><button onClick={() => { criarSeguinte(oi); setEscolhendo(undefined) }}>Criar uma votação nova que abre depois desta</button></div>
                    <button className="dec-cancelar" onClick={() => setEscolhendo(undefined)}>cancelar</button>
                  </div>
                : <button className="dec-mais" onClick={() => setEscolhendo(oi)}>+ O que mais acontece?</button>}
              {dec.opcoes.length > 2 && <button className="dec-tirar" onClick={() => mudar(x => { x.opcoes.splice(oi, 1) })}>Tirar esta resposta</button>}
            </div>))}
          <button className="dec-mais" onClick={() => mudar(x => { x.opcoes.push({ texto: '', efeitos: [] }) })}>+ Mais uma resposta</button>

          <div className="dec-acoes">
            <button className="botao" onClick={() => salvar()}>{sujo ? 'Salvar mudanças' : 'Salvo'}</button>
            <button className="botao" onClick={abrir}>Salvar e abrir votação</button>
            <button className="botao secundario" onClick={() => { if (confirm('Apagar este decreto? Ele só some de vez quando você salvar.')) { setLista(l => l.filter((_, i) => i !== sel)); setSel(0); setSujo(true) } }}>Apagar decreto</button>
          </div>
          {msg && <p className="dec-msg">{msg}</p>}
        </section>}
      </div>
    </div>
  )
}
