import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

/*
 * ShareActivityButton — ponto de entrada da arte de compartilhamento
 * ("Compartilhar atividade"). Leva para o estúdio em /jogo/:courtId/arte.
 *
 * É "burro": só navega. Quem decide quando mostrá-lo (ex.: só em pelada que já
 * rolou/encerrou) é quem o usa (CourtDetail, card finalizado, Histórico).
 */
interface Props {
  courtId: string;
  variant?: 'ghost' | 'outline' | 'secondary' | 'default';
  size?: 'sm' | 'default';
  className?: string;
}

export default function ShareActivityButton({
  courtId,
  variant = 'default',
  size = 'default',
  className,
}: Props) {
  return (
    <Button asChild variant={variant} size={size} className={className}>
      <Link to={`/jogo/${courtId}/arte`} aria-label="Gerar resumo da pelada para compartilhar">
        <Sparkles className="mr-1.5 h-4 w-4" />
        Gerar resumo
      </Link>
    </Button>
  );
}
