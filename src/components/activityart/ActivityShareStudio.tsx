import { useEffect, useRef, useState } from 'react';
import { ImagePlus, MapPin, Download, Share2, Loader2, BarChart3 } from 'lucide-react';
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
import { canShareFiles, shareFiles, downloadBlob } from '@/lib/share';

/*
 * ActivityShareStudio — estúdio de composição da arte de compartilhamento
 * ("Compartilhar atividade"), ETAPA 2 (MVP).
 *
 * Fluxo: escolher um fundo (foto da galeria ou a foto da quadra) → ver o preview
 * (que é o PRÓPRIO canvas 1080×1920, então é fiel ao que será exportado) →
 * compartilhar (folha nativa, que lista Instagram/Stories) ou baixar.
 *
 * ETAPA 2 usa UM template fixo e overlays em posição fixa. A edição
 * arrastável/redimensionável e a troca de templates entram na ETAPA 3.
 * O caminho de vídeo (template por cima via Instagram) é a FASE 2 (Capacitor).
 */

interface Props {
  summary: ActivitySummary;
}

// Gera um nome de arquivo amigável a partir do nome da quadra.
function nomeArquivo(nomeLocal: string): string {
  const slug = nomeLocal
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // tira acentos
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 40);
  return `vai-rolar-${slug || 'pelada'}.png`;
}

export default function ActivityShareStudio({ summary }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Imagem de fundo carregada (null = só o card escuro de marca).
  const [image, setImage] = useState<HTMLImageElement | null>(null);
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

  // Redesenha sempre que algo relevante muda (fundo, fontes prontas, resumo).
  useEffect(() => {
    if (!canvasRef.current) return;
    renderActivityArt({
      canvas: canvasRef.current,
      summary,
      template: TEMPLATE_PADRAO,
      image,
      tiles: tilesDaSelecao(bases, summary),
    });
  }, [image, fontsReady, summary, bases]);

  // Fundo vindo da galeria/câmera (File local — origem segura, sem CORS).
  const aoEscolherArquivo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // permite reescolher o mesmo arquivo depois
    if (!file) return;
    setCarregandoFundo(true);
    try {
      setImage(await loadImageFromFile(file));
    } catch (err) {
      toast({
        title: 'Imagem inválida',
        description: err instanceof Error ? err.message : 'Tente outra foto.',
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
      setImage(await loadImageFromUrl(summary.fotoQuadra));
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

  // Gera o Blob da arte a partir do canvas atual (PNG).
  const gerarBlob = async (): Promise<Blob | null> => {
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

  // Compartilhar: tenta a folha nativa (Instagram/Stories, WhatsApp…); se o
  // aparelho não aceitar arquivos, cai para o download.
  const compartilhar = async () => {
    setExportando(true);
    try {
      const blob = await gerarBlob();
      if (!blob) return;
      const file = new File([blob], nomeArquivo(summary.nomeLocal), { type: 'image/png' });

      if (canShareFiles([file])) {
        const r = await shareFiles({
          files: [file],
          title: summary.nomeLocal,
          text: 'Minha pelada no Vai Rolar?',
        });
        if (r === 'unsupported') downloadBlob(blob, file.name);
      } else {
        downloadBlob(blob, file.name);
        toast({
          title: 'Imagem baixada',
          description: 'Seu aparelho não abre o compartilhamento direto — poste a imagem salva.',
        });
      }
    } finally {
      setExportando(false);
    }
  };

  // Baixar a arte direto (fallback universal / desktop).
  const baixar = async () => {
    setExportando(true);
    try {
      const blob = await gerarBlob();
      if (blob) downloadBlob(blob, nomeArquivo(summary.nomeLocal));
    } finally {
      setExportando(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Preview = o próprio canvas (fiel ao que será exportado). */}
      <div className="flex justify-center">
        <div className="relative w-full max-w-[300px] overflow-hidden rounded-2xl border border-border/60 bg-muted/30 shadow-lg">
          <canvas
            ref={canvasRef}
            className="block h-auto w-full"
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

      {/* Escolha de fundo */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">Fundo da arte</p>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={aoEscolherArquivo}
          />
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
            <ImagePlus className="mr-1.5 h-4 w-4" />
            Escolher foto
          </Button>
          {summary.fotoQuadra && (
            <Button variant="outline" size="sm" onClick={usarFotoDaQuadra}>
              <MapPin className="mr-1.5 h-4 w-4" />
              Foto da quadra
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Sem fundo, a arte usa o visual padrão do Vai Rolar?. A foto fica só no seu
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
    </div>
  );
}
