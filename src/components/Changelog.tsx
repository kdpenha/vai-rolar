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
              <li>• O resumo da pelada agora aceita <strong>vídeo</strong>, não só foto — e vai direto pro <strong>Instagram Stories</strong> com as suas estatísticas por cima, <strong>sem perder qualidade</strong></li>
              <li>• Lançamos o <strong>app para Android</strong>! Baixe no menu ⚙️ <strong>Configurações → Baixar app</strong> — é ele que manda o vídeo direto pro Stories (no site e no iPhone, o app baixa o template + o vídeo pra você sobrepor)</li>
              <li>• No fim do basquete, quem jogou pode votar no <strong>Fominha</strong> e no <strong>Joga sujo</strong> — os votos tiram peso na corrida de <strong>MVP</strong> (2 votos −10%, 3 votos −15%, 4+ votos −20%)</li>
              <li>• Agora dá pra lançar <strong>roubos de bola</strong> e <strong>tocos</strong> nas estatísticas — e eles também contam pro <strong>MVP</strong> (peso 1 cada, como pontos e rebotes)</li>
              <li>• Quando uma pelada que você jogou <strong>acaba</strong>, o app pergunta se você quer <strong>gerar o resumo</strong> pra postar nas redes</li>
              <li>• As estatísticas são <strong>por partida</strong>: a pelada vira várias partidas (jogo até X pontos) e cada um lança seus números em cada uma, escolhendo seu time (A/B)</li>
              <li>• Cestinha, <strong>MVP</strong> e rankings são pela <strong>média por partida</strong> (o total continua como contexto)</li>
              <li>• O <strong>placar tem teto</strong>: a soma dos pontos do seu time numa partida não pode passar do alvo (ex.: 16)</li>
            </ul>

            {/* shrink-0: o botão fica sempre visível na base, fora da área que rola. */}
            <Button onClick={closeModal} className="shrink-0">Entendi</Button>

          </DialogContent>
        </Dialog>
  );
}