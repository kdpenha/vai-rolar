import {
  CalendarDays,
  CalendarRange,
  Repeat,
  Gauge,
  Trophy,
  Handshake,
  Grab,
  Crosshair,
  Hand,
  Shield,
  Flame,
  ShieldAlert,
  type LucideIcon,
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import NivelBadge from '@/components/NivelBadge';
import ProfileTrendChart from '@/components/profile/ProfileTrendChart';
import { Nivel } from '@/types/level';
import { ProfileStats } from '@/types/profileStats';

/*
 * Painel de estatísticas do perfil de um jogador.
 *
 * Separa visualmente os dois universos (ver plano em
 * helpful/plano-estatisticas-perfil.md):
 *   - PRESENÇA: vale para qualquer jogo (avulso ou recorrente).
 *   - DESEMPENHO: só peladas recorrentes (números auto-reportados).
 *
 * Reaproveita o layout de tiles + rankings de SeasonStats, mas focado em UM
 * jogador. O gráfico de tendência é uma etapa posterior (consumirá stats.tendencia).
 */

interface Props {
  stats: ProfileStats;
}

// Tile de número do resumo (mesmo padrão visual do SeasonStats).
function Tile({
  icon: Icon,
  valor,
  label,
}: {
  icon: LucideIcon;
  valor: string | number;
  label: string;
}) {
  return (
    <div className="rounded-xl border border-border/50 bg-card p-3 text-center">
      <Icon className="mx-auto mb-1 h-4 w-4 text-primary" />
      <div className="text-xl font-bold leading-none">{valor}</div>
      <div className="mt-1 text-[11px] font-medium text-muted-foreground">{label}</div>
    </div>
  );
}

// Linha de uma estatística de desempenho: total em destaque + média ao lado.
function StatLinha({
  icon: Icon,
  label,
  total,
  media,
  unidade,
}: {
  icon: LucideIcon;
  label: string;
  total: number;
  media: number;
  unidade: string;
}) {
  return (
    <li className="flex items-center gap-3 rounded-lg border border-border/40 bg-muted/30 p-2.5">
      <Icon className="h-4 w-4 shrink-0 text-primary" />
      <span className="min-w-0 flex-1 truncate text-sm">{label}</span>
      <span className="shrink-0 text-right">
        <span className="text-base font-bold text-primary">{total}</span>
        <span className="ml-1 text-xs text-muted-foreground">no total</span>
        <span className="ml-2 text-xs text-muted-foreground">
          · {media} {unidade}/partida
        </span>
      </span>
    </li>
  );
}

// Nomes dos dias da semana para o mini-resumo de frequência (índice = getDay()).
const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export default function ProfileStatsPanel({ stats }: Props) {
  const { presenca, desempenho, tendencia } = stats;

  // Dia da semana em que mais joga (só mostra se houver algum jogo disputado).
  const maxDia = Math.max(...presenca.porDiaSemana);
  const diaPreferido =
    maxDia > 0 ? DIAS_SEMANA[presenca.porDiaSemana.indexOf(maxDia)] : null;

  const temDesempenho = desempenho.jogosComNumeros > 0;

  return (
    <div className="space-y-6">
      {/* ------------------------------ PRESENÇA ------------------------------ */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
          <CalendarDays className="h-4 w-4" /> Presença
        </h2>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile icon={CalendarDays} valor={presenca.jogosDisputados} label="Jogos disputados" />
          <Tile icon={CalendarRange} valor={presenca.jogosNoMes} label="Jogos no mês" />
          <Tile icon={Repeat} valor={presenca.peladasRecorrentes} label="Peladas recorrentes" />
          <div className="rounded-xl border border-border/50 bg-card p-3 text-center">
            <Flame className="mx-auto mb-1 h-4 w-4 text-primary" />
            <div className="flex min-h-[1.75rem] items-center justify-center">
              {presenca.nivelPredominante ? (
                <NivelBadge nivel={presenca.nivelPredominante as Nivel} />
              ) : (
                <span className="text-xl font-bold leading-none">—</span>
              )}
            </div>
            <div className="mt-1 text-[11px] font-medium text-muted-foreground">
              Nível que mais joga
            </div>
          </div>
        </div>

        {diaPreferido && (
          <p className="text-xs text-muted-foreground">
            Costuma jogar mais {['Sáb', 'Dom'].includes(diaPreferido) ? 'no' : 'na'}{' '}
            <span className="font-semibold text-foreground">{diaPreferido}</span>.
          </p>
        )}
      </section>

      {/* ----------------------------- DESEMPENHO ----------------------------- */}
      <section className="space-y-3">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <Gauge className="h-4 w-4" /> Desempenho
          </h2>
          <p className="text-[11px] text-muted-foreground">
            Médias por partida informadas pelo jogador nas peladas.
          </p>
        </div>

        {temDesempenho ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Tile icon={Trophy} valor={desempenho.medias.pontos} label="Pontos / partida" />
              <Tile icon={Handshake} valor={desempenho.medias.assistencias} label="Assistências / partida" />
              <Tile icon={Grab} valor={desempenho.medias.rebotes} label="Rebotes / partida" />
              <Tile
                icon={Trophy}
                valor={desempenho.melhorJogo?.pontos ?? '—'}
                label="Pontos na melhor partida"
              />
            </div>

            <ul className="space-y-1.5">
              <StatLinha
                icon={Trophy}
                label="Pontos"
                total={desempenho.totais.pontos}
                media={desempenho.medias.pontos}
                unidade="pts"
              />
              <StatLinha
                icon={Handshake}
                label="Assistências"
                total={desempenho.totais.assistencias}
                media={desempenho.medias.assistencias}
                unidade="assist."
              />
              <StatLinha
                icon={Grab}
                label="Rebotes"
                total={desempenho.totais.rebotes}
                media={desempenho.medias.rebotes}
                unidade="reb."
              />
              <StatLinha
                icon={Crosshair}
                label="Bolas de 3"
                total={desempenho.totais.bolasTres}
                media={desempenho.medias.bolasTres}
                unidade="de 3"
              />
              <StatLinha
                icon={Hand}
                label="Roubos de bola"
                total={desempenho.totais.roubos}
                media={desempenho.medias.roubos}
                unidade="roubos"
              />
              <StatLinha
                icon={Shield}
                label="Tocos"
                total={desempenho.totais.tocos}
                media={desempenho.medias.tocos}
                unidade="tocos"
              />
            </ul>

            {/* Melhor jogo (quando há data da edição). */}
            {desempenho.melhorJogo?.data && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Trophy className="h-3.5 w-3.5 text-primary" />
                Melhor partida:{' '}
                <span className="font-semibold text-foreground">
                  {desempenho.melhorJogo.pontos} pts
                </span>{' '}
                em{' '}
                {format(new Date(desempenho.melhorJogo.data.replace(' ', 'T')), "d 'de' MMM, yyyy", {
                  locale: ptBR,
                })}
                .
              </p>
            )}

            {/* Confiabilidade: estatísticas anuladas por denúncias. */}
            {desempenho.anuladas > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldAlert className="h-3.5 w-3.5 text-destructive" />
                {desempenho.anuladas} estatística{desempenho.anuladas !== 1 ? 's' : ''} anulada
                {desempenho.anuladas !== 1 ? 's' : ''} por denúncias (não {desempenho.anuladas !== 1 ? 'entram' : 'entra'} nos números acima).
              </p>
            )}
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-border/60 bg-muted/20 p-6 text-center text-sm text-muted-foreground">
            Ainda sem estatísticas de partidas. Os números aparecem aqui quando o
            jogador informa pontos, assistências, rebotes, bolas de 3, roubos e
            tocos nas partidas em que jogou.
          </div>
        )}
      </section>

      {/* ----------------------------- EVOLUÇÃO ------------------------------ */}
      {/* Gráfico de tendência (só aparece com 2+ edições com números). */}
      <ProfileTrendChart tendencia={tendencia} />
    </div>
  );
}
