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
      <header className="cab">
        <Link to="/" className="marca" aria-label="Tybar, início">
          <Sigilo /><span className="marca-nome">TYBAR</span>
        </Link>
        <button className="menu-btn" aria-label={aberto ? 'Fechar menu' : 'Abrir menu'} aria-expanded={aberto} aria-controls="nav-principal" onClick={() => setAberto(a => !a)}>
          {aberto ? '✕' : '☰'}
        </button>
        <nav id="nav-principal" className={'nav' + (aberto ? ' aberto' : '')} aria-label="Navegação principal">
          <div className="nav-grupo">
            <NavLink to="/" end className={cls}>Início</NavLink>
            <NavLink to="/mapa" className={cls}>Onde upar</NavLink>
            <Submenu rotulo="O mundo" itens={[
              { to: '/codice', nome: 'Códice', desc: 'O manual do jogo' },
              { to: '/features', nome: 'Features', desc: 'O que o Tybar tem de novo' },
              { to: '/faccoes', nome: 'Facções', desc: 'Povos e história' },
            ]} />
            <Submenu rotulo="Personagem" itens={[
              { to: '/simulador', nome: 'Simulador', desc: 'Monte a ficha antes de jogar' },
              { to: '/builds', nome: 'Builds', desc: 'Builds sugeridas' },
              ...(s.logado ? [
                { to: '/minhas-builds', nome: 'Minhas builds', desc: 'As que você salvou' },
                { to: '/talentos', nome: 'Talentos', desc: 'Árvore de talentos' },
                { to: '/oficios', nome: 'Ofícios', desc: 'Receitas e profissões' },
              ] : []),
            ]} />
            {s.logado && <Submenu rotulo="Comunidade" itens={[
              { to: '/guerra', nome: 'Guerra', desc: 'Tabuleiro e decretos' },
              { to: '/guerra/familia', nome: 'Sua família na guerra', desc: 'Cargos, barracas, tropa e recursos' },
              { to: '/faccoes-em-jogo', nome: 'Facções em jogo', desc: 'Quem está em cada lado' },
              { to: '/escrever-livro', nome: 'Escrever livro', desc: 'Vai para a biblioteca do jogo' },
              { to: '/denunciar', nome: 'Denunciar', desc: 'Avise a staff' },
            ]} />}
            {s.staff && <Submenu rotulo="Staff" destaque itens={[
              { to: '/staff', nome: 'Painel da staff', desc: 'Todas as ferramentas' },
              { to: '/bestiario', nome: 'Bestiário', desc: 'Criaturas do mundo (oculto dos jogadores)' },
              { to: '/staff/catalogo-custom', nome: 'Itens e animações', desc: 'Catálogo de arte' },
              { href: '/staff/ia/', nome: 'IA do Tybar', desc: 'Perguntas sobre o shard', aoClicar: abrirIA },
            ]} />}
          </div>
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

// A página da IA é servida à parte pelo Caddy, que confere este cookie (cópia do token do login).
export function abrirIA() {
  const t = localStorage.getItem('token')
  if (t) document.cookie = `tybar_cat=${encodeURIComponent(t)}; Path=/; Max-Age=86400; SameSite=Strict${location.protocol === 'https:' ? '; Secure' : ''}`
}

type ItemMenu = { to?: string; href?: string; nome: string; desc?: string; aoClicar?: () => void }
/** Grupo do menu: no computador abre uma caixa embaixo; no celular (menu lateral) vira lista com título. */
function Submenu({ rotulo, itens, destaque }: { rotulo: string; itens: ItemMenu[]; destaque?: boolean }) {
  const [aberto, setAberto] = useState(false)
  const loc = useLocation()
  useEffect(() => setAberto(false), [loc.pathname, loc.search])
  const ativo = itens.some(i => i.to && (loc.pathname === i.to.split('?')[0] || (i.to !== '/staff' && loc.pathname.startsWith(i.to + '/')) || (i.to === '/staff' && loc.pathname.startsWith('/staff'))))
  if (itens.length === 0) return null
  return (
    <div className={'submenu' + (aberto ? ' aberto' : '') + (destaque ? ' submenu-staff' : '')} onMouseLeave={() => setAberto(false)}>
      <button type="button" className={'submenu-btn' + (ativo ? ' ativo' : '')} aria-expanded={aberto} onClick={() => setAberto(a => !a)}>
        {rotulo} <span aria-hidden="true" className="submenu-seta">▾</span>
      </button>
      <div className="submenu-caixa" role="menu">
        {itens.map(i => i.to ? (
          <NavLink key={i.nome} to={i.to} role="menuitem" className={({ isActive }) => (isActive ? 'ativo' : '')}>
            <strong>{i.nome}</strong>{i.desc && <small>{i.desc}</small>}
          </NavLink>
        ) : (
          <a key={i.nome} href={i.href} role="menuitem" onClick={i.aoClicar}><strong>{i.nome}</strong>{i.desc && <small>{i.desc}</small>}</a>
        ))}
      </div>
    </div>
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
