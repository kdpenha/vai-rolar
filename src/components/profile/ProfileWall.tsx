import { useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Trash2, User, MessageSquare, Send, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { ProfileCommentComAutor } from '@/types/profileComment';
import {
  getProfileComments,
  addProfileComment,
  deleteProfileComment,
} from '@/services/supabase/profileComments';

/*
 * ProfileWall — mural de recados do perfil (estilo Steam).
 *
 * Mostra a lista de recados (autor, data e texto) e, para quem pode comentar,
 * um campo para deixar um recado. A regra "só amigos (ou o dono) comentam" é
 * garantida no backend pela RLS; aqui a prop `canComment` só decide se o campo
 * de escrita aparece:
 *   - canComment === true  -> exibe o formulário;
 *   - logado mas sem permissão (não é amigo) -> dica de que precisa ser amigo;
 *   - deslogado -> dica de que precisa entrar.
 *
 * Excluir um recado é permitido ao AUTOR do recado e ao DONO do mural (que
 * modera o próprio mural) — a RLS também garante isso.
 */

interface Props {
  profileId: string;   // dono do mural (perfil sendo visto)
  canComment: boolean; // o usuário atual pode postar neste mural?
}

export default function ProfileWall({ profileId, canComment }: Props) {
  const { user } = useAuth();

  const [comments, setComments] = useState<ProfileCommentComAutor[]>([]);
  const [loading, setLoading] = useState(true);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const carregar = async () => {
    setLoading(true);
    const data = await getProfileComments(profileId);
    setComments(data);
    setLoading(false);
  };

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  const enviar = async () => {
    if (!user) return;
    const t = texto.trim();
    if (!t) {
      toast({ title: 'Escreva um recado', variant: 'destructive' });
      return;
    }

    setEnviando(true);
    const { error } = await addProfileComment({ profileId, authorId: user.id, comentario: t });
    setEnviando(false);

    if (error) {
      toast({ title: 'Não deu para publicar o recado', description: error.message, variant: 'destructive' });
      return;
    }

    toast({ title: 'Recado publicado!' });
    setTexto('');
    carregar();
  };

  const excluir = async (id: string) => {
    setBusyId(id);
    const { error } = await deleteProfileComment(id);
    setBusyId(null);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Recado removido' });
    carregar();
  };

  // Pode apagar este recado: o autor dele ou o dono do mural.
  const podeExcluir = (c: ProfileCommentComAutor) =>
    !!user && (user.id === c.author_id || user.id === profileId);

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <MessageSquare className="h-5 w-5 text-primary" /> Mural de recados
      </h2>

      {/* Campo de escrita (só para quem pode comentar) */}
      {canComment ? (
        <div className="space-y-2 rounded-xl border border-border/50 bg-card p-4">
          <Textarea
            placeholder="Deixe um recado…"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={3}
            maxLength={1000}
          />
          <div className="flex justify-end">
            <Button onClick={enviar} disabled={enviando}>
              <Send className="mr-1.5 h-4 w-4" />
              {enviando ? 'Publicando…' : 'Publicar recado'}
            </Button>
          </div>
        </div>
      ) : (
        // Logado sem permissão = não são amigos; deslogado = precisa entrar.
        <p className="flex items-center gap-2 rounded-xl border border-dashed border-border/60 p-4 text-sm text-muted-foreground">
          <Users className="h-4 w-4 shrink-0" />
          {user
            ? 'Vocês precisam ser amigos para deixar um recado neste perfil.'
            : 'Entre e adicione como amigo para deixar um recado.'}
        </p>
      )}

      {/* Lista de recados */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : comments.length === 0 ? (
        <div className="py-8 text-center text-muted-foreground">
          <MessageSquare className="mx-auto mb-2 h-7 w-7 opacity-60" />
          <p className="text-sm">Nenhum recado ainda.</p>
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
                        aria-label="Remover recado"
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
    </section>
  );
}
