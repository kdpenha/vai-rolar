import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Bell, UserPlus, MessageSquare, Clock, Flag, CheckCheck, Sparkles, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useNotifications } from '@/hooks/use-notifications';
import { AppNotification, NotificationTipo } from '@/types/notification';
import Changelog from '@/components/Changelog';
import {
  CHANGELOG_VERSION,
  CHANGELOG_DATE,
  CHANGELOG_RESUMO,
  CHANGELOG_SEEN_KEY,
} from '@/lib/changelog';
import { cn } from '@/lib/utils';

/*
 * NotificationBell — a CENTRAL DE NOTIFICAÇÕES in-app: ícone de SINO no Header
 * com badge de não lidas; ao clicar abre um painel (Popover) listando os avisos,
 * mais novos primeiro, com ação "marcar todas como lidas".
 *
 * Alimentado pelo hook useNotifications (lista + contagem + realtime). Cada item
 * ao ser clicado é marcado como lido e navega para o deep link do evento
 * (ex.: /amigos, /perfil, /jogo/:id). Renderizado só para usuário logado (o
 * Header já o coloca dentro do bloco `user ? (...)`).
 */

// Ícone por tipo de evento (mesma linguagem visual do resto do app).
function iconeDoTipo(tipo: NotificationTipo) {
  switch (tipo) {
    case 'friend_request':
      return UserPlus;
    case 'mural_comment':
      return MessageSquare;
    case 'pelada_inicio':
      return Clock;
    case 'pelada_fim':
      return Flag;
    case 'mvp_semana':
      return Trophy;
    case 'novidades':
      return Sparkles;
    default:
      return Bell;
  }
}

// Lê do localStorage se a versão ATUAL de novidades já foi vista pelo usuário.
function novidadesJaVistas(): boolean {
  return localStorage.getItem(CHANGELOG_SEEN_KEY) === CHANGELOG_VERSION;
}

// Aviso sintético de "novidades" exibido no topo do sino (não vem do banco).
const NOVIDADES_ITEM: AppNotification = {
  id: `novidades-${CHANGELOG_VERSION}`,
  tipo: 'novidades',
  titulo: 'Novidades no Vai Rolar?',
  corpo: CHANGELOG_RESUMO,
  url: null, // o clique abre o changelog, não navega
  lida: false,
  createdAt: CHANGELOG_DATE,
  actorId: null,
  courtId: null,
};

// Formata "há X" a partir do timestamp cru do banco (mesmo padrão do CourtChat:
// troca o espaço por 'T' para o Date interpretar corretamente).
function haQuantoTempo(createdAt: string): string {
  return formatDistanceToNow(new Date(createdAt.replace(' ', 'T')), {
    addSuffix: true,
    locale: ptBR,
  });
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const { items, unread, loading, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  // Modal de novidades (changelog) aberto a partir do sino.
  const [showChangelog, setShowChangelog] = useState(false);
  // "Novidades" ainda não vistas? (controla o aviso sintético + conta no badge).
  // Relê do localStorage ao abrir o sino para ficar em sincronia com o modal que
  // abre sozinho na Home (ambos usam a mesma chave).
  const [novidadesVistas, setNovidadesVistas] = useState(novidadesJaVistas);

  // Mostra o aviso de novidades enquanto esta versão não foi vista.
  const mostrarNovidades = !novidadesVistas;
  // Badge: não lidas do banco + (1 se houver aviso de novidades pendente).
  const badge = unread + (mostrarNovidades ? 1 : 0);
  // Lista exibida: aviso de novidades (quando pendente) no topo + as do banco.
  const lista = mostrarNovidades ? [NOVIDADES_ITEM, ...items] : items;

  // Marca as novidades como vistas (localStorage + estado), zerando o aviso.
  const marcarNovidadesVistas = () => {
    localStorage.setItem(CHANGELOG_SEEN_KEY, CHANGELOG_VERSION);
    setNovidadesVistas(true);
  };

  // Ao abrir o sino, relê o "visto" (o modal da Home pode tê-lo marcado).
  const aoAbrir = (aberto: boolean) => {
    if (aberto) setNovidadesVistas(novidadesJaVistas());
    setOpen(aberto);
  };

  // Clique num item: marca como lido (se preciso) e navega para o evento. O item
  // de novidades é especial — abre o changelog em vez de navegar.
  const aoClicar = async (n: AppNotification) => {
    if (n.tipo === 'novidades') {
      marcarNovidadesVistas();
      setOpen(false);
      setShowChangelog(true);
      return;
    }
    if (!n.lida) await markRead(n.id);
    setOpen(false);
    if (n.url) navigate(n.url);
  };

  // "Marcar todas como lidas" também encerra o aviso de novidades.
  const marcarTodasLidas = () => {
    marcarNovidadesVistas();
    markAllRead();
  };

  return (
    <>
    <Popover open={open} onOpenChange={aoAbrir}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={
            badge > 0 ? `Notificações (${badge} não lida(s))` : 'Notificações'
          }
        >
          <Bell className="h-5 w-5" />
          {badge > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground ring-2 ring-background">
              {badge > 9 ? '9+' : badge}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-0">
        {/* Cabeçalho do painel: título + "marcar todas como lidas". */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="text-sm font-semibold">Notificações</span>
          {badge > 0 && (
            <button
              type="button"
              onClick={marcarTodasLidas}
              className="flex items-center gap-1 text-xs text-primary hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Marcar todas como lidas
            </button>
          )}
        </div>

        <ScrollArea className="max-h-96">
          {/* Estados: carregando, vazio, ou a lista (novidades + banco). */}
          {loading && lista.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              Carregando…
            </p>
          ) : lista.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-muted-foreground">
              <Bell className="h-8 w-8 opacity-40" />
              <p className="text-sm">Nenhuma notificação por enquanto.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {lista.map((n) => {
                const Icone = iconeDoTipo(n.tipo);
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => aoClicar(n)}
                      className={cn(
                        'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent',
                        // Não lida: fundo tingido + ponto de destaque.
                        !n.lida && 'bg-primary/5',
                      )}
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                        <Icone className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-foreground">
                            {n.titulo}
                          </span>
                          {!n.lida && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                          )}
                        </span>
                        {n.corpo && (
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {n.corpo}
                          </span>
                        )}
                        <span className="mt-1 block text-[11px] text-muted-foreground">
                          {haQuantoTempo(n.createdAt)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>

    {/* Modal de novidades, aberto ao clicar no aviso "Novidades" do sino.
        Reaproveita o mesmo Changelog que abre sozinho na Home. */}
    {showChangelog && <Changelog closeModal={() => setShowChangelog(false)} />}
    </>
  );
}
