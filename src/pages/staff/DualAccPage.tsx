import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { CabecalhoPagina, Carregando, useTitulo } from '../../components/ui'

type Dia = {
  dia: string; minutos: number; agem: number; foco: number; alt: number; mesmoPcMin: number; horas: number[]; logins: number
  ips: string[]; vmA: string | null; vmB: string | null; idsA: string[]; idsB: string[]; charsA: string[]; charsB: string[]
}
type Diario = { a: string; b: string; desde: string; dias: Dia[] }

const hoje = () => new Date().toLocaleDateString('sv-SE')
const h = (m: number) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`

// leitura rápida do dia: o que pesa para "uma pessoa só"
function leitura(d: Dia): [string, string] {
  if (d.minutos === 0) return ['—', '#9a9a9a']
  if (d.mesmoPcMin > 0) return ['Mesmo PC', '#ff6a5a']
  if (d.vmA || d.vmB) return ['Máquina virtual', '#ff6a5a']
  if (d.alt >= 60 && d.agem <= 5) return ['Alterna janelas (suspeito)', '#ffb347']
  if (d.foco >= 50 || d.agem >= 15) return ['Duas pessoas jogando', '#8fd18f']
  return ['Sem sinal forte', '#e0d6b8']
}

export default function DualAccPage() {
  useTitulo('Dual account · dia a dia')
  const [pares, setPares] = useState<{ a: string; b: string }[]>([])
  const [a, setA] = useState('danclaw'); const [b, setB] = useState('hashike'); const [desde, setDesde] = useState(hoje())
  const [dados, setDados] = useState<Diario | null>(null); const [msg, setMsg] = useState(''); const [carregando, setCarregando] = useState(false)

  const buscar = () => {
    setCarregando(true); setMsg('')
    api.get('/api/staff/dualacc/diario', { params: { a, b, desde } })
      .then(r => setDados(r.data)).catch(e => setMsg(e.response?.data?.error || 'Sem acesso: entre com uma conta da staff.'))
      .finally(() => setCarregando(false))
  }
  useEffect(() => { api.get('/api/staff/dualacc/pares').then(r => setPares(r.data.pares || [])).catch(() => {}); buscar() }, [])

  return (
    <div className="pagina">
      <CabecalhoPagina sobre="Staff" titulo="Dual account · dia a dia">
        Como um par de contas no mesmo IP/PC se comporta a cada dia. "Agem" = minutos em que as duas se mexeram juntas;
        "foco" = as duas janelas ativas ao mesmo tempo; "alterna" = só uma ativa por vez (sinal de uma pessoa trocando de janela).
      </CabecalhoPagina>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', margin: '12px 0' }}>
        <select value={`${a}|${b}`} onChange={e => { const [x, y] = e.target.value.split('|'); setA(x); setB(y) }}>
          {!pares.some(p => p.a === a && p.b === b) && <option value={`${a}|${b}`}>{a} + {b}</option>}
          {pares.map(p => <option key={p.a + p.b} value={`${p.a}|${p.b}`}>{p.a} + {p.b}</option>)}
        </select>
        <label>a partir de <input type="date" value={desde} onChange={e => setDesde(e.target.value)} /></label>
        <button className="botao" onClick={buscar}>Ver</button>
      </div>

      {msg && <p className="erro">{msg}</p>}
      {carregando && <Carregando />}
      {dados && !carregando && (dados.dias.length === 0
        ? <p>Nenhum registro desde {dados.desde}.</p>
        : <table className="tabela" style={{ width: '100%' }}>
          <thead><tr><th>Dia</th><th>Juntas</th><th>Agem</th><th>Foco</th><th>Alterna</th><th>Mesmo PC</th><th>Horário (juntas)</th><th>PC de {dados.a}</th><th>PC de {dados.b}</th><th>IPs</th><th>Leitura</th></tr></thead>
          <tbody>{dados.dias.map(d => {
            const [txt, cor] = leitura(d); const max = Math.max(1, ...d.horas)
            return <tr key={d.dia}>
              <td>{d.dia.split('-').reverse().join('/')}</td>
              <td>{h(d.minutos)}</td><td>{d.agem}%</td><td>{d.foco}%</td><td>{d.alt}%</td>
              <td style={{ color: d.mesmoPcMin ? '#ff6a5a' : undefined }}>{d.mesmoPcMin ? h(d.mesmoPcMin) : 'não'}</td>
              <td><div style={{ display: 'flex', alignItems: 'flex-end', gap: 1, height: 24 }} title="00h → 23h">
                {d.horas.map((v, i) => <div key={i} title={`${i}h: ${v} min`} style={{ width: 4, height: Math.max(1, (v / max) * 24), background: v ? '#d4a64a' : '#444' }} />)}
              </div></td>
              <td title={d.charsA.join(', ')}>{d.idsA.join(', ') || '—'}{d.vmA && <b style={{ color: '#ff6a5a' }}> VM ({d.vmA})</b>}</td>
              <td title={d.charsB.join(', ')} style={{ color: d.idsA.some(x => d.idsB.includes(x)) ? '#ff6a5a' : undefined }}>{d.idsB.join(', ') || '—'}{d.vmB && <b style={{ color: '#ff6a5a' }}> VM ({d.vmB})</b>}</td>
              <td>{d.ips.join(', ')}</td>
              <td style={{ color: cor, fontWeight: 600 }}>{txt}</td>
            </tr>
          })}</tbody>
        </table>)}
    </div>
  )
}
