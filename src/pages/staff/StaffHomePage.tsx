import { Link } from 'react-router-dom'
import { useSessao } from '../../auth'
import { CabecalhoPagina, useTitulo } from '../../components/ui'
import { abrirIA } from '../../components/Layout'

type Ferramenta = { to: string; nome: string; desc: string; admin?: boolean; externo?: boolean; aoClicar?: () => void }
// 19/12/2026: ferramentas agrupadas por assunto
const SECOES: { titulo: string; itens: Ferramenta[] }[] = [
  { titulo: 'Jogadores e comunidade', itens: [
    { to: '/staff/pedidos', nome: 'Pedidos de conta', desc: 'Aprovar ou recusar pedidos de conta.' },
    { to: '/staff/jogadores', nome: 'Contas e jogadores', desc: 'Contas, níveis e banimentos.', admin: true },
    { to: '/staff/reports', nome: 'Denúncias', desc: 'Reports dos jogadores e candidatos a ban.' },
    { to: '/staff/dualacc', nome: 'Dual account', desc: 'Contas no mesmo IP/PC, dia a dia.' },
    { to: '/staff/livros', nome: 'Livros', desc: 'Aprovar livros escritos no site.' },
  ] },
  { titulo: 'Mundo e mapa', itens: [
    { to: '/staff/fauna', nome: 'Fauna e regiões', desc: 'Zonas de criaturas, faixas de perícia e biomas.' },
    { to: '/mapa?aba=criaturas', nome: 'Mapa de criaturas', desc: 'Onde cada criatura nasce, com números da staff.' },
    { to: '/mapa?aba=upar', nome: 'Onde upar e dungeons', desc: 'Renomear ou esconder os pontos de dungeon.' },
    { to: '/staff/dungeons', nome: 'Dungeons procedurais', desc: 'Pedras e pergaminhos de cada dungeon.' },
    { to: '/staff/coleta', nome: 'Coleta', desc: 'Mineração, lenha e coleta por zona.' },
    { to: '/staff/decretos', nome: 'Decretos da guerra', desc: 'Perguntas, opções e efeitos no tabuleiro.' },
  ] },
  { titulo: 'Itens e economia', itens: [
    { to: '/staff/loot', nome: 'Loot', desc: 'Tabelas de loot das criaturas.' },
    { to: '/staff/esfolar', nome: 'Esfolar', desc: 'O que cada criatura rende.' },
    { to: '/staff/materiais', nome: 'Materiais', desc: 'Metais, couros, madeiras, armas e armaduras.' },
    { to: '/staff/catalogo-custom', nome: 'Itens e animações', desc: 'Arte de outros shards para o próximo Publicar.' },
  ] },
  { titulo: 'Combate e personagem', itens: [
    { to: '/staff/combate', nome: 'Registro de combate', desc: 'Dano, cura, acerto e crítico por classe e arma.' },
    { to: '/staff/talentos', nome: 'Talentos', desc: 'Árvore completa e o que já está pronto.' },
    { to: '/staff/builds', nome: 'Builds oficiais', desc: 'Builds sugeridas na página pública.' },
  ] },
  { titulo: 'Utilidades', itens: [
    { to: '/staff/oraculo', nome: 'Oráculo', desc: 'Sim ou não, 50%, com histórico.' },
    { to: '/staff/ia/', nome: 'IA do Tybar', desc: 'Perguntas sobre o shard.', externo: true, aoClicar: abrirIA },
    { to: 'http://localhost:8765', nome: 'Sala de Guerra', desc: 'Painel dos agentes (só no PC do dono).', externo: true },
  ] },
]

export default function StaffHomePage() {
  useTitulo('Staff')
  const s = useSessao()
  return (
    <div className="pagina">
      <CabecalhoPagina sobre="Staff" titulo="Ferramentas">Tudo o que for salvo aqui vale no jogo na hora.</CabecalhoPagina>
      {SECOES.map(sec => (
        <section key={sec.titulo} className="staff-secao">
          <h2>{sec.titulo}</h2>
          <div className="grade grade-3">
            {sec.itens.filter(f => !f.admin || s.admin).map(f => f.externo ? (
              <a key={f.to} href={f.to} target={f.to.startsWith('http') ? '_blank' : undefined} rel="noreferrer" onClick={f.aoClicar} className="painel painel-fino staff-cartao">
                <h3>{f.nome}</h3><p className="discreto" style={{ margin: 0 }}>{f.desc}</p>
              </a>
            ) : (
              <Link key={f.to} to={f.to} className="painel painel-fino staff-cartao">
                <h3>{f.nome}</h3><p className="discreto" style={{ margin: 0 }}>{f.desc}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
