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
              <li>• As estatísticas agora são <strong>por partida</strong>! A pelada vira várias partidas (jogo até X pontos) e cada um lança seus números em cada uma — o organizador cria as partidas e você escolhe seu time (A/B)</li>
              <li>• Pra ser justo com quem joga mais tempo, cestinha, <strong>MVP</strong> e rankings passaram a ser pela <strong>média por partida</strong> (o total continua aparecendo como contexto)</li>
              <li>• O <strong>placar tem teto</strong>: a soma dos pontos do seu time numa partida não pode passar do alvo (ex.: 16)</li>
              <li>• Denúncia de número falso agora é <strong>por partida</strong> — some só o lançamento daquela partida</li>
              <li>• Tocar no card de uma pelada <strong>rolando agora</strong> leva <strong>direto para as estatísticas</strong> dela</li>
            </ul>

            {/* shrink-0: o botão fica sempre visível na base, fora da área que rola. */}
            <Button onClick={closeModal} className="shrink-0">Entendi</Button>

          </DialogContent>
        </Dialog>
  );
}