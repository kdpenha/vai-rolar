import { useEffect, useState } from 'react';
import CourtCard from './CourtCard';
import { Skeleton } from '@/components/ui/skeleton';
import { CourtListDisplayProps } from '@/types/courtListDisplay';
import { Nivel } from '@/types/level';
import { useAuth } from '@/contexts/AuthContext';
import { getMyAdminSeriesIds } from '@/services/supabase/seriesAdmins';



export default function CourtListDisplay({
  courts,
  attendances,
  loading,
  page,
  fetchData
}: CourtListDisplayProps) {
  const { user } = useAuth();

  /*
   * Séries recorrentes em que o usuário é CO-ADMIN (gerente, não dono). Usado
   * para liberar, no card do feed, editar a pelada e terminar o jogo que está
   * rolando mesmo quando o usuário não é o criador. Carregado uma vez por
   * usuário (lista curta). Deslogado / sem séries administradas -> conjunto vazio.
   */
  const [adminSeriesIds, setAdminSeriesIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!user?.id) {
      setAdminSeriesIds(new Set());
      return;
    }
    getMyAdminSeriesIds(user.id).then((ids) => setAdminSeriesIds(new Set(ids)));
  }, [user?.id]);

  if (loading) {
    return (
      <>
        {[1, 2, 3].map(i => (
          <Skeleton key={i} className="h-48 w-full rounded-xl" />
        ))}
      </>
    );
  }

  if (courts.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>Nenhum jogo agendado</p>
        <p className="text-sm">Clique no + para criar um!</p>
      </div>
    );
  }

  return (
    <>
      {courts.map(court => {
        const courtAttendances = attendances.filter(a => a.court_id === court.id);
        const isAttending = courtAttendances.some(a => a.user_id === user?.id);
        const isOwner = court.criado_por === user?.id;
        // Gerente (co-admin) da série deste jogo, sem ser o dono: libera editar
        // e terminar o jogo pelo card (ver CourtCard / funcionalidades.md).
        const isSeriesManager =
          !isOwner && !!court.series_id && adminSeriesIds.has(court.series_id);

        return (
          <CourtCard
            key={court.id}
            court={{ ...court, nivel: court.nivel as Nivel }}
            attendances={courtAttendances}
            isAttending={isAttending}
            isOwner={isOwner}
            isSeriesManager={isSeriesManager}
            onUpdate={() => fetchData(page)}
          />
        );
      })}
    </>
  );
}