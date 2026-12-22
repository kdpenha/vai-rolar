import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Crown, Trophy, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { getWeeklyMvps, WeeklyMvpWeek, RankedPlayer } from '@/services/supabase/weeklyMvp';

/*
 * Aba "MVP da semana" da página do recorrente.
 * - Mostra o MVP calculado automaticamente a partir das estatísticas agregadas
 *   da semana (score = pontos + 1.3*assistências + bolas de 3 + rebotes + roubos + tocos).
 * - Permite alternar entre as ÚLTIMAS 3 SEMANAS (janela limitada no serviço para
 *   a consulta não ficar extensa).
 */

interface Props {
  seriesId: string;
}

// Rótulo curto da semana, ex.: "9 – 15 dez".
function labelSemana(w: WeeklyMvpWeek): string {
  const ini = new Date(`${w.weekStart}T00:00:00`);
  const fim = new Date(`${w.weekEnd}T00:00:00`);
  return `${format(ini, 'd', { locale: ptBR })} – ${format(fim, "d 'de' MMM", { locale: ptBR })}`;
}

// Mini-estatística de um jogador (PTS/AST/REB/3PT/ROU/TOC).
function Totais({ p }: { p: RankedPlayer }) {
  const itens = [
    { label: 'PTS', valor: p.pontos },
    { label: 'AST', valor: p.assistencias },
    { label: 'REB', valor: p.rebotes },
    { label: '3PT', valor: p.bolasTres },
    { label: 'ROU', valor: p.roubos },
    { label: 'TOC', valor: p.tocos },
  ];
  return (
    <div className="flex items-center gap-1.5">
      {itens.map((i) => (
        <div key={i.label} className="text-center">
          <div className="text-sm font-bold leading-none text-primary">{i.valor}</div>
          <div className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{i.label}</div>
        </div>
      ))}
    </div>
  );
}

// Avatar reutilizável.
function Avatar({ foto, size }: { foto: string | null; size: 'sm' | 'lg' }) {
  const dim = size === 'lg' ? 'h-14 w-14' : 'h-8 w-8';
  return (
    <div className={cn('shrink-0 overflow-hidden rounded-full bg-primary/10', dim)}>
      {foto ? (
        <img src={foto} alt="Foto de perfil" className="h-full w-full object-cover" />
      ) : (
        <User className={cn('text-primary', size === 'lg' ? 'h-14 w-14 p-3.5' : 'h-8 w-8 p-2')} />
      )}
    </div>
  );
}

export default function WeeklyMvp({ seriesId }: Props) {
  const [semanas, setSemanas] = useState<WeeklyMvpWeek[]>([]);
  const [loading, setLoading] = useState(true);
  const [selecionada, setSelecionada] = useState(0); // índice; 0 = mais recente

  useEffect(() => {
    let ativo = true;
    setLoading(true);
    getWeeklyMvps(seriesId).then((s) => {
      if (!ativo) return;
      setSemanas(s);
      setSelecionada(0);
      setLoading(false);
    });
    return () => {
      ativo = false;
    };
  }, [seriesId]);

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-9 w-full rounded-md" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  if (semanas.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="py-8 text-center text-muted-foreground">
            <Trophy className="mx-auto mb-2 h-7 w-7 opacity-60" />
            <p className="text-sm">Sem peladas realizadas nas últimas 3 semanas.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const semana = semanas[selecionada];
  // MVP só existe se há ranking com pontuação > 0
  const mvp = semana.ranking.length > 0 && semana.ranking[0].score > 0 ? semana.ranking[0] : null;
  const demais = mvp ? semana.ranking.slice(1) : semana.ranking;

  return (
    <div className="space-y-4">
      {/* Seletor de semana (últimas 3) */}
      <div className="flex flex-wrap gap-2">
        {semanas.map((w, i) => (
          <Button
            key={w.weekStart}
            variant={i === selecionada ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSelecionada(i)}
          >
            {i === 0 ? 'Esta semana' : labelSemana(w)}
          </Button>
        ))}
      </div>

      {/* Destaque do MVP */}
      {mvp ? (
        <Card className="border-primary/40">
          <CardContent className="space-y-1 pt-6 text-center">
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
              <Crown className="h-4 w-4" /> MVP da semana
            </div>
            <div className="flex flex-col items-center gap-2 pt-1">
              {/* Avatar/nome do MVP levam ao perfil público do jogador */}
              <Link to={`/jogador/${mvp.userId}`} className="flex flex-col items-center gap-2 transition-opacity hover:opacity-80">
                <Avatar foto={mvp.foto} size="lg" />
                <div>
                  <p className="text-lg font-bold leading-tight">{mvp.nome || 'Usuário'}</p>
                  <p className="text-xs text-muted-foreground">
                    {labelSemana(semana)} · média em {mvp.jogos} jogo{mvp.jogos !== 1 ? 's' : ''}
                  </p>
                </div>
              </Link>
              <div className="pt-1">
                <Totais p={mvp} />
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <div className="py-6 text-center text-sm text-muted-foreground">
              Ninguém informou estatísticas nesta semana ainda.
            </div>
          </CardContent>
        </Card>
      )}

      {/* Ranking dos demais da semana */}
      {demais.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-muted-foreground">Ranking da semana</p>
          <ul className="space-y-1.5">
            {demais.map((p, idx) => (
              <li
                key={p.userId}
                className="flex items-center gap-3 rounded-lg border border-border/40 bg-muted/30 p-2"
              >
                {/* posição: +2 porque o MVP (1º) está em destaque acima */}
                <span className="w-4 shrink-0 text-center text-sm font-bold text-muted-foreground">
                  {(mvp ? idx + 2 : idx + 1)}
                </span>
                {/* Nome/avatar levam ao perfil público do jogador */}
                <Link to={`/jogador/${p.userId}`} className="flex min-w-0 flex-1 items-center gap-3 transition-opacity hover:opacity-80">
                  <Avatar foto={p.foto} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm">{p.nome || 'Usuário'}</span>
                </Link>
                <Totais p={p} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Transparência da fórmula (números são médias por jogo) */}
      <p className="text-center text-[11px] text-muted-foreground">
        Médias por jogo · Pontuação = média de (pontos + 1.3×assistências + bolas de 3 + rebotes + roubos + tocos)
      </p>
    </div>
  );
}
