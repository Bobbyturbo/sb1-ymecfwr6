import { useState, useEffect } from 'react';
import { useNavigate, Outlet, useLocation, Link } from 'react-router-dom';
import {
  Search, User, Network, Music, Image, Film,
  LogOut, Home, Loader2, Settings
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Logo } from '@/components/Logo';
import { useSearchStore } from '@/store/searchStore';
import { useAuthStore } from '@/lib/auth';
import { useUserStore } from '@/store/userStore';
import { supabase } from '@/lib/supabase';

const HomePage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const { query, results, isLoading, setQuery, search } = useSearchStore();
  const user = useUserStore(state => state.user);
  const authUser = useAuthStore(state => state.user);

  useEffect(() => {
    const checkAdminStatus = async () => {
      if (!authUser) return;

      try {
        const { data } = await supabase
          .from('users')
          .select('is_admin')
          .eq('id', authUser.id)
          .maybeSingle();

        if (data?.is_admin) {
          setIsAdmin(true);
        }
      } catch (error) {
        console.error('Error checking admin status:', error);
      }
    };

    checkAdminStatus();
  }, [authUser]);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentScrollY = window.scrollY;

          if (currentScrollY < 50) {
            setIsHeaderVisible(true);
          } else if (currentScrollY > lastScrollY + 5) {
            setIsHeaderVisible(false);
          } else if (currentScrollY < lastScrollY - 5) {
            setIsHeaderVisible(true);
          }

          setLastScrollY(currentScrollY);
          ticking = false;
        });

        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [lastScrollY]);

  useEffect(() => {
    const debounceSearch = setTimeout(() => {
      if (query.trim()) {
        search();
      }
    }, 300);

    return () => clearTimeout(debounceSearch);
  }, [query, search]);

  const handleSearchFocus = () => {
    setIsSearchOpen(true);
  };

  const handleSearchBlur = () => {
    setTimeout(() => {
      setIsSearchOpen(false);
    }, 200);
  };

  const handleResultClick = (result: any) => {
    setIsSearchOpen(false);
    setQuery('');

    switch (result.type) {
      case 'member':
        navigate(`/profile/${result.username}`);
        break;
      case 'track':
        navigate('/home/music');
        break;
      case 'media':
        navigate(result.type === 'image' ? '/home/images' : '/home/videos');
        break;
    }
  };

  const handleSignOut = async () => {
    const auth = useAuthStore.getState();
    await auth.signOut();
    navigate('/login');
  };

  const isActive = (path: string) => {
    return location.pathname === `/home/${path}`;
  };

  const isProfileActive = () => {
    return location.pathname.startsWith('/profile/');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Navigation */}
      <nav className={`bg-white border-b border-gray-200 fixed top-0 left-0 right-0 z-50 transition-transform duration-300 ${
        isHeaderVisible ? 'translate-y-0' : '-translate-y-full'
      }`}>
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center">
              <Logo showTitle size="md" />
            </div>
            <div className="flex-1 max-w-lg mx-4">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onFocus={handleSearchFocus}
                  onBlur={handleSearchBlur}
                  placeholder="Search members, songs, or videos..."
                  className="w-full pl-10 pr-4 py-2 rounded-lg border focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                {isSearchOpen && query.trim() && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-lg shadow-lg border border-gray-200 max-h-96 overflow-y-auto">
                    {isLoading ? (
                      <div className="p-4 text-center text-gray-500">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto" />
                        <p className="mt-2">Searching...</p>
                      </div>
                    ) : results.length > 0 ? (
                      <div className="py-2">
                        {results.map((result) => (
                          <button
                            key={`${result.type}-${result.id}`}
                            className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center"
                            onClick={() => handleResultClick(result)}
                          >
                            {result.type === 'member' ? (
                              <>
                                <Avatar className="w-8 h-8 mr-3">
                                  {result.avatar_url ? (
                                    <img src={result.avatar_url} alt={result.username} />
                                  ) : (
                                    <AvatarFallback>
                                      {result.full_name?.[0] || result.username?.[0]}
                                    </AvatarFallback>
                                  )}
                                </Avatar>
                                <div>
                                  <p className="font-medium">{result.full_name}</p>
                                  <p className="text-sm text-gray-500">@{result.username}</p>
                                </div>
                              </>
                            ) : (
                              <>
                                {result.type === 'track' ? (
                                  <Music className="w-8 h-8 mr-3 text-gray-400" />
                                ) : (
                                  <Film className="w-8 h-8 mr-3 text-gray-400" />
                                )}
                                <div>
                                  <p className="font-medium">{result.title}</p>
                                  {result.artist && (
                                    <p className="text-sm text-gray-500">{result.artist}</p>
                                  )}
                                  {result.group_name && (
                                    <p className="text-xs text-gray-400">in {result.group_name}</p>
                                  )}
                                </div>
                              </>
                            )}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="p-4 text-center text-gray-500">
                        No results found
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center space-x-4">
              {isAdmin && (
                <Link
                  to="/settings"
                  className="text-gray-500 hover:text-gray-700"
                >
                  <Settings className="w-5 h-5" />
                </Link>
              )}
              <button
                onClick={handleSignOut}
                className="text-gray-500 hover:text-gray-700"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="pt-16 pb-20">
        <Outlet />
      </div>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex justify-around h-16 items-center">
            <Link
              to="/home/feed"
              className={`flex flex-col items-center space-y-1 ${
                isActive('feed') 
                  ? 'text-blue-600' 
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Home className="w-6 h-6" />
              <span className="text-xs">Home</span>
            </Link>
            <Link
              to="/home/group"
              className={`flex flex-col items-center space-y-1 ${
                isActive('group') 
                  ? 'text-blue-600' 
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Network className="w-6 h-6" />
              <span className="text-xs">Group</span>
            </Link>
            <Link
              to="/home/music"
              className={`flex flex-col items-center space-y-1 ${
                isActive('music') 
                  ? 'text-blue-600' 
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Music className="w-6 h-6" />
              <span className="text-xs">Music</span>
            </Link>
            <Link
              to="/home/images"
              className={`flex flex-col items-center space-y-1 ${
                isActive('images') 
                  ? 'text-blue-600' 
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Image className="w-6 h-6" />
              <span className="text-xs">Images</span>
            </Link>
            <Link
              to="/home/videos"
              className={`flex flex-col items-center space-y-1 ${
                isActive('videos') 
                  ? 'text-blue-600' 
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Film className="w-6 h-6" />
              <span className="text-xs">Videos</span>
            </Link>
            <button
              onClick={() => {
                if (user?.username) {
                  const username = user.username.startsWith('@') ? user.username.slice(1) : user.username;
                  navigate(`/profile/${username}`);
                }
              }}
              className={`flex flex-col items-center space-y-1 ${
                isProfileActive()
                  ? 'text-blue-600'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Avatar className="w-6 h-6">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  <AvatarFallback>
                    <User className="w-4 h-4" />
                  </AvatarFallback>
                )}
              </Avatar>
              <span className="text-xs">Profile</span>
            </button>
          </div>
        </div>
      </nav>
    </div>
  );
};

export default HomePage;