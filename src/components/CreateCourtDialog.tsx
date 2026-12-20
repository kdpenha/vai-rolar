import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { Upload, X, ShieldCheck, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DialogDescription } from '@radix-ui/react-dialog';
import { getLatLng } from '@/services/nominatin/getLatLng';
import LiveNow from './LiveNow';
import { getLabel } from '@/services/nominatin/getLabel';
import { compressImage } from '@/lib/image';
import { Checkbox } from '@/components/ui/checkbox';
import WeekdayPicker from './WeekdayPicker';
import { getFriendOverview } from '@/services/supabase/friends';
import { addSeriesAdmin } from '@/services/supabase/seriesAdmins';
import { UserLite } from '@/types/friend';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: () => void;
}

export default function CreateCourtDialog({ open, onOpenChange, onCreated }: Props) {
  const [nomeLocal, setNomeLocal] = useState('');
  const [endereco, setEndereco] = useState('');
  const [dataHora, setDataHora] = useState('');
  const [nivel, setNivel] = useState<'iniciante' | 'intermediario' | 'rachao'>('iniciante');
  // Texto livre (regras / informações) da pelada — opcional
  const [descricao, setDescricao] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [ isLive, setIsLive ] = useState(false);
  // Modo recorrente: cria uma série (court_series) em vez de um jogo avulso
  const [ recorrente, setRecorrente ] = useState(false);
  const [ diasSemana, setDiasSemana ] = useState<number[]>([]); // 0=dom ... 6=sáb
  const [ horario, setHorario ] = useState(''); // 'HH:MM'
  // Co-administradores escolhidos já na criação da série recorrente. São amigos
  // do usuário (só amigos podem virar admin) que poderão gerenciar a pelada
  // (editar/pausar) junto com o dono. Carregados sob demanda ao ligar "recorrente".
  const [ friends, setFriends ] = useState<UserLite[]>([]);
  const [ friendsLoaded, setFriendsLoaded ] = useState(false);
  const [ adminIds, setAdminIds ] = useState<string[]>([]);
  const { user } = useAuth();
  const navigate = useNavigate();
  const generateId = () =>
    `${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const input = e.target;
    input.value = '';

    // Comprime/redimensiona antes de validar: fotos de celular costumam passar
    // de 2MB, então reduzimos em vez de rejeitar de cara.
    const compressed = await compressImage(file);

    if (compressed.size > 2 * 1024 * 1024) {
      toast({ title: 'Erro', description: 'A imagem é muito grande, mesmo após a compressão. Tente outra.', variant: 'destructive' });
      return;
    }

    setPhoto(compressed);
    setPhotoPreview(prev => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(compressed);
    });
  };

  const removePhoto = () => {
    setPhoto(null);
    setPhotoPreview(null);
  };

  // Carrega (uma vez) os amigos do usuário para oferecê-los como co-admins da
  // série. Chamado ao ligar "Repetir toda semana" — não busca à toa em jogo avulso.
  const carregarAmigos = async () => {
    if (!user) return;
    const overview = await getFriendOverview(user.id);
    setFriends(overview.friends.map((f) => f.user));
    setFriendsLoaded(true);
  };

  // Marca/desmarca um amigo como co-admin a ser adicionado na criação.
  const toggleAdmin = (id: string) => {
    setAdminIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const resetForm = () => {
    setNomeLocal('');
    setDataHora('');
    setNivel('iniciante');
    setDescricao('');
    setLatitude('');
    setLongitude('');
    setPhoto(null);
    setPhotoPreview(null);
    setRecorrente(false);
    setDiasSemana([]);
    setHorario('');
    setAdminIds([]);
    setIsLive(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    // Validações específicas do modo recorrente
    if (recorrente && diasSemana.length === 0) {
      toast({ title: 'Escolha pelo menos um dia da semana' });
      return;
    }
    if (recorrente && !horario) {
      toast({ title: 'Defina o horário da pelada' });
      return;
    }

    setLoading(true);

    // Normaliza a descrição: texto vazio/só espaços vira null (sem regras)
    const descricaoFinal = descricao.trim() || null;

    try {
      // Upload da foto (opcional) — comum aos dois modos
      let photoUrl = null;

      if (photo) {
        const storageId = generateId();
        const filePath = `${storageId}/foto.jpg`;

        const { error: uploadError } = await supabase.storage.from('courts').upload(filePath, photo);
        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage.from('courts').getPublicUrl(filePath);
        photoUrl = urlData.publicUrl;
      }

      // Geocodificação do endereço — comum aos dois modos
      const coords = await getLatLng(endereco);

      if (!coords) {
        toast({ title: 'Endereço inválido' });
        setLoading(false);
        return;
      }

      const label = await getLabel(coords.lat, coords.lng);

      if (recorrente) {
        // Cria a SÉRIE (molde). As ocorrências de cada semana são geradas
        // pela função no banco (gerar_minhas_ocorrencias) e pelo cron diário.
        const { data: serie, error: serieError } = await supabase
          .from('court_series')
          .insert({
            criado_por: user.id,
            nome_local: nomeLocal,
            nivel,
            latitude: coords.lat,
            longitude: coords.lng,
            label: label?.label ?? '',
            photo_url: photoUrl,
            descricao: descricaoFinal,
            dias_semana: diasSemana,
            horario,
            ativo: true,
          })
          .select('id')
          .single();

        if (serieError) throw serieError;

        // Gera já as primeiras ocorrências, sem esperar o cron do dia seguinte
        const { error: genError } = await supabase.rpc('gerar_minhas_ocorrencias', {
          p_series_id: serie.id,
        });
        if (genError) throw genError;

        // Adiciona os co-administradores escolhidos (amigos). A série já existe,
        // então uma falha aqui NÃO desfaz a criação: avisamos e seguimos.
        if (adminIds.length > 0) {
          const results = await Promise.all(
            adminIds.map((id) => addSeriesAdmin(serie.id, id, user.id)),
          );
          const falhou = results.filter((r) => r.error).length;
          if (falhou > 0) {
            toast({
              title: 'Pelada recorrente criada',
              description: `Mas ${falhou} administrador(es) não puderam ser adicionados.`,
              variant: 'destructive',
            });
          } else {
            toast({ title: 'Pelada recorrente criada!' });
          }
        } else {
          toast({ title: 'Pelada recorrente criada!' });
        }
      } else {
        // Jogo avulso (fluxo original)
        const now = new Date();
        const dataHoraDate = new Date(dataHora);

        if (!isLive && dataHoraDate < now) {
          toast({ title: 'Só é possível marcar basquetes futuros' });
          setLoading(false);
          return;
        }

        const { error } = await supabase.from('courts').insert({
          nome_local: nomeLocal,
          data_hora: !isLive ? new Date(dataHora).toISOString() : new Date().toISOString(),
          nivel,
          criado_por: user.id,
          photo_url: photoUrl,
          latitude: coords.lat,
          longitude: coords.lng,
          status: isLive ? 'live' : 'scheduled',
          started_at: isLive ? new Date().toISOString() : null,
          label: label?.label ?? '',
          descricao: descricaoFinal,
        });

        if (error) throw error;

        toast({ title: 'Jogo criado com sucesso!' });
      }

      onOpenChange(false);
      resetForm();

      navigate(0);
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    }

    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Puxa a Lista!</DialogTitle>
          <DialogDescription>
            Preencha os campos abaixo para marcar um rachão
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="nome">Local / Nome da Quadra</Label>
            <Input
              id="nome"
              value={nomeLocal}
              onChange={(e) => setNomeLocal(e.target.value)}
              placeholder="Ex: Vila Olímpica"
              required
            />
          </div>

          {/* Alterna entre jogo avulso (data única) e pelada recorrente (dias fixos) */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="recorrente"
              checked={recorrente}
              onCheckedChange={(checked) => {
                const on = !!checked;
                setRecorrente(on);
                if (on) {
                  setIsLive(false); // recorrente não combina com "rolando agora"
                  if (!friendsLoaded) carregarAmigos(); // carrega amigos p/ admins
                }
              }}
            />
            <Label htmlFor="recorrente">Repetir toda semana</Label>
          </div>

          {recorrente ? (
            <>
              <div className="space-y-2">
                <Label>Dias da semana</Label>
                <WeekdayPicker value={diasSemana} onChange={setDiasSemana} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="horario">Horário</Label>
                <Input
                  id="horario"
                  type="time"
                  value={horario}
                  onChange={(e) => setHorario(e.target.value)}
                  required
                />
              </div>

              {/* Administradores (opcional): amigos que poderão gerenciar a
                  série junto do dono. Só amigos podem virar admin (RLS). */}
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-primary" /> Administradores (opcional)
                </Label>
                <p className="text-xs text-muted-foreground">
                  Amigos selecionados poderão editar e pausar esta pelada junto com você.
                </p>
                {friends.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border/60 p-3 text-sm text-muted-foreground">
                    Você ainda não tem amigos para adicionar como administradores.
                  </p>
                ) : (
                  <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {friends.map((f) => {
                      const selecionado = adminIds.includes(f.id);
                      return (
                        <li key={f.id}>
                          <button
                            type="button"
                            onClick={() => toggleAdmin(f.id)}
                            className={`flex w-full items-center gap-2 rounded-lg border p-2 text-left text-sm transition-colors ${
                              selecionado
                                ? 'border-primary bg-primary/10'
                                : 'border-border/50 hover:bg-muted/50'
                            }`}
                          >
                            <span className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary/10">
                              {f.photoUrl ? (
                                <img src={f.photoUrl} alt={f.nome ?? 'Jogador'} className="h-full w-full object-cover" />
                              ) : (
                                <User className="h-8 w-8 p-1.5 text-primary" />
                              )}
                            </span>
                            <span className="min-w-0 flex-1 truncate font-medium">{f.nome || 'Jogador'}</span>
                            {selecionado && <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="dataHora">Data e Hora</Label>
                <Input
                  id="dataHora"
                  type="datetime-local"
                  value={dataHora}
                  disabled={ isLive }
                  onChange={(e) => setDataHora(e.target.value)}
                  required
                />
              </div>

              <LiveNow value={isLive} onChange={setIsLive} />
            </>
          )}

          <div className="space-y-2">
            <Label>Nível</Label>
            <Select value={nivel} onValueChange={(v) => setNivel(v as any)}>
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

          <div className="space-y-2">
            <Label htmlFor="endereco">Endereço</Label>
            <Input
              id="endereco"
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              placeholder="Ex: Rua Garibaldi, Jardim 25 de Agosto"
              required
            />
          </div>

          {/* Descrição (opcional): regras ou outras informações da pelada */}
          <div className="space-y-2">
            <Label htmlFor="descricao">Descrição / Regras (opcional)</Label>
            <Textarea
              id="descricao"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex: Levar água. Primeiro a chegar tira o gol."
              rows={3}
              maxLength={1000}
            />
          </div>

          {/* <div className="grid grid-cols-2 gap-2">
            <div className="space-y-2">
              <Label htmlFor="lat">Latitude (opcional)</Label>
              <Input
                id="lat"
                type="number"
                step="any"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="-23.5505"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lng">Longitude (opcional)</Label>
              <Input
                id="lng"
                type="number"
                step="any"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="-46.6333"
              />
            </div>
          </div> */}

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
            {loading ? 'Aquecendo...' : 'PRONTO'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
