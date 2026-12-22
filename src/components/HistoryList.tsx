import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar, Users, ChevronRight, Repeat } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getUserHistory } from '@/services/supabase/history';
import NivelBadge from './NivelBadge';
import ShareActivityButton from '@/components/activityart/ShareActivityButton';
import { peladaEncerrada } from '@/components/StatusBadge';
import { Nivel } from '@/types/level';

interface Court {
  id: string;
  nome_local: string;
  data_hora: string;
  nivel: Nivel;
  count: number;
  // Série a que a pelada pertence (quando é ocorrência de recorrente). Se
  // preenchido, o card leva à tela da pelada (/recorrente/:seriesId); se for
  // avulsa (null), não há tela de detalhe e o card não é clicável.
  series_id: string | null;
  // Campos p/ decidir se a pelada já encerrou (libera o resumo) — mesma regra
  // do resto do app (peladaEncerrada: terminada OU 5h após o início).
  status: string;
  started_at: string | null;
}

export default function HistoryList() {
  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchHistory = async () => {
      const now = new Date().toISOString();
      const { data } = await getUserHistory(user.id, now);

      if (data) {
        const courtsWithCount: Court[] = data
          .filter((a) => a.court)
          .map((a) => ({
            id: a.court.id,
            nome_local: a.court.nome_local,
            data_hora: a.court.data_hora,
            nivel: a.court.nivel as Nivel,
            count: 1,
            series_id: a.court.series_id ?? null,
            status: a.court.status,
            started_at: a.court.started_at ?? null,
          }))
          // Garante a ordem no cliente: mais recentes primeiro, mais antigas no
          // fim (não depender só da ordenação por tabela referenciada do Supabase).
          .sort((x, y) => (x.data_hora < y.data_hora ? 1 : -1));

        setCourts(courtsWithCount);
      }
      setLoading(false);
    };

    fetchHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (courts.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>Nenhum jogo no histórico</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {courts.map((court) => {
        // Todo card do histórico abre a tela da pelada:
        //  - recorrente -> página da série (/recorrente/:id), com a aba Estatísticas;
        //  - avulsa     -> página do jogo (/jogo/:id), onde a seção de estatística
        //    aparece mesmo com a pelada já encerrada (dá para lançar/ver os números
        //    depois do fim).
        const isSerie = !!court.series_id;
        const abrir = () =>
          navigate(isSerie ? `/recorrente/${court.series_id}` : `/jogo/${court.id}`);
        // Resumo para compartilhar: só depois que a pelada encerra (mesma regra
        // das 5h do resto do app). No histórico são peladas passadas, então em
        // geral já estão encerradas (a mais recente é a "última pelada").
        const encerrada = peladaEncerrada(court);

        return (
          <Card
            key={court.id}
            className="cursor-pointer border-border/30 transition-colors hover:border-primary/40 hover:bg-muted/40"
            onClick={abrir}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                abrir();
              }
            }}
          >
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="flex min-w-0 items-center gap-1.5 font-medium">
                  {isSerie && <Repeat className="h-3.5 w-3.5 shrink-0 text-primary" />}
                  <span className="truncate">{court.nome_local}</span>
                </h3>
                <div className="flex shrink-0 items-center gap-2">
                  <NivelBadge nivel={court.nivel} />
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex items-center justify-between text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                {/* Inclui o ano para não confundir edições de anos diferentes. */}
                <span>
                  {format(new Date(court.data_hora.replace(' ', 'T')), "d 'de' MMM 'de' yyyy, HH:mm", {
                    locale: ptBR,
                  })}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Users className="h-4 w-4" />
                <span>{court.count}</span>
              </div>
            </CardContent>

            {/* Gerar resumo desta pelada para compartilhar (só quando encerrada).
                stopPropagation para o clique no botão não disparar a navegação do card. */}
            {encerrada && (
              <div
                className="px-6 pb-4"
                onClick={(e) => e.stopPropagation()}
                role="presentation"
              >
                <ShareActivityButton courtId={court.id} variant="outline" size="sm" />
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
