// Mock das zonas de coleta (só com VITE_MOCK=1): tabelas copiadas de SistemaDeColeta.cs, zonas inventadas em lugares plausíveis.
const t = (tipo: string, nome: string, periciaMin: number, periciaMax: number) => ({ tipo, nome, periciaMin, periciaMax })
export const tiposColetaMock = {
  minerios: [
    t('OrichalcumFragment', 'Fragmento de Oricalco', 110, 120), t('ObsidianShard', 'Obsidiana', 100, 120), t('Lodestone', 'Pedra de Ímã', 95, 120),
    t('GoldOreCustom', 'Pedaço de Ouro', 90, 115), t('MithrilOre', 'Pedaço de Mithril', 80, 105), t('ZincOre', 'Pedaço de Zinco', 65, 90),
    t('IceCrystal', 'Cristal de Gelo', 55, 80), t('LithiumOre', 'Pedaço de Lítio', 40, 65), t('SilverOre', 'Pedaço de Prata', 25, 50), t('IronOreCustom', 'Pedaço de Ferro', 0, 30),
  ],
  madeiras: [
    t('HeartwoodLog', 'Coração de Carvalho Ancestral', 110, 120), t('EbonyLog', 'Lenha de Ébano', 90, 110), t('GhostwoodLog', 'Lenha de Salgueiro Espectral', 75, 95),
    t('RedwoodLog', 'Lenha de Pau-Brasil', 55, 80), t('PineLog', 'Lenha de Pinheiro', 35, 60), t('OakLog', 'Lenha Comum', 0, 40),
  ],
  extras: [
    { id: 'carvao', nome: 'Carvão', chance: .15, periciaMin: 10 }, { id: 'gemas', nome: 'Gemas (quartzo a diamante, por perícia)', chance: .2, periciaMin: 0 },
    { id: 'nucleo', nome: 'Núcleo de Combustão', chance: .015, periciaMin: 50 }, { id: 'residuo', nome: 'Resíduo Arcano', chance: .01, periciaMin: 65 },
    { id: 'pureza', nome: 'Catalisador de Pureza', chance: .008, periciaMin: 80 },
  ],
}
const it = (tipo: string, peso = 0, periciaMin: number | null = null) => ({ tipo, peso, periciaMin })
const ret = (x: number, y: number, largura: number, altura: number) => ({ x, y, largura, altura })
export let zonasColetaMock: any = {
  ativo: true,
  zonas: [
    { id: 'z1', nome: 'Numaja - Coração', cor: '#4caf50', tipo: 'floresta', minerios: [], madeiras: [it('PineLog', 6), it('RedwoodLog', 3), it('GhostwoodLog', 1, 80), it('OakLog', 10)], extras: [], retangulos: [ret(1500, 1700, 700, 500)] },
    { id: 'z2', nome: 'Serra de Zharkia', cor: '#c9a227', tipo: 'mina', minerios: [it('SilverOre'), it('LithiumOre'), it('ZincOre'), it('IronOreCustom')], madeiras: [], extras: [{ id: 'carvao', chance: .3, periciaMin: null }], retangulos: [ret(2700, 1150, 420, 330), ret(2500, 1300, 220, 200)] },
    { id: 'z3', nome: 'Veio dos Orcs', cor: '#d23c3c', tipo: 'mina', minerios: [it('GoldOreCustom', 3), it('MithrilOre', 2), it('ObsidianShard', 1), it('IronOreCustom', 8)], madeiras: [], extras: [{ id: 'gemas', chance: .35, periciaMin: null }, { id: 'nucleo', chance: .04, periciaMin: 50 }], retangulos: [ret(4300, 600, 600, 450)] },
    { id: 'z4', nome: 'Bosque Antigo', cor: '#8d6bd6', tipo: 'ambos', minerios: [it('IceCrystal'), it('IronOreCustom')], madeiras: [it('EbonyLog'), it('HeartwoodLog'), it('OakLog')], extras: [], retangulos: [ret(2675, 900, 520, 260)] },
    { id: 'z5', nome: 'Garganta Gelada', cor: '#4aa3d6', tipo: 'mina', minerios: [it('IceCrystal', 5), it('LithiumOre', 3), it('IronOreCustom', 3)], madeiras: [], extras: [], retangulos: [ret(3400, 300, 380, 300)] },
  ],
}
export const especiaisMock = {
  pedras: [{ x: 2760, y: 1200 }, { x: 4400, y: 700 }, { x: 4510, y: 820 }, { x: 3500, y: 380 }, { x: 2600, y: 1380 }],
  arvores: [{ x: 1600, y: 1800 }, { x: 1900, y: 2000 }, { x: 2800, y: 1000 }, { x: 1750, y: 1950 }],
}
export function salvarColetaMock(b: any) { zonasColetaMock = { ativo: true, zonas: (b?.zonas ?? []).map((z: any, i: number) => ({ ...z, id: z.id ?? 'z' + (100 + i) })) }; return { data: { ok: true, zonas: zonasColetaMock.zonas } } }
