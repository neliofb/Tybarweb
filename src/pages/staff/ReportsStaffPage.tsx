import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getReportsStaff, mudarEstadoReport, msgErro, AlvoReport, ReportStaff, EstadoReport, TipoReport } from '../../api/site'
import { useSessao } from '../../auth'
import { CabecalhoPagina, Carregando, Erro, useDados, useTitulo, dataBR } from '../../components/ui'

const TIPO_NOME: Record<TipoReport, string> = { advertencia: 'Advertência', expulsao: 'Expulsão' }
const ESTADO_SELO: Record<EstadoReport, string> = { ativo: 'selo-pendente', resolvido: 'selo-ok', arquivado: 'selo-neutro' }

export default function ReportsStaffPage() {
  useTitulo('Reports da comunidade')
  const s = useSessao()
  const d = useDados(getReportsStaff)
  const [filtro, setFiltro] = useState<'destaque' | 'todos'>('destaque')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [ocupado, setOcupado] = useState('')

  const gatilho = d.dados?.gatilho ?? 5
  const alvos = d.dados?.alvos ?? []
  const lista = filtro === 'destaque' ? alvos.filter(a => a.candidato) : alvos
  const candidatos = alvos.filter(a => a.candidato).length

  async function mudar(r: ReportStaff, estado: EstadoReport) {
    setOcupado(r.id); setMsg(null)
    try { await mudarEstadoReport(r.id, estado); setMsg({ ok: true, t: 'Denúncia marcada como ' + estado + '.' }); d.carregar() }
    catch (e) { setMsg({ ok: false, t: msgErro(e) }) } finally { setOcupado('') }
  }

  return (
    <div className="pagina pagina-larga">
      <CabecalhoPagina sobre="Staff" titulo="Reports da comunidade">
        Jogadores denunciados pela comunidade. Ao reunir <b>{gatilho} pedidos de expulsão de contas diferentes</b>, o
        jogador vira candidato a ban pela comunidade — mas o ban é sempre decisão da staff.
      </CabecalhoPagina>

      <div className="chips" role="group" aria-label="Filtro" style={{ marginBottom: 16 }}>
        <button className="chip" aria-pressed={filtro === 'destaque'} onClick={() => setFiltro('destaque')}>Candidatos a ban ({candidatos})</button>
        <button className="chip" aria-pressed={filtro === 'todos'} onClick={() => setFiltro('todos')}>Todos ({alvos.length})</button>
      </div>

      {msg && <div className={'aviso ' + (msg.ok ? 'aviso-ok' : 'aviso-erro')} role="status" style={{ marginBottom: 14 }}>{msg.t}</div>}
      {d.carregando && <Carregando />}
      {d.erro && <Erro erro={d.erro} tentar={d.carregar} />}
      {d.dados && !lista.length && <div className="vazio">{filtro === 'destaque' ? 'Nenhum jogador bateu o gatilho ainda.' : 'Nenhuma denúncia por aqui.'}</div>}

      <div className="grade" style={{ gap: 16 }}>
        {lista.map(a => <CartaoAlvo key={a.alvoConta} a={a} gatilho={gatilho} admin={s.admin} ocupado={ocupado} mudar={mudar} />)}
      </div>
    </div>
  )
}

function CartaoAlvo({ a, gatilho, admin, ocupado, mudar }: {
  a: AlvoReport; gatilho: number; admin: boolean; ocupado: string
  mudar: (r: ReportStaff, estado: EstadoReport) => void
}) {
  return (
    <div className={'painel' + (a.candidato ? ' painel-destaque' : '')} style={a.candidato ? { borderColor: 'var(--rubi, #b4452f)' } : undefined}>
      <div className="linha" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h3 style={{ margin: '0 0 2px' }}>
            {a.alvoNome || a.alvoConta}
            {a.banido && <span className="selo selo-mal" style={{ marginLeft: 8 }}>Banido</span>}
            {a.candidato && <span className="selo selo-mal" style={{ marginLeft: 8 }}>✦ Candidato a ban</span>}
          </h3>
          {/* conta e Discord: só staff */}
          <div className="discreto">Conta: <b>{a.alvoConta}</b>{a.discord && <> · Discord: {a.discord.nome} ({a.discord.id})</>}</div>
          {!!a.personagens.length && <div className="discreto">Personagens: {a.personagens.join(', ')}</div>}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div><b style={{ color: a.candidato ? 'var(--rubi, #b4452f)' : 'inherit', fontSize: 20 }}>{a.expulsoes}</b> <span className="discreto">/ {gatilho} expulsões</span></div>
          <div className="discreto">{a.advertencias} advertência(s)</div>
        </div>
      </div>

      {admin && (
        <div style={{ margin: '10px 0' }}>
          <Link className="btn btn-perigo btn-p" to={'/staff/jogadores?busca=' + encodeURIComponent(a.alvoConta)}>Ir para banimento</Link>
        </div>
      )}

      <div className="tabela-envolve" style={{ marginTop: 10 }}>
        <table className="tabela">
          <thead><tr><th>Tipo</th><th>Denunciante</th><th>Motivo</th><th>Quando</th><th>Situação</th><th>Ações</th></tr></thead>
          <tbody>
            {a.reports.map(r => (
              <tr key={r.id} style={r.estado !== 'ativo' ? { opacity: 0.6 } : undefined}>
                <td><span className={'selo ' + (r.tipo === 'expulsao' ? 'selo-mal' : 'selo-pendente')}>{TIPO_NOME[r.tipo]}</span></td>
                <td><b>{r.denuncianteConta}</b>{r.denuncianteNome && <div className="discreto">{r.denuncianteNome}</div>}</td>
                <td className="discreto" style={{ maxWidth: 320, whiteSpace: 'pre-wrap' }}>{r.motivo}</td>
                <td>{dataBR(r.atualizado ?? r.criado)}</td>
                <td><span className={'selo ' + ESTADO_SELO[r.estado]}>{r.estado}</span>{r.decididoPor && <div className="discreto">por {r.decididoPor}</div>}</td>
                <td>
                  <div className="linha" style={{ gap: 6 }}>
                    {r.estado !== 'resolvido' && <button className="btn btn-2 btn-p" disabled={ocupado === r.id} onClick={() => mudar(r, 'resolvido')}>Resolver</button>}
                    {r.estado !== 'arquivado' && <button className="btn btn-2 btn-p" disabled={ocupado === r.id} onClick={() => mudar(r, 'arquivado')}>Arquivar</button>}
                    {r.estado !== 'ativo' && <button className="btn btn-2 btn-p" disabled={ocupado === r.id} onClick={() => mudar(r, 'ativo')}>Reabrir</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
