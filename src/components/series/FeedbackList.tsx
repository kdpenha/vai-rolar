import { useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Star, Trash2, User, MessageSquare } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';
import { FeedbackComAutor } from '@/types/feedback';
import { getFeedbacksBySeries, deleteFeedback } from '@/services/supabase/feedbacks';
import FeedbackForm from './FeedbackForm';

/*
 * Aba "Feedbacks" da página do recorrente: formulário de envio + lista dos
 * feedbacks existentes (com autor, nota em estrelas, comentário e data).
 * O autor pode excluir o próprio feedback (a RLS também garante isso no backend).
 */

interface Props {
  seriesId: string;
}

// Mostra a nota como estrelas preenchidas (nada quando a nota é null).
function NotaEstrelas({ nota }: { nota: number | null }) {
  if (!nota) return null;
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn('h-3.5 w-3.5', n <= nota ? 'fill-primary text-primary' : 'text-muted-foreground/40')}
        />
      ))}
    </div>
  );
}

export default function FeedbackList({ seriesId }: Props) {
  const { user } = useAuth();
  const [feedbacks, setFeedbacks] = useState<FeedbackComAutor[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const carregar = async () => {
    setLoading(true);
    const data = await getFeedbacksBySeries(seriesId);
    setFeedbacks(data);
    setLoading(false);
  };

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seriesId]);

  const excluir = async (id: string) => {
    setBusyId(id);
    const { error } = await deleteFeedback(id);
    setBusyId(null);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Feedback removido' });
    carregar();
  };

  return (
    <div className="space-y-4">
      {/* Envio de feedback (recarrega a lista ao criar) */}
      <FeedbackForm seriesId={seriesId} onCreated={carregar} />

      {/* Lista */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : feedbacks.length === 0 ? (
        <div className="py-8 text-center text-muted-foreground">
          <MessageSquare className="mx-auto mb-2 h-7 w-7 opacity-60" />
          <p className="text-sm">Ainda não há feedbacks. Seja o primeiro!</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {feedbacks.map((f) => (
            <li key={f.id} className="rounded-xl border border-border/50 bg-card p-3">
              <div className="flex items-start gap-3">
                {/* Avatar do autor */}
                <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary/10">
                  {f.autorFoto ? (
                    <img src={f.autorFoto} alt="Foto de perfil" className="h-full w-full object-cover" />
                  ) : (
                    <User className="h-8 w-8 p-2 text-primary" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{f.autorNome || 'Usuário'}</span>
                    {/* Botão de excluir só para o autor do feedback */}
                    {user?.id === f.user_id && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 text-destructive"
                        disabled={busyId === f.id}
                        onClick={() => excluir(f.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  <div className="mt-0.5 flex items-center gap-2">
                    <NotaEstrelas nota={f.nota} />
                    <span className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(f.created_at.replace(' ', 'T')), {
                        addSuffix: true,
                        locale: ptBR,
                      })}
                    </span>
                  </div>

                  <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-foreground">
                    {f.comentario}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
