import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showTitle?: boolean;
  titlePosition?: 'right' | 'bottom';
}

export const Logo = ({
  className,
  size = 'md',
  showTitle = false,
  titlePosition = 'right'
}: LogoProps) => {
  const [logoUrl, setLogoUrl] = useState(() => {
    return localStorage.getItem('app_logo_url') || '/new logo.jpeg';
  });
  const user = useAuthStore(state => state.user);

  useEffect(() => {
    const fetchLogoUrl = async () => {
      try {
        const { data, error } = await supabase
          .from('app_settings')
          .select('logo_url')
          .eq('id', '00000000-0000-0000-0000-000000000001')
          .maybeSingle();

        if (error) throw error;
        if (data?.logo_url) {
          setLogoUrl(data.logo_url);
          localStorage.setItem('app_logo_url', data.logo_url);
        }
      } catch (error) {
        const fallback = '/new logo.jpeg';
        setLogoUrl(fallback);
        localStorage.setItem('app_logo_url', fallback);
      }
    };

    fetchLogoUrl();
  }, []);

  const sizes = {
    sm: 'w-8 h-8',
    md: 'w-12 h-12',
    lg: 'w-16 h-16'
  };

  const titleSizes = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-3xl'
  };

  return (
    <div className={cn(
      'flex items-center',
      titlePosition === 'bottom' && 'flex-col gap-2',
      titlePosition === 'right' && 'gap-3',
      className
    )}>
      <div className={cn(
        'flex items-center justify-center rounded-lg overflow-hidden bg-white',
        sizes[size]
      )}>
        <img
          src={logoUrl}
          alt="Neifty"
          className="w-full h-full object-cover"
        />
      </div>
      {showTitle && (
        <h1 className={cn(
          'font-bold tracking-tight text-gray-900',
          titleSizes[size]
        )}>
          Neifty
        </h1>
      )}
    </div>
  );
};