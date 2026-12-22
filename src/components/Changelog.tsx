import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';

export default function Changelog({ closeModal }: { closeModal: () => void }) {
  return (
    <Dialog open onOpenChange={closeModal}>
          {/* Limita a altura a 85% da viewport e organiza em coluna flex:
              o cabeçalho e o botão "Entendi" ficam fixos e a lista rola por dentro
              (overflow-y-auto). Sem isso, em telas de celular a lista longa transbordava
              a tela e escondia o X e o botão, deixando o modal impossível de fechar. */}
          <DialogContent className="flex flex-col max-h-[85dvh]">
            <DialogHeader>
              <DialogTitle># Novidades</DialogTitle>
            </DialogHeader>

            {/* flex-1 + min-h-0 permitem que a lista encolha e role dentro do modal. */}
            <ul className="text-sm space-y-2 overflow-y-auto flex-1 min-h-0 pr-1">
              <li>• Agora dá para <strong>gerar um resumo da pelada para compartilhar</strong> no story: escolha uma <strong>foto</strong> de fundo e a arte sai com <strong>seus números</strong> (pontos, assistências, rebotes e bolas de 3) — toque em <strong>Gerar resumo</strong> na pelada encerrada ou na aba de estatísticas do recorrente</li>
              <li>• Os <strong>números agora só podem ser lançados/editados enquanto a pelada rola</strong>: quando ela encerra (ao terminar ou 5h depois do início), eles <strong>travam</strong> e aí sim libera o resumo para compartilhar</li>
            </ul>

            {/* shrink-0: o botão fica sempre visível na base, fora da área que rola. */}
            <Button onClick={closeModal} className="shrink-0">Entendi</Button>

          </DialogContent>
        </Dialog>
  );
}