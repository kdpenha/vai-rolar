import { ActivitySummary } from '@/types/activitySummary';
import { ArtTemplate, StatTileKey, tilesEfetivas, legendaNumeros } from './templates';
import { formatarData, formatarDuracao, rotuloNivel } from './format';

/*
 * Renderizador da arte de compartilhamento ("Compartilhar atividade").
 *
 * Desenha o resumo da pelada (ActivitySummary) sobre a mídia de fundo num
 * <canvas> em resolução nativa de Stories (1080×1920, 9:16) e devolve a imagem
 * final. É a FONTE ÚNICA da imagem exportada — o preview na tela é o próprio
 * canvas, então o que o usuário vê é exatamente o que sai (fidelidade total).
 *
 * Decisões (ver helpful/compartilhar-atividade-proposta.md):
 *  - Canvas 2D manual, SEM dependências novas; exporta em 1080×1920 reais
 *    (independe do DPR da tela), preservando qualidade.
 *  - Cores literais aqui (o canvas não enxerga tokens do Tailwind), alinhadas à
 *    paleta de marca — ver nota em templates.ts.
 *  - ETAPA 2 (MVP): overlays em posição fixa (sem arrastar). A edição
 *    arrastável/redimensionável entra na ETAPA 3.
 */

// Dimensão de Stories (retrato 9:16).
export const ART_WIDTH = 1080;
export const ART_HEIGHT = 1920;

/*
 * Garante que as fontes da marca (Bebas Neue / Inter) estejam carregadas ANTES
 * de desenhar — senão o texto sai na fonte de fallback na imagem exportada.
 * Silencioso: se a Font Loading API não existir, segue (o navegador usa o que tem).
 */
export async function ensureFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.all([
      document.fonts.load("400 120px 'Bebas Neue'"),
      document.fonts.load("600 32px 'Inter'"),
      document.fonts.load("700 32px 'Inter'"),
    ]);
    await document.fonts.ready;
  } catch {
    // Sem bloquear a renderização: o pior caso é cair na fonte de fallback.
  }
}

/*
 * Carrega uma imagem escolhida pelo usuário (File da galeria/câmera) como
 * HTMLImageElement. Usa object URL local (sem upload) — origem segura, não
 * "tainta" o canvas. O object URL é revogado assim que a imagem decodifica.
 */
export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não foi possível carregar essa imagem.'));
    };
    img.src = url;
  });
}

/*
 * Carrega uma imagem a partir de uma URL remota (ex.: foto da quadra no Supabase
 * Storage). Pede CORS anônimo: sem os headers CORS corretos no bucket, o canvas
 * fica "tainted" e o toBlob() falha — por isso a foto da quadra depende de o
 * Storage servir CORS (pendência registrada na proposta).
 */
export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível carregar a foto da quadra.'));
    img.src = url;
  });
}

// Converte 'hsl(h, s%, l%)' em 'hsla(h, s%, l%, a)'. Usado nos degradês (scrim).
// Se não casar o padrão, devolve a cor original (degrada com elegância).
function withAlpha(cor: string, alpha: number): string {
  const m = cor.match(/hsl\(\s*([^)]+)\)/i);
  if (!m) return cor;
  return `hsla(${m[1]}, ${alpha})`;
}

// Desenha um retângulo arredondado (preenchido) — usado nas pills e tiles.
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const raio = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + raio, y);
  ctx.arcTo(x + w, y, x + w, y + h, raio);
  ctx.arcTo(x + w, y + h, x, y + h, raio);
  ctx.arcTo(x, y + h, x, y, raio);
  ctx.arcTo(x, y, x + w, y, raio);
  ctx.closePath();
}

// Desenha a mídia de fundo cobrindo todo o canvas (center-crop, estilo CSS "cover").
function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement): void {
  const escala = Math.max(ART_WIDTH / img.width, ART_HEIGHT / img.height);
  const dw = img.width * escala;
  const dh = img.height * escala;
  ctx.drawImage(img, (ART_WIDTH - dw) / 2, (ART_HEIGHT - dh) / 2, dw, dh);
}

// Quebra um texto em linhas que caibam numa largura, respeitando um máximo de
// linhas (a última ganha "…" se sobrar). Pressupõe o ctx.font já definido.
function wrapText(
  ctx: CanvasRenderingContext2D,
  texto: string,
  maxWidth: number,
  maxLinhas: number,
): string[] {
  const palavras = texto.split(/\s+/);
  const linhas: string[] = [];
  let atual = '';

  for (const palavra of palavras) {
    const tentativa = atual ? `${atual} ${palavra}` : palavra;
    if (ctx.measureText(tentativa).width <= maxWidth || !atual) {
      atual = tentativa;
    } else {
      linhas.push(atual);
      atual = palavra;
      if (linhas.length === maxLinhas - 1) break;
    }
  }
  if (atual && linhas.length < maxLinhas) linhas.push(atual);

  // Se estourou, corta a última linha com reticências.
  if (linhas.length === maxLinhas) {
    let ultima = linhas[maxLinhas - 1];
    while (ultima && ctx.measureText(`${ultima}…`).width > maxWidth) {
      ultima = ultima.slice(0, -1);
    }
    linhas[maxLinhas - 1] = `${ultima}…`;
  }
  return linhas;
}

// Resolve o valor + rótulo de uma "tile" de estatística para o resumo atual.
// Rótulos abreviados (PTS/AST/REB/3PT) iguais aos do resto do app.
function resolverTile(key: StatTileKey, s: ActivitySummary): { valor: string; rotulo: string } {
  switch (key) {
    case 'participantes':
      return { valor: String(s.participantes), rotulo: 'Jogadores' };
    case 'duracao':
      return { valor: formatarDuracao(s.duracaoMin) ?? '–', rotulo: 'Duração' };
    case 'meusPontos':
      return { valor: String(s.meusNumeros?.pontos ?? 0), rotulo: 'PTS' };
    case 'meusAssistencias':
      return { valor: String(s.meusNumeros?.assistencias ?? 0), rotulo: 'AST' };
    case 'meusRebotes':
      return { valor: String(s.meusNumeros?.rebotes ?? 0), rotulo: 'REB' };
    case 'meusBolasTres':
      return { valor: String(s.meusNumeros?.bolas_tres ?? 0), rotulo: '3PT' };
    case 'meusRoubos':
      return { valor: String(s.meusNumeros?.roubos ?? 0), rotulo: 'ROU' };
    case 'meusTocos':
      return { valor: String(s.meusNumeros?.tocos ?? 0), rotulo: 'TOC' };
    case 'totalPontos':
      return { valor: String(s.totalPelada.pontos), rotulo: 'PTS' };
    case 'totalAssistencias':
      return { valor: String(s.totalPelada.assistencias), rotulo: 'AST' };
    case 'totalRebotes':
      return { valor: String(s.totalPelada.rebotes), rotulo: 'REB' };
    case 'totalBolasTres':
      return { valor: String(s.totalPelada.bolasTres), rotulo: '3PT' };
    case 'totalRoubos':
      return { valor: String(s.totalPelada.roubos), rotulo: 'ROU' };
    case 'totalTocos':
      return { valor: String(s.totalPelada.tocos), rotulo: 'TOC' };
  }
}

interface RenderParams {
  canvas: HTMLCanvasElement;
  summary: ActivitySummary;
  template: ArtTemplate;
  // Imagem de fundo já carregada; null desenha só o fundo escuro (sem mídia).
  image: HTMLImageElement | null;
  // Tiles a desenhar (estatísticas escolhidas pelo usuário). Quando omitido, cai
  // no conjunto fixo do template (tilesEfetivas) — compat com usos antigos.
  tiles?: StatTileKey[];
  /*
   * Alvo "sticker" (Modelo 2 / app nativo e Caminho C no iPhone): quando true,
   * desenha SÓ o template sobre fundo TRANSPARENTE — sem o preenchimento opaco de
   * base nem a mídia de fundo. O PNG resultante (com alpha) vai POR CIMA da foto/
   * vídeo original (o Instagram, ou o usuário, faz a composição), preservando a
   * qualidade da mídia. Os degradês de leitura (scrim) são mantidos: são
   * semitransparentes e ajudam o texto a aparecer sobre qualquer fundo.
   * Quando false/omitido: comportamento normal (Modelo 1 / achatado).
   */
  transparente?: boolean;
}

/*
 * Desenha a arte completa no canvas informado. Idempotente: pode ser chamada a
 * cada mudança (troca de fundo, outro template) que redesenha do zero.
 * Chame ensureFonts() uma vez antes para o texto sair com as fontes certas.
 */
export function renderActivityArt({ canvas, summary, template, image, tiles: tilesParam, transparente }: RenderParams): void {
  canvas.width = ART_WIDTH;
  canvas.height = ART_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { palette } = template;

  // Alvo "sticker": limpa para transparente e NÃO desenha fundo base nem mídia —
  // o template vai por cima da foto/vídeo original fora daqui (Instagram/usuário).
  ctx.clearRect(0, 0, ART_WIDTH, ART_HEIGHT);

  if (!transparente) {
    // 1) Fundo base (cobre quando não há mídia ou enquanto ela não cobre tudo).
    ctx.fillStyle = palette.scrim;
    ctx.fillRect(0, 0, ART_WIDTH, ART_HEIGHT);

    // 2) Mídia de fundo (center-crop).
    if (image) drawCover(ctx, image);
  }

  // 3) Scrims (degradês) para dar legibilidade ao texto: leve no topo, forte na base.
  const topo = ctx.createLinearGradient(0, 0, 0, ART_HEIGHT * 0.32);
  topo.addColorStop(0, withAlpha(palette.scrim, 0.55));
  topo.addColorStop(1, withAlpha(palette.scrim, 0));
  ctx.fillStyle = topo;
  ctx.fillRect(0, 0, ART_WIDTH, ART_HEIGHT * 0.32);

  const base = ctx.createLinearGradient(0, ART_HEIGHT * 0.42, 0, ART_HEIGHT);
  base.addColorStop(0, withAlpha(palette.scrim, 0));
  base.addColorStop(0.6, withAlpha(palette.scrim, 0.82));
  base.addColorStop(1, withAlpha(palette.scrim, 0.96));
  ctx.fillStyle = base;
  ctx.fillRect(0, ART_HEIGHT * 0.42, ART_WIDTH, ART_HEIGHT * 0.58);

  const P = 80; // padding lateral

  // 4) Kicker (marca) no topo.
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.accent;
  ctx.font = "400 56px 'Bebas Neue'";
  if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = '4px';
  ctx.fillText('VAI ROLAR?', P, 140);
  if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px';

  // 5) Selo de MVP (só quando o próprio usuário foi o MVP).
  if (summary.souMvp) {
    const texto = '🏆 MVP DA PELADA';
    ctx.font = "700 30px 'Inter'";
    const tw = ctx.measureText(texto).width;
    const padX = 28;
    const pillW = tw + padX * 2;
    const pillH = 60;
    const px = P;
    const py = 180;
    ctx.fillStyle = palette.accent;
    roundRect(ctx, px, py, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.fillStyle = 'hsl(222, 47%, 11%)'; // texto escuro sobre a esmeralda
    ctx.textBaseline = 'middle';
    ctx.fillText(texto, px + padX, py + pillH / 2 + 1);
    ctx.textBaseline = 'alphabetic';
  }

  // 6) Bloco inferior, empilhado de baixo para cima:
  //    tiles (PTS/AST/REB/3PT) → legenda → título → meta.
  const tiles = tilesParam ?? tilesEfetivas(template, summary);
  const nCols = Math.max(tiles.length, 1);
  const setLetterSpacing = (v: string) => {
    if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = v;
  };

  // 6a) Tiles na base (até 4 colunas). Número grande em Bebas, rótulo em Inter.
  const tileLabelBaseline = ART_HEIGHT - 110;
  const valueSize = nCols >= 4 ? 92 : 104;
  const tileValueBaseline = tileLabelBaseline - 42;
  const colW = (ART_WIDTH - P * 2) / nCols;
  tiles.forEach((key, i) => {
    const { valor, rotulo } = resolverTile(key, summary);
    const cx = P + colW * i + colW / 2;

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.text;
    ctx.font = `400 ${valueSize}px 'Bebas Neue'`;
    ctx.fillText(valor, cx, tileValueBaseline);

    ctx.fillStyle = palette.textMuted;
    ctx.font = "600 26px 'Inter'";
    setLetterSpacing('2px');
    ctx.fillText(rotulo.toUpperCase(), cx, tileLabelBaseline);
    setLetterSpacing('0px');
  });

  // 6b) Legenda do bloco de números ("MEUS NÚMEROS" x "TOTAL DA PELADA").
  ctx.textAlign = 'left';
  const legendaBaseline = tileValueBaseline - valueSize - 18;
  ctx.fillStyle = palette.accent;
  ctx.font = "700 30px 'Inter'";
  setLetterSpacing('3px');
  ctx.fillText(legendaNumeros(summary), P, legendaBaseline);
  setLetterSpacing('0px');

  // 6c) Título (nome da quadra), 1–2 linhas, desenhado de baixo para cima.
  ctx.font = "400 108px 'Bebas Neue'";
  const lineH = 104;
  const linhasTitulo = wrapText(ctx, summary.nomeLocal, ART_WIDTH - P * 2, 2);
  const tituloBaseBaseline = legendaBaseline - 56;
  ctx.fillStyle = palette.text;
  for (let i = linhasTitulo.length - 1, b = tituloBaseBaseline; i >= 0; i--, b -= lineH) {
    ctx.fillText(linhasTitulo[i], P, b);
  }
  const tituloTopBaseline = tituloBaseBaseline - (linhasTitulo.length - 1) * lineH;

  // 6d) Meta (nível • data) acima do título, com um pequeno risco de acento.
  const metaBaseline = tituloTopBaseline - 118;
  ctx.fillStyle = palette.accent;
  roundRect(ctx, P, metaBaseline - 46, 90, 8, 4);
  ctx.fill();
  ctx.fillStyle = palette.textMuted;
  ctx.font = "600 34px 'Inter'";
  ctx.fillText(`${rotuloNivel(summary.nivel)}  •  ${formatarData(summary.data)}`, P, metaBaseline);
}

/*
 * Converte o canvas numa imagem (Blob). type 'image/png' (padrão, com
 * transparência) ou 'image/jpeg' (menor, qualidade ~0.92). Rejeita se o canvas
 * estiver "tainted" por CORS (ver loadImageFromUrl) ou se o toBlob falhar.
 */
export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: 'image/png' | 'image/jpeg' = 'image/png',
  quality = 0.92,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Não foi possível gerar a imagem.'))),
      type,
      type === 'image/jpeg' ? quality : undefined,
    );
  });
}
