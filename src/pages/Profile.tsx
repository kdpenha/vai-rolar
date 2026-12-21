import { useEffect, useState } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ArrowLeft, User, Pencil, UserX } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import Header from '@/components/Header';
import ProfileDialog from '@/components/ProfileDialog';
import ProfileStatsPanel from '@/components/profile/ProfileStatsPanel';
import ProfileWall from '@/components/profile/ProfileWall';
import UserBadges from '@/components/badges/UserBadges';
import FriendButton from '@/components/friends/FriendButton';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getProfileStats } from '@/services/supabase/profileStats';
import { getFriendshipWith } from '@/services/supabase/friends';
import { ProfileStats } from '@/types/profileStats';
import { FriendshipInfo } from '@/types/friend';

/*
 * Página de perfil do jogador, com estatísticas.
 *
 * Serve DUAS rotas (ver App.tsx):
 *   - /perfil            -> perfil do próprio usuário logado (exige login).
 *   - /jogador/:userId   -> perfil PÚBLICO de qualquer jogador.
 *
 * É pública para /jogador/:userId (coerente com o resto do app, cuja leitura de
 * attendances/player_stats já é pública). O botão "Editar perfil" só aparece no
 * próprio perfil e reaproveita o ProfileDialog existente.
 *
 * As estatísticas vêm de getProfileStats (derivadas de attendances + courts +
 * player_stats, sem tabela nova). Ver helpful/plano-estatisticas-perfil.md.
 */

// Rótulos das posições de quadra (profiles.position, 1–5) e suas siglas.
const POSICAO_LABEL = ['Armador', 'Ala-Armador', 'Ala', 'Ala-Pivô', 'Pivô'];
const POSICAO_SIGLA = ['PG', 'SG', 'SF', 'PF', 'C'];

export default function Profile() {
  // userId da rota pública; ausente em /perfil (usa o usuário logado).
  const { userId: paramUserId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading, signOut } = useAuth();

  // Qual perfil carregar: o da rota, ou o do próprio usuário.
  const targetUserId = paramUserId ?? user?.id ?? null;
  const isOwnProfile = !!user && (!paramUserId || paramUserId === user.id);

  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  // Relação de amizade entre o usuário logado e o dono deste perfil (só faz
  // sentido num perfil de OUTRO jogador; null = sem relação).
  const [friendInfo, setFriendInfo] = useState<FriendshipInfo | null>(null);

  // Recarrega a situação da amizade com o jogador deste perfil. Usado ao abrir o
  // perfil e após cada ação do FriendButton (adicionar/aceitar/remover).
  function loadFriendship() {
    if (!user || !targetUserId || isOwnProfile) {
      setFriendInfo(null);
      return;
    }
    getFriendshipWith(user.id, targetUserId).then(setFriendInfo);
  }

  useEffect(() => {
    loadFriendship();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, targetUserId, isOwnProfile]);

  useEffect(() => {
    if (!targetUserId) return;
    let ativo = true;
    setLoading(true);
    getProfileStats(targetUserId).then((s) => {
      if (!ativo) return;
      setStats(s);
      setLoading(false);
    });
    return () => {
      ativo = false;
    };
    // Recarrega ao trocar de perfil ou ao fechar a edição (nome/foto podem mudar).
  }, [targetUserId, editOpen]);

  // /perfil sem usuário logado (após terminar o carregamento do auth): manda logar.
  if (!paramUserId && !authLoading && !user) {
    return <Navigate to="/auth" replace />;
  }

  const perfil = stats?.perfil;
  const nome = perfil?.nome || 'Jogador';
  const posicaoIdx = perfil?.position ? perfil.position - 1 : -1;

  // Pode deixar recado no mural: logado E (é o próprio perfil OU já são amigos).
  // A RLS no backend garante a mesma regra; isto só controla a UI de escrita.
  const canComment = !!user && (isOwnProfile || friendInfo?.status === 'accepted');

  return (
    <div className="min-h-screen bg-background">
      <Header signOut={signOut} />

      <main className="mx-auto max-w-3xl p-4 pb-24 md:pb-8">
        <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
        </Button>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        ) : !perfil ? (
          // Perfil inexistente (id inválido ou jogador sem linha em profiles).
          <div className="py-16 text-center text-muted-foreground">
            <UserX className="mx-auto mb-3 h-8 w-8 opacity-60" />
            <p className="font-medium">Jogador não encontrado.</p>
            <p className="text-sm">O link pode estar errado ou o perfil foi removido.</p>
            <Button className="mt-4" onClick={() => navigate('/')}>
              Voltar para a Home
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Cabeçalho de identidade */}
            <div className="flex items-center gap-4 rounded-xl border border-border/50 bg-card p-4">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full bg-primary/10">
                {perfil.photoUrl ? (
                  <img
                    src={perfil.photoUrl}
                    alt={`Foto de ${nome}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User className="h-20 w-20 p-5 text-primary" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h1 className="truncate text-2xl font-bold">{nome}</h1>
                {posicaoIdx >= 0 && (
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {POSICAO_LABEL[posicaoIdx]}{' '}
                    <span className="inline-block rounded-sm border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                      {POSICAO_SIGLA[posicaoIdx]}
                    </span>
                  </p>
                )}
                {perfil.membroDesde && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Desde{' '}
                    {format(new Date(perfil.membroDesde.replace(' ', 'T')), "MMM 'de' yyyy", {
                      locale: ptBR,
                    })}
                  </p>
                )}
                {/* Badges (distintivos) do jogador, logo abaixo do nome. */}
                {targetUserId && <UserBadges userId={targetUserId} className="mt-2" />}
              </div>

              {isOwnProfile ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => setEditOpen(true)}
                >
                  <Pencil className="mr-1.5 h-4 w-4" /> Editar
                </Button>
              ) : (
                // Perfil de outro jogador: botão de amizade (só para logado).
                <FriendButton
                  currentUserId={user?.id ?? null}
                  targetUserId={targetUserId!}
                  info={friendInfo}
                  onChanged={loadFriendship}
                  className="shrink-0"
                />
              )}
            </div>

            {/* Estatísticas */}
            {stats && <ProfileStatsPanel stats={stats} />}

            {/* Mural de recados (estilo Steam): só amigos (ou o dono) comentam */}
            {targetUserId && <ProfileWall profileId={targetUserId} canComment={canComment} />}
          </div>
        )}
      </main>

      {/* Edição só faz sentido no próprio perfil. */}
      {isOwnProfile && <ProfileDialog open={editOpen} onOpenChange={setEditOpen} />}
    </div>
  );
}
