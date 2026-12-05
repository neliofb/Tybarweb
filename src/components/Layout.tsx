import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, Navigate } from 'react-router-dom'
import { useSessao, sair } from '../auth'
import { Sigilo } from './ui'

const DISCORD = import.meta.env.VITE_DISCORD_CONVITE ?? 'https://discord.gg/'
const LAUNCHER = import.meta.env.VITE_LAUNCHER_URL ?? ''

export default function Layout() {
  const s = useSessao()
  const [aberto, setAberto] = useState(false)
  const loc = useLocation()
  const navigate = useNavigate()
  useEffect(() => { setAberto(false); window.scrollTo(0, 0) }, [loc.pathname])
  useEffect(() => {
    if (!aberto) return
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  }, [aberto])

  const cls = ({ isActive }: { isActive: boolean }) => (isActive ? 'ativo' : '')

  return (
    <>
      <a className="pular" href="#conteudo">Pular para o conteúdo</a>
      <header className={"cab" + (s.logado ? " cab-cheia" : "")}>
        <Link to="/" className="marca" aria-label="Tybar, início">
          <Sigilo /><span className="marca-nome">TYBAR</span>
        </Link>
        <button className="menu-btn" aria-label={aberto ? 'Fechar menu' : 'Abrir menu'} aria-expanded={aberto} aria-controls="nav-principal" onClick={() => setAberto(a => !a)}>
          {aberto ? '✕' : '☰'}
        </button>
        <nav id="nav-principal" className={'nav' + (aberto ? ' aberto' : '')} aria-label="Navegação principal">
          <div className="nav-grupo">
            <NavLink to="/" end className={cls}>Início</NavLink>
            <NavLink to="/codice" className={cls}>Códice</NavLink>
            <NavLink to="/features" className={cls}>Features</NavLink>
            <NavLink to="/simulador" className={cls}>Simulador</NavLink>
            <NavLink to="/builds" className={cls}>Builds</NavLink>
            <NavLink to="/faccoes" className={cls}>Facções</NavLink>
            <NavLink to="/mapa" className={cls}>Onde upar</NavLink>
          </div>
          {s.logado && (
            <div className="nav-grupo" aria-label="Área do jogador">
              <span className="nav-rotulo">Jogador</span>
              <NavLink to="/guerra" className={cls}>Guerra</NavLink>
              <NavLink to="/faccoes-em-jogo" className={cls}>Facções em jogo</NavLink>
              <NavLink to="/bestiario" className={cls}>Bestiário</NavLink>
              <NavLink to="/oficios" className={cls}>Ofícios</NavLink>
              <NavLink to="/talentos" className={cls}>Talentos</NavLink>
              <NavLink to="/minhas-builds" className={cls}>Minhas builds</NavLink>
              <NavLink to="/escrever-livro" className={cls}>Escrever livro</NavLink>
              <NavLink to="/denunciar" className={cls}>Denunciar</NavLink>
            </div>
          )}
          {s.staff && (
            <div className="nav-grupo" aria-label="Área da staff">
              <NavLink to="/staff" className={cls}>Staff</NavLink>
              <NavLink to="/staff/catalogo-custom" className={cls}>Itens e animações</NavLink>
              <a href="/staff/ia/" onClick={() => {
                // A página da IA é servida à parte pelo Caddy, que confere este cookie (cópia do token do login).
                const t = localStorage.getItem('token')
                if (t) document.cookie = `tybar_cat=${encodeURIComponent(t)}; Path=/; Max-Age=86400; SameSite=Strict${location.protocol === 'https:' ? '; Secure' : ''}`
              }}>IA do Tybar</a>
            </div>
          )}
          <div className="cab-conta">
            {s.logado ? (
              <>
                <NavLink to="/painel" className={p => 'cab-nome ' + cls(p)} title="Meu painel">{s.nome || 'Minha conta'}</NavLink>
                <button className="btn btn-2 btn-p" onClick={() => { sair(); navigate('/') }}>Sair</button>
              </>
            ) : (
              <>
                <Link to="/criar-conta" className="btn btn-2 btn-p">Criar conta</Link>
                <Link to="/entrar" className="btn btn-p">Entrar</Link>
              </>
            )}
          </div>
        </nav>
      </header>
      {aberto && <div className="veu" onClick={() => setAberto(false)} aria-hidden="true" />}
      <main id="conteudo" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="rodape">
        <div style={{ marginBottom: 8 }}>
          <Link to="/codice">Códice</Link>·
          <Link to="/features">Features</Link>·
          <Link to="/faccoes">Facções</Link>·
          <a href={DISCORD} target="_blank" rel="noreferrer">Discord</a>·
          {LAUNCHER && <><a href={LAUNCHER}>Baixar o launcher</a>·</>}
          <Link to="/simulador">Simulador</Link>
        </div>
        Tybar · shard de Ultima Online com interpretação obrigatória. Feito à mão, com carinho, desde o FLShard.
      </footer>
      {import.meta.env.VITE_MOCK === '1' && <div className="selo-modo">Dados de teste (mock)</div>}
    </>
  )
}

export function SoLogado({ children }: { children: JSX.Element }) {
  const s = useSessao()
  const loc = useLocation()
  if (!s.logado) return <Navigate to={'/entrar?voltar=' + encodeURIComponent(loc.pathname)} replace />
  return children
}

export function SoStaff({ children, admin }: { children: JSX.Element; admin?: boolean }) {
  const s = useSessao()
  const loc = useLocation()
  if (!s.logado) return <Navigate to={'/entrar?voltar=' + encodeURIComponent(loc.pathname)} replace />
  if (!s.staff || (admin && !s.admin)) {
    return <div className="pagina"><div className="aviso aviso-erro" role="alert">Esta área é só da staff.</div></div>
  }
  return children
}
