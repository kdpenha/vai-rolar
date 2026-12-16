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
              <li>• Reestilização geral do sistema</li>
              <li>• Agora dá para marcar <strong>peladas recorrentes</strong>: repetem toda semana, em um ou mais dias (ex.: terça e quinta)</li>
              <li>• Nova aba <strong>Minhas Recorrentes</strong> para gerenciar suas séries (pausar, editar, excluir)</li>
              <li>• Os feeds mostram só o <strong>próximo jogo</strong> de cada pelada recorrente, sem repetir a lista</li>
              <li>• Fotos grandes do celular agora são aceitas (ajustamos o tamanho automaticamente)</li>
              <li>• Agora dá para <strong>ver os jogos sem estar logado</strong> — crie conta só na hora de <strong>marcar presença</strong> ou criar um jogo</li>
            </ul>

            <DialogHeader>
              <DialogTitle># Correções</DialogTitle>
                <ul className="text-sm space-y-2">
                    <li>• A foto de perfil não some mais ao editar o perfil</li>
                </ul>
            </DialogHeader>

            <Button onClick={closeModal}>Entendi</Button>

          </DialogContent>
        </Dialog>
  );
}