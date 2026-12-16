import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/hooks/use-toast';

// useRequireAuth — portão de login das ações de escrita. Ver funcionalidades.md.
export function useRequireAuth() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const requireAuth = (action: () => void) => {
    if (user) {
      action();
      return;
    }

    toast({
      title: 'Entre para continuar',
      description: 'Faça login para marcar presença e criar jogos.',
    });
    navigate('/auth');
  };

  return { isAuthenticated: !!user, requireAuth };
}
