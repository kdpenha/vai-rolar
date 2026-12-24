import { ActivitySummary } from '@/types/activitySummary';
import { ArtTemplate, StatTileKey } from './templates';
import { renderActivityArt, canvasToBlob, ART_WIDTH, ART_HEIGHT } from './renderToCanvas';
import { isAndroidNativo } from '@/lib/platform';

/*
 * exportTarget — decide COMO a arte é exportada, por plataforma e tipo de mídia.
 *
 * Dois modelos (ver helpful/compartilhar-atividade-proposta.md §4):
 *  - Modelo 1 (achatar): fundo + template num único arquivo. Usado para FOTO no
 *    web/PWA. Já existe no fluxo atual (canvas do preview → canvasToBlob).
 *  - Modelo 2 (Instagram compõe): entrega duas camadas — a mídia ORIGINAL
 *    (foto/vídeo, intacta) + o template como PNG TRANSPARENTE (sticker). Sem
 *    re-encode → qualidade preservada. Só em app nativo (Android via Capacitor).
 *
 * Para VÍDEO:
 *  - Android nativo → Modelo 2 (share-to-stories nativo).
 *  - web/PWA/iPhone → "Caminho C": baixa o sticker PNG + o vídeo original; o
 *    usuário sobrepõe manualmente no editor do Instagram Stories (sem re-encode).
 */

// Estratégia escolhida para um dado contexto.
export type EstrategiaExport =
  | 'foto-achatada'      // Modelo 1: foto + template num PNG único (web)
  | 'nativo-sticker'     // Modelo 2: mídia original + sticker PNG (Android nativo)
  | 'manual-sticker';    // Caminho C: sticker PNG + mídia separados (web/iPhone)

/*
 * Decide a estratégia a partir do tipo de fundo e da plataforma.
 * - foto no web            → achatar (Modelo 1, como hoje);
 * - vídeo ou foto no nativo → sticker (Modelo 2, Instagram compõe);
 * - vídeo no web/iPhone    → sticker manual (Caminho C).
 */
export function escolherEstrategia(ehVideo: boolean): EstrategiaExport {
  if (isAndroidNativo()) return 'nativo-sticker';
  if (ehVideo) return 'manual-sticker';
  return 'foto-achatada';
}

/*
 * Gera o STICKER: desenha só o template sobre fundo transparente num canvas
 * offscreen 1080×1920 e devolve um PNG com alpha. Reaproveita o renderActivityArt
 * (transparente:true) — mesma arte do preview, sem a mídia.
 */
export async function gerarStickerPng(
  summary: ActivitySummary,
  template: ArtTemplate,
  tiles: StatTileKey[],
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = ART_WIDTH;
  canvas.height = ART_HEIGHT;
  renderActivityArt({ canvas, summary, template, image: null, tiles, transparente: true });
  return canvasToBlob(canvas, 'image/png');
}

// Extensão de arquivo a partir do MIME da mídia (para nomear o download no
// Caminho C). Cobre os formatos comuns de foto/vídeo; cai em 'mp4'/'jpg'.
export function extensaoDoMime(mime: string | null): string {
  if (!mime) return 'bin';
  const mapa: Record<string, string> = {
    'video/mp4': 'mp4',
    'video/quicktime': 'mov',
    'video/webm': 'webm',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  };
  if (mapa[mime]) return mapa[mime];
  if (mime.startsWith('video/')) return 'mp4';
  if (mime.startsWith('image/')) return 'jpg';
  return 'bin';
}
