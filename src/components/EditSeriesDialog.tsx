import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DialogDescription } from '@radix-ui/react-dialog';
import { toast } from '@/hooks/use-toast';
import { Nivel } from '@/types/level';
import { Series } from '@/types/series';
import WeekdayPicker from './WeekdayPicker';

interface Props {
  series: Series;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: () => void;
}

// Compara dois conjuntos de dias ignorando a ordem.
function sameDias(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  return sa.every((v, i) => v === sb[i]);
}

export default function EditSeriesDialog({ series, open, onOpenChange, onUpdate }: Props) {
  const [nomeLocal, setNomeLocal] = useState(series.nome_local);
  const [nivel, setNivel] = useState<Nivel>(series.nivel);
  const [diasSemana, setDiasSemana] = useState<number[]>(series.dias_semana);
  const [horario, setHorario] = useState(series.horario.slice(0, 5)); // 'HH:MM'
  // Texto livre (regras / informações) da pelada — opcional
  const [descricao, setDescricao] = useState(series.descricao ?? '');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (diasSemana.length === 0) {
      toast({ title: 'Escolha pelo menos um dia da semana' });
      return;
    }
    if (!horario) {
      toast({ title: 'Defina o horário' });
      return;
    }

    setLoading(true);

    // Normaliza a descrição: texto vazio/só espaços vira null (sem regras)
    const descricaoFinal = descricao.trim() || null;

    try {
      // 1) Atualiza o molde da série
      const { error: upErr } = await supabase
        .from('court_series')
        .update({ nome_local: nomeLocal, nivel, dias_semana: diasSemana, horario, descricao: descricaoFinal })
        .eq('id', series.id);
      if (upErr) throw upErr;

      // 2) Propaga para as ocorrências FUTURAS ainda agendadas
      const scheduleChanged =
        !sameDias(diasSemana, series.dias_semana) || horario !== series.horario.slice(0, 5);
      const nowIso = new Date().toISOString();

      if (scheduleChanged) {
        // Dia/horário mudaram: remove as futuras e recria com a nova regra
        const { error: delErr } = await supabase
          .from('courts')
          .delete()
          .eq('series_id', series.id)
          .eq('status', 'scheduled')
          .gte('data_hora', nowIso);
        if (delErr) throw delErr;

        const { error: genErr } = await supabase.rpc('gerar_minhas_ocorrencias', {
          p_series_id: series.id,
        });
        if (genErr) throw genErr;
      } else {
        // Só nome/nível/descrição mudaram: atualiza nas já agendadas (preserva
        // confirmações). Dias/horário não mudaram, então não precisa recriar.
        const { error: occErr } = await supabase
          .from('courts')
          .update({ nome_local: nomeLocal, nivel, descricao: descricaoFinal })
          .eq('series_id', series.id)
          .eq('status', 'scheduled')
          .gte('data_hora', nowIso);
        if (occErr) throw occErr;
      }

      toast({ title: 'Série atualizada!' });
      onOpenChange(false);
      onUpdate();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível atualizar a série';
      toast({ title: 'Erro', description: msg, variant: 'destructive' });
    }

    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Editar pelada recorrente</DialogTitle>
          <DialogDescription>
            Alterar dias ou horário recria os jogos futuros desta série.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-serie-nome">Local / Nome da Quadra</Label>
            <Input
              id="edit-serie-nome"
              value={nomeLocal}
              onChange={(e) => setNomeLocal(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label>Dias da semana</Label>
            <WeekdayPicker value={diasSemana} onChange={setDiasSemana} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-serie-horario">Horário</Label>
            <Input
              id="edit-serie-horario"
              type="time"
              value={horario}
              onChange={(e) => setHorario(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label>Nível</Label>
            <Select value={nivel} onValueChange={(v: Nivel) => setNivel(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="iniciante">Iniciante</SelectItem>
                <SelectItem value="intermediario">Intermediário</SelectItem>
                <SelectItem value="rachao">Rachão</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Descrição (opcional): regras ou outras informações da pelada.
              Atualiza o molde e as ocorrências futuras ainda agendadas. */}
          <div className="space-y-2">
            <Label htmlFor="edit-serie-descricao">Descrição / Regras (opcional)</Label>
            <Textarea
              id="edit-serie-descricao"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex: Levar colete claro e escuro. Primeiro a chegar arma os times. R$10 a quadra."
              rows={3}
              maxLength={1000}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Salvando...' : 'Salvar Alterações'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
