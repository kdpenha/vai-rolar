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
              <li>• Agora dá para informar <strong>estatísticas em qualquer pelada</strong> (não só nas recorrentes): quando uma pelada que você confirmou estiver <strong>rolando</strong>, aparece um aviso na tela inicial para você <strong>lançar seus números</strong></li>
              <li>• Agora dá para <strong>adicionar amigos</strong>: busque jogadores pelo nome e envie um convite — toque no ícone <strong>Amigos</strong> no topo da tela</li>
              <li>• <strong>Mural de recados</strong> no perfil: deixe comentários no perfil dos seus amigos (como na Steam)</li>
              <li>• Em peladas <strong>recorrentes</strong>, agora dá para colocar um <strong>amigo como administrador</strong> junto de você (ele gerencia a série, mas <strong>não pode excluí-la</strong>)</li>
              <li>• Agora você pode <strong>instalar o Vai Rolar? no celular como um app</strong>: toque em <strong>Instalar</strong> no topo da tela (no iPhone, siga o passo a passo)</li>
              <li>• Agora dá para marcar <strong>peladas recorrentes</strong>: repetem toda semana, em um ou mais dias (ex.: terça e quinta)</li>
              <li>• <strong>Estatísticas</strong> por pelada <strong>(recorrente)</strong> no perfil público</li>
              <li>• Nova aba <strong>Minhas Recorrentes</strong> para gerenciar suas séries (pausar, editar, excluir)</li>
              <li>• Fotos grandes do celular agora são aceitas, para quadra e foto de perfil (ajustamos o tamanho automaticamente)</li>
              <li>• Agora dá para <strong>ver os jogos sem estar logado</strong> — crie conta só na hora de <strong>marcar presença</strong> ou criar um jogo</li>
              <li>• Nova <strong>página da pelada recorrente</strong>: toque no card de um jogo recorrente (ou em "Ver mais") para ver tudo num lugar só</li>
              <li>• <strong>MVP da semana automático</strong>: o sistema elege o destaque pelos números da semana, com visão das <strong>últimas 3 semanas</strong></li>
              <li>• Cada jogador pode informar suas <strong>estatísticas</strong> (pontos, assistências, rebotes e bolas de 3) nas peladas que jogou</li>
              <li>• <strong>Feedbacks</strong>: comente e dê uma nota de 1 a 5 para a pelada</li>
              <li>• <strong>Resumo da temporada</strong>: edições realizadas, média de confirmados, ranking de presença e artilharia</li>
              <li>• <strong>Reestilização</strong> geral do sistema</li>
            </ul>

            {/* shrink-0: o botão fica sempre visível na base, fora da área que rola. */}
            <Button onClick={closeModal} className="shrink-0">Entendi</Button>

          </DialogContent>
        </Dialog>
  );
}