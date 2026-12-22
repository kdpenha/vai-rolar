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
  | 'totalPontos'
  | 'totalAssistencias'
  | 'totalRebotes'
  | 'totalBolasTres';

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
};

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
