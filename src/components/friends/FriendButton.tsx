import { useState } from 'react';
import { UserPlus, UserCheck, UserX, Check, Clock, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { toast } from '@/hooks/use-toast';
import { emitFriendshipsChanged } from '@/hooks/use-incoming-requests';
import { FriendshipInfo } from '@/types/friend';
import {
  sendFriendRequest,
  acceptFriendRequest,
  removeFriendship,
} from '@/services/supabase/friends';

/*
 * FriendButton — botão de amizade reutilizável (usado na busca de usuários e na
 * página de perfil de um jogador).
 *
 * É CONTROLADO: o pai informa a situação atual (`info`) e, a cada ação, o botão
 * chama `onChanged` para o pai recarregar os dados (e, com isso, atualizar `info`).
 * Assim não duplicamos o estado da relação em dois lugares.
 *
 * O que mostra, conforme a situação (sempre relativa ao usuário atual):
 *   - sem relação            -> "Adicionar"  (envia convite)
 *   - convite que EU enviei  -> "Solicitado" (clicar cancela o convite)
 *   - convite PARA mim       -> "Aceitar" + "Recusar"
 *   - já somos amigos        -> "Amigos"     (clicar desfaz a amizade)
 *
 * Não aparece para o próprio usuário nem para visitante deslogado (sem
 * currentUserId) — nesses casos renderiza null.
 */

interface FriendButtonProps {
  currentUserId: string | null | undefined; // usuário logado (null/undefined = deslogado)
  targetUserId: string;                      // dono do perfil / resultado da busca
  info: FriendshipInfo | null;               // relação atual com o alvo (null = nenhuma)
  onChanged: () => void;                      // pai recarrega a lista/relação
  size?: 'sm' | 'default';
  className?: string;
}

export default function FriendButton({
  currentUserId,
  targetUserId,
  info,
  onChanged,
  size = 'sm',
  className,
}: FriendButtonProps) {
  const [busy, setBusy] = useState(false);

  // Nada a fazer para visitante deslogado ou no próprio perfil.
  if (!currentUserId || currentUserId === targetUserId) return null;

  // Executa uma ação assíncrona travando o botão e avisando o pai ao final.
  // Em caso de erro, além do título genérico (`falha`), mostramos a MENSAGEM
  // real do Supabase na descrição do toast e logamos no console — assim um erro
  // de backend (RLS, gatilho, constraint) deixa de ser invisível e dá para
  // diagnosticar por que o convite não foi enviado/aceito.
  async function run(
    fn: () => Promise<{ error: unknown }>,
    sucesso: string,
    falha: string,
  ) {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);

    if (error) {
      // error vem do supabase-js como { message, details, hint, code }.
      const msg =
        error && typeof error === 'object' && 'message' in error
          ? String((error as { message?: unknown }).message ?? '')
          : '';
      console.error('[FriendButton] ação de amizade falhou:', error);
      toast({
        title: falha,
        description: msg || undefined,
        variant: 'destructive',
      });
      return;
    }
    toast({ title: sucesso });
    onChanged();
    // Avisa o badge do Header (e qualquer ouvinte) para recontar os convites.
    emitFriendshipsChanged();
  }

  const spinner = <Loader2 className="h-4 w-4 animate-spin" />;

  // Já somos amigos: desfazer a amizade EXIGE confirmação (AlertDialog), para
  // não remover alguém por um toque acidental.
  if (info?.status === 'accepted') {
    return (
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            type="button"
            size={size}
            variant="outline"
            disabled={busy}
            className={className}
            title="Desfazer amizade"
          >
            {busy ? spinner : <UserCheck className="h-4 w-4" />}
            <span className="ml-1.5">Amigos</span>
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desfazer amizade</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja desfazer esta amizade? Para voltar a serem amigos,
              alguém terá que enviar um novo convite.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() =>
                run(() => removeFriendship(info.id), 'Amizade desfeita.', 'Não deu para desfazer.')
              }
            >
              Sim, desfazer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  // Convite recebido: aceitar ou recusar.
  if (info?.status === 'pending' && info.direction === 'incoming') {
    return (
      <div className={`flex gap-2 ${className ?? ''}`}>
        <Button
          type="button"
          size={size}
          disabled={busy}
          onClick={() => run(() => acceptFriendRequest(info.id), 'Agora vocês são amigos!', 'Não deu para aceitar.')}
        >
          {busy ? spinner : <Check className="h-4 w-4" />}
          <span className="ml-1.5">Aceitar</span>
        </Button>
        <Button
          type="button"
          size={size}
          variant="ghost"
          disabled={busy}
          title="Recusar convite"
          onClick={() => run(() => removeFriendship(info.id), 'Convite recusado.', 'Não deu para recusar.')}
        >
          <UserX className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  // Convite que eu enviei e ainda está pendente: clicar cancela.
  if (info?.status === 'pending' && info.direction === 'outgoing') {
    return (
      <Button
        type="button"
        size={size}
        variant="outline"
        disabled={busy}
        className={className}
        title="Clique para cancelar o convite"
        onClick={() => run(() => removeFriendship(info.id), 'Convite cancelado.', 'Não deu para cancelar.')}
      >
        {busy ? spinner : <Clock className="h-4 w-4" />}
        <span className="ml-1.5">Solicitado</span>
      </Button>
    );
  }

  // Sem relação: enviar convite.
  return (
    <Button
      type="button"
      size={size}
      disabled={busy}
      className={className}
      onClick={() =>
        run(
          () => sendFriendRequest(currentUserId, targetUserId),
          'Convite enviado!',
          'Não deu para enviar o convite.',
        )
      }
    >
      {busy ? spinner : <UserPlus className="h-4 w-4" />}
      <span className="ml-1.5">Adicionar</span>
    </Button>
  );
}
