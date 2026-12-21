import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { Badge, BadgeInput } from '@/types/badge';
import { createBadge, updateBadge } from '@/services/supabase/badges';
import BadgeChip from '../BadgeChip';

/*
 * BadgeFormDialog — criar OU editar uma badge do catálogo, com PRÉVIA AO VIVO.
 *
 * Só o admin do sistema chega aqui (a página /admin/badges já protege; a RLS
 * barra de verdade no backend). As cores são escolhidas em seletores nativos
 * (<input type="color">) com campo hex ao lado para digitar/colar.
 *
 * Props:
 *   - badge: a badge a editar; null/undefined = criação.
 *   - adminId: id do admin logado (vai em created_by na criação).
 *   - onSaved: chamado após salvar com sucesso (a página recarrega a lista).
 */

interface BadgeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  badge?: Badge | null;
  adminId: string;
  onSaved: () => void;
}

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

// Valores padrão de uma badge nova (dourada com brilho, como a "Dono").
const DEFAULTS: BadgeInput = {
  slug: '',
  label: '',
  descricao: null,
  icon: null,
  text_color: '#FCD34D',
  bg_color: '#201703',
  border_color: '#F59E0B',
  glow: false,
  glow_color: '#F59E0B',
  sort_order: 0,
};

// Par "seletor de cor + campo hex" reutilizado para cada cor. Fica NO ESCOPO DO
// MÓDULO (não dentro do componente) para não ser recriado a cada render — senão
// o input de texto perde o foco a cada tecla digitada.
function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={HEX_RE.test(value) ? value : '#000000'}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-9 w-10 shrink-0 cursor-pointer rounded-md border border-input bg-background"
          aria-label={label}
        />
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          placeholder="#RRGGBB"
          maxLength={7}
          className="font-mono"
        />
      </div>
    </div>
  );
}

// Transforma um rótulo em slug (minúsculo, sem acento/espaço) para a chave estável.
function slugify(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // tira acentos
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-') // não-alfanumérico -> hífen
    .replace(/^-+|-+$/g, ''); // tira hífens das pontas
}

export default function BadgeFormDialog({
  open,
  onOpenChange,
  badge,
  adminId,
  onSaved,
}: BadgeFormDialogProps) {
  const editando = !!badge;
  const [form, setForm] = useState<BadgeInput>(DEFAULTS);
  // Se o admin editou o slug à mão, paramos de derivá-lo do rótulo.
  const [slugTocado, setSlugTocado] = useState(false);
  const [salvando, setSalvando] = useState(false);

  // Ao (re)abrir, carrega os valores da badge em edição ou os defaults.
  useEffect(() => {
    if (!open) return;
    if (badge) {
      setForm({
        slug: badge.slug,
        label: badge.label,
        descricao: badge.descricao,
        icon: badge.icon,
        text_color: badge.text_color,
        bg_color: badge.bg_color,
        border_color: badge.border_color,
        glow: badge.glow,
        glow_color: badge.glow_color ?? badge.border_color,
        sort_order: badge.sort_order,
      });
      setSlugTocado(true); // ao editar, não mexe no slug sozinho
    } else {
      setForm(DEFAULTS);
      setSlugTocado(false);
    }
  }, [open, badge]);

  // Atualiza um campo do form (helper genérico e tipado).
  function set<K extends keyof BadgeInput>(key: K, value: BadgeInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  // Objeto Badge "fake" só para a prévia (BadgeChip espera o tipo Badge completo).
  const preview: Badge = {
    id: 'preview',
    created_by: null,
    created_at: '',
    ...form,
    label: form.label || 'Rótulo',
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const label = form.label.trim();
    const slug = (slugTocado ? form.slug : slugify(label)).trim();

    if (!label) {
      toast({ title: 'Dê um rótulo à badge', variant: 'destructive' });
      return;
    }
    if (!slug) {
      toast({ title: 'Slug inválido', description: 'Use letras/números.', variant: 'destructive' });
      return;
    }
    // Valida as cores hex (o banco também valida, mas erramos cedo e amigável).
    const cores: [string, string][] = [
      ['Cor do texto', form.text_color],
      ['Cor de fundo', form.bg_color],
      ['Cor da borda', form.border_color],
    ];
    if (form.glow) cores.push(['Cor do brilho', form.glow_color ?? '']);
    for (const [nome, hex] of cores) {
      if (!HEX_RE.test(hex)) {
        toast({ title: `${nome} inválida`, description: 'Use o formato #RRGGBB.', variant: 'destructive' });
        return;
      }
    }

    const input: BadgeInput = {
      ...form,
      slug,
      label,
      descricao: form.descricao?.trim() || null,
      icon: form.icon?.trim() || null,
      glow_color: form.glow ? form.glow_color : null,
    };

    setSalvando(true);
    const { error } = editando
      ? await updateBadge(badge!.id, input)
      : await createBadge(input, adminId);
    setSalvando(false);

    if (error) {
      // 23505 = unique_violation (slug repetido).
      const dup = (error as { code?: string }).code === '23505';
      toast({
        title: editando ? 'Erro ao salvar' : 'Erro ao criar badge',
        description: dup ? 'Já existe uma badge com esse slug.' : error.message,
        variant: 'destructive',
      });
      return;
    }

    toast({ title: editando ? 'Badge atualizada!' : 'Badge criada!' });
    onOpenChange(false);
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editando ? 'Editar badge' : 'Nova badge'}</DialogTitle>
          <DialogDescription>
            Personalize o rótulo, o ícone e as cores. A prévia atualiza em tempo real.
          </DialogDescription>
        </DialogHeader>

        {/* Prévia ao vivo */}
        <div className="flex items-center justify-center rounded-lg border border-border/50 bg-muted/40 py-6">
          <BadgeChip badge={preview} size="md" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="badge-label">Rótulo</Label>
              <Input
                id="badge-label"
                value={form.label}
                onChange={(e) => set('label', e.target.value)}
                placeholder="Ex.: Dono"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="badge-icon">Ícone (emoji)</Label>
              <Input
                id="badge-icon"
                value={form.icon ?? ''}
                onChange={(e) => set('icon', e.target.value)}
                placeholder="👑"
                className="w-20 text-center"
                maxLength={4}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="badge-slug">Slug (chave única)</Label>
            <Input
              id="badge-slug"
              value={slugTocado ? form.slug : slugify(form.label)}
              onChange={(e) => {
                setSlugTocado(true);
                set('slug', e.target.value);
              }}
              placeholder="dono"
              className="font-mono"
            />
            <p className="text-xs text-muted-foreground">
              Gerado do rótulo; edite se quiser. Não pode repetir.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="badge-desc">Descrição (aparece ao passar o mouse)</Label>
            <Textarea
              id="badge-desc"
              value={form.descricao ?? ''}
              onChange={(e) => set('descricao', e.target.value)}
              placeholder="Ex.: Criador e dono do Vai Rolar?"
              rows={2}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <ColorField label="Texto" value={form.text_color} onChange={(v) => set('text_color', v)} />
            <ColorField label="Fundo" value={form.bg_color} onChange={(v) => set('bg_color', v)} />
            <ColorField label="Borda" value={form.border_color} onChange={(v) => set('border_color', v)} />
            <div className="space-y-1.5">
              <Label className="text-xs">Ordem</Label>
              <Input
                type="number"
                value={form.sort_order}
                onChange={(e) => set('sort_order', Number(e.target.value) || 0)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border/50 p-3">
            <div>
              <Label htmlFor="badge-glow" className="cursor-pointer">Brilho (glow)</Label>
              <p className="text-xs text-muted-foreground">Dá um brilho pulsante à badge.</p>
            </div>
            <Switch id="badge-glow" checked={form.glow} onCheckedChange={(v) => set('glow', v)} />
          </div>

          {form.glow && (
            <ColorField
              label="Cor do brilho"
              value={form.glow_color ?? form.border_color}
              onChange={(v) => set('glow_color', v)}
            />
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando}>
              {salvando ? 'Salvando...' : editando ? 'Salvar' : 'Criar badge'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
