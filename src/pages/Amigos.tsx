import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import { ArrowLeft, Search, Users, Inbox, Send, User, Loader2, UserX } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import Header from '@/components/Header';
import FriendButton from '@/components/friends/FriendButton';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { searchUsers, getFriendOverview } from '@/services/supabase/friends';
import { FriendOverview, FriendshipInfo, UserLite } from '@/types/friend';

/*
 * Página "Amigos" (/amigos). Exige login (como /perfil).
 *
 * Reúne tudo da feature de amizades:
 *   - BUSCAR usuários por nome (searchUsers) e enviar convite;
 *   - Meus AMIGOS (aceitos);
 *   - Convites RECEBIDOS (aceitar/recusar);
 *   - Convites ENVIADOS ainda pendentes (cancelar).
 *
 * Toda a situação da relação vem de getFriendOverview (uma leitura só). A partir
 * dela montamos um mapa otherUserId -> FriendshipInfo, usado também nos
 * resultados da busca para o FriendButton já mostrar o estado certo. Cada ação do
 * FriendButton chama onChanged -> recarrega o overview.
 */

// Siglas das posições de quadra (profiles.position, 1–5), para o subtítulo.
const POSICAO_SIGLA = ['PG', 'SG', 'SF', 'PF', 'C'];

function posicaoSigla(position: number | null): string | null {
  if (!position || position < 1 || position > 5) return null;
  return POSICAO_SIGLA[position - 1];
}

// Linha de um usuário (avatar + nome + posição + botão de amizade).
// O nome leva ao perfil público do jogador.
function UserRow({
  user,
  info,
  currentUserId,
  onChanged,
}: {
  user: UserLite;
  info: FriendshipInfo | null;
  currentUserId: string;
  onChanged: () => void;
}) {
  const sigla = posicaoSigla(user.position);

  return (
    <li className="flex items-center gap-3 rounded-xl border border-border/50 bg-card p-3">
      <Link to={`/jogador/${user.id}`} className="shrink-0">
        <div className="h-11 w-11 overflow-hidden rounded-full bg-primary/10">
          {user.photoUrl ? (
            <img src={user.photoUrl} alt={user.nome ?? 'Jogador'} className="h-full w-full object-cover" />
          ) : (
            <User className="h-11 w-11 p-2.5 text-primary" />
          )}
        </div>
      </Link>

      <Link to={`/jogador/${user.id}`} className="min-w-0 flex-1">
        <p className="truncate font-medium">{user.nome || 'Jogador'}</p>
        {sigla && (
          <span className="inline-block rounded-sm border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
            {sigla}
          </span>
        )}
      </Link>

      <FriendButton
        currentUserId={currentUserId}
        targetUserId={user.id}
        info={info}
        onChanged={onChanged}
      />
    </li>
  );
}

// Título de seção com ícone e contagem.
function SectionTitle({ icon: Icon, children, count }: { icon: typeof Users; children: React.ReactNode; count: number }) {
  return (
    <h2 className="mb-2 mt-6 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
      <Icon className="h-4 w-4" />
      {children}
      <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{count}</span>
    </h2>
  );
}

export default function Amigos() {
  const navigate = useNavigate();
  const { user, loading: authLoading, signOut } = useAuth();
  const currentUserId = user?.id ?? null;

  const [overview, setOverview] = useState<FriendOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserLite[]>([]);
  const [searching, setSearching] = useState(false);

  // Carrega (ou recarrega) todas as relações do usuário.
  function loadOverview() {
    if (!currentUserId) return;
    getFriendOverview(currentUserId).then((o) => {
      setOverview(o);
      setLoading(false);
    });
  }

  useEffect(() => {
    if (!currentUserId) return;
    setLoading(true);
    loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId]);

  // Busca com debounce (espera o usuário parar de digitar ~350ms).
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    if (!currentUserId) return;
    const termo = query.trim();
    clearTimeout(debounceRef.current);

    if (termo.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    debounceRef.current = setTimeout(() => {
      searchUsers(termo, currentUserId).then((r) => {
        setResults(r);
        setSearching(false);
      });
    }, 350);

    return () => clearTimeout(debounceRef.current);
  }, [query, currentUserId]);

  // Mapa otherUserId -> relação, para a busca já saber o estado de cada resultado.
  const relationMap = useMemo(() => {
    const m = new Map<string, FriendshipInfo>();
    if (overview) {
      [...overview.friends, ...overview.incoming, ...overview.outgoing].forEach((e) =>
        m.set(e.user.id, e.friendship),
      );
    }
    return m;
  }, [overview]);

  // /amigos sem login (depois do auth resolver): manda logar.
  if (!authLoading && !user) {
    return <Navigate to="/auth" replace />;
  }

  const temBusca = query.trim().length >= 2;

  return (
    <div className="min-h-screen bg-background">
      <Header signOut={signOut} />

      <main className="mx-auto max-w-3xl p-4 pb-24 md:pb-8">
        <button
          type="button"
          className="mb-3 -ml-2 flex items-center rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-foreground"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
        </button>

        <h1 className="mb-4 flex items-center gap-2 text-2xl font-bold">
          <Users className="h-6 w-6 text-primary" /> Amigos
        </h1>

        {/* Busca de usuários por nome */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar jogadores por nome…"
            className="pl-9"
            aria-label="Buscar jogadores por nome"
          />
        </div>

        {/* Resultados da busca (quando há termo). Oculta as listas pessoais para
            focar no resultado — volta a mostrá-las ao limpar a busca. */}
        {temBusca ? (
          <div className="mt-4">
            {searching ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Buscando…
              </div>
            ) : results.length === 0 ? (
              <div className="py-10 text-center text-muted-foreground">
                <UserX className="mx-auto mb-2 h-7 w-7 opacity-60" />
                <p className="text-sm">Nenhum jogador encontrado para “{query.trim()}”.</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {results.map((u) => (
                  <UserRow
                    key={u.id}
                    user={u}
                    info={relationMap.get(u.id) ?? null}
                    currentUserId={currentUserId!}
                    onChanged={loadOverview}
                  />
                ))}
              </ul>
            )}
          </div>
        ) : loading ? (
          <div className="mt-6 space-y-2">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
        ) : (
          <>
            {/* Convites recebidos */}
            {overview && overview.incoming.length > 0 && (
              <>
                <SectionTitle icon={Inbox} count={overview.incoming.length}>
                  Convites recebidos
                </SectionTitle>
                <ul className="space-y-2">
                  {overview.incoming.map((e) => (
                    <UserRow
                      key={e.friendship.id}
                      user={e.user}
                      info={e.friendship}
                      currentUserId={currentUserId!}
                      onChanged={loadOverview}
                    />
                  ))}
                </ul>
              </>
            )}

            {/* Meus amigos */}
            <SectionTitle icon={Users} count={overview?.friends.length ?? 0}>
              Meus amigos
            </SectionTitle>
            {overview && overview.friends.length > 0 ? (
              <ul className="space-y-2">
                {overview.friends.map((e) => (
                  <UserRow
                    key={e.friendship.id}
                    user={e.user}
                    info={e.friendship}
                    currentUserId={currentUserId!}
                    onChanged={loadOverview}
                  />
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">
                Você ainda não tem amigos. Use a busca acima para encontrar jogadores e enviar convites.
              </p>
            )}

            {/* Convites enviados (pendentes) */}
            {overview && overview.outgoing.length > 0 && (
              <>
                <SectionTitle icon={Send} count={overview.outgoing.length}>
                  Convites enviados
                </SectionTitle>
                <ul className="space-y-2">
                  {overview.outgoing.map((e) => (
                    <UserRow
                      key={e.friendship.id}
                      user={e.user}
                      info={e.friendship}
                      currentUserId={currentUserId!}
                      onChanged={loadOverview}
                    />
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
