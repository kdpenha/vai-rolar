import { Share2, MessageCircle, Link as LinkIcon, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { toast } from '@/hooks/use-toast';
import {
  canNativeShare,
  nativeShare,
  whatsappShareUrl,
  copyToClipboard,
} from '@/lib/share';

/*
 * ShareButton — botão reutilizável de "Compartilhar jogo".
 *
 * Abre um menu (shadcn DropdownMenu) com os canais de compartilhamento:
 *   - "Compartilhar…" (só aparece quando a Web Share API nativa existe — no
 *     celular abre a folha nativa do sistema, que já lista WhatsApp, Instagram,
 *     etc.);
 *   - "WhatsApp" (fallback universal via link wa.me, funciona no desktop e no
 *     mobile sem Web Share);
 *   - "Copiar link" (copia o deep link do jogo para a área de transferência).
 *
 * O componente é "burro": recebe pronto o `url` (deep link) e o `text`
 * (mensagem de convite). Quem monta esses valores é quem usa o botão
 * (CourtCard, CourtDetail), com os helpers de src/lib/share.ts.
 *
 * Usa apenas tokens semânticos do design system — funciona em tema claro/escuro.
 */

interface Props {
  // Deep link absoluto do jogo (ex.: https://site/jogo/<id>).
  url: string;
  // Título curto (usado pela Web Share API nativa).
  title: string;
  // Mensagem de convite (usada na Web Share e no WhatsApp).
  text: string;
  // Permite ajustar o visual conforme o contexto (card x página).
  variant?: 'ghost' | 'outline' | 'secondary' | 'default';
  size?: 'sm' | 'default';
  className?: string;
}

export default function ShareButton({
  url,
  title,
  text,
  variant = 'ghost',
  size = 'sm',
  className,
}: Props) {
  // Calculado uma vez na renderização: no browser navigator já existe.
  const temShareNativo = canNativeShare();

  // Abre a folha de compartilhamento nativa; se o usuário cancelar não faz nada,
  // e se por algum motivo a API falhar, cai para copiar o link.
  const handleNativo = async () => {
    const resultado = await nativeShare({ title, text, url });
    if (resultado === 'unsupported') {
      await handleCopiar();
    }
  };

  // Abre o WhatsApp (app ou web) com a mensagem + link já preenchidos.
  const handleWhatsApp = () => {
    window.open(whatsappShareUrl(text, url), '_blank', 'noopener,noreferrer');
  };

  // Copia o deep link e confirma com um toast (ou avisa se falhou).
  const handleCopiar = async () => {
    const ok = await copyToClipboard(url);
    toast(
      ok
        ? { title: 'Link copiado!', description: 'Cole onde quiser para convidar a galera.' }
        : { title: 'Não foi possível copiar', description: url, variant: 'destructive' },
    );
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant={variant} size={size} className={className} aria-label="Compartilhar jogo">
          <Share2 className="h-4 w-4" />
          <span className="ml-1 hidden sm:inline">Compartilhar</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {temShareNativo && (
          <DropdownMenuItem onClick={handleNativo}>
            <Send className="mr-2 h-4 w-4" />
            Compartilhar…
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={handleWhatsApp}>
          <MessageCircle className="mr-2 h-4 w-4" />
          WhatsApp
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleCopiar}>
          <LinkIcon className="mr-2 h-4 w-4" />
          Copiar link
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
