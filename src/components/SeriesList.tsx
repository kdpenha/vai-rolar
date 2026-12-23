import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { ChevronRight, Clock, Edit, Pause, Play, Repeat, Trash2, ShieldCheck } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { Nivel } from '@/types/level';
import { Series } from '@/types/series';
import { getSeries } from '@/services/supabase/getSeries';
import NivelBadge from './NivelBadge';
import EditSeriesDialog from './EditSeriesDialog';
import SeriesAdminsDialog from './series/SeriesAdminsDialog';

// Abreviações dos dias da semana (índice = valor em dias_semana: 0=dom ... 6=sáb)
const DIAS_ABREV = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// Formata o array de dias para texto curto, ex.: [2,4] -> "Ter, Qui".
function formatDias(dias: number[]): string {
  return [...dias].sort((a, b) => a - b).map((d) => DIAS_ABREV[d]).join(', ');
}

export default function SeriesList() {
  const { user } = useAuth();
  const [series, setSeries] = useState<Series[]>([]);
  const [loading, setLoading] = useState(true);
  // Série escolhida para exclusão (controla o AlertDialog de confirmação)
  const [deleteTarget, setDeleteTarget] = useState<Series | null>(null);
  // Série escolhida para edição (controla o EditSeriesDialog)
  const [editTarget, setEditTarget] = useState<Series | null>(null);
  // Série escolhida para gerenciar administradores (controla o SeriesAdminsDialog)
  const [adminsTarget, setAdminsTarget] = useState<Series | null>(null);
  // id da série em processamento (desabilita os botões durante a ação)
  const [busyId, setBusyId] = useState<string | null>(null);

  // "Minhas Recorrentes" lista as séries que o usuário GERENCIA: as que criou
  // (dono) + as que administra como co-admin. O escopo é feito no getSeries
  // (o SELECT de court_series é público, não dá para confiar na RLS para isso).
  const fetchSeries = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await getSeries(user.id);
    if (data) {
      setSeries(data.map((s) => ({ ...s, nivel: s.nivel as Nivel })));
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSeries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Pausa (ativo=false) ou retoma (ativo=true) a geração de novas ocorrências.
  // Ao retomar, repopula o horizonte chamando a RPC de geração.
  const toggleAtivo = async (s: Series) => {
    setBusyId(s.id);
    const novoAtivo = !s.ativo;

    const { error } = await supabase
      .from('court_series')
      .update({ ativo: novoAtivo })
      .eq('id', s.id);

    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      setBusyId(null);
      return;
    }

    if (novoAtivo) {
      // Retomando: gera de novo as próximas ocorrências
      await supabase.rpc('gerar_minhas_ocorrencias', { p_series_id: s.id });
    }

    toast({ title: novoAtivo ? 'Série retomada' : 'Série pausada' });
    setBusyId(null);
    fetchSeries();
  };

  // Exclui a série e remove as ocorrências FUTURAS ainda agendadas.
  // Jogos passados / ao vivo / finalizados são preservados (viram avulsos).
  const excluirSerie = async (s: Series) => {
    setBusyId(s.id);
    const nowIso = new Date().toISOString();

    // 1) remove ocorrências futuras ainda agendadas
    const { error: occError } = await supabase
      .from('courts')
      .delete()
      .eq('series_id', s.id)
      .eq('status', 'scheduled')
      .gte('data_hora', nowIso);

    if (occError) {
      toast({ title: 'Erro', description: occError.message, variant: 'destructive' });
      setBusyId(null);
      return;
    }

    // 2) remove a série
    const { error: serieError } = await supabase
      .from('court_series')
      .delete()
      .eq('id', s.id);

    if (serieError) {
      toast({ title: 'Erro', description: serieError.message, variant: 'destructive' });
    } else {
      toast({ title: 'Série recorrente excluída' });
      fetchSeries();
    }

    setBusyId(null);
    setDeleteTarget(null);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (series.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <Repeat className="mx-auto mb-3 h-8 w-8 opacity-60" />
        <p>Você ainda não tem peladas recorrentes.</p>
        <p className="text-sm">Crie um jogo e marque "Repetir toda semana".</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
        {series.map((s) => {
          // Sou o dono desta série? (co-admin: criado_por !== meu id)
          const isOwner = s.criado_por === user?.id;
          return (
          <Card key={s.id} className={s.ativo ? '' : 'opacity-60'}>
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1.5">
                  <h3 className="font-semibold text-lg truncate">{s.nome_local}</h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <NivelBadge nivel={s.nivel} />
                    {/* Marca as séries em que o usuário é co-admin (não dono) */}
                    {!isOwner && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">
                        <ShieldCheck className="h-3 w-3" /> Admin
                      </span>
                    )}
                    {/* Status da série: ativa (gerando) ou pausada */}
                    <span
                      className={
                        s.ativo
                          ? 'inline-flex items-center rounded-full border border-live/40 bg-live/15 px-2.5 py-0.5 text-xs font-semibold text-live'
                          : 'inline-flex items-center rounded-full border border-finished/40 bg-finished/15 px-2.5 py-0.5 text-xs font-semibold text-finished'
                      }
                    >
                      {s.ativo ? 'Ativa' : 'Pausada'}
                    </span>
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-2 pb-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Repeat className="h-4 w-4" />
                <span>{formatDias(s.dias_semana)}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>{s.horario.slice(0, 5)}</span>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {/* Abre a página pública da série (/recorrente/:seriesId) */}
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/recorrente/${s.id}`}>
                    <ChevronRight className="h-4 w-4 mr-1" /> Ver página
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busyId === s.id}
                  onClick={() => setEditTarget(s)}
                >
                  <Edit className="h-4 w-4 mr-1" /> Editar
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busyId === s.id}
                  onClick={() => toggleAtivo(s)}
                >
                  {s.ativo ? (
                    <>
                      <Pause className="h-4 w-4 mr-1" /> Pausar
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-1" /> Ativar
                    </>
                  )}
                </Button>
                {/* Gerenciar co-administradores: qualquer GERENTE (dono ou
                    co-admin) pode ABRIR e ADICIONAR novos admins. Remover outros
                    segue restrito ao dono (tratado dentro do diálogo/RLS). */}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busyId === s.id}
                  onClick={() => setAdminsTarget(s)}
                >
                  <ShieldCheck className="h-4 w-4 mr-1" /> Administradores
                </Button>
                {/* Excluir: exclusivo do dono (co-admin não pode apagar a série) */}
                {isOwner && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    disabled={busyId === s.id}
                    onClick={() => setDeleteTarget(s)}
                  >
                    <Trash2 className="h-4 w-4 mr-1" /> Excluir
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
          );
        })}
      </div>

      {editTarget && (
        <EditSeriesDialog
          key={editTarget.id}
          series={editTarget}
          open
          onOpenChange={(o) => !o && setEditTarget(null)}
          onUpdate={fetchSeries}
        />
      )}

      {adminsTarget && user && (
        <SeriesAdminsDialog
          key={adminsTarget.id}
          seriesId={adminsTarget.id}
          seriesName={adminsTarget.nome_local}
          currentUserId={user.id}
          ownerId={adminsTarget.criado_por}
          isOwner={adminsTarget.criado_por === user.id}
          open
          onOpenChange={(o) => !o && setAdminsTarget(null)}
        />
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir pelada recorrente</AlertDialogTitle>
            <AlertDialogDescription>
              Isso remove a série e os jogos futuros ainda agendados dela. Jogos que já
              aconteceram ou estão rolando são mantidos. Tem certeza?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteTarget && excluirSerie(deleteTarget)}>
              Sim, excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
