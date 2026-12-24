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
import { Upload, X } from 'lucide-react';
import { Nivel } from '@/types/level';
import { Series } from '@/types/series';
import { compressImage } from '@/lib/image';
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
  // Edição da foto da série:
  //  - photo: novo arquivo escolhido (null = não trocou);
  //  - photoPreview: o que mostrar (começa na foto atual; vira blob ao escolher
  //    outra, ou null ao remover);
  //  - photoRemoved: usuário removeu a foto atual sem escolher outra (salvar null).
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(series.photo_url);
  const [photoRemoved, setPhotoRemoved] = useState(false);
  const [loading, setLoading] = useState(false);

  // Gera um id único para o caminho da foto no Storage (bucket "courts").
  const generateId = () => `${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;

  // Troca a foto: comprime, valida tamanho e atualiza o preview (blob local).
  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const input = e.target;
    input.value = '';

    const compressed = await compressImage(file);
    if (compressed.size > 2 * 1024 * 1024) {
      toast({ title: 'Erro', description: 'A imagem é muito grande, mesmo após a compressão. Tente outra.', variant: 'destructive' });
      return;
    }

    setPhoto(compressed);
    setPhotoRemoved(false);
    setPhotoPreview((prev) => {
      // Só revoga se o preview anterior era um blob local (a foto atual é URL remota)
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return URL.createObjectURL(compressed);
    });
  };

  // Remove a foto (ao salvar, grava photo_url = null).
  const removePhoto = () => {
    setPhotoPreview((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
    setPhoto(null);
    setPhotoRemoved(true);
  };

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
      // 0) Resolve a foto, se o usuário trocou ou removeu. `photoUrlChanged`
      //    controla se a coluna photo_url entra nos UPDATEs (do molde e das
      //    ocorrências) — assim não sobrescrevemos a foto quando ela não mudou.
      let photoUrlChanged = false;
      let novoPhotoUrl: string | null = series.photo_url;

      if (photo) {
        // Escolheu uma foto nova: sobe pro Storage e usa a URL pública.
        const storageId = generateId();
        const filePath = `${storageId}/foto.jpg`;
        const { error: upPhotoErr } = await supabase.storage.from('courts').upload(filePath, photo);
        if (upPhotoErr) throw upPhotoErr;
        const { data: urlData } = supabase.storage.from('courts').getPublicUrl(filePath);
        novoPhotoUrl = urlData.publicUrl;
        photoUrlChanged = true;
      } else if (photoRemoved) {
        // Removeu sem escolher outra: grava null.
        novoPhotoUrl = null;
        photoUrlChanged = true;
      }

      // 1) Atualiza o molde da série (inclui photo_url só quando mudou)
      const serieUpdate: Record<string, unknown> = {
        nome_local: nomeLocal,
        nivel,
        dias_semana: diasSemana,
        horario,
        descricao: descricaoFinal,
      };
      if (photoUrlChanged) serieUpdate.photo_url = novoPhotoUrl;

      const { error: upErr } = await supabase
        .from('court_series')
        .update(serieUpdate)
        .eq('id', series.id);
      if (upErr) throw upErr;

      // 2) Propaga para as ocorrências FUTURAS ainda agendadas
      const scheduleChanged =
        !sameDias(diasSemana, series.dias_semana) || horario !== series.horario.slice(0, 5);
      const nowIso = new Date().toISOString();

      if (scheduleChanged) {
        // Dia/horário mudaram: remove as futuras e recria com a nova regra. A
        // gerar_ocorrencias_series() copia photo_url do molde (já atualizado),
        // então a foto nova entra automaticamente nas ocorrências recriadas.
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
        // Só nome/nível/descrição/foto mudaram: atualiza nas já agendadas
        // (preserva confirmações). Dias/horário não mudaram, não precisa recriar.
        // photo_url entra só quando a foto realmente mudou.
        const occUpdate: Record<string, unknown> = { nome_local: nomeLocal, nivel, descricao: descricaoFinal };
        if (photoUrlChanged) occUpdate.photo_url = novoPhotoUrl;

        const { error: occErr } = await supabase
          .from('courts')
          .update(occUpdate)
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
      {/* max-h + overflow-y-auto: form longo (dias/horário/descrição) não cabe
          em telas baixas; sem isso o botão de salvar fica cortado no iPhone.
          Mesmo padrão de CreateCourtDialog/EditCourtDialog. */}
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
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

          {/* Foto da quadra (opcional): pode trocar ou remover. A foto nova é
              propagada para as ocorrências futuras ainda agendadas. */}
          <div className="space-y-2">
            <Label>Foto da Quadra (opcional)</Label>
            {photoPreview ? (
              <div className="relative">
                <img src={photoPreview} alt="Preview" className="w-full h-40 object-cover rounded-lg" />
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2"
                  onClick={removePhoto}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                <Upload className="h-8 w-8 text-muted-foreground" />
                <span className="text-sm text-muted-foreground mt-2">Clique para enviar</span>
                <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
              </label>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Salvando...' : 'Salvar Alterações'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
