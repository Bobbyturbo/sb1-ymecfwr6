import { ReactNode, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { Loader2 } from 'lucide-react';

interface AuthGuardProps {
  children: ReactNode;
  fallback?: ReactNode;
  redirectTo?: string;
}

export function AuthGuard({ 
  children, 
  fallback = <AuthLoading />, 
  redirectTo = '/login' 
}: AuthGuardProps) {
  const [isChecking, setIsChecking] = useState(true);
  const user = useAuthStore(state => state.user);
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        // Check if we have a valid session
        const { data: { session } } = await supabase.auth.getSession();
        
        setIsChecking(false);
        
        if (!session?.user) {
          navigate(redirectTo);
        } else if (!user) {
          // Session exists but user state not loaded yet, wait a bit
          setTimeout(() => {
            if (!useAuthStore.getState().user) {
              navigate(redirectTo);
            }
          }, 1000);
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        setIsChecking(false);
        navigate(redirectTo);
      }
    };

    checkAuth();
  }, [navigate, redirectTo, user]);

  if (isChecking) {
    return <>{fallback}</>;
  }

  if (!user) {
    return null; // Will redirect in useEffect
  }

  return <>{children}</>;
}

function AuthLoading() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500 mx-auto mb-4" />
        <p className="text-gray-600">Checking authentication...</p>
      </div>
    </div>
  );
}