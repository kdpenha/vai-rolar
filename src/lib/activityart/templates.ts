import { ActivitySummary } from '@/types/activitySummary';

/*
 * Templates (modelos prontos) da arte de compartilhamento.
 *
 * ETAPA 2 (MVP): há UM template fixo ("Resumo"). A estrutura já nasce pensada
 * para a ETAPA 3 (vários modelos + escolha de quais stats aparecem): cada
 * template declara sua paleta e as "tiles" (blocos de número) da base; o
 * renderizador (renderToCanvas.ts) desenha a partir disso.
 *
 * NOTA de cor: diferente dos componentes React (regra de ouro = só tokens
 * semânticos), a arte é desenhada em <canvas> e EXPORTADA como imagem — o canvas
 * não enxerga os tokens do Tailwind. Por isso aqui usamos valores de cor
 * literais, propositalmente alinhados à paleta de marca (esmeralda + slate
 * escuro) definida em src/index.css.
 */

// Chave de cada "tile" de estatística que a arte sabe desenhar.
// "meus*" = números do próprio usuário nesta edição; "total*" = soma da pelada.
// participantes/duracao ficam disponíveis para templates futuros (etapa 3).
export type StatTileKey =
  | 'participantes'
  | 'duracao'
  | 'meusPontos'
  | 'meusAssistencias'
  | 'meusRebotes'
  | 'meusBolasTres'
  | 'meusRoubos'
  | 'meusTocos'
  | 'totalPontos'
  | 'totalAssistencias'
  | 'totalRebotes'
  | 'totalBolasTres'
  | 'totalRoubos'
  | 'totalTocos';

// Paleta usada pelo renderizador (cores literais, alinhadas à marca).
export interface ArtPalette {
  // Acento de marca (esmeralda) — kicker, destaques, números.
  accent: string;
  // Texto principal sobre a mídia (claro, para contrastar com o scrim escuro).
  text: string;
  // Texto secundário/rótulos (um pouco apagado).
  textMuted: string;
  // Cor base do "scrim" (degradê escuro) aplicado sobre a foto para dar leitura.
  scrim: string;
}

export interface ArtTemplate {
  id: string;
  nome: string;
  palette: ArtPalette;
  // Tiles exibidas na base, na ordem. A última ("se der") pode ser descartada
  // em runtime por `tilesEfetivas` (hoje o limite é 4).
  tiles: StatTileKey[];
}

// Esmeralda da marca (casa com --primary do tema escuro) + neutros claros.
const PALETA_PADRAO: ArtPalette = {
  accent: 'hsl(158, 64%, 48%)',
  text: 'hsl(210, 20%, 98%)',
  textMuted: 'hsla(210, 20%, 98%, 0.72)',
  scrim: 'hsl(222, 24%, 8%)',
};

// Template único da etapa 2: os números de desempenho da pelada —
// PTS, AST, REB e 3PT. Mostra os "meus números" de quem está logado e informou;
// senão, cai para o TOTAL da pelada (resolvido por `tilesEfetivas`).
export const TEMPLATE_RESUMO: ArtTemplate = {
  id: 'resumo',
  nome: 'Resumo',
  palette: PALETA_PADRAO,
  tiles: ['meusPontos', 'meusAssistencias', 'meusRebotes', 'meusBolasTres'],
};

// Lista de templates disponíveis (um só por enquanto) e o padrão.
export const TEMPLATES: ArtTemplate[] = [TEMPLATE_RESUMO];
export const TEMPLATE_PADRAO = TEMPLATE_RESUMO;

// Troca "meus*" pelo "total*" equivalente quando o usuário não informou números.
const PARA_TOTAL: Partial<Record<StatTileKey, StatTileKey>> = {
  meusPontos: 'totalPontos',
  meusAssistencias: 'totalAssistencias',
  meusRebotes: 'totalRebotes',
  meusBolasTres: 'totalBolasTres',
  meusRoubos: 'totalRoubos',
  meusTocos: 'totalTocos',
};

// -----------------------------------------------------------------------------
// Seleção de estatísticas pelo usuário (quais números a arte mostra).
// Cada "base" é uma estatística neutra (sem ser "meus" ou "total"); o render
// resolve para "meus*" (quando o jogador informou) ou "total*" (senão).
// -----------------------------------------------------------------------------
export type StatBase = 'pontos' | 'assistencias' | 'rebotes' | 'bolasTres' | 'roubos' | 'tocos';

export interface StatBaseInfo {
  base: StatBase;
  label: string;        // rótulo no seletor da UI ("Pontos", "Roubos"…)
  meus: StatTileKey;    // tile dos números do próprio jogador
  total: StatTileKey;   // tile do total da pelada (fallback / não logado)
}

// Catálogo das estatísticas selecionáveis, NA ORDEM em que aparecem na arte.
export const STAT_BASES: StatBaseInfo[] = [
  { base: 'pontos',       label: 'Pontos',      meus: 'meusPontos',       total: 'totalPontos' },
  { base: 'assistencias', label: 'Assistências', meus: 'meusAssistencias', total: 'totalAssistencias' },
  { base: 'rebotes',      label: 'Rebotes',     meus: 'meusRebotes',      total: 'totalRebotes' },
  { base: 'bolasTres',    label: 'Bolas de 3',  meus: 'meusBolasTres',    total: 'totalBolasTres' },
  { base: 'roubos',       label: 'Roubos',      meus: 'meusRoubos',       total: 'totalRoubos' },
  { base: 'tocos',        label: 'Tocos',       meus: 'meusTocos',        total: 'totalTocos' },
];

// A arte comporta no máximo 4 tiles na base (layout de até 4 colunas).
export const MAX_TILES = 4;

// Seleção inicial (as 4 clássicas), igual ao template "Resumo".
export const STAT_BASES_PADRAO: StatBase[] = ['pontos', 'assistencias', 'rebotes', 'bolasTres'];

/*
 * Resolve as tiles a desenhar a partir das estatísticas que o usuário escolheu:
 *  - mantém a ORDEM fixa de STAT_BASES (não a ordem de clique), para o layout
 *    ficar estável;
 *  - troca cada estatística por "meus*" quando o jogador informou números, ou
 *    "total*" quando não (arte nunca fica vazia);
 *  - limita a MAX_TILES.
 */
export function tilesDaSelecao(bases: StatBase[], summary: ActivitySummary): StatTileKey[] {
  const selecionadas = new Set(bases);
  const temMeus = summary.meusNumeros != null;
  return STAT_BASES
    .filter((info) => selecionadas.has(info.base))
    .map((info) => (temMeus ? info.meus : info.total))
    .slice(0, MAX_TILES);
}

/*
 * Resolve quais tiles realmente desenhar para um resumo específico:
 *  - sem "meus números" (não logado / não informou), troca cada tile "meus*"
 *    pelo "total*" correspondente, para a arte nunca ficar vazia;
 *  - descarta a tile de duração quando não há duração (reservada p/ etapa 3);
 *  - dedupe preservando a ordem e limita a 4 tiles.
 */
export function tilesEfetivas(template: ArtTemplate, summary: ActivitySummary): StatTileKey[] {
  const temMeus = summary.meusNumeros != null;
  const resolvidas: StatTileKey[] = [];

  for (const tile of template.tiles) {
    if (tile === 'duracao' && summary.duracaoMin == null) continue;
    if (!temMeus && PARA_TOTAL[tile]) {
      resolvidas.push(PARA_TOTAL[tile] as StatTileKey);
      continue;
    }
    resolvidas.push(tile);
  }

  return [...new Set(resolvidas)].slice(0, 4);
}

// Legenda do bloco de números: deixa claro se são do próprio jogador ou da pelada.
export function legendaNumeros(summary: ActivitySummary): string {
  return summary.meusNumeros != null ? 'MEUS NÚMEROS' : 'TOTAL DA PELADA';
}
