import { Link } from 'react-router-dom'
import { useSessao } from '../../auth'
import { CabecalhoPagina, useTitulo } from '../../components/ui'

const FERRAMENTAS: { to: string; nome: string; desc: string; admin?: boolean; externo?: boolean }[] = [
  { to: '/staff/pedidos', nome: 'Pedidos', desc: 'Aprovar ou recusar pedidos de conta.' },
  { to: '/staff/jogadores', nome: 'Contas e jogadores', desc: 'Contas, níveis e banimentos.', admin: true },
  { to: '/staff/reports', nome: 'Reports da comunidade', desc: 'Denúncias dos jogadores; destaque de candidatos a ban.' },
  { to: '/staff/livros', nome: 'Livros', desc: 'Aprovar ou recusar livros escritos no site (vão para a [biblioteca do jogo).' },
  { to: '/staff/builds', nome: 'Builds oficiais', desc: 'Builds sugeridas na página de builds.' },
  { to: 'http://localhost:8765', externo: true, nome: 'Sala de Guerra', desc: 'Painel dos agentes (só no PC do dono).' },
  { to: '/staff/combate', nome: 'Registro de combate', desc: 'Dano, cura, acerto e crítico por classe, arma, armadura e magia.' },
  { to: '/staff/materiais', nome: 'Materiais', desc: 'Bônus de metais, couros e madeiras, armaduras, armas e simulador.' },
  { to: '/staff/dualacc', nome: 'Dual account dia a dia', desc: 'Par de contas no mesmo IP/PC: tempo juntas, foco, alternância e PC de cada dia.' },
  { to: '/staff/decretos', nome: 'Decretos da guerra', desc: 'Pergunta, opções e o que cada resposta muda no tabuleiro.' },
  { to: '/staff/fauna', nome: 'Fauna', desc: 'Zonas de criaturas, faixas de perícia e biomas.' },
  { to: '/staff/coleta', nome: 'Coleta', desc: 'Recursos de mineração, lenha e coleta.' },
  { to: '/staff/loot', nome: 'Loot', desc: 'Tabelas de loot das criaturas.' },
  { to: '/staff/esfolar', nome: 'Esfolar', desc: 'O que cada criatura rende ao esfolar.' },
  { to: '/staff/catalogo-custom', nome: 'Itens e animações', desc: 'Catálogo de arte de outros shards: marcar o que trazer; entra no próximo Publicar Tybar.' },
  { to: '/staff/dungeons', nome: 'Dungeons procedurais', desc: 'Onde fica cada dungeon e qual pergaminho ela dá.' },
  { to: '/staff/talentos', nome: 'Talentos', desc: 'Árvore completa de talentos com estado de implantação.' },
  { to: '/staff/oraculo', nome: 'Oráculo', desc: 'Sim ou não, 50%: decisões de RPG, com histórico.' },
  { to: '/mapa?aba=criaturas', nome: 'Mapa de criaturas', desc: 'Onde cada criatura nasce, com números da staff.' },
]

export default function StaffHomePage() {
  useTitulo('Staff')
  const s = useSessao()
  return (
    <div className="pagina">
      <CabecalhoPagina sobre="Staff" titulo="Ferramentas">Escolha a ferramenta. Tudo o que for salvo vale no jogo na hora.</CabecalhoPagina>
      <div className="grade grade-3">
        {FERRAMENTAS.filter(f => !f.admin || s.admin).map(f => f.externo ? (
          <a key={f.to} href={f.to} target="_blank" rel="noreferrer" className="painel painel-fino" style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}>
            <h3 style={{ margin: '0 0 6px' }}>{f.nome}</h3>
            <p className="discreto" style={{ margin: 0 }}>{f.desc}</p>
          </a>
        ) : (
          <Link key={f.to} to={f.to} className="painel painel-fino" style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}>
            <h3 style={{ margin: '0 0 6px' }}>{f.nome}</h3>
            <p className="discreto" style={{ margin: 0 }}>{f.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
