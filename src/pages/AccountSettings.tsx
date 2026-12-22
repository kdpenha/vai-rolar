import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, KeyRound, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import Header from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';

// Tamanho mínimo de senha (padrão do Supabase Auth).
const MIN_SENHA = 6;

/*
 * Página "Configurações da conta" (rota /conta).
 *
 * Exige login: enquanto a sessão carrega mostra skeleton; sem usuário,
 * redireciona para /auth. Permite:
 *  - Alterar o e-mail de login (Supabase envia link de confirmação; o e-mail só
 *    muda de fato depois que o usuário confirma pelo link).
 *  - Alterar a senha (atualização direta via Supabase Auth na sessão atual).
 *
 * Diferente de /perfil, que cuida dos dados de jogador (nome, foto, posição):
 * aqui são as credenciais de acesso. Acessível pelo menu de Configurações.
 */
export default function AccountSettings() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();

  // Formulário de e-mail.
  const [novoEmail, setNovoEmail] = useState('');
  const [salvandoEmail, setSalvandoEmail] = useState(false);

  // Formulário de senha.
  const [senha, setSenha] = useState('');
  const [senhaConfirm, setSenhaConfirm] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [salvandoSenha, setSalvandoSenha] = useState(false);

  // Enquanto a sessão carrega, segura a tela (evita piscar o redirect).
  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header signOut={signOut} />
        <main className="mx-auto max-w-lg p-4">
          <Skeleton className="h-40 w-full rounded-xl" />
        </main>
      </div>
    );
  }

  // Sem login: fora daqui.
  if (!user) return <Navigate to="/auth" replace />;

  // Atualiza o e-mail de login. O Supabase não troca na hora: dispara um link de
  // confirmação para o novo endereço; o e-mail só muda após a confirmação.
  async function handleTrocarEmail(e: React.FormEvent) {
    e.preventDefault();
    const email = novoEmail.trim();

    if (!email) return;
    if (email === user.email) {
      toast({
        title: 'Esse já é o seu e-mail atual.',
        variant: 'destructive',
      });
      return;
    }

    setSalvandoEmail(true);
    const { error } = await supabase.auth.updateUser(
      { email },
      { emailRedirectTo: `${window.location.origin}/` },
    );
    setSalvandoEmail(false);

    if (error) {
      toast({ title: 'Erro ao alterar o e-mail', description: error.message, variant: 'destructive' });
      return;
    }

    toast({
      title: 'Confirme no novo e-mail',
      description:
        'Enviamos um link de confirmação para o novo endereço. O e-mail só muda depois que você clicar nele.',
    });
    setNovoEmail('');
  }

  // Atualiza a senha da sessão atual. Valida tamanho mínimo e confirmação.
  async function handleTrocarSenha(e: React.FormEvent) {
    e.preventDefault();

    if (senha.length < MIN_SENHA) {
      toast({
        title: `A senha deve ter pelo menos ${MIN_SENHA} caracteres.`,
        variant: 'destructive',
      });
      return;
    }
    if (senha !== senhaConfirm) {
      toast({ title: 'As senhas devem ser exatamente iguais.', variant: 'destructive' });
      return;
    }

    setSalvandoSenha(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    setSalvandoSenha(false);

    if (error) {
      toast({ title: 'Erro ao alterar a senha', description: error.message, variant: 'destructive' });
      return;
    }

    toast({ title: 'Senha alterada com sucesso.' });
    setSenha('');
    setSenhaConfirm('');
  }

  return (
    <div className="min-h-screen bg-background">
      <Header signOut={signOut} />

      <main className="mx-auto max-w-lg p-4 pb-24 md:pb-8">
        <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
        </Button>

        <h1 className="mb-1 text-2xl font-bold">Configurações da conta</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          Gerencie suas credenciais de acesso (e-mail e senha).
        </p>

        {/* Alterar e-mail */}
        <Card className="mb-5 border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Mail className="h-5 w-5 text-primary" />
              E-mail
            </CardTitle>
            <CardDescription>
              Atual: <span className="text-foreground">{user.email}</span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleTrocarEmail} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="novo-email">Novo e-mail</Label>
                <Input
                  id="novo-email"
                  type="email"
                  autoComplete="email"
                  value={novoEmail}
                  onChange={(e) => setNovoEmail(e.target.value)}
                  placeholder="novo@email.com"
                  required
                />
              </div>
              <Button type="submit" disabled={salvandoEmail}>
                {salvandoEmail ? 'Enviando...' : 'Alterar e-mail'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Alterar senha */}
        <Card className="border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <KeyRound className="h-5 w-5 text-primary" />
              Senha
            </CardTitle>
            <CardDescription>Use pelo menos {MIN_SENHA} caracteres.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleTrocarSenha} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nova-senha">Nova senha</Label>
                <div className="relative">
                  <Input
                    id="nova-senha"
                    type={mostrarSenha ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarSenha((v) => !v)}
                    aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  >
                    {mostrarSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirma-senha">Confirme a nova senha</Label>
                <Input
                  id="confirma-senha"
                  type={mostrarSenha ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={senhaConfirm}
                  onChange={(e) => setSenhaConfirm(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>

              <Button type="submit" disabled={salvandoSenha}>
                {salvandoSenha ? 'Salvando...' : 'Alterar senha'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
