import { Link } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { User } from 'lucide-react';
import { Attendance } from '@/types/attendance';

interface Props {
  attendances: Attendance[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function AttendeesDialog({ attendances, open, onOpenChange }: Props) {
  const positions = ['PG', 'SG', 'SF', 'PF', 'C']

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Quem vai jogar ({attendances.length})</DialogTitle>
        </DialogHeader>
        
        {attendances.length === 0 ? (
          <p className="text-center text-muted-foreground py-4">
            Ninguém confirmou ainda
          </p>
        ) : (
          /* Lista rolável: trava a altura (~60% da viewport) e rola só a lista,
             para não estourar a tela no celular quando há muita gente confirmada.
             pr-1 evita o scrollbar colar nos itens. */
          <ul className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
            {attendances.map((a) => (
              <li key={a.user_id}>
                {/* Todo o item leva ao perfil público do jogador */}
                <Link
                  to={`/jogador/${a.user_id}`}
                  className="flex items-center gap-3 p-2 rounded-lg bg-muted/50 transition-colors hover:bg-muted"
                >
                  <div className="bg-primary/10 rounded-full overflow-hidden h-8 w-8">
                    {a.photo_url ? (
                      <img src={a.photo_url} alt="Foto de Perfil" className='h-full w-full object-cover'/>
                    )
                    : (
                      <User className="h-8 w-8 text-primary p-2" />
                    )}
                  </div>
                  {/* Sigla da posição do jogador: pill tingida com a cor primária (token) */}
                  <span>{a.nome || 'Usuário'} <span className="inline-block rounded-sm border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">{positions[a.position - 1]}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
