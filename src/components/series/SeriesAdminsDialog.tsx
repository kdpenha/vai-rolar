import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ShieldCheck, UserPlus, UserMinus, User, Users, Loader2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { SeriesAdminComPerfil } from '@/types/seriesAdmin';
import { UserLite } from '@/types/friend';
import { getFriendOverview } from '@/services/supabase/friends';
import { getSeriesAdmins, addSeriesAdmin, removeSeriesAdmin } from '@/services/supabase/seriesAdmins';

/*
 * SeriesAdminsDialog — o DONO de uma pelada recorrente gerencia os
 * co-administradores da série.
 *
 * - Lista os admins atuais (com botão de remover).
 * - Lista os AMIGOS que ainda não são admin (com botão de adicionar) — só amigos
 *   podem virar admin (a RLS também exige amizade aceita).
 *
 * Co-admin faz tudo na série menos EXCLUÍ-la (regra garantida na RLS). Este
 * diálogo só é aberto para o dono (ver SeriesList).
 */

interface Props {
  seriesId: string;
  seriesName: string;
  ownerId: string; // o dono (usuário logado que abriu o diálogo)
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function SeriesAdminsDialog({ seriesId, seriesName, ownerId, open, onOpenChange }: Props) {
  const [admins, setAdmins] = useState<SeriesAdminComPerfil[]>([]);
  const [friends, setFriends] = useState<UserLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Carrega admins atuais + meus amigos (para oferecer como candidatos).
  const carregar = async () => {
    setLoading(true);
    const [adminsData, overview] = await Promise.all([
      getSeriesAdmins(seriesId),
      getFriendOverview(ownerId),
    ]);
    setAdmins(adminsData);
    setFriends(overview.friends.map((f) => f.user));
    setLoading(false);
  };

  useEffect(() => {
    if (open) carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, seriesId]);

  const adicionar = async (userId: string) => {
    setBusyId(userId);
    const { error } = await addSeriesAdmin(seriesId, userId, ownerId);
    setBusyId(null);
    if (error) {
      toast({ title: 'Não deu para adicionar', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Administrador adicionado!' });
    carregar();
  };

  const remover = async (userId: string) => {
    setBusyId(userId);
    const { error } = await removeSeriesAdmin(seriesId, userId);
    setBusyId(null);
    if (error) {
      toast({ title: 'Não deu para remover', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Administrador removido' });
    carregar();
  };

  // Amigos que ainda não são admin (candidatos a adicionar).
  const adminIds = new Set(admins.map((a) => a.userId));
  const candidatos = friends.filter((f) => !adminIds.has(f.id));

  // Avatar redondo reutilizado nas duas listas.
  const Avatar = ({ foto, nome }: { foto: string | null; nome: string | null }) => (
    <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-primary/10">
      {foto ? (
        <img src={foto} alt={nome ?? 'Jogador'} className="h-full w-full object-cover" />
      ) : (
        <User className="h-9 w-9 p-2 text-primary" />
      )}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" /> Administradores
          </DialogTitle>
          <DialogDescription>
            Amigos que você adicionar aqui podem gerenciar <strong>{seriesName}</strong> junto com você
            (editar, pausar), mas <strong>não podem excluir</strong> a série.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1">
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : (
            <>
              {/* Admins atuais */}
              <div>
                <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
                  Administradores atuais
                </h3>
                {admins.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border/60 p-3 text-sm text-muted-foreground">
                    Ainda não há co-administradores. Adicione um amigo abaixo.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {admins.map((a) => (
                      <li key={a.id} className="flex items-center gap-3 rounded-lg border border-border/50 bg-card p-2">
                        <Avatar foto={a.photoUrl} nome={a.nome} />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">
                          {a.nome || 'Jogador'}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="shrink-0 text-destructive"
                          disabled={busyId === a.userId}
                          onClick={() => remover(a.userId)}
                        >
                          {busyId === a.userId ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <UserMinus className="h-4 w-4" />
                          )}
                          <span className="ml-1.5">Remover</span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Amigos para adicionar */}
              <div>
                <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
                  Adicionar um amigo
                </h3>
                {candidatos.length === 0 ? (
                  <p className="flex items-center gap-2 rounded-lg border border-dashed border-border/60 p-3 text-sm text-muted-foreground">
                    <Users className="h-4 w-4 shrink-0" />
                    {friends.length === 0
                      ? 'Você ainda não tem amigos. Adicione amigos para torná-los administradores.'
                      : 'Todos os seus amigos já são administradores.'}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {candidatos.map((f) => (
                      <li key={f.id} className="flex items-center gap-3 rounded-lg border border-border/50 bg-card p-2">
                        <Avatar foto={f.photoUrl} nome={f.nome} />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">
                          {f.nome || 'Jogador'}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          className="shrink-0"
                          disabled={busyId === f.id}
                          onClick={() => adicionar(f.id)}
                        >
                          {busyId === f.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <UserPlus className="h-4 w-4" />
                          )}
                          <span className="ml-1.5">Tornar admin</span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
