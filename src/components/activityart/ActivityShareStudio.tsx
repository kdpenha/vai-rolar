import { useEffect, useRef, useState } from 'react';
import { MapPin, Download, Share2, Loader2, BarChart3, Film } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { ActivitySummary } from '@/types/activitySummary';
import {
  TEMPLATE_PADRAO,
  STAT_BASES,
  STAT_BASES_PADRAO,
  MAX_TILES,
  tilesDaSelecao,
  type StatBase,
} from '@/lib/activityart/templates';
import {
  ensureFonts,
  loadImageFromFile,
  loadImageFromUrl,
  renderActivityArt,
  canvasToBlob,
} from '@/lib/activityart/renderToCanvas';
import { escolherEstrategia, gerarStickerPng, extensaoDoMime } from '@/lib/activityart/exportTarget';
import { ShareToStories, podeShareToStories, blobParaBase64 } from '@/lib/activityart/shareToStories';
import { siteConfig } from '@/components/config/site';
import { canShareFiles, shareFiles, downloadBlob } from '@/lib/share';

/*
 * ActivityShareStudio — estúdio de composição da arte de compartilhamento
 * ("Compartilhar atividade").
 *
 * Fluxo: escolher um fundo (FOTO ou VÍDEO da galeria, ou a foto da quadra) → ver
 * o preview → compartilhar/baixar. O preview é fiel ao que sai:
 *  - FOTO/sem mídia: o próprio <canvas> 1080×1920 (arte achatada);
 *  - VÍDEO: o <video> de fundo + o <canvas> transparente (só o template) por cima.
 *
 * Exportação escolhida por plataforma (ver lib/activityart/exportTarget.ts):
 *  - Android nativo (Capacitor) → Modelo 2: mídia original + sticker PNG; o
 *    Instagram compõe (vídeo NÃO re-encodado, qualidade intacta) via o bridge
 *    `ShareToStories`.
 *  - Web/PWA foto → Modelo 1: foto + template achatados num PNG (como sempre).
 *  - Web/PWA/iPhone vídeo → "Caminho C": baixa o template (PNG transparente) + o
 *    vídeo original; o usuário sobrepõe o template no editor do Instagram Stories
 *    (sem re-encode, sem perder qualidade). iOS nativo fica para quando houver
 *    Apple Developer.
 */

interface Props {
  summary: ActivitySummary;
}

// Gera um nome de arquivo amigável a partir do nome da quadra.
function slugLocal(nomeLocal: string): string {
  return (
    nomeLocal
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // tira acentos
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase()
      .slice(0, 40) || 'pelada'
  );
}

export default function ActivityShareStudio({ summary }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Imagem de fundo carregada (null = só o card escuro de marca, ou modo vídeo).
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  // Modo vídeo: URL local do <video> de preview + o fundo é um vídeo?
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [bgIsVideo, setBgIsVideo] = useState(false);
  // Bytes originais do fundo (foto/vídeo) — usados nos caminhos de sticker
  // (nativo e Caminho C), onde a mídia vai intacta (sem achatar).
  const [bgBlob, setBgBlob] = useState<Blob | null>(null);
  const [bgMime, setBgMime] = useState<string | null>(null);

  const [fontsReady, setFontsReady] = useState(false);
  // Trava enquanto carrega a foto da quadra (CORS/rede) ou exporta.
  const [carregandoFundo, setCarregandoFundo] = useState(false);
  const [exportando, setExportando] = useState(false);
  // Estatísticas que o usuário escolheu mostrar no card (até MAX_TILES).
  const [bases, setBases] = useState<StatBase[]>(STAT_BASES_PADRAO);

  // Liga/desliga uma estatística na arte: nunca deixa ficar sem nenhuma e não
  // passa do limite de tiles (os botões já ficam desabilitados ao bater no máximo).
  const alternarBase = (base: StatBase) => {
    setBases((atual) => {
      if (atual.includes(base)) {
        return atual.length === 1 ? atual : atual.filter((b) => b !== base);
      }
      return atual.length >= MAX_TILES ? atual : [...atual, base];
    });
  };

  // Carrega as fontes da marca uma vez (para o texto sair certo no canvas).
  useEffect(() => {
    ensureFonts().then(() => setFontsReady(true));
  }, []);

  // Revoga o object URL do vídeo ao trocar/desmontar (evita vazar memória).
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  // Redesenha sempre que algo relevante muda. No modo vídeo o canvas é o STICKER
  // (transparente, só o template) sobreposto ao <video>; senão é a arte achatada.
  useEffect(() => {
    if (!canvasRef.current) return;
    renderActivityArt({
      canvas: canvasRef.current,
      summary,
      template: TEMPLATE_PADRAO,
      image: bgIsVideo ? null : image,
      tiles: tilesDaSelecao(bases, summary),
      transparente: bgIsVideo,
    });
  }, [image, fontsReady, summary, bases, bgIsVideo]);

  // Substitui o vídeo de preview, revogando o object URL anterior.
  const trocarVideoUrl = (nova: string | null) => {
    setVideoUrl((antiga) => {
      if (antiga) URL.revokeObjectURL(antiga);
      return nova;
    });
  };

  // Fundo vindo da galeria/câmera (File local — origem segura, sem CORS). Aceita
  // FOTO ou VÍDEO: vídeo entra no modo "sticker" (template por cima).
  const aoEscolherArquivo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // permite reescolher o mesmo arquivo depois
    if (!file) return;
    setCarregandoFundo(true);
    try {
      if (file.type.startsWith('video/')) {
        setImage(null);
        setBgBlob(file);
        setBgMime(file.type);
        setBgIsVideo(true);
        trocarVideoUrl(URL.createObjectURL(file));
      } else {
        const img = await loadImageFromFile(file);
        trocarVideoUrl(null);
        setBgIsVideo(false);
        setImage(img);
        setBgBlob(file);
        setBgMime(file.type);
      }
    } catch (err) {
      toast({
        title: 'Mídia inválida',
        description: err instanceof Error ? err.message : 'Tente outra foto ou vídeo.',
        variant: 'destructive',
      });
    } finally {
      setCarregandoFundo(false);
    }
  };

  // Fundo usando a foto da quadra (URL remota — depende de CORS no Storage).
  const usarFotoDaQuadra = async () => {
    if (!summary.fotoQuadra) return;
    setCarregandoFundo(true);
    try {
      const img = await loadImageFromUrl(summary.fotoQuadra);
      trocarVideoUrl(null);
      setBgIsVideo(false);
      setImage(img);
      // Bytes p/ o caminho nativo (sticker); se o fetch falhar por CORS, segue só
      // com o achatado (que usa o próprio canvas, não precisa do blob).
      try {
        const resp = await fetch(summary.fotoQuadra, { mode: 'cors' });
        const blob = await resp.blob();
        setBgBlob(blob);
        setBgMime(blob.type || 'image/jpeg');
      } catch {
        setBgBlob(null);
        setBgMime(null);
      }
    } catch {
      toast({
        title: 'Não deu para usar a foto da quadra',
        description: 'Escolha uma foto da galeria para montar a arte.',
        variant: 'destructive',
      });
    } finally {
      setCarregandoFundo(false);
    }
  };

  // Gera o Blob da arte ACHATADA (foto + template) a partir do canvas (PNG).
  const gerarFlatBlob = async (): Promise<Blob | null> => {
    if (!canvasRef.current) return null;
    try {
      return await canvasToBlob(canvasRef.current, 'image/png');
    } catch {
      // Caso típico: canvas "tainted" por CORS (foto da quadra sem headers).
      toast({
        title: 'Não foi possível gerar a imagem',
        description: 'Tente usar uma foto da galeria.',
        variant: 'destructive',
      });
      return null;
    }
  };

  // Caminho C (vídeo no web/iPhone): baixa o template (PNG transparente) + o
  // vídeo original e explica como sobrepor no Instagram Stories.
  const exportarManualSticker = async () => {
    const sticker = await gerarStickerPng(summary, TEMPLATE_PADRAO, tilesDaSelecao(bases, summary));
    const slug = slugLocal(summary.nomeLocal);
    downloadBlob(sticker, `vai-rolar-${slug}-template.png`);
    if (bgBlob) downloadBlob(bgBlob, `vai-rolar-${slug}.${extensaoDoMime(bgMime)}`);
    toast({
      title: 'Template e mídia baixados',
      description:
        'No Instagram Stories, poste o vídeo e adicione o template (PNG) por cima como figurinha. A qualidade do vídeo fica intacta.',
    });
  };

  // Caminho nativo (Android): entrega mídia original + sticker; o Instagram compõe.
  const exportarNativo = async () => {
    if (!bgBlob || !bgMime) {
      // Sem bytes do fundo (ex.: CORS da foto da quadra): cai no achatado.
      await exportarFotoAchatada();
      return;
    }
    const sticker = await gerarStickerPng(summary, TEMPLATE_PADRAO, tilesDaSelecao(bases, summary));
    try {
      await ShareToStories.shareToInstagramStories({
        backgroundBase64: await blobParaBase64(bgBlob),
        backgroundMime: bgMime,
        stickerBase64: await blobParaBase64(sticker),
        appId: siteConfig.facebookAppId,
      });
    } catch {
      // Instagram ausente/falhou: cai no Caminho C (baixar template + mídia).
      toast({
        title: 'Não foi possível abrir o Instagram',
        description: 'Baixamos o template e a mídia para você postar manualmente.',
      });
      await exportarManualSticker();
    }
  };

  // Modelo 1 (foto achatada): compartilha o PNG único pela folha nativa / baixa.
  const exportarFotoAchatada = async () => {
    const blob = await gerarFlatBlob();
    if (!blob) return;
    const file = new File([blob], `vai-rolar-${slugLocal(summary.nomeLocal)}.png`, {
      type: 'image/png',
    });
    if (canShareFiles([file])) {
      const r = await shareFiles({ files: [file], title: summary.nomeLocal, text: 'Minha pelada no Vai Rolar?' });
      if (r === 'unsupported') downloadBlob(blob, file.name);
    } else {
      downloadBlob(blob, file.name);
      toast({
        title: 'Imagem baixada',
        description: 'Seu aparelho não abre o compartilhamento direto — poste a imagem salva.',
      });
    }
  };

  // Compartilhar: decide o caminho pela plataforma + tipo de mídia.
  const compartilhar = async () => {
    setExportando(true);
    try {
      const estrategia = escolherEstrategia(bgIsVideo);
      if (estrategia === 'nativo-sticker' && (bgBlob || bgIsVideo)) {
        await exportarNativo();
      } else if (bgIsVideo) {
        await exportarManualSticker();
      } else {
        await exportarFotoAchatada();
      }
    } finally {
      setExportando(false);
    }
  };

  // Baixar: fallback universal. Vídeo → template + vídeo (Caminho C); foto → PNG.
  const baixar = async () => {
    setExportando(true);
    try {
      if (bgIsVideo) {
        await exportarManualSticker();
      } else {
        const blob = await gerarFlatBlob();
        if (blob) downloadBlob(blob, `vai-rolar-${slugLocal(summary.nomeLocal)}.png`);
      }
    } finally {
      setExportando(false);
    }
  };

  // Dica de ajuda embaixo das ações, conforme a plataforma/mídia.
  const dicaExport = bgIsVideo
    ? podeShareToStories()
      ? 'Vídeo vai direto pro Instagram Stories com o template por cima — qualidade intacta.'
      : 'Vídeo: baixamos o template (PNG) e o seu vídeo para você sobrepor no Instagram Stories.'
    : 'Foto: a arte sai como uma imagem única pronta para postar.';

  return (
    <div className="space-y-5">
      {/* Preview: no modo vídeo, <video> de fundo + canvas (sticker) por cima. */}
      <div className="flex justify-center">
        <div className="relative w-full max-w-[300px] overflow-hidden rounded-2xl border border-border/60 bg-muted/30 shadow-lg">
          {videoUrl && (
            <video
              ref={videoRef}
              src={videoUrl}
              className="absolute inset-0 h-full w-full object-cover"
              autoPlay
              loop
              muted
              playsInline
            />
          )}
          <canvas
            ref={canvasRef}
            className="relative block h-auto w-full"
            aria-label="Prévia da arte da pelada"
          />
          {carregandoFundo && (
            <div className="absolute inset-0 grid place-items-center bg-background/50 backdrop-blur-sm">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          )}
        </div>
      </div>

      {/* Escolha de quais estatísticas aparecem no card (até MAX_TILES). */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
            <BarChart3 className="h-4 w-4 text-primary" /> Estatísticas na arte
          </p>
          <span className="text-xs text-muted-foreground">{bases.length}/{MAX_TILES}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {STAT_BASES.map((info) => {
            const ativa = bases.includes(info.base);
            const noMax = !ativa && bases.length >= MAX_TILES;
            return (
              <Button
                key={info.base}
                type="button"
                variant={ativa ? 'default' : 'outline'}
                size="sm"
                disabled={noMax}
                onClick={() => alternarBase(info.base)}
              >
                {info.label}
              </Button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          Escolha até {MAX_TILES} números para o card.{' '}
          {summary.meusNumeros
            ? 'São os seus números nesta pelada.'
            : 'Enquanto você não lançar os seus, mostramos o total da pelada.'}
        </p>
      </div>

      {/* Escolha de fundo (foto ou vídeo) */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">Fundo da arte</p>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={aoEscolherArquivo}
          />
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Film className="mr-1.5 h-4 w-4" />
            Escolher foto/vídeo
          </Button>
          {summary.fotoQuadra && (
            <Button variant="outline" size="sm" onClick={usarFotoDaQuadra}>
              <MapPin className="mr-1.5 h-4 w-4" />
              Foto da quadra
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Sem fundo, a arte usa o visual padrão do Vai Rolar?. A mídia fica só no seu
          aparelho até você compartilhar.
        </p>
      </div>

      {/* Ações de exportação */}
      <div className="flex flex-wrap gap-2">
        <Button onClick={compartilhar} disabled={exportando}>
          {exportando ? (
            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
          ) : (
            <Share2 className="mr-1.5 h-4 w-4" />
          )}
          Compartilhar
        </Button>
        <Button variant="outline" onClick={baixar} disabled={exportando}>
          <Download className="mr-1.5 h-4 w-4" />
          Baixar
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{dicaExport}</p>
    </div>
  );
}
