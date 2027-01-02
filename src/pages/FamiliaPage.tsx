import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useTitulo } from '../components/ui'
import './guerra.css'
import './familia.css'

// Gestão da família na Guerra dos Dois Tronos: /api/guerra/gestao (GuerraSite.cs). O servidor confere o cargo em cada ação.

type Barraca = { chave: string; nome: string; efeito: string; cobre: number; material: number[]; tem: boolean }
type Pessoa = { id: number; nome: string; cargo: string; nomeCargo: string; online: boolean }
export type Familia = {
  senhor: number; familia: string; casa: string; nomeSenhor: string; senhora: boolean; personagem: string; cargo: string; nomeCargo: string
  lugar: string; uniao: string; barao?: string; aliadas?: string; encontro: boolean; homens: number; feridos: number; moral: number; equipamento: number
  soldo: number; falta?: number; valorMaterial?: number; suprimento: number; tesouro: number; ordens: string[]
  pode: { cargos: boolean; recrutar: boolean; construir: boolean; ordenar: boolean }
  recruta250: number; recruta1000: number; material: number[]; barracas: Barraca[]; gente: Pessoa[]; maxGente: number
  estoque: { nome: string; n: number }[]; muralha: { nivel: number; max: number; cidadela: boolean; madeira: number; ferro: number }
  posicao: number; pontos: { total: number; prestigio: number; guerra: number; dominio: number; acampamento: number; tropa: number; servicoNoCiclo: number; tetoDoServico: number }
}
const CARGOS = [
  { id: 'Mao', nome: 'Mão', faz: 'comanda tudo na ausência do Senhor' },
  { id: 'Espada', nome: 'Espada', faz: 'dá as ordens de guerra' },
  { id: 'Braco', nome: 'Braço', faz: 'ergue barracas' },
  { id: 'Aliado', nome: 'Aliado', faz: 'entrega, paga e trabalha no acampamento' },
]
const MATERIAIS = ['madeira', 'metal', 'tecido']
const n = (v: number) => v.toLocaleString('pt-BR')
/** Cobre em ouro, prata e cobre, como no jogo (100 de cobre = 1 de ouro, 10 = 1 de prata). */
const moeda = (c: number) => {
  const partes = [[Math.floor(c / 100), 'ouro'], [Math.floor((c % 100) / 10), 'prata'], [c % 10, 'cobre']].filter(p => p[0])
  return partes.length ? partes.map(p => `${n(p[0] as number)} ${p[1]}`).join(', ') : '0 cobre'
}

export default function FamiliaPage() {
  useTitulo('Sua família na guerra')
  const [fams, setFams] = useState<Familia[]>()
  const [qual, setQual] = useState(0)
  const [erro, setErro] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; texto: string }>()
  const [ocupado, setOcupado] = useState(false)
  const [certeza, setCerteza] = useState<string>()
  const [valor, setValor] = useState('')

  const carregar = useCallback(() => { api.get('/api/guerra/gestao').then(r => { setFams(r.data?.familias ?? []); setErro(false) }).catch(() => setErro(true)) }, [])
  useEffect(carregar, [carregar])

  const agir = (corpo: Record<string, unknown>, sucesso: string) => {
    if (ocupado) return
    setOcupado(true); setMsg(undefined); setCerteza(undefined)
    api.post('/api/guerra/gestao', corpo)
      .then(r => { setFams(r.data?.familias ?? []); setMsg({ ok: true, texto: sucesso }) })
      .catch(e => setMsg({ ok: false, texto: e.response?.data?.erro || e.response?.data?.error || 'O mensageiro não chegou ao acampamento.' }))
      .finally(() => setOcupado(false))
  }
  /** Gasta dinheiro ou tira alguém: o primeiro clique pergunta, o segundo faz. */
  const Confirma = ({ id, texto, pergunta, fazer, desligado }: { id: string; texto: string; pergunta: string; fazer: () => void; desligado?: boolean }) => (
    <button className={'fam-b' + (certeza === id ? ' certeza' : '')} disabled={ocupado || desligado} onClick={() => certeza === id ? fazer() : setCerteza(id)}>{certeza === id ? pergunta : texto}</button>
  )

  const f = fams?.[Math.min(qual, fams.length - 1)]
  if (erro) return <div className="gr fam"><p className="gr-aviso">Os mensageiros não voltaram do front. Tente de novo em instantes.</p></div>
  if (!fams) return <div className="gr fam"><p>Chamando o intendente…</p></div>
  if (!f) return <div className="gr fam">
    <h1>Sua família na guerra</h1>
    <p>Nenhum personagem seu serve a um estandarte. No jogo, fale com um Intendente da Guerra: nobres erguem a própria família e os demais juram lealdade a uma.</p>
    <Link className="fam-volta" to="/guerra">Ver o tabuleiro</Link>
  </div>

  const falta = f.falta ?? Math.max(0, f.soldo - f.suprimento - f.tesouro)
  const pts: [string, number, string][] = [
    ['Prestígio', f.pontos.prestigio, 'o nome da família: entregas, ordens e vitórias'],
    ['Guerra', f.pontos.guerra, 'batalhas, cidadelas tomadas e defesas'],
    ['Domínio', f.pontos.dominio, 'territórios da família'],
    ['Acampamento', f.pontos.acampamento, `barracas, pedidos, feridos, cultos e doações (serviço neste ciclo: ${f.pontos.servicoNoCiclo} de ${f.pontos.tetoDoServico})`],
    ['Tropa', f.pontos.tropa, 'tamanho da hoste, por faixa'],
  ]
  return (
    <div className="gr fam">
      <header className="fam-topo">
        <div>
          <span className="gr-sobre">Casa {f.casa} · {f.senhora ? 'Senhora' : 'Senhor'} {f.nomeSenhor}</span>
          <h1>Família {f.familia}</h1>
          <p>{f.personagem}, {f.nomeCargo}</p>
        </div>
        <div className="fam-pos"><b>{f.posicao}º</b><small>no ranking, {n(f.pontos.total)} pontos</small></div>
      </header>
      {fams.length > 1 && <nav className="fam-troca">{fams.map((x, i) => <button key={x.senhor} className={x === f ? 'on' : ''} onClick={() => { setQual(i); setMsg(undefined); setCerteza(undefined) }}>{x.familia}</button>)}</nav>}
      {msg && <p role="status" className={'fam-msg' + (msg.ok ? '' : ' ruim')}>{msg.texto}</p>}
      {f.encontro && <p className="fam-msg ruim">Outra hoste está no mesmo território. {f.senhora ? 'A Senhora' : 'O Senhor'} precisa decidir no jogo: unir forças ou disputar.</p>}
      {f.barao && <p className="fam-msg">Aliança: {f.barao}. Famílias aliadas: {f.aliadas}.</p>}

      <div className="fam-duas">
        <section>
          <h2>A hoste</h2>
          <dl className="fam-dados">
            <dt>Onde está</dt><dd>{f.lugar}</dd>
            <dt>Tropa</dt><dd>{n(f.homens)} homens{f.feridos > 0 ? `, ${n(f.feridos)} nos leitos` : ''}</dd>
            <dt>Moral</dt><dd>{f.moral} de 100</dd>
            <dt>Armas</dt><dd>{n(f.equipamento)}</dd>
            <dt>Moedas no cofre</dt><dd>{moeda(f.tesouro)}</dd>
            <dt>Mantimentos</dt><dd>{n(f.suprimento)}</dd>
            <dt>Taxa de suprimentos</dt><dd>{f.soldo ? moeda(f.soldo) : 'de graça, perto da cidade'}</dd>
          </dl>
          {f.soldo > 0 && <p className={falta ? 'fam-falta' : 'fam-paga'}>{falta ? `Faltam ${moeda(falta)}. Sem isso, um quinto da tropa deserta.` : 'A tropa está sustentada.'}</p>}
          <small>A taxa sustenta os soldados longe da cidade, a cada ciclo. Paga-se em moedas, em suprimentos ou um pouco de cada. O que sobra fica guardado.</small>
          <div className="fam-linha">
            <label>Cobre <input type="number" inputMode="numeric" min={1} value={valor} onChange={e => { setValor(e.target.value); setCerteza(undefined) }} /></label>
            <Confirma id="soldo" texto="Guardar no cofre" pergunta="Confirmar?" desligado={!(+valor > 0)} fazer={() => agir({ senhor: f.senhor, acao: 'soldo', valor: Math.floor(+valor) }, `${moeda(Math.floor(+valor))} guardados no cofre da família.`)} />
          </div>
          {f.pode.recrutar && <div className="fam-linha">
            <Confirma id="r250" texto={`Recrutar 250 (${moeda(f.recruta250)})`} pergunta="Recrutar? Sai das moedas do cofre; o que faltar, do seu banco." fazer={() => agir({ senhor: f.senhor, acao: 'recrutar', valor: 250 }, 'Mais 250 homens na hoste.')} />
            <Confirma id="r1000" texto={`Recrutar 1.000 (${moeda(f.recruta1000)})`} pergunta="Recrutar? Sai das moedas do cofre; o que faltar, do seu banco." fazer={() => agir({ senhor: f.senhor, acao: 'recrutar', valor: 1000 }, 'Mais 1.000 homens na hoste.')} />
          </div>}
          <small>O dinheiro sai da mochila ou do banco de {f.personagem}.</small>
        </section>

        <section>
          <h2>Pontos no ranking</h2>
          <ul className="fam-pts">{pts.map(([nome, v, de]) => <li key={nome}><b>{nome}</b><em>{n(v)}</em><small>{de}</small></li>)}</ul>
          {f.pode.ordenar && <>
            <h2>Ordens</h2>
            {f.uniao ? <p>A hoste marcha com a Família {f.uniao}, que dá as ordens.</p> : <p>1ª: {f.ordens[0]}<br />2ª: {f.ordens[1]}</p>}
            <Link className="fam-volta" to="/guerra">Dar ordens no tabuleiro</Link>
          </>}
        </section>
      </div>

      <section>
        <h2>Comitiva <small>{f.gente.length} de {f.maxGente}</small></h2>
        <p className="fam-ajuda">{CARGOS.map(c => <span key={c.id}><b>{c.nome}</b> {c.faz}</span>)}</p>
        {f.gente.length === 0 && <p>Ninguém jurou lealdade ainda.</p>}
        <ul className="fam-gente">{f.gente.map(p => <li key={p.id}>
          <span><i className={p.online ? 'on' : ''} title={p.online ? 'no jogo agora' : 'fora do jogo'} />{p.nome}</span>
          {f.pode.cargos ? <>
            <select aria-label={'Cargo de ' + p.nome} value={p.cargo} disabled={ocupado} onChange={e => { const c = CARGOS.find(x => x.id === e.target.value)!; agir({ senhor: f.senhor, acao: 'cargo', membro: p.id, chave: c.id }, `${p.nome}: ${c.nome}.`) }}>
              {CARGOS.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
            <Confirma id={'d' + p.id} texto="Dispensar" pergunta="Dispensar mesmo?" fazer={() => agir({ senhor: f.senhor, acao: 'dispensar', membro: p.id }, `${p.nome} não serve mais à família.`)} />
          </> : <em>{p.nomeCargo}</em>}
        </li>)}</ul>
      </section>

      <section>
        <h2>Barracas</h2>
        <p>Material juntado: {f.material.map((m, i) => `${n(m)} de ${MATERIAIS[i]}`).join(', ')}. Tábuas, lingotes e panos contam pelo valor de cada um; o intendente mostra a tabela no jogo. O dinheiro sai do cofre da família e o que faltar, de quem manda erguer.</p>
        <div className="fam-barracas">{f.barracas.map(b => {
          const semMaterial = b.material.some((m, i) => f.material[i] < m)
          return <article key={b.chave} className={b.tem ? 'tem' : ''}>
            <img src={`/guerra/barracas/${b.chave}.webp`} alt={b.nome} loading="lazy" />
            <h3>{b.nome}</h3>
            <p>{b.efeito}</p>
            {b.tem ? <em>Erguida</em> : <>
              <small>{moeda(b.cobre)}{b.material.map((m, i) => m ? <span key={i} className={f.material[i] < m ? 'falta' : ''}>{`, ${m} de ${MATERIAIS[i]}`}</span> : null)}</small>
              {f.pode.construir && <Confirma id={'b' + b.chave} texto={semMaterial ? 'Falta material' : 'Erguer'} pergunta={`Pagar ${moeda(b.cobre)}?`} desligado={semMaterial} fazer={() => agir({ senhor: f.senhor, acao: 'barraca', chave: b.chave }, `${b.nome}: os homens já estão erguendo.`)} />}
            </>}
          </article>
        })}</div>
      </section>

      <section>
        <h2>Cofre da família</h2>
        <p>Tudo o que a família entrega fica aqui e tudo o que ela usa sai daqui. Nada se perde quando a rodada vira.</p>
        <ul className="fam-estoque">{f.estoque.map(e => <li key={e.nome}><b>{n(e.n)}</b>{e.nome}</li>)}</ul>
        <p>Mantimentos pagam a taxa de suprimentos. Madeira, metal e tecido erguem barracas e, se faltar, também pagam a taxa. Reagentes com tecido tratam os feridos. Madeira e metal reforçam a muralha.</p>
        {f.muralha.cidadela && <p>Fortificação de {f.lugar}: {f.muralha.nivel} de {f.muralha.max}.{' '}
          {f.pode.recrutar && f.muralha.nivel < f.muralha.max && <Confirma id="muralha" texto={`Reforçar (${f.muralha.madeira} de madeira e ${f.muralha.ferro} de metal)`} pergunta="Usar os recursos do cofre?" fazer={() => agir({ senhor: f.senhor, acao: 'muralha' }, 'A muralha está mais forte.')} />}</p>}
      </section>
    </div>
  )
}
