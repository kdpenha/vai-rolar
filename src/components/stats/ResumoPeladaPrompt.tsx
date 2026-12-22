import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useFinishedPeladas } from '@/hooks/use-finished-peladas';

/*
 * ResumoPeladaPrompt — modal (estilo changelog) que aparece ao abrir o app
 * quando uma pelada que o usuário jogou ACABOU DE ENCERRAR, perguntando se ele
 * quer GERAR O RESUMO dela para postar nas redes sociais.
 *
 * Fluxo:
 *   - "Gerar resumo" leva ao estúdio de arte (/jogo/:id/arte), o mesmo destino do
 *     ShareActivityButton (ver helpful/compartilhar-atividade-proposta.md).
 *   - "Agora não" apenas fecha.
 *   - Nos dois casos a pelada é marcada como "já avisada" (localStorage), então o
 *     aviso NÃO volta a aparecer para aquela pelada — diferente do banner de
 *     estatística ao vivo (LivePeladaStatsBanner), que reaparece a cada sessão.
 *     Aqui o encerramento é um evento único, então avisar uma vez só basta.
 *
 * Mostra UMA pelada por vez (a mais recente ainda não avisada); se houver mais de
 * uma encerrada na janela, a próxima aparece na próxima abertura do app.
 *
 * `enabled` permite ao pai (Home) segurar o aviso enquanto o changelog está
 * aberto, para os dois modais não brigarem pela tela.
 */

// Chave de "já avisei sobre o resumo desta pelada" (persistente — uma vez só).
function seenKey(courtId: string): string {
  return `resumo_prompt_seen_${courtId}`;
}

export default function ResumoPeladaPrompt({ enabled = true }: { enabled?: boolean }) {
  const navigate = useNavigate();
  const { peladas } = useFinishedPeladas();
  // localStorage não dispara re-render; este contador muda (não só re-renderiza)
  // para o useMemo recomputar e avançar para a próxima pelada ao dispensar.
  const [dispensadas, setDispensadas] = useState(0);

  // A primeira pelada encerrada que o usuário ainda não viu o aviso.
  const alvo = useMemo(
    () => peladas.find((p) => localStorage.getItem(seenKey(p.id)) !== '1') ?? null,
    // `peladas` muda de identidade a cada carga; `dispensadas` força recomputar
    // após marcar uma como vista (a leitura de localStorage não é reativa).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [peladas, dispensadas],
  );

  if (!enabled || !alvo) return null;

  // Marca a pelada como avisada para não perguntar de novo sobre ela.
  const marcarVista = () => {
    localStorage.setItem(seenKey(alvo.id), '1');
    setDispensadas((n) => n + 1);
  };

  const gerarResumo = () => {
    marcarVista();
    navigate(`/jogo/${alvo.id}/arte`);
  };

  return (
    // onOpenChange dispara ao clicar fora / Esc / X -> trata como "agora não".
    <Dialog open onOpenChange={(open) => !open && marcarVista()}>
      <DialogContent className="flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Sua pelada acabou!
          </DialogTitle>
          <DialogDescription>
            A pelada em <strong className="text-foreground">{alvo.nome_local}</strong> foi
            encerrada. Quer gerar um resumo com as estatísticas para postar nas suas redes?
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <Button onClick={gerarResumo} className="sm:flex-1">
            <Sparkles className="mr-1.5 h-4 w-4" />
            Gerar resumo
          </Button>
          <Button variant="ghost" onClick={marcarVista} className="sm:flex-1">
            Agora não
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
