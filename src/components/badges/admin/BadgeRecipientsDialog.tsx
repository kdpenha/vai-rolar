import { useEffect, useRef, useState } from 'react';
import { Search, X, UserPlus, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { Badge, BadgeRecipient } from '@/types/badge';
import { UserLite } from '@/types/friend';
import { searchUsers } from '@/services/supabase/friends';
import { getBadgeRecipients, assignBadge, unassignBadge } from '@/services/supabase/badges';
import BadgeChip from '../BadgeChip';

/*
 * BadgeRecipientsDialog — gerencia QUEM tem uma badge.
 *
 * Lista os jogadores que já a possuem (com botão de remover) e deixa o admin
 * BUSCAR um jogador pelo nome e CONCEDER a badge. Só o admin do sistema chega
 * aqui; a RLS garante no backend.
 *
 * Props:
 *   - badge: a badge sendo gerenciada.
 *   - adminId: id do admin logado (vai em awarded_by ao conceder).
 */

interface BadgeRecipientsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  badge: Badge | null;
  adminId: string;
}

export default function BadgeRecipientsDialog({
  open,
  onOpenChange,
  badge,
  adminId,
}: BadgeRecipientsDialogProps) {
  const [recipients, setRecipients] = useState<BadgeRecipient[]>([]);
  const [loading, setLoading] = useState(false);

  // Busca de jogadores para conceder.
  const [termo, setTermo] = useState('');
  const [resultados, setResultados] = useState<UserLite[]>([]);
  const [buscando, setBuscando] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Carrega (ou recarrega) a lista de quem tem a badge.
  function refresh() {
    if (!badge) return;
    setLoading(true);
    getBadgeRecipients(badge.id).then((rs) => {
      setRecipients(rs);
      setLoading(false);
    });
  }

  useEffect(() => {
    if (open && badge) {
      refresh();
      setTermo('');
      setResultados([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, badge?.id]);

  // Busca com debounce ao digitar (reaproveita searchUsers das amizades).
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (termo.trim().length < 2) {
      setResultados([]);
      setBuscando(false);
      return;
    }
    setBuscando(true);
    debounceRef.current = setTimeout(() => {
      searchUsers(termo).then((us) => {
        setResultados(us);
        setBuscando(false);
      });
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [termo]);

  const idsComBadge = new Set(recipients.map((r) => r.userId));

  async function conceder(user: UserLite) {
    if (!badge) return;
    const { error } = await assignBadge(badge.id, user.id, adminId);
    if (error) {
      const dup = (error as { code?: string }).code === '23505';
      toast({
        title: 'Não foi possível conceder',
        description: dup ? 'Esse jogador já tem a badge.' : error.message,
        variant: 'destructive',
      });
      return;
    }
    toast({ title: `Badge concedida a ${user.nome ?? 'jogador'}!` });
    setTermo('');
    setResultados([]);
    refresh();
  }

  async function remover(r: BadgeRecipient) {
    if (!badge) return;
    const { error } = await unassignBadge(badge.id, r.userId);
    if (error) {
      toast({ title: 'Erro ao remover', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Badge removida.' });
    refresh();
  }

  if (!badge) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Jogadores com <BadgeChip badge={badge} size="sm" />
          </DialogTitle>
          <DialogDescription>Conceda ou remova esta badge de jogadores.</DialogDescription>
        </DialogHeader>

        {/* Busca para conceder */}
        <div className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              placeholder="Buscar jogador pelo nome..."
              className="pl-9"
            />
          </div>

          {buscando && (
            <p className="flex items-center gap-2 px-1 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Buscando...
            </p>
          )}

          {!buscando && resultados.length > 0 && (
            <ul className="divide-y divide-border/50 rounded-lg border border-border/50">
              {resultados.map((u) => {
                const jaTem = idsComBadge.has(u.id);
                return (
                  <li key={u.id} className="flex items-center gap-3 p-2">
                    <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary/10">
                      {u.photoUrl && (
                        <img src={u.photoUrl} alt="" className="h-full w-full object-cover" />
                      )}
                    </div>
                    <span className="min-w-0 flex-1 truncate text-sm">{u.nome ?? 'Jogador'}</span>
                    {jaTem ? (
                      <span className="text-xs text-muted-foreground">já tem</span>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => conceder(u)}>
                        <UserPlus className="mr-1 h-4 w-4" /> Dar
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Quem já tem */}
        <div className="space-y-2">
          <p className="text-sm font-medium">Tem esta badge ({recipients.length})</p>
          {loading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando...
            </p>
          ) : recipients.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ninguém ainda.</p>
          ) : (
            <ul className="divide-y divide-border/50 rounded-lg border border-border/50">
              {recipients.map((r) => (
                <li key={r.userId} className="flex items-center gap-3 p-2">
                  <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary/10">
                    {r.photoUrl && (
                      <img src={r.photoUrl} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <span className="min-w-0 flex-1 truncate text-sm">{r.nome ?? 'Jogador'}</span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => remover(r)}
                    aria-label="Remover badge"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
