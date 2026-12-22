import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, User, Plus, Pencil, Flag, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { Court } from '@/types/court';
import { Attendance } from '@/types/attendance';
import { PlayerStatComJogador } from '@/types/playerStats';
import { getStatsByCourt } from '@/services/supabase/playerStats';
import {
  getReportsInfo,
  reportStat,
  unreportStat,
  reportKey,
  StatReportInfo,
} from '@/services/supabase/statReports';
import StatsForm from '@/components/series/StatsForm';
import { peladaEncerrada } from '@/components/StatusBadge';

/*
 * CourtStats — seção de estatísticas de UMA pelada (avulsa ou recorrente),
 * exibida na página do jogo (/jogo/:id). É a versão "por jogo" da aba
 * Estatísticas do recorrente (StatsList):
 *   - cada participante informa os PRÓPRIOS números (pontos/assist/rebotes/3pt),
 *     reusando o mesmo StatsForm;
 *   - a lista mostra o que cada jogador informou (anuladas por último);
 *   - quem participou pode DENUNCIAR números de outro (controle anti-mentira).
 *
 * "Participou" = tem presença confirmada neste jogo (attendances). A permissão de
 * verdade é a RLS de player_stats/stat_reports; aqui só decidimos quando mostrar
 * os botões. Para pelada avulsa, seriesId é null (ver migration
 * 20261221_stats_avulsas.sql).
 */

interface Props {
  court: Court;
  attendances: Attendance[]; // confirmados deste jogo (para saber se participei)
}

// Célula compacta de um número (mostra "–" quando não informado; risca se anulada).
function Num({ label, valor, anulada }: { label: string; valor: number | null; anulada?: boolean }) {
  return (
    <div className="text-center">
      <div className={`text-sm font-bold leading-none text-primary ${anulada ? 'line-through opacity-50' : ''}`}>
        {valor != null ? valor : '–'}
      </div>
      <div className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
    </div>
  );
}

export default function CourtStats({ court, attendances }: Props) {
  const { user } = useAuth();

  const [lista, setLista] = useState<PlayerStatComJogador[]>([]);
  // Denúncias por jogador deste jogo: `${court_id}:${user_id}` -> info.
  const [reportsInfo, setReportsInfo] = useState<Map<string, StatReportInfo>>(new Map());
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  // Chave da denúncia em andamento (desabilita o botão enquanto grava).
  const [denunciando, setDenunciando] = useState<string | null>(null);

  // Só quem confirmou presença pode informar/denunciar (espelha a RLS).
  const participei = !!user && attendances.some((a) => a.user_id === user.id);
  // Depois que a pelada encerra (terminada ou 5h após o início), os números
  // ficam travados: ninguém lança/edita mais (regra combinada com o autor).
  const encerrada = peladaEncerrada(court);

  const carregar = async () => {
    setLoading(true);
    const [stats, reports] = await Promise.all([
      getStatsByCourt(court.id),
      getReportsInfo([court.id], user?.id),
    ]);
    setLista(stats);
    setReportsInfo(reports);
    setLoading(false);
  };

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [court.id, user?.id]);

  // Minha estatística (p/ pré-preencher o form e trocar o rótulo do botão).
  const minhaAtual = useMemo(
    () => lista.find((s) => s.user_id === user?.id) ?? null,
    [lista, user?.id],
  );
  const jaInformei = !!minhaAtual;
  const minhaAnulada = !!minhaAtual?.anulada;

  // Denuncia (ou retira a denúncia) da estatística de outro jogador.
  const alternarDenuncia = async (targetUserId: string) => {
    if (!user) return;
    const k = reportKey(court.id, targetUserId);
    const jaDenunciei = reportsInfo.get(k)?.denuncieiEu ?? false;
    setDenunciando(k);
    const acao = jaDenunciei ? unreportStat : reportStat;
    const { error } = await acao({ courtId: court.id, targetUserId, reporterId: user.id });
    setDenunciando(null);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: jaDenunciei ? 'Denúncia retirada' : 'Denúncia registrada' });
    carregar();
  };

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <BarChart3 className="h-5 w-5 text-primary" /> Estatísticas
      </h2>
      <p className="text-sm text-muted-foreground">
        Cada jogador informa os próprios números desta pelada (pontos, assistências, rebotes e bolas de 3).
      </p>

      {/* Ação: informar/editar meus números — só quem confirmou presença e
          ENQUANTO a pelada ainda rola. Depois de encerrada trava (ver `encerrada`). */}
      {participei && !encerrada &&
        (minhaAnulada ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-[11px] font-semibold text-destructive">
            <ShieldAlert className="h-3.5 w-3.5" />
            Sua estatística foi anulada
          </span>
        ) : (
          <Button variant="outline" size="sm" onClick={() => setFormOpen(true)}>
            {jaInformei ? (
              <>
                <Pencil className="mr-1 h-4 w-4" /> Editar meus números
              </>
            ) : (
              <>
                <Plus className="mr-1 h-4 w-4" /> Informar meus números
              </>
            )}
          </Button>
        ))}

      {/* Pelada encerrada: deixa claro que os números não mudam mais. */}
      {participei && encerrada && (
        <p className="text-xs text-muted-foreground">
          Pelada encerrada — os números ficam travados.
        </p>
      )}

      {/* Lista de estatísticas informadas. */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : lista.length === 0 ? (
        <p className="py-4 text-center text-xs text-muted-foreground">
          {participei
            ? 'Ninguém informou estatísticas ainda. Seja o primeiro!'
            : 'Ninguém informou estatísticas desta pelada ainda.'}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {lista.map((s) => {
            const k = reportKey(court.id, s.user_id);
            const info = reportsInfo.get(k);
            const denuncias = info?.denuncias ?? 0;
            const limite = info?.limite ?? 0;
            const denuncieiEu = info?.denuncieiEu ?? false;
            const anulada = s.anulada; // flag autoritativa do banco
            const souEu = s.user_id === user?.id;
            // Posso denunciar: logado, participei e não é a minha estatística.
            const podeDenunciar = !!user && participei && !souEu;

            return (
              <li
                key={s.id}
                className={`rounded-lg border p-2 ${
                  anulada ? 'border-destructive/40 bg-destructive/5' : 'border-border/40 bg-muted/30'
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* Avatar/nome levam ao perfil público do jogador */}
                  <Link
                    to={`/jogador/${s.user_id}`}
                    className="flex min-w-0 flex-1 items-center gap-3 transition-opacity hover:opacity-80"
                  >
                    <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary/10">
                      {s.jogadorFoto ? (
                        <img src={s.jogadorFoto} alt="Foto de perfil" className="h-full w-full object-cover" />
                      ) : (
                        <User className="h-8 w-8 p-2 text-primary" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{s.jogadorNome || 'Usuário'}</span>
                      {anulada && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-destructive">
                          <ShieldAlert className="h-3 w-3" /> Anulada por denúncias
                        </span>
                      )}
                    </div>
                  </Link>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <Num label="PTS" valor={s.pontos} anulada={anulada} />
                    <Num label="AST" valor={s.assistencias} anulada={anulada} />
                    <Num label="REB" valor={s.rebotes} anulada={anulada} />
                    <Num label="3PT" valor={s.bolas_tres} anulada={anulada} />
                  </div>
                </div>

                {/* Linha de denúncia: contagem + ação (só quando faz sentido) */}
                {(podeDenunciar || denuncias > 0) && (
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/40 pt-2">
                    <span className="text-[11px] text-muted-foreground">
                      {denuncias > 0
                        ? `${denuncias} de ${limite} denúncia${limite !== 1 ? 's' : ''} para anular`
                        : 'Números suspeitos?'}
                    </span>
                    {podeDenunciar && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className={`h-7 px-2 text-[11px] ${denuncieiEu ? 'text-destructive' : 'text-muted-foreground'}`}
                        disabled={denunciando === k || (anulada && !denuncieiEu)}
                        onClick={() => alternarDenuncia(s.user_id)}
                      >
                        <Flag className={`mr-1 h-3.5 w-3.5 ${denuncieiEu ? 'fill-destructive' : ''}`} />
                        {denuncieiEu ? 'Retirar denúncia' : 'Denunciar'}
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Formulário "meus números" (só do próprio jogador). seriesId é null em
          pelada avulsa — a RLS aceita (ver migration 20261221_stats_avulsas.sql). */}
      {formOpen && (
        <StatsForm
          open={formOpen}
          onOpenChange={setFormOpen}
          court={court}
          seriesId={court.series_id ?? null}
          atual={minhaAtual}
          onDone={carregar}
        />
      )}
    </section>
  );
}
