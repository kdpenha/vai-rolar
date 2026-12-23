import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';
import { Calendar, Clock, MapPin, Users, Trash2, Edit, PowerOff, User, Repeat, ChevronRight, MessageSquare, ScrollText } from 'lucide-react';
import EditCourtDialog from './EditCourtDialog';
import AttendeesDialog from './AttendeesDialog';
import DeleteCourt from './DeleteCourt';
import NivelBadge from './NivelBadge';
import StatusBadge, { getEffectiveStatus } from './StatusBadge';
import { Court } from '@/types/court';
import { Attendance } from '@/types/attendance';
import FinishCourt from './FinishCourt';
import { getUser } from '@/services/supabase/getUser';
import { useRequireAuth } from '@/hooks/use-require-auth';
import ShareButton from './ShareButton';
import { courtShareUrl, courtShareText } from '@/lib/share';

interface Props {
  court: Court;
  attendances: Attendance[];
  isAttending: boolean;
  isOwner: boolean;
  /*
   * Co-administrador (gerente) da série recorrente a que este jogo pertence —
   * mas NÃO o dono. Quando `true`, o usuário pode EDITAR a pelada e TERMINAR o
   * jogo que está rolando, igual ao dono, mas NÃO pode EXCLUIR (excluir é só do
   * dono). Opcional (padrão `false`) para quem renderiza um jogo avulso.
   */
  isSeriesManager?: boolean;
  onUpdate: () => void;
}

export default function CourtCard({ court, attendances, isAttending, isOwner, isSeriesManager = false, onUpdate }: Props) {
  const [loading, setLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [attendeesOpen, setAttendeesOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [ isFinished, setIsFinished ] = useState(false);
  const { user } = useAuth();
  const { requireAuth } = useRequireAuth();
  const navigate = useNavigate();
  const [ creator, setCreator ] = useState('')
  // Quantidade de comentários do jogo (exibida no botão "Comentários").
  const [ commentCount, setCommentCount ] = useState(0)

  // Clique no card (ignora cliques em botões/links/foto-mapa para não "roubar"
  // ações como entrar no jogo, editar, excluir ou abrir o mapa):
  //   - pelada ROLANDO agora   -> vai direto às ESTATÍSTICAS da pelada (/jogo/:id),
  //     já que é o momento de lançar os números das partidas;
  //   - jogo recorrente AGENDADO -> abre "Quem vai jogar" (AttendeesDialog) com os
  //     confirmados daquele jogo. Muitos usuários clicam no card esperando ver quem
  //     vai (não entendem que precisam clicar no contador de "confirmados"); então o
  //     clique no card passou a mostrar isso. A página da série continua acessível
  //     pelo link "Ver mais sobre esta pelada recorrente" (um <a>, ignorado aqui).
  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    if (getEffectiveStatus(court) === 'live') {
      navigate(`/jogo/${court.id}#estatisticas`);
      return;
    }
    if (court.series_id) setAttendeesOpen(true);
  };

  useEffect( () => {
    if (!court?.criado_por) return;

    getUser(court.criado_por).then( ({ creator }) => {
      if(!creator.error && creator.data?.length) {
        setCreator(creator.data[0].nome)
      }
    })
  }, [])

  // Conta os comentários do jogo (head: true -> só o número, sem baixar linhas).
  useEffect(() => {
    if (!court?.id) return;
    supabase
      .from('court_comments')
      .select('*', { count: 'exact', head: true })
      .eq('court_id', court.id)
      .then(({ count }) => setCommentCount(count ?? 0));
  }, [court?.id])

  const handleJoin = async () => {
    if (!user) return;
    setLoading(true);
    
    const { error } = await supabase
      .from('attendances')
      .insert({ court_id: court.id, user_id: user.id });

    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    } else {
      const swish = new Audio('/src/swish.mp3')
      swish.volume = 0.5
      swish.play()
      toast({ title: 'Você entrou no jogo!' })
      onUpdate()
    }
    setLoading(false);
  };

  const handleLeave = async () => {
    if (!user) return;
    setLoading(true);
    
    const { error } = await supabase
      .from('attendances')
      .delete()
      .eq('court_id', court.id)
      .eq('user_id', user.id);

    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Você saiu do jogo' });
      onUpdate();
    }
    setLoading(false);
  };

  const dateTime = court.status == 'live'
  ? new Date(
    court.started_at.replace(' ', 'T')
  )
  : new Date(
    court.data_hora.replace(' ', 'T')
  )

  // Status efetivo (mesma regra dos feeds): usado para destacar visualmente
  // o card quando o jogo está "rolando agora".
  const rolando = getEffectiveStatus(court) === 'live';

  /*
   * Permissões de gestão exibidas no card:
   * - EDITAR e TERMINAR: dono OU co-admin (gerente) da série recorrente. É isso
   *   que dá ao admin de pelada o poder de "editar as peladas no feed" e
   *   "terminar os jogos que estão rolando".
   * - EXCLUIR: só o dono (excluir continua exclusivo do criador do jogo).
   * O backend (RLS) é a fonte da verdade: as policies `courts_update_series_manager`
   * (editar/terminar são UPDATE) já liberam o gerente; aqui a UI só espelha isso.
   */
  const canEdit = isOwner || isSeriesManager;
  const canFinish = isOwner || isSeriesManager;
  const canDelete = isOwner;

  // Botão destrutivo depende do estado efetivo do jogo: rolando -> TERMINAR;
  // agendado para o futuro -> EXCLUIR. Assim o gerente termina qualquer jogo do
  // feed "Rolando Agora" (seja status 'live' ou agendado cujo horário já passou).
  const showFinish = rolando && canFinish;
  const showDelete = !rolando && canDelete;

  return (
    <>
      <Card
        onClick={handleCardClick}
        className={cn(
          'overflow-hidden transition-colors',
          rolando
            ? 'border-live/40 hover:border-live/60'
            : 'border-border/50 hover:border-primary/50',
          // Recorrente: sinaliza que o card é clicável
          court.series_id && 'cursor-pointer',
        )}
      >
        {court.photo_url && (
          <div className="relative h-40 overflow-hidden">
            <img
              src={court.photo_url}
              alt={court.nome_local}
              className="w-full h-full object-cover"
            />
            {/* Status sobreposto no canto da foto para leitura imediata */}
            <StatusBadge court={court} className="absolute left-2 top-2 backdrop-blur-sm" />
          </div>
        )}

        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1.5">
              <h3 className="font-semibold text-lg truncate">{court.nome_local}</h3>
              <div className="flex flex-wrap items-center gap-1.5">
                {/* Sem foto, o status aparece aqui ao lado do nível */}
                {!court.photo_url && <StatusBadge court={court} />}
                <NivelBadge nivel={court.nivel} />
                {/* Selinho de jogo recorrente (pertence a uma série) */}
                {court.series_id && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">
                    <Repeat className="h-3 w-3" />
                    Recorrente
                  </span>
                )}
              </div>
            </div>
            {(canEdit || showFinish || showDelete) && (
              <div className="flex shrink-0 gap-1">
                {canEdit && (
                  <Button variant="ghost" size="icon" onClick={() => setEditOpen(true)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                )}
                {showFinish && (
                  <Button variant="ghost" size="icon" onClick={() => setIsFinished(true)} disabled={loading}>
                    <PowerOff className="h-4 w-4 text-destructive" />
                  </Button>
                )}
                {showDelete && (
                  <Button variant="ghost" size="icon" onClick={() => setDeleteOpen(true)} disabled={loading}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </div>
            )}
          </div>
        </CardHeader>
        
        <CardContent className="space-y-2 pb-2">
          { court.status == 'scheduled' && court.data_hora > new Date().toISOString() && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4" />
              <span>{format(dateTime, "EEEE, d 'de' MMMM", { locale: ptBR })}</span>
            </div>
          )}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>
              {(court.status === 'live' ||
                (court.status === 'scheduled' &&
                court.data_hora <= new Date().toISOString())) && (
                  <span className="font-black text-live animate-pulse duration-500">
                    ROLANDO DESDE{' '}
                  </span>
              )}
              {format(dateTime, 'HH:mm')}
            </span>

          </div>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <User className="h-4 w-4"/>
            <span>Criado por <span className='font-bold'>{ creator }</span></span>
          </div>
          {court.latitude && court.longitude && (
            <a 
              href={`https://maps.google.com/?q=${court.latitude},${court.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-primary hover:underline"
            >
              <MapPin className="h-4 w-4" />
              <span>Ver no mapa</span>
            </a>
          )}
          {/* Jogo recorrente: leva à página da série (/recorrente/:seriesId) */}
          {court.series_id && (
            <Link
              to={`/recorrente/${court.series_id}`}
              className="flex items-center gap-2 text-sm text-primary hover:underline"
            >
              <ChevronRight className="h-4 w-4" />
              <span>Ver mais sobre esta pelada recorrente</span>
            </Link>
          )}
          {/* Descrição / regras da pelada (quando o organizador preencheu).
              whitespace-pre-line preserva as quebras de linha digitadas. */}
          {court.descricao && (
            <div className="rounded-lg border border-border/50 bg-muted/40 p-3">
              <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                <ScrollText className="h-3.5 w-3.5" />
                <span>Descrição / Regras</span>
              </div>
              <p className="whitespace-pre-line break-words text-sm text-foreground">
                {court.descricao}
              </p>
            </div>
          )}
        </CardContent>
        
        {/* Rodapé empilhado: ações secundárias (que podem quebrar linha em telas
            estreitas) e, embaixo, o botão de presença como CTA de largura cheia —
            assim ele nunca é espremido pelos botões da esquerda. */}
        <CardFooter className="flex flex-col items-stretch gap-2 pt-2 border-t">
          {/* Linha única (sem quebra): em telas estreitas os rótulos somem e ficam
              só os ícones, pra "confirmados", "Comentários" e compartilhar caberem
              sempre juntos. Padding reduzido (px-2) ajuda a espremer os três. */}
          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              size="sm"
              className="shrink-0 px-2 text-muted-foreground"
              onClick={() => setAttendeesOpen(true)}
            >
              <Users className="h-4 w-4" />
              <span className="ml-1">
                {attendances.length}
                <span className="hidden sm:inline">
                  {' '}confirmado{attendances.length !== 1 ? 's' : ''}
                </span>
              </span>
            </Button>
            {/* Combinar detalhes: leva ao chat do jogo na página /jogo/:id */}
            <Button
              variant="ghost"
              size="sm"
              className="shrink-0 px-2 text-muted-foreground"
              onClick={() => navigate(`/jogo/${court.id}`)}
            >
              <MessageSquare className="h-4 w-4" />
              <span className="ml-1">
                {commentCount}
                <span className="hidden sm:inline">
                  {' '}comentário{commentCount !== 1 ? 's' : ''}
                </span>
              </span>
            </Button>
            {/* Compartilhar jogo: deep link /jogo/:id via WhatsApp / share nativo / copiar */}
            <ShareButton
              url={courtShareUrl(court.id)}
              title={court.nome_local}
              text={courtShareText(court.nome_local)}
              className="shrink-0 px-2 text-muted-foreground"
            />
          </div>

          {isAttending ? (
            <Button variant="outline" className="w-full" onClick={handleLeave} disabled={loading}>
              Sair da lista
            </Button>
          ) : (
            <Button className="w-full" onClick={() => requireAuth(handleJoin)} disabled={loading}>
              Vou Jogar!
            </Button>
          )}
        </CardFooter>
      </Card>

      <EditCourtDialog court={court} open={editOpen} onOpenChange={setEditOpen} onUpdate={onUpdate} />
      <AttendeesDialog attendances={attendances} open={attendeesOpen} onOpenChange={setAttendeesOpen} />
      <DeleteCourt id={ court.id } open={ deleteOpen } onOpenChange={ setDeleteOpen } onUpdate={ onUpdate } />
      <FinishCourt id={ court.id } open={ isFinished } onOpenChange={ setIsFinished } onUpdate={ onUpdate } />
    </>
  );
}
