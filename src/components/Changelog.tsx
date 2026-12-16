import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';

export default function Changelog({ closeModal }: { closeModal: () => void }) {
  return (
    <Dialog open onOpenChange={closeModal}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle># Novidades</DialogTitle>
            </DialogHeader>

            <ul className="text-sm space-y-2">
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

            <Button onClick={closeModal}>Entendi</Button>

          </DialogContent>
        </Dialog>
  );
}