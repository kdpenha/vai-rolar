import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from 'react-router-dom';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, nome: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const { data: { subscription } } =
    supabase.auth.onAuthStateChange((event, session) => {

      if (event === 'PASSWORD_RECOVERY') {
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);

        navigate('/reset-password');
        return;
      }

      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);


  const signUp = async (email: string, password: string, nome: string) => {
    const redirectUrl = `${window.location.origin}/`;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: { nome }
      }
    });

    // Erro explícito do Supabase (ex.: com a confirmação de e-mail DESLIGADA, um
    // e-mail repetido volta como "User already registered").
    if (error) {
      return { error };
    }

    // IMPORTANTE: com a confirmação de e-mail LIGADA, o Supabase NÃO retorna erro
    // quando o e-mail JÁ TEM CONTA (proteção contra enumeração de usuários) —
    // devolve um `user` "fake" com `identities` VAZIO. É assim que se detecta, no
    // cliente, que o endereço já está cadastrado. Tratamos como erro amigável para
    // o usuário não achar que criou uma conta nova.
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      return {
        error: new Error('Já existe uma conta com esse e-mail. Faça login ou use "Esqueci minha senha".'),
      };
    }

    // Cadastro novo de fato: cria o perfil (quando já há sessão — isto é, com a
    // confirmação de e-mail desligada; com ela ligada, não há sessão ainda).
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from('profiles').insert({ id: user.id, nome });
    }

    return { error: null };
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    navigate('/auth', { replace: true });
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
