import { useEffect, useRef, useState } from 'react'
import { CabecalhoPagina, useTitulo } from '../../components/ui'

import { api } from '../../api/client'
type Consulta = { quando: string; quem: string; pergunta: string; resposta: string }
const carregar = () => api.get<Consulta[]>('/api/staff/oraculo', { params: { limite: 100 } })

export default function OraculoPage() {
  useTitulo('Oráculo')
  const [pergunta, setPergunta] = useState('')
  const [hist, setHist] = useState<Consulta[]>([])
  const [erro, setErro] = useState('')
  useEffect(() => { carregar().then(r => setHist(r.data)).catch(() => setErro('Não foi possível carregar o log.')) }, [])
  const [girando, setGirando] = useState(false)
  const [res, setRes] = useState<boolean | null>(null)
  const t = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(t.current), [])

  function consultar() {
    if (girando) return
    setGirando(true); setRes(null); setErro('')
    const espera = new Promise(r => { t.current = window.setTimeout(r, 1000) })
    Promise.all([api.post<Consulta>('/api/staff/oraculo', { pergunta: pergunta.trim() }), espera])
      .then(([r]) => { setRes(r.data.resposta === 'SIM'); setHist(h => [r.data, ...h].slice(0, 100)) })
      .catch(() => setErro('Falha ao consultar o Oráculo.'))
      .finally(() => setGirando(false))
  }

  return (
    <div className="pagina">
      <style>{`@keyframes oraculo-gira{from{transform:rotateY(0)}to{transform:rotateY(1080deg)}}`}</style>
      <CabecalhoPagina sobre="Staff" titulo="Oráculo">Decisões de RPG: 50% sim, 50% não. O log é compartilhado com toda a staff.</CabecalhoPagina>
      <div className="painel" style={{ textAlign: 'center' }}>
        {erro && <div className="aviso aviso-erro" role="alert">{erro}</div>}
        <input type="text" value={pergunta} onChange={e => setPergunta(e.target.value)} maxLength={200}
          placeholder="Pergunta (opcional)" style={{ width: '100%', maxWidth: 520, marginBottom: 16 }}
          onKeyDown={e => e.key === 'Enter' && consultar()} />
        <div style={{ height: 150, display: 'flex', alignItems: 'center', justifyContent: 'center', perspective: 600 }}>
          <div style={{
            width: 120, height: 120, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '3px solid #8a6d3b', background: 'radial-gradient(circle,#2a2118,#0e0b08)',
            boxShadow: '0 0 24px rgba(180,140,60,.35)', fontSize: 34, fontWeight: 700, letterSpacing: 2,
            color: res === null ? '#8a6d3b' : res ? '#6fcf6f' : '#d04a4a',
            animation: girando ? 'oraculo-gira 1s ease-in-out' : undefined,
          }}>
            {girando ? 'ᚦ' : res === null ? 'ᛟ' : res ? 'SIM' : 'NÃO'}
          </div>
        </div>
        <button className="botao" onClick={consultar} disabled={girando}
          style={{ fontSize: 22, padding: '14px 48px', marginTop: 12 }}>Consultar</button>
      </div>
      <div className="painel" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>Log da staff</h3>
        </div>
        {hist.length === 0 ? <p className="discreto">Nenhuma consulta ainda.</p> : (
          <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0 0' }}>
            {hist.map((c, i) => (
              <li key={i} style={{ padding: '6px 0', borderTop: '1px solid rgba(138,109,59,.25)' }}>
                <strong style={{ color: c.resposta === 'SIM' ? '#6fcf6f' : '#d04a4a' }}>{c.resposta}</strong>
                {' '}<em>{c.quem}</em>: {c.pergunta || <span className="discreto">(sem pergunta)</span>}
                <span className="discreto" style={{ float: 'right' }}>{new Date(c.quando).toLocaleString('pt-BR')}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
