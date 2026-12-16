import { useState } from 'react';
import { Star } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';
import { addFeedback } from '@/services/supabase/feedbacks';

/*
 * Formulário para enviar um feedback de uma pelada recorrente.
 * - Comentário obrigatório.
 * - Nota opcional de 1 a 5 estrelas (clicar na mesma estrela de novo zera).
 * Qualquer usuário logado pode comentar; visitante é levado ao login (useRequireAuth).
 */

interface Props {
  seriesId: string;
  onCreated: () => void; // recarrega a lista após enviar
}

export default function FeedbackForm({ seriesId, onCreated }: Props) {
  const { user } = useAuth();
  const { isAuthenticated, requireAuth } = useRequireAuth();

  const [comentario, setComentario] = useState('');
  const [nota, setNota] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async () => {
    if (!user) return;
    const texto = comentario.trim();
    if (!texto) {
      toast({ title: 'Escreva um comentário', variant: 'destructive' });
      return;
    }

    setEnviando(true);
    const { error } = await addFeedback({
      seriesId,
      userId: user.id,
      comentario: texto,
      nota,
    });
    setEnviando(false);

    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }

    toast({ title: 'Feedback enviado!' });
    setComentario('');
    setNota(null);
    onCreated();
  };

  return (
    <div className="space-y-3 rounded-xl border border-border/50 bg-card p-4">
      {/* Nota opcional por estrelas */}
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => {
          const ativa = (hover ?? nota ?? 0) >= n;
          return (
            <button
              key={n}
              type="button"
              aria-label={`${n} estrela${n > 1 ? 's' : ''}`}
              className="p-0.5"
              onMouseEnter={() => setHover(n)}
              onMouseLeave={() => setHover(null)}
              // Clicar na estrela já marcada remove a nota (volta a "sem avaliação")
              onClick={() => setNota((atual) => (atual === n ? null : n))}
            >
              <Star
                className={cn(
                  'h-5 w-5 transition-colors',
                  ativa ? 'fill-primary text-primary' : 'text-muted-foreground',
                )}
              />
            </button>
          );
        })}
        <span className="ml-2 text-xs text-muted-foreground">
          {nota ? `${nota}/5` : 'Nota opcional'}
        </span>
      </div>

      <Textarea
        placeholder="Como é essa pelada? Deixe seu feedback..."
        value={comentario}
        onChange={(e) => setComentario(e.target.value)}
        rows={3}
      />

      <div className="flex justify-end">
        {isAuthenticated ? (
          <Button onClick={enviar} disabled={enviando}>
            {enviando ? 'Enviando...' : 'Enviar feedback'}
          </Button>
        ) : (
          // Sem login: o clique dispara o fluxo de autenticação
          <Button onClick={() => requireAuth(() => {})}>Entrar para comentar</Button>
        )}
      </div>
    </div>
  );
}
