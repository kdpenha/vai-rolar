import { useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Trash2, User, MessageSquare, Send, LogIn } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { CourtCommentComAutor } from '@/types/courtComment';
import {
  getCourtComments,
  addCourtComment,
  deleteCourtComment,
} from '@/services/supabase/courtComments';

/*
 * CourtChat — fio de comentários (chat) de um jogo, para combinar detalhes.
 *
 * Mostra os comentários em ordem cronológica (mais antigos primeiro, como um
 * chat) e, para quem está logado, um campo para escrever. Qualquer usuário
 * autenticado pode comentar (regra aberta, coerente com os feeds públicos); a
 * RLS no backend é a fonte da verdade. Visitante deslogado vê os comentários e,
 * ao tentar escrever, é levado ao login (useRequireAuth).
 *
 * Excluir um comentário é permitido ao AUTOR do comentário e ao DONO do jogo
 * (modera o próprio fio) — a RLS também garante isso; `courtOwnerId` só decide
 * quando mostrar o botão de lixeira.
 *
 * A cada comentário publicado, o banco dispara um e-mail para quem está marcado
 * para jogar (ver a Edge Function email-comentario) — não há nada a fazer aqui.
 */

interface Props {
  courtId: string;      // jogo ao qual o chat pertence
  courtOwnerId: string; // dono do jogo (criado_por) — pode moderar o fio
}

export default function CourtChat({ courtId, courtOwnerId }: Props) {
  const { user } = useAuth();
  const { requireAuth } = useRequireAuth();

  const [comments, setComments] = useState<CourtCommentComAutor[]>([]);
  const [loading, setLoading] = useState(true);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const carregar = async () => {
    setLoading(true);
    const data = await getCourtComments(courtId);
    setComments(data);
    setLoading(false);
  };

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courtId]);

  const enviar = async () => {
    if (!user) return;
    const t = texto.trim();
    if (!t) {
      toast({ title: 'Escreva um comentário', variant: 'destructive' });
      return;
    }

    setEnviando(true);
    const { error } = await addCourtComment({ courtId, authorId: user.id, comentario: t });
    setEnviando(false);

    if (error) {
      toast({ title: 'Não deu para publicar o comentário', description: error.message, variant: 'destructive' });
      return;
    }

    setTexto('');
    carregar();
  };

  const excluir = async (id: string) => {
    setBusyId(id);
    const { error } = await deleteCourtComment(id);
    setBusyId(null);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Comentário removido' });
    carregar();
  };

  // Pode apagar este comentário: o autor dele ou o dono do jogo.
  const podeExcluir = (c: CourtCommentComAutor) =>
    !!user && (user.id === c.author_id || user.id === courtOwnerId);

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <MessageSquare className="h-5 w-5 text-primary" /> Combinar detalhes
      </h2>
      <p className="text-sm text-muted-foreground">
        Use o chat do jogo para acertar horário, bola e o que mais precisar.
      </p>

      {/* Lista de comentários (mais antigos primeiro, como um chat) */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : comments.length === 0 ? (
        <div className="py-8 text-center text-muted-foreground">
          <MessageSquare className="mx-auto mb-2 h-7 w-7 opacity-60" />
          <p className="text-sm">Nenhum comentário ainda. Puxe o papo!</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {comments.map((c) => (
            <li key={c.id} className="rounded-xl border border-border/50 bg-card p-3">
              <div className="flex items-start gap-3">
                {/* Avatar do autor */}
                <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary/10">
                  {c.autorFoto ? (
                    <img src={c.autorFoto} alt={c.autorNome ?? 'Autor'} className="h-full w-full object-cover" />
                  ) : (
                    <User className="h-8 w-8 p-2 text-primary" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{c.autorNome || 'Jogador'}</span>
                    {podeExcluir(c) && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 text-destructive"
                        disabled={busyId === c.id}
                        aria-label="Remover comentário"
                        onClick={() => excluir(c.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(c.created_at.replace(' ', 'T')), {
                      addSuffix: true,
                      locale: ptBR,
                    })}
                  </span>

                  <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-foreground">
                    {c.comentario}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Campo de escrita: logado escreve direto; deslogado é levado ao login */}
      {user ? (
        <div className="space-y-2 rounded-xl border border-border/50 bg-card p-4">
          <Textarea
            placeholder="Escreva um comentário…"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={3}
            maxLength={1000}
          />
          <div className="flex justify-end">
            <Button onClick={enviar} disabled={enviando}>
              <Send className="mr-1.5 h-4 w-4" />
              {enviando ? 'Publicando…' : 'Comentar'}
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" className="w-full" onClick={() => requireAuth(() => {})}>
          <LogIn className="mr-1.5 h-4 w-4" />
          Entre para comentar
        </Button>
      )}
    </section>
  );
}
