import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Pencil, Trash2, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useSystemAdmin } from '@/hooks/use-system-admin';
import Header from '@/components/Header';
import BadgeChip from '@/components/badges/BadgeChip';
import BadgeFormDialog from '@/components/badges/admin/BadgeFormDialog';
import BadgeRecipientsDialog from '@/components/badges/admin/BadgeRecipientsDialog';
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
import { toast } from '@/hooks/use-toast';
import { Badge } from '@/types/badge';
import { listBadges, deleteBadge } from '@/services/supabase/badges';

/*
 * Página de ADMIN DO SISTEMA para gerenciar BADGES (rota /admin/badges).
 *
 * Só o admin do sistema acessa: enquanto a checagem roda mostra skeleton; se não
 * for admin, redireciona para a Home. (A RLS garante a segurança real no backend;
 * isto é só a UX de acesso.)
 *
 * Permite: criar/editar/excluir badges (com cores e brilho) e conceder/remover
 * badges de jogadores. Ver helpful/funcionalidades.md e migration 20261221_badges.sql.
 */
export default function AdminBadges() {
  const { user, signOut } = useAuth();
  const { isAdmin, loading: adminLoading } = useSystemAdmin();
  const navigate = useNavigate();

  const [badges, setBadges] = useState<Badge[]>([]);
  const [loading, setLoading] = useState(true);

  // Diálogos: criar/editar e gerenciar jogadores de uma badge.
  const [formOpen, setFormOpen] = useState(false);
  const [editando, setEditando] = useState<Badge | null>(null);
  const [recipientsOpen, setRecipientsOpen] = useState(false);
  const [gerenciando, setGerenciando] = useState<Badge | null>(null);
  // Confirmação de exclusão.
  const [excluindo, setExcluindo] = useState<Badge | null>(null);

  function refresh() {
    setLoading(true);
    listBadges().then((bs) => {
      setBadges(bs);
      setLoading(false);
    });
  }

  useEffect(() => {
    if (isAdmin) refresh();
  }, [isAdmin]);

  // Enquanto confirma se é admin, segura a tela (evita piscar o redirect).
  if (adminLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header signOut={signOut} />
        <main className="mx-auto max-w-3xl p-4">
          <Skeleton className="h-24 w-full rounded-xl" />
        </main>
      </div>
    );
  }

  // Não é admin do sistema: fora daqui.
  if (!isAdmin) return <Navigate to="/" replace />;

  function abrirNova() {
    setEditando(null);
    setFormOpen(true);
  }

  function abrirEdicao(b: Badge) {
    setEditando(b);
    setFormOpen(true);
  }

  function abrirJogadores(b: Badge) {
    setGerenciando(b);
    setRecipientsOpen(true);
  }

  async function confirmarExclusao() {
    if (!excluindo) return;
    const { error } = await deleteBadge(excluindo.id);
    if (error) {
      toast({ title: 'Erro ao excluir', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Badge excluída.' });
      refresh();
    }
    setExcluindo(null);
  }

  return (
    <div className="min-h-screen bg-background">
      <Header signOut={signOut} />

      <main className="mx-auto max-w-3xl p-4 pb-24 md:pb-8">
        <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
        </Button>

        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Badges</h1>
            <p className="text-sm text-muted-foreground">
              Crie distintivos, estilize e distribua aos jogadores.
            </p>
          </div>
          <Button onClick={abrirNova} className="shrink-0">
            <Plus className="mr-1.5 h-4 w-4" /> Nova badge
          </Button>
        </div>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        ) : badges.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/60 py-16 text-center text-muted-foreground">
            <p className="font-medium">Nenhuma badge ainda.</p>
            <p className="text-sm">Clique em "Nova badge" para criar a primeira.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {badges.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-border/50 bg-card p-4"
              >
                <BadgeChip badge={b} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{b.label}</p>
                  <p className="truncate font-mono text-xs text-muted-foreground">{b.slug}</p>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="sm" onClick={() => abrirJogadores(b)}>
                    <Users className="mr-1 h-4 w-4" /> Jogadores
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => abrirEdicao(b)} aria-label="Editar">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => setExcluindo(b)}
                    aria-label="Excluir"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>

      {/* Criar/editar badge */}
      {user && (
        <BadgeFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          badge={editando}
          adminId={user.id}
          onSaved={refresh}
        />
      )}

      {/* Gerenciar jogadores de uma badge */}
      {user && (
        <BadgeRecipientsDialog
          open={recipientsOpen}
          onOpenChange={setRecipientsOpen}
          badge={gerenciando}
          adminId={user.id}
        />
      )}

      {/* Confirmação de exclusão */}
      <AlertDialog open={!!excluindo} onOpenChange={(o) => !o && setExcluindo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a badge "{excluindo?.label}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Ela será removida de todos os jogadores que a possuem. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmarExclusao}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
