import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Users,
  UserCheck,
  User,
  Medal,
  Trophy,
  Handshake,
  Grab,
  Crosshair,
  Hand,
  Shield,
  type LucideIcon,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { getSeriesStats, SeriesStats, StatRankItem } from '@/services/supabase/seriesStats';

/*
 * Painel de estatísticas AGREGADAS da pelada (Etapa 4), exibido na Visão geral:
 *   - 3 tiles de resumo (edições realizadas, média de confirmados, jogadores);
 *   - ranking de presença (quem mais jogou);
 *   - rankings de desempenho (pontos, assistências, rebotes e bolas de 3),
 *     cada um com um apelido inspirado em um craque da NBA e limitado ao top 3.
 */

interface Props {
  seriesId: string;
}

// Configuração visual de cada ranking de desempenho: qual estatística ele usa
// (chave em stats.rankings), o apelido/título, a legenda, o ícone e a unidade
// mostrada ao lado do número.
type RankKey = 'pontos' | 'assistencias' | 'rebotes' | 'bolasTres' | 'roubos' | 'tocos';

interface RankConfig {
  key: RankKey;
  apelido: string; // título principal (apelido do craque)
  legenda: string; // o que o ranking mede
  icon: LucideIcon;
  unidade: string; // sufixo do número (singular/plural tratados em `plural`)
  plural?: string; // sufixo no plural, quando diferente
}

const RANKINGS_CONFIG: RankConfig[] = [
  { key: 'pontos', apelido: 'King James da pelada', legenda: 'Artilharia · melhor média de pontos', icon: Trophy, unidade: 'pt', plural: 'pts' },
  { key: 'assistencias', apelido: 'Magic da pelada', legenda: 'Melhor média de assistências', icon: Handshake, unidade: 'assist.' },
  { key: 'rebotes', apelido: 'Rodman da pelada', legenda: 'Melhor média de rebotes', icon: Grab, unidade: 'reb.' },
  { key: 'bolasTres', apelido: 'Curry da pelada', legenda: 'Melhor média de bolas de 3', icon: Crosshair, unidade: 'de 3' },
  { key: 'roubos', apelido: 'Payton da pelada', legenda: 'Melhor média de roubos de bola', icon: Hand, unidade: 'roubo', plural: 'roubos' },
  { key: 'tocos', apelido: 'Mutombo da pelada', legenda: 'Melhor média de tocos', icon: Shield, unidade: 'toco', plural: 'tocos' },
];

// Avatar pequeno reutilizável.
function Avatar({ foto }: { foto: string | null }) {
  return (
    <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary/10">
      {foto ? (
        <img src={foto} alt="Foto de perfil" className="h-full w-full object-cover" />
      ) : (
        <User className="h-8 w-8 p-2 text-primary" />
      )}
    </div>
  );
}

// Tile de número do resumo.
function Tile({ icon: Icon, valor, label }: { icon: LucideIcon; valor: string | number; label: string }) {
  return (
    <div className="rounded-xl border border-border/50 bg-card p-3 text-center">
      <Icon className="mx-auto mb-1 h-4 w-4 text-primary" />
      <div className="text-xl font-bold leading-none">{valor}</div>
      <div className="mt-1 text-[11px] font-medium text-muted-foreground">{label}</div>
    </div>
  );
}

// Renderiza um ranking de desempenho (top 3): título com apelido, legenda do
// que mede e a lista de jogadores com o valor da estatística. Não renderiza
// nada quando ninguém pontuou naquela estatística.
function RankingDesempenho({ config, itens }: { config: RankConfig; itens: StatRankItem[] }) {
  if (itens.length === 0) return null;
  const { icon: Icon, apelido, legenda, unidade, plural } = config;

  return (
    <div className="space-y-1.5">
      <div>
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <Icon className="h-4 w-4 text-primary" /> {apelido}
        </p>
        <p className="pl-6 text-[11px] text-muted-foreground">{legenda}</p>
      </div>
      <ul className="space-y-1.5">
        {itens.map((p, idx) => (
          <li
            key={p.userId}
            className="flex items-center gap-3 rounded-lg border border-border/40 bg-muted/30 p-2"
          >
            <span className={cn('w-4 shrink-0 text-center text-sm font-bold', idx === 0 ? 'text-primary' : 'text-muted-foreground')}>
              {idx + 1}
            </span>
            {/* Nome/avatar levam ao perfil público do jogador */}
            <Link to={`/jogador/${p.userId}`} className="flex min-w-0 flex-1 items-center gap-3 transition-opacity hover:opacity-80">
              <Avatar foto={p.foto} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{p.nome || 'Usuário'}</p>
                <p className="text-[11px] text-muted-foreground">
                  média em {p.partidas} partida{p.partidas !== 1 ? 's' : ''}
                </p>
              </div>
            </Link>
            <span className="shrink-0 text-right">
              <span className="text-base font-bold text-primary">{p.valor}</span>
              <span className="ml-1 text-xs text-muted-foreground">
                {p.valor !== 1 ? plural ?? unidade : unidade}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function SeasonStats({ seriesId }: Props) {
  const [stats, setStats] = useState<SeriesStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ativo = true;
    setLoading(true);
    getSeriesStats(seriesId).then((s) => {
      if (!ativo) return;
      setStats(s);
      setLoading(false);
    });
    return () => {
      ativo = false;
    };
  }, [seriesId]);

  if (loading) {
    return <Skeleton className="h-40 w-full rounded-xl" />;
  }

  if (!stats || stats.edicoesRealizadas === 0) {
    return null; // sem edições realizadas: nada a resumir ainda
  }

  return (
    <div className="space-y-4">
      {/* Resumo em tiles */}
      <div className="grid grid-cols-3 gap-2">
        <Tile icon={CalendarDays} valor={stats.edicoesRealizadas} label="Edições realizadas" />
        <Tile icon={UserCheck} valor={stats.mediaConfirmados} label="Média de confirmados" />
        <Tile icon={Users} valor={stats.jogadoresDistintos} label="Jogadores" />
      </div>

      {/* Ranking de presença */}
      {stats.frequencia.length > 0 && (
        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Medal className="h-3.5 w-3.5" /> Presença (quem mais jogou)
          </p>
          <ul className="space-y-1.5">
            {stats.frequencia.map((p, idx) => (
              <li
                key={p.userId}
                className="flex items-center gap-3 rounded-lg border border-border/40 bg-muted/30 p-2"
              >
                <span className={cn('w-4 shrink-0 text-center text-sm font-bold', idx === 0 ? 'text-primary' : 'text-muted-foreground')}>
                  {idx + 1}
                </span>
                {/* Nome/avatar levam ao perfil público do jogador */}
                <Link to={`/jogador/${p.userId}`} className="flex min-w-0 flex-1 items-center gap-3 transition-opacity hover:opacity-80">
                  <Avatar foto={p.foto} />
                  <span className="min-w-0 flex-1 truncate text-sm">{p.nome || 'Usuário'}</span>
                </Link>
                <span className="shrink-0 text-sm font-semibold">
                  {p.presencas} <span className="text-xs font-normal text-muted-foreground">jogo{p.presencas !== 1 ? 's' : ''}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Rankings de desempenho com apelidos (top 3 cada; só os que têm dados) */}
      {RANKINGS_CONFIG.map((config) => (
        <RankingDesempenho key={config.key} config={config} itens={stats.rankings[config.key]} />
      ))}
    </div>
  );
}
