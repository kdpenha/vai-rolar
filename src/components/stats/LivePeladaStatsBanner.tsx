import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLivePeladas } from '@/hooks/use-live-pelada';

/*
 * LivePeladaStatsBanner — faixa na Home que avisa quando há uma pelada "rolando"
 * em que o usuário está confirmado e o convida a INFORMAR SUA ESTATÍSTICA.
 *
 * Decisões (ver helpful/estatisticas-proposta.md, D5):
 *   - Aparece para peladas AVULSAS e RECORRENTES que estão rolando.
 *   - É dispensável POR SESSÃO (sessionStorage): some ao fechar, mas volta a
 *     aparecer quando o app é reaberto (nova sessão) — atende o "toda vez que eu
 *     entrar no app" sem incomodar no mesmo uso.
 *   - O CTA leva à página do jogo (/jogo/:id), onde a seção CourtStats deixa o
 *     jogador lançar os números.
 *
 * Só consulta/renderiza para usuário logado (o hook devolve vazio se deslogado).
 */

// Chave de dispensa por pelada, válida só nesta sessão do navegador.
function dismissKey(courtId: string): string {
  return `stats_banner_dismissed_${courtId}`;
}

export default function LivePeladaStatsBanner() {
  const navigate = useNavigate();
  const { peladas } = useLivePeladas();
  // sessionStorage não dispara re-render; este contador força o re-render ao dispensar.
  const [, force] = useState(0);

  const visiveis = peladas.filter((p) => sessionStorage.getItem(dismissKey(p.id)) !== '1');
  if (visiveis.length === 0) return null;

  const dispensar = (courtId: string) => {
    sessionStorage.setItem(dismissKey(courtId), '1');
    force((n) => n + 1);
  };

  return (
    <div className="mb-4 space-y-2">
      {visiveis.map((p) => (
        <div
          key={p.id}
          className="flex items-center gap-3 rounded-xl border border-live/40 bg-live/10 p-3"
        >
          <BarChart3 className="h-5 w-5 shrink-0 text-live" />
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">{p.nome_local}</span> está rolando! Já lançou os números das suas partidas?
          </p>
          <Button size="sm" className="shrink-0" onClick={() => navigate(`/jogo/${p.id}`)}>
            Lançar
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0 text-muted-foreground"
            aria-label="Dispensar aviso"
            onClick={() => dispensar(p.id)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}
