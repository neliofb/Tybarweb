import { useState } from 'react'
import {
  buscarJogadores, getMeusReports, enviarReport, retirarReport, msgErro,
  PersonagemBusca, MeuReport, TipoReport, GATILHO_EXPULSAO,
} from '../api/site'
import { Busca, CabecalhoPagina, Carregando, Erro, Modal, useDados, useTitulo, dataBR } from '../components/ui'

const TIPO_NOME: Record<TipoReport, string> = { advertencia: 'Advertência', expulsao: 'Pedido de expulsão' }
const MAX_MOTIVO = 1500

export default function DenunciarPage() {
  useTitulo('Denunciar jogador')
  const meus = useDados(getMeusReports)

  const [busca, setBusca] = useState('')
  const [resultados, setResultados] = useState<PersonagemBusca[] | null>(null)
  const [buscando, setBuscando] = useState(false)
  const [erroBusca, setErroBusca] = useState('')

  const [alvo, setAlvo] = useState<PersonagemBusca | null>(null)
  const [tipo, setTipo] = useState<TipoReport>('advertencia')
  const [motivo, setMotivo] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [retirar, setRetirar] = useState<MeuReport | null>(null)

  async function procurar(e?: React.FormEvent) {
    e?.preventDefault()
    if (busca.trim().length < 2) { setErroBusca('Escreva ao menos 2 letras do nome.'); return }
    setBuscando(true); setErroBusca(''); setResultados(null)
    try { setResultados((await buscarJogadores(busca.trim())).data) }
    catch (e2) { setErroBusca(msgErro(e2)) } finally { setBuscando(false) }
  }

  function abrir(p: PersonagemBusca) {
    // se já denunciei esse personagem, abre no modo edição
    const atual = (meus.dados ?? []).find(r => r.alvoNome === p.nome)
    setAlvo(p); setTipo(atual?.tipo ?? 'advertencia'); setMotivo(atual?.motivo ?? ''); setMsg(null)
  }
  function editar(r: MeuReport) {
    setAlvo({ nome: r.alvoNome, serial: 0 }); setTipo(r.tipo); setMotivo(r.motivo); setMsg(null)
  }

  async function enviar() {
    if (!alvo || !motivo.trim()) return
    setSalvando(true); setMsg(null)
    try {
      const r = await enviarReport(alvo.serial, tipo, motivo.trim())
      setAlvo(null); setMotivo('')
      setMsg({ ok: true, t: r.data.editado ? `Denúncia de ${r.data.alvoNome} atualizada.` : `Denúncia de ${r.data.alvoNome} registrada. A staff vai avaliar.` })
      meus.carregar()
    } catch (e) { setMsg({ ok: false, t: msgErro(e) }) } finally { setSalvando(false) }
  }
  async function fazerRetirar(r: MeuReport) {
    setMsg(null)
    try { await retirarReport(r.id); setMsg({ ok: true, t: 'Denúncia retirada.' }); meus.carregar() }
    catch (e) { setMsg({ ok: false, t: msgErro(e) }) }
  }

  // o modal de edição por nome (serial 0) precisa do serial real: busca novamente ao escolher da lista
  const editandoSemSerial = !!alvo && alvo.serial === 0

  return (
    <div className="pagina pagina-larga">
      <CabecalhoPagina sobre="Comunidade" titulo="Denunciar jogador">
        Encontrou alguém quebrando as regras ou sendo tóxico? Avise a staff. Você escolhe pelo nome do personagem.
      </CabecalhoPagina>

      <div className="aviso" role="note" style={{ marginBottom: 18 }}>
        <b>Leia antes.</b> A denúncia precisa de um motivo plausível: <b>quebra de regra</b> ou <b>toxicidade</b>.
        Denúncia falsa ou feita para perseguir alguém é abuso e também é punível. Quando {GATILHO_EXPULSAO} contas
        <b> diferentes</b> pedem a expulsão do mesmo jogador, ele vira destaque para a staff decidir — ninguém é banido
        automaticamente.
      </div>

      {msg && <div className={'aviso ' + (msg.ok ? 'aviso-ok' : 'aviso-erro')} role="status" style={{ marginBottom: 14 }}>{msg.t}</div>}

      <section style={{ marginBottom: 28 }}>
        <h2 style={{ marginTop: 0 }}>Procurar jogador</h2>
        <form className="linha" onSubmit={procurar} style={{ marginBottom: 14 }}>
          <Busca valor={busca} mudar={setBusca} rotulo="Nome do personagem" placeholder="Nome do personagem" />
          <button className="btn">Buscar</button>
        </form>
        {buscando && <Carregando texto="Procurando pelos arquivos…" />}
        {erroBusca && <Erro erro={erroBusca} />}
        {resultados && (
          resultados.length ? (
            <div className="tabela-envolve">
              <table className="tabela">
                <thead><tr><th>Personagem</th><th></th></tr></thead>
                <tbody>
                  {resultados.map(p => (
                    <tr key={p.serial}>
                      <td><b style={{ color: 'var(--pergaminho)' }}>{p.nome}</b></td>
                      <td style={{ textAlign: 'right' }}><button className="btn btn-p" onClick={() => abrir(p)}>Denunciar</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="vazio">Nenhum personagem com esse nome. Confira a grafia.</div>
        )}
      </section>

      <section>
        <h2>Minhas denúncias</h2>
        {meus.carregando && <Carregando />}
        {meus.erro && <Erro erro={meus.erro} tentar={meus.carregar} />}
        {meus.dados && (meus.dados.length ? (
          <div className="tabela-envolve">
            <table className="tabela">
              <thead><tr><th>Jogador</th><th>Tipo</th><th>Motivo</th><th>Enviada</th><th>Ações</th></tr></thead>
              <tbody>
                {meus.dados.map(r => (
                  <tr key={r.id}>
                    <td><b style={{ color: 'var(--pergaminho)' }}>{r.alvoNome}</b></td>
                    <td><span className={'selo ' + (r.tipo === 'expulsao' ? 'selo-mal' : 'selo-pendente')}>{TIPO_NOME[r.tipo]}</span></td>
                    <td className="discreto" style={{ maxWidth: 360, whiteSpace: 'pre-wrap' }}>{r.motivo}</td>
                    <td>{dataBR(r.atualizado ?? r.criado)}</td>
                    <td>
                      <div className="linha" style={{ gap: 6 }}>
                        <button className="btn btn-2 btn-p" onClick={() => editar(r)}>Editar</button>
                        <button className="btn btn-perigo btn-p" onClick={() => setRetirar(r)}>Retirar</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="vazio">Você ainda não fez nenhuma denúncia.</div>)}
      </section>

      <Modal titulo={`Denunciar ${alvo?.nome ?? ''}`} aberto={!!alvo} fechar={() => setAlvo(null)} acoes={<>
        <button className="btn btn-2" onClick={() => setAlvo(null)}>Cancelar</button>
        <button className="btn btn-perigo" disabled={salvando || !motivo.trim() || editandoSemSerial} onClick={enviar}>
          {salvando ? 'Enviando…' : 'Enviar denúncia'}
        </button>
      </>}>
        {editandoSemSerial ? (
          <p className="ajuda" role="alert">Para reenviar, procure o personagem <b>{alvo?.nome}</b> na busca acima e clique em “Denunciar”. O texto fica guardado.</p>
        ) : (
          <>
            <div className="campo">
              <span>O que aconteceu?</span>
              <div className="chips" role="group" aria-label="Tipo de denúncia" style={{ marginTop: 4 }}>
                {(['advertencia', 'expulsao'] as TipoReport[]).map(t => (
                  <button key={t} type="button" className="chip" aria-pressed={tipo === t} onClick={() => setTipo(t)}>{TIPO_NOME[t]}</button>
                ))}
              </div>
            </div>
            <label className="campo"><span>Motivo (obrigatório)</span>
              <textarea className="entrada" value={motivo} maxLength={MAX_MOTIVO} rows={5}
                placeholder="Descreva a quebra de regra ou a toxicidade. Seja específico: o quê, quando e onde."
                onChange={e => setMotivo(e.target.value)} />
            </label>
            <p className="ajuda">
              {tipo === 'expulsao'
                ? `Pedido de expulsão: ${GATILHO_EXPULSAO} pedidos de contas diferentes colocam o jogador em destaque para a staff.`
                : 'Advertência: um aviso à staff sobre a conduta do jogador.'}
              {' '}Só a staff vê quem denunciou. Denúncia falsa é punível.
            </p>
          </>
        )}
      </Modal>

      <Modal titulo={`Retirar a denúncia de ${retirar?.alvoNome ?? ''}?`} aberto={!!retirar} fechar={() => setRetirar(null)} acoes={<>
        <button className="btn btn-2" onClick={() => setRetirar(null)}>Cancelar</button>
        <button className="btn btn-perigo" onClick={() => { const r = retirar!; setRetirar(null); fazerRetirar(r) }}>Retirar</button>
      </>}>
        <p>A denúncia some da conta da staff. Você pode denunciar de novo depois, se precisar.</p>
      </Modal>
    </div>
  )
}
