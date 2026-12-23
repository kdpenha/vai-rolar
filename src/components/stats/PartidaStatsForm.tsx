import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { Partida } from '@/types/partida';
import { PartidaStat } from '@/types/partidaStats';
import { upsertMyPartidaStat, deleteMyPartidaStat } from '@/services/supabase/partidas';

/*
 * PartidaStatsForm — diálogo em que o PRÓPRIO jogador informa/edita seus números
 * de UMA partida (auto-lançamento, D1): escolhe o lado (Time A/B — D8) e lança
 * suas cestas e demais estatísticas.
 *
 * PONTOS = CALCULADOS: em vez de digitar o total de pontos, o jogador informa
 * quantas cestas de 2 (`bolasDois`) e de 3 (`bolasTres`) fez; o total é
 * `pontos = 2*bolasDois + 3*bolasTres` (mostrado ao vivo). A coluna `pontos`
 * segue sendo gravada (derivada) e `bolas_tres` continua sendo gravada à parte —
 * o banco NÃO mudou (não há coluna de "bolas de 2"; ela é derivada de
 * `pontos`/`bolas_tres` ao reabrir para editar).
 *
 * O teto de pontos por lado (D2/§4.3) é garantido no banco por trigger: se a soma
 * dos pontos do lado passar do `ponto_alvo` da partida, o upsert falha e a
 * mensagem de erro (amigável) é mostrada num toast.
 */

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  partida: Partida;
  seriesId: string | null; // null em pelada avulsa
  atual: PartidaStat | null; // meu lançamento atual nesta partida (se já informei)
  onDone: () => void; // recarrega a lista
}

// Texto do input a partir de número/null.
function numStr(v: number | null | undefined): string {
  return v == null ? '' : String(v);
}

// Texto do input -> inteiro >= 0, ou null quando vazio/inválido.
function parseStat(v: string): number | null {
  const t = v.trim();
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

export default function PartidaStatsForm({ open, onOpenChange, partida, seriesId, atual, onDone }: Props) {
  const { user } = useAuth();
  const [lado, setLado] = useState<'A' | 'B' | null>(null);
  const [bolasDois, setBolasDois] = useState('');
  const [bolasTres, setBolasTres] = useState('');
  const [assistencias, setAssistencias] = useState('');
  const [rebotes, setRebotes] = useState('');
  const [roubos, setRoubos] = useState('');
  const [tocos, setTocos] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Pré-preenche com o que já foi informado (se houver) ao abrir. Como não há
  // coluna de "bolas de 2", ela é DERIVADA do total já gravado:
  // bolasDois = (pontos - 3*bolasTres) / 2 (arredondado, nunca negativo).
  useEffect(() => {
    if (!open) return;
    setLado(atual?.lado ?? null);
    const b3 = atual?.bolas_tres ?? null;
    const b2 =
      atual?.pontos != null
        ? Math.max(0, Math.round((atual.pontos - 3 * (atual.bolas_tres ?? 0)) / 2))
        : null;
    setBolasDois(numStr(b2));
    setBolasTres(numStr(b3));
    setAssistencias(numStr(atual?.assistencias));
    setRebotes(numStr(atual?.rebotes));
    setRoubos(numStr(atual?.roubos));
    setTocos(numStr(atual?.tocos));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, partida.id]);

  // Cestas informadas e o TOTAL de pontos calculado (2*b2 + 3*b3). Se nenhuma das
  // duas cestas foi informada, os pontos ficam `null` (não informado).
  const b2n = parseStat(bolasDois);
  const b3n = parseStat(bolasTres);
  const pontosCalc = b2n == null && b3n == null ? null : (b2n ?? 0) * 2 + (b3n ?? 0) * 3;

  const salvar = async () => {
    if (!user) return;
    setSalvando(true);
    const { error } = await upsertMyPartidaStat({
      partidaId: partida.id,
      courtId: partida.court_id,
      seriesId,
      userId: user.id,
      lado,
      pontos: pontosCalc,
      assistencias: parseStat(assistencias),
      rebotes: parseStat(rebotes),
      bolasTres: b3n,
      roubos: parseStat(roubos),
      tocos: parseStat(tocos),
    });
    setSalvando(false);
    if (error) {
      // O trigger do teto devolve uma mensagem explicando que a soma do time
      // passou do alvo; mostramos como está (já é amigável em pt-BR).
      toast({ title: 'Não deu para salvar', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Estatística salva!' });
    onDone();
    onOpenChange(false);
  };

  const remover = async () => {
    if (!user) return;
    setSalvando(true);
    const { error } = await deleteMyPartidaStat(partida.id, user.id);
    setSalvando(false);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Estatística removida' });
    onDone();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Meus números — Partida {partida.numero}</DialogTitle>
          <DialogDescription>
            Jogo até {partida.ponto_alvo} pontos. Escolha seu time e informe só o que quiser.
          </DialogDescription>
        </DialogHeader>

        {/* Lado (time) na partida — base do teto por time. */}
        <div className="space-y-1">
          <span className="block text-[11px] font-medium text-muted-foreground">Meu time</span>
          <div className="grid grid-cols-2 gap-2">
            {(['A', 'B'] as const).map((l) => (
              <Button
                key={l}
                type="button"
                variant={lado === l ? 'default' : 'outline'}
                onClick={() => setLado((atualLado) => (atualLado === l ? null : l))}
              >
                Time {l}
              </Button>
            ))}
          </div>
          <p className="text-[10px] text-muted-foreground">
            A soma dos pontos do seu time nesta partida não pode passar de {partida.ponto_alvo}.
          </p>
        </div>

        {/* Cestas: o jogador informa bolas de 2 e de 3; o total de pontos é
            calculado (2*b2 + 3*b3) e mostrado ao vivo abaixo. */}
        <div className="space-y-2 rounded-lg border border-border/40 bg-muted/30 p-2.5">
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-center">
              <span className="block text-[11px] font-medium text-muted-foreground">Bolas de 2</span>
              <Input type="number" min={0} inputMode="numeric" value={bolasDois}
                onChange={(e) => setBolasDois(e.target.value)} className="text-center" />
            </label>
            <label className="space-y-1 text-center">
              <span className="block text-[11px] font-medium text-muted-foreground">Bolas de 3</span>
              <Input type="number" min={0} inputMode="numeric" value={bolasTres}
                onChange={(e) => setBolasTres(e.target.value)} className="text-center" />
            </label>
          </div>
          <p className="text-center text-[11px] text-muted-foreground">
            Total: <strong className="text-base font-bold text-primary">{pontosCalc ?? 0}</strong> pontos
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-center">
            <span className="block text-[11px] font-medium text-muted-foreground">Assist.</span>
            <Input type="number" min={0} inputMode="numeric" value={assistencias}
              onChange={(e) => setAssistencias(e.target.value)} className="text-center" />
          </label>
          <label className="space-y-1 text-center">
            <span className="block text-[11px] font-medium text-muted-foreground">Rebotes</span>
            <Input type="number" min={0} inputMode="numeric" value={rebotes}
              onChange={(e) => setRebotes(e.target.value)} className="text-center" />
          </label>
          <label className="space-y-1 text-center">
            <span className="block text-[11px] font-medium text-muted-foreground">Roubos</span>
            <Input type="number" min={0} inputMode="numeric" value={roubos}
              onChange={(e) => setRoubos(e.target.value)} className="text-center" />
          </label>
          <label className="space-y-1 text-center">
            <span className="block text-[11px] font-medium text-muted-foreground">Tocos</span>
            <Input type="number" min={0} inputMode="numeric" value={tocos}
              onChange={(e) => setTocos(e.target.value)} className="text-center" />
          </label>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          {atual ? (
            <Button variant="ghost" className="text-destructive" disabled={salvando} onClick={remover}>
              Remover
            </Button>
          ) : (
            <span />
          )}
          <Button disabled={salvando} onClick={salvar}>
            {salvando ? 'Salvando...' : 'Salvar'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
