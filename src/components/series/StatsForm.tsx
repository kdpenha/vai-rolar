import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { Court } from '@/types/court';
import { PlayerStatComJogador } from '@/types/playerStats';
import { upsertMyStats, deleteMyStats } from '@/services/supabase/playerStats';

/*
 * Dialog em que o PRÓPRIO jogador (que participou da edição) informa/edita suas
 * estatísticas: pontos, assistências e bolas de 3. Todas opcionais.
 */

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  court: Court;                        // a edição / o jogo
  seriesId: string | null;             // null em pelada avulsa (sem série)
  atual: PlayerStatComJogador | null;  // minha estatística atual (se já informei)
  onDone: () => void;                  // recarrega a lista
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

export default function StatsForm({ open, onOpenChange, court, seriesId, atual, onDone }: Props) {
  const { user } = useAuth();
  const [pontos, setPontos] = useState('');
  const [assistencias, setAssistencias] = useState('');
  const [bolasTres, setBolasTres] = useState('');
  const [rebotes, setRebotes] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Pré-preenche com o que já foi informado (se houver) ao abrir
  useEffect(() => {
    if (!open) return;
    setPontos(numStr(atual?.pontos));
    setAssistencias(numStr(atual?.assistencias));
    setBolasTres(numStr(atual?.bolas_tres));
    setRebotes(numStr(atual?.rebotes));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, court.id]);

  const salvar = async () => {
    if (!user) return;
    setSalvando(true);
    const { error } = await upsertMyStats({
      seriesId,
      courtId: court.id,
      userId: user.id,
      pontos: parseStat(pontos),
      assistencias: parseStat(assistencias),
      bolasTres: parseStat(bolasTres),
      rebotes: parseStat(rebotes),
    });
    setSalvando(false);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Estatística salva!' });
    onDone();
    onOpenChange(false);
  };

  const remover = async () => {
    if (!user) return;
    setSalvando(true);
    const { error } = await deleteMyStats(court.id, user.id);
    setSalvando(false);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Estatística removida' });
    onDone();
    onOpenChange(false);
  };

  const dataEdicao = format(new Date(court.data_hora.replace(' ', 'T')), "d 'de' MMM, yyyy", {
    locale: ptBR,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Meus números</DialogTitle>
          <DialogDescription>Edição de {dataEdicao}. Deixe em branco o que não quiser informar.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-center">
            <span className="block text-[11px] font-medium text-muted-foreground">Pontos</span>
            <Input
              type="number"
              min={0}
              inputMode="numeric"
              value={pontos}
              onChange={(e) => setPontos(e.target.value)}
              className="text-center"
            />
          </label>
          <label className="space-y-1 text-center">
            <span className="block text-[11px] font-medium text-muted-foreground">Assist.</span>
            <Input
              type="number"
              min={0}
              inputMode="numeric"
              value={assistencias}
              onChange={(e) => setAssistencias(e.target.value)}
              className="text-center"
            />
          </label>
          <label className="space-y-1 text-center">
            <span className="block text-[11px] font-medium text-muted-foreground">Rebotes</span>
            <Input
              type="number"
              min={0}
              inputMode="numeric"
              value={rebotes}
              onChange={(e) => setRebotes(e.target.value)}
              className="text-center"
            />
          </label>
          <label className="space-y-1 text-center">
            <span className="block text-[11px] font-medium text-muted-foreground">Bolas 3</span>
            <Input
              type="number"
              min={0}
              inputMode="numeric"
              value={bolasTres}
              onChange={(e) => setBolasTres(e.target.value)}
              className="text-center"
            />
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
