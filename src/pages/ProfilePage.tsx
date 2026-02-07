import { useState, useRef, useEffect } from 'react';
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom';
import BiographyTabs from '@/components/BiographyTabs';
import { ArrowLeft, Image as ImageIcon, Music, Film, User, Network, Home, Upload, X, Play, Calendar, MapPin, Clock, Pause, Plus, Lock, Trash2, ChevronLeft, ChevronRight, Search, LogOut, Settings, Loader2 } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Logo } from '@/components/Logo';
import { supabase } from '@/lib/supabase';
import { uploadAvatar } from '@/lib/storage';
import { useAuthStore } from '@/lib/auth';
import { useUserStore } from '@/store/userStore';
import { useSearchStore } from '@/store/searchStore';
import { useAudioPlayerStore } from '@/store/audioPlayerStore';

export function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'media' | 'tracks' | 'videos' | 'journals'>('media');
  const location = useLocation();
  const currentUserData = useUserStore(state => state.user);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const { query, results, isLoading, setQuery, search } = useSearchStore();
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [userMedia, setUserMedia] = useState<any[]>([]);
  const [userTracks, setUserTracks] = useState<any[]>([]);
  const [userVideos, setUserVideos] = useState<any[]>([]);
  const [userJournals, setUserJournals] = useState<any[]>([]);
  const [isLoadingContent, setIsLoadingContent] = useState(false);
  const [selectedAlbum, setSelectedAlbum] = useState<any[]>([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const [showControls, setShowControls] = useState(true);
  const controlsTimeoutRef = useRef<number>();
  const [selectedVideo, setSelectedVideo] = useState<any | null>(null);
  const { currentTrack, isPlaying: isTrackPlaying, progress: trackProgress, playTrack, togglePlayPause, seekTo, audioElement } = useAudioPlayerStore();
  const [isNewJournalDialogOpen, setIsNewJournalDialogOpen] = useState(false);
  const [newJournalContent, setNewJournalContent] = useState('');
  const [isSavingJournal, setIsSavingJournal] = useState(false);
  const [deleteConfirmDialog, setDeleteConfirmDialog] = useState<{
    open: boolean;
    item: any | null;
    type: 'media' | 'track' | 'video' | 'journal';
  }>({ open: false, item: null, type: 'media' });
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [editProfile, setEditProfile] = useState({
    name: '',
    username: '',
    bio: '',
    location: ''
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentUser = useAuthStore(state => state.user);
  const [profile, setProfile] = useState({
    id: '',
    name: '',
    username: '',
    bio: '',
    location: '',
    avatarUrl: null as string | null
  });
  const [canViewProfile, setCanViewProfile] = useState(true);
  const [isCheckingAccess, setIsCheckingAccess] = useState(true);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);

  useEffect(() => {
    const checkAdminStatus = async () => {
      if (!currentUser) return;

      try {
        const { data } = await supabase
          .from('users')
          .select('is_admin')
          .eq('id', currentUser.id)
          .maybeSingle();

        if (data?.is_admin) {
          setIsAdmin(true);
        }
      } catch (error) {
        console.error('Error checking admin status:', error);
      }
    };

    checkAdminStatus();
  }, [currentUser]);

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

  useEffect(() => {
    const loadProfile = async () => {
      if (!username) return;

      try {
        setIsCheckingAccess(true);
        const cleanUsername = username.startsWith('@') ? username.slice(1) : username;
        console.log('Loading profile for username:', cleanUsername);

        const { data, error } = await supabase
          .from('users')
          .select('id, full_name, username, avatar_url, location')
          .eq('username', cleanUsername)
          .maybeSingle();

        console.log('Profile query result:', { data, error, cleanUsername });
        if (error) {
          console.error('Error loading profile:', error);
          throw error;
        }

        if (data) {
          console.log('Profile data found:', data);
          setProfile({
            id: data.id,
            name: data.full_name || '',
            username: data.username || '',
            bio: '',
            location: data.location || '',
            avatarUrl: data.avatar_url
          });

          setEditProfile({
            name: data.full_name || '',
            username: data.username || '',
            bio: '',
            location: data.location || ''
          });

          // Check if current user can view this profile
          const isOwnProfile = currentUser?.id === data.id;
          let hasSharedGroup = false;

          if (!isOwnProfile && currentUser) {
            // Check if users share any groups
            const { data: sharedGroups, error: groupError } = await supabase
              .from('group_members')
              .select('group_id')
              .eq('user_id', currentUser.id);

            if (!groupError && sharedGroups && sharedGroups.length > 0) {
              const groupIds = sharedGroups.map(g => g.group_id);

              const { data: targetUserGroups, error: targetError } = await supabase
                .from('group_members')
                .select('group_id')
                .eq('user_id', data.id)
                .in('group_id', groupIds);

              if (!targetError && targetUserGroups && targetUserGroups.length > 0) {
                hasSharedGroup = true;
              }
            }
          }

          const canView = isOwnProfile || hasSharedGroup;
          setCanViewProfile(canView);

          // Only load content if user has permission
          if (canView) {
            // Load user's content
            await loadUserContent(data.id);

            // Load journal entries (only for own profile)
            if (isOwnProfile) {
              const { data: journalsData, error: journalsError } = await supabase
                .from('journal_entries')
                .select('*')
                .eq('user_id', data.id)
                .order('created_at', { ascending: false });

              if (journalsError) throw journalsError;
              setUserJournals(journalsData || []);
            }
          }
        } else {
          console.log('No profile found for username:', cleanUsername);
        }

      } catch (error) {
        console.error('Error loading profile:', error);
      } finally {
        setIsCheckingAccess(false);
      }
    };

    loadProfile();
  }, [username, currentUser]);

  const loadUserContent = async (userId: string) => {
    try {
      setIsLoadingContent(true);

      // Load media items (images and videos)
      const { data: mediaData, error: mediaError } = await supabase
        .from('media_items')
        .select('*')
        .eq('user_id', userId)
        .is('group_id', null)
        .order('created_at', { ascending: false });

      if (mediaError) throw mediaError;

      // Separate images and videos
      const allImages = mediaData?.filter(item => item.type === 'image') || [];
      const videos = mediaData?.filter(item => item.type === 'video') || [];

      // Group images by album_id
      const groupedImages: any[] = [];
      const albumMap = new Map<string, any[]>();
      const singleImages: any[] = [];

      allImages.forEach((img: any) => {
        if (img.album_id) {
          if (!albumMap.has(img.album_id)) {
            albumMap.set(img.album_id, []);
          }
          albumMap.get(img.album_id)!.push(img);
        } else {
          singleImages.push(img);
        }
      });

      // Convert albums to array items (use first image as thumbnail)
      albumMap.forEach((albumImages) => {
        groupedImages.push({
          ...albumImages[0],
          isAlbum: true,
          albumImages: albumImages,
          imageCount: albumImages.length
        });
      });

      // Add single images
      groupedImages.push(...singleImages.map(img => ({ ...img, isAlbum: false })));

      // Sort by created_at
      groupedImages.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      setUserMedia(groupedImages);
      setUserVideos(videos);

      // Load tracks
      const { data: tracksData, error: tracksError } = await supabase
        .from('tracks')
        .select('*')
        .eq('user_id', userId)
        .is('group_id', null)
        .order('created_at', { ascending: false });

      if (tracksError) throw tracksError;
      setUserTracks(tracksData || []);

    } catch (error) {
      console.error('Error loading user content:', error);
    } finally {
      setIsLoadingContent(false);
    }
  };
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedAvatar(file);
      const previewUrl = URL.createObjectURL(file);
      setAvatarPreview(previewUrl);
    }
  };

  const handleSaveProfile = async () => {
    if (!currentUser) return;

    setIsUploading(true);
    try {
      let avatarUrl = profile.avatarUrl;
      let avatarUrlBase = avatarUrl;

      if (selectedAvatar) {
        const result = await uploadAvatar(selectedAvatar);
        if (!result.success) {
          throw new Error(result.error);
        }
        avatarUrlBase = result.data?.publicUrl ?? null;
        // Add cache busting for display but save clean URL to database
        avatarUrl = avatarUrlBase ? `${avatarUrlBase}?t=${Date.now()}` : null;
      }

      const { error: updateError } = await supabase
        .from('users')
        .update({
          full_name: editProfile.name,
          username: editProfile.username.replace('@', ''),
          avatar_url: avatarUrlBase,
          location: editProfile.location
        })
        .eq('id', currentUser.id);

      if (updateError) throw updateError;

      const updatedUsername = editProfile.username.startsWith('@')
        ? editProfile.username
        : `@${editProfile.username}`;

      setProfile({
        ...profile,
        name: editProfile.name,
        username: updatedUsername,
        location: editProfile.location,
        avatarUrl
      });

      // Update user store to refresh avatar everywhere
      useUserStore.getState().setUser({
        ...useUserStore.getState().user!,
        name: editProfile.name,
        username: updatedUsername,
        location: editProfile.location,
        avatarUrl
      });

      setIsEditDialogOpen(false);
    } catch (error) {
      console.error('Error updating profile:', error);
    } finally {
      setIsUploading(false);
      setSelectedAvatar(null);
      setAvatarPreview(null);
    }
  };

  const handleCreateJournalEntry = async () => {
    if (!currentUser || !newJournalContent.trim()) return;
    
    setIsSavingJournal(true);
    try {
      const { error } = await supabase
        .from('journal_entries')
        .insert([{
          user_id: currentUser.id,
          content: newJournalContent.trim()
        }]);

      if (error) throw error;

      // Refresh journal entries
      const { data: journalsData, error: journalsError } = await supabase
        .from('journal_entries')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false });

      if (journalsError) throw journalsError;
      setUserJournals(journalsData || []);

      setNewJournalContent('');
      setIsNewJournalDialogOpen(false);
    } catch (error) {
      console.error('Error creating journal entry:', error);
    } finally {
      setIsSavingJournal(false);
    }
  };

  const handleDeleteClick = (item: any, type: 'media' | 'track' | 'video' | 'journal', e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteConfirmDialog({ open: true, item, type });
  };

  const handleDeleteConfirm = async () => {
    const { item, type } = deleteConfirmDialog;
    if (!item || !currentUser) return;

    try {
      setIsDeleting(item.id);
      
      if (type === 'media' || type === 'video') {
        // Delete from storage first
        if (item.storage_path && item.bucket_name) {
          const { error: storageError } = await supabase.storage
            .from(item.bucket_name)
            .remove([item.storage_path]);
          
          if (storageError) {
            console.error('Storage deletion error:', storageError);
          }
        }
        
        // Delete from database
        const { error: dbError } = await supabase
          .from('media_items')
          .delete()
          .eq('id', item.id)
          .eq('user_id', currentUser.id);
          
        if (dbError) throw dbError;
        
        // Refresh content
        await loadUserContent(currentUser.id);
      } else if (type === 'track') {
        // Delete track file from storage
        if (item.audio_url) {
          const fileName = item.audio_url.split('/').pop();
          if (fileName) {
            const { error: storageError } = await supabase.storage
              .from('tracks')
              .remove([fileName]);
            
            if (storageError) {
              console.error('Storage deletion error:', storageError);
            }
          }
        }
        
        // Delete from database
        const { error: dbError } = await supabase
          .from('tracks')
          .delete()
          .eq('id', item.id)
          .eq('user_id', currentUser.id);
          
        if (dbError) throw dbError;
        
        // Refresh content
        await loadUserContent(currentUser.id);
      } else if (type === 'journal') {
        // Delete journal entry
        const { error: dbError } = await supabase
          .from('journal_entries')
          .delete()
          .eq('id', item.id)
          .eq('user_id', currentUser.id);
          
        if (dbError) throw dbError;
        
        // Refresh journal entries
        const { data: journalsData, error: journalsError } = await supabase
          .from('journal_entries')
          .select('*')
          .eq('user_id', currentUser.id)
          .order('created_at', { ascending: false });

        if (journalsError) throw journalsError;
        setUserJournals(journalsData || []);
      }
      
      setDeleteConfirmDialog({ open: false, item: null, type: 'media' });
    } catch (error) {
      console.error('Delete failed:', error);
    } finally {
      setIsDeleting(null);
    }
  };

  const handleImageClick = (image: any) => {
    if (image.isAlbum) {
      setSelectedAlbum(image.albumImages);
      setCurrentImageIndex(0);
    } else {
      setSelectedAlbum([image]);
      setCurrentImageIndex(0);
    }
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = window.setTimeout(() => {
      setShowControls(false);
    }, 3000);
  };

  const handleVideoClick = (video: any) => {
    setSelectedVideo(video);
  };

  const handleTrackClick = (track: any) => {
    if (currentTrack?.id === track.id) {
      togglePlayPause();
    } else {
      playTrack({
        id: track.id,
        title: track.title,
        artist: track.artist,
        audio_url: track.audio_url,
        cover_url: track.cover_url
      });
    }
  };

  const handleSeek = (value: number[]) => {
    if (!audioElement) return;

    if (isNaN(audioElement.duration) || audioElement.duration === 0) {
      console.log('Audio duration not ready yet');
      return;
    }

    const newTime = (value[0] / 100) * audioElement.duration;
    seekTo(newTime);
  };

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

  const isOwnProfile = currentUser?.id === profile.id;

  if (!profile.id) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-semibold text-gray-900">User not found</h2>
          <p className="mt-2 text-gray-600">The user you're looking for doesn't exist.</p>
          <Link to="/home" className="mt-4 inline-flex items-center text-blue-600 hover:text-blue-500">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  if (isCheckingAccess) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!canViewProfile) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 py-8 pb-24">
          <Link to="/home" className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-6">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to home
          </Link>

          <div className="flex flex-col items-center justify-center py-12">
            <div className="bg-white rounded-lg shadow-md p-8 max-w-md w-full text-center">
              <Avatar className="w-24 h-24 mx-auto mb-4">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    className="w-full h-full object-cover rounded-full"
                  />
                ) : (
                  <AvatarFallback className="bg-blue-100 text-blue-600">
                    <User className="w-12 h-12" />
                  </AvatarFallback>
                )}
              </Avatar>

              <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                {profile.name || profile.username}
              </h2>
              <p className="text-gray-600 mb-6">@{profile.username}</p>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                <Lock className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                <p className="text-sm text-gray-700">
                  This profile is private. You need to be in the same group as {profile.name || profile.username} to view their content.
                </p>
              </div>

              <p className="text-sm text-gray-600">
                Send them a group invitation to connect and view their profile.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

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

      <div className="max-w-7xl mx-auto px-4 pt-24 pb-24">

        <div className="flex items-start space-x-8 mb-8">
          <div className="flex-1 max-w-md">
            <BiographyTabs
              profileName={profile.name}
              username={profile.username}
              location={profile.location}
              isOwnProfile={isOwnProfile}
            />
          </div>
          <div>
            <div 
              className={`cursor-pointer group ${isOwnProfile ? 'cursor-pointer' : ''}`}
              onClick={() => isOwnProfile && setIsEditDialogOpen(true)}
            >
              <div className="w-24 h-24 mb-2 relative group">
                <Avatar className="w-24 h-24">
                  {profile.avatarUrl ? (
                    <img 
                      src={profile.avatarUrl} 
                      alt={profile.name}
                      className="w-full h-full object-cover rounded-full"
                    />
                  ) : (
                    <AvatarFallback className="bg-blue-100 text-blue-600">
                      <User className="w-12 h-12" />
                    </AvatarFallback>
                  )}
                </Avatar>
                {isOwnProfile && (
                  <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 rounded-full transition-all flex items-center justify-center">
                    <Upload className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                )}
              </div>
              <div className="text-center">
                <p className="font-medium text-gray-900 group-hover:text-blue-600">{profile.name}</p>
                <p className="text-sm text-gray-500">{profile.username}</p>
                {isOwnProfile && (
                  <p className="text-xs text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity">
                    Click to edit
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent>
            <DialogTitle>Edit Profile</DialogTitle>
            <div className="space-y-4">
              <div className="flex justify-end">
                <button 
                  onClick={() => setIsEditDialogOpen(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex flex-col items-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="relative cursor-pointer group"
                >
                  <Avatar className="w-24 h-24">
                    {avatarPreview ? (
                      <img 
                        src={avatarPreview} 
                        alt="Preview"
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : profile.avatarUrl ? (
                      <img 
                        src={profile.avatarUrl} 
                        alt={profile.name}
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      <AvatarFallback className="bg-blue-100 text-blue-600">
                        <User className="w-12 h-12" />
                      </AvatarFallback>
                    )}
                  </Avatar>
                  <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 rounded-full transition-all flex items-center justify-center">
                    <Upload className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </div>
                <p className="mt-2 text-sm text-gray-500">Click to upload new avatar</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                    Name
                  </label>
                  <input
                    type="text"
                    id="name"
                    value={editProfile.name}
                    onChange={(e) => setEditProfile(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter your name"
                  />
                </div>

                <div>
                  <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    id="username"
                    value={editProfile.username.replace('@', '')}
                    onChange={(e) => setEditProfile(prev => ({ ...prev, username: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter username"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    @ will be added automatically
                  </p>
                </div>

                <div>
                  <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    id="location"
                    value={editProfile.location}
                    onChange={(e) => setEditProfile(prev => ({ ...prev, location: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter your location"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditProfile({
                      name: profile.name,
                      username: profile.username.replace('@', ''),
                      bio: '',
                      location: profile.location
                    });
                    setSelectedAvatar(null);
                    setAvatarPreview(null);
                    setIsEditDialogOpen(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSaveProfile}
                  disabled={!editProfile.name.trim() || !editProfile.username.trim() || isUploading}
                >
                  {isUploading ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <div className="mb-8">
          <div className="flex space-x-2 sm:space-x-4 border-b border-gray-200">
            <button
              onClick={() => setActiveTab('media')}
              className={`px-2 sm:px-4 py-2 text-xs sm:text-sm font-medium ${
                activeTab === 'media'
                  ? 'border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <div className="flex items-center">
                <ImageIcon className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                <span>Media</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('tracks')}
              className={`px-2 sm:px-4 py-2 text-xs sm:text-sm font-medium ${
                activeTab === 'tracks'
                  ? 'border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <div className="flex items-center">
                <Music className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                <span>Music</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('videos')}
              className={`px-2 sm:px-4 py-2 text-xs sm:text-sm font-medium ${
                activeTab === 'videos'
                  ? 'border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <div className="flex items-center">
                <Film className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                <span>Video</span>
              </div>
            </button>
            {isOwnProfile && (
              <button
                onClick={() => setActiveTab('journals')}
                className={`px-2 sm:px-4 py-2 text-xs sm:text-sm font-medium ${
                  activeTab === 'journals'
                    ? 'border-b-2 border-blue-500 text-blue-600'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <div className="flex items-center">
                  <User className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                  <span>Journal</span>
                  <Lock className="w-2 h-2 sm:w-3 sm:h-3 ml-1 text-gray-400" />
                </div>
              </button>
            )}
          </div>

          <div className="mt-6">
            {activeTab === 'media' && (
              <div>
                {isLoadingContent ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <div key={n} className="aspect-square bg-gray-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : userMedia.length > 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {userMedia.map((item) => (
                      <div
                        key={item.id}
                        className="group relative aspect-square bg-white rounded-lg shadow-sm overflow-hidden hover:shadow-md transition-shadow cursor-pointer"
                        onClick={() => handleImageClick(item)}
                      >
                        <img
                          src={item.url}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                        {/* Album indicator */}
                        {item.isAlbum && (
                          <div className="absolute top-2 left-2 px-2 py-1 bg-black/60 text-white text-xs rounded-full flex items-center space-x-1">
                            <ImageIcon className="w-3 h-3" />
                            <span>{item.imageCount}</span>
                          </div>
                        )}
                       {/* Delete button - only show for own profile */}
                       {isOwnProfile && (
                         <button
                           onClick={(e) => handleDeleteClick(item, 'media', e)}
                           className="absolute top-2 right-2 p-1.5 bg-red-500 hover:bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity z-10"
                           disabled={isDeleting === item.id}
                         >
                           <Trash2 className="w-3 h-3" />
                         </button>
                       )}
                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-opacity" />
                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                          <p className="text-white text-sm font-medium truncate">{item.title}</p>
                          <p className="text-white/80 text-xs">
                            {new Date(item.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-gray-50 rounded-lg">
                    <ImageIcon className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No images yet</h3>
                    <p className="text-gray-500">Images uploaded will appear here</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'tracks' && (
              <div>
                {isLoadingContent ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-20 bg-gray-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : userTracks.length > 0 ? (
                  <div className="space-y-4">
                    {userTracks.map((track) => (
                      <div 
                        key={track.id} 
                        className={`bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow cursor-pointer ${
                          currentTrack?.id === track.id ? 'ring-2 ring-blue-500' : ''
                        }`}
                        onClick={() => handleTrackClick(track)}
                      >
                        <div className="flex items-center space-x-4">
                          <div className="w-16 h-16 bg-gray-200 rounded-lg flex items-center justify-center relative group">
                            {track.cover_url ? (
                              <img
                                src={track.cover_url}
                                alt={track.title}
                                className="w-full h-full object-cover rounded-lg"
                              />
                            ) : (
                              <Music className="w-8 h-8 text-gray-400" />
                            )}
                            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 rounded-lg transition-opacity flex items-center justify-center">
                              {currentTrack?.id === track.id && isTrackPlaying ? (
                                <Pause className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                              ) : (
                                <Play className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                              )}
                            </div>
                          </div>
                          <div className="flex-1">
                            <h3 className="font-medium text-gray-900">{track.title}</h3>
                            <p className="text-sm text-gray-500">{track.artist}</p>
                            {currentTrack?.id === track.id ? (
                              <div className="mt-2 space-y-1">
                                <Slider
                                  value={[trackProgress]}
                                  max={100}
                                  step={0.1}
                                  onValueChange={handleSeek}
                                  className="w-full cursor-pointer"
                                />
                                <p className="text-xs text-gray-400">
                                  {new Date(track.created_at).toLocaleDateString()} • {track.duration}
                                </p>
                              </div>
                            ) : (
                              <p className="text-xs text-gray-400">
                                {new Date(track.created_at).toLocaleDateString()} • {track.duration}
                              </p>
                            )}
                          </div>
                         {/* Delete button - only show for own profile */}
                         {isOwnProfile && (
                           <button
                             onClick={(e) => handleDeleteClick(track, 'track', e)}
                             className="p-1.5 bg-red-500 hover:bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity z-10"
                             disabled={isDeleting === track.id}
                           >
                             <Trash2 className="w-3 h-3" />
                           </button>
                         )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-gray-50 rounded-lg">
                    <Music className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No tracks yet</h3>
                    <p className="text-gray-500">Music tracks uploaded will appear here</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'videos' && (
              <div>
                {isLoadingContent ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <div key={n} className="aspect-video bg-gray-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : userVideos.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {userVideos.map((video) => (
                      <div 
                        key={video.id} 
                        className="group relative aspect-video bg-gray-100 rounded-lg overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
                        onClick={() => handleVideoClick(video)}
                      >
                        {video.thumbnail_url ? (
                          <img
                            src={video.thumbnail_url}
                            alt={video.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gray-200 flex items-center justify-center">
                            <Film className="w-12 h-12 text-gray-400" />
                          </div>
                        )}
                        {/* Delete button - only show for own profile */}
                        {isOwnProfile && (
                          <button
                            onClick={(e) => handleDeleteClick(video, 'video', e)}
                            className="absolute top-2 right-2 p-1.5 bg-red-500 hover:bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity z-10"
                            disabled={isDeleting === video.id}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-opacity flex items-center justify-center">
                          <Play className="w-12 h-12 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-3">
                          <p className="text-white text-sm font-medium truncate">{video.title}</p>
                          <p className="text-white/80 text-xs">
                            {new Date(video.created_at).toLocaleDateString()}
                            {video.duration && ` • ${video.duration}`}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-gray-50 rounded-lg">
                    <Film className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No videos yet</h3>
                    <p className="text-gray-500">Videos uploaded will appear here</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'journals' && (
              <div>
               {isOwnProfile && (
                 <div className="mb-6">
                   <Button
                     onClick={() => setIsNewJournalDialogOpen(true)}
                     className="bg-blue-600 hover:bg-blue-700"
                   >
                     <Plus className="w-4 h-4 mr-2" />
                     New Entry
                   </Button>
                 </div>
               )}
                {isLoadingContent ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-32 bg-gray-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : userJournals.length > 0 ? (
                  <div className="space-y-4">
                    {userJournals.map((entry) => (
                     <div key={entry.id} className="bg-white rounded-lg p-6 shadow-sm border relative group">
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex items-center text-sm text-gray-500">
                            <Calendar className="w-4 h-4 mr-1" />
                            <span>{new Date(entry.created_at).toLocaleDateString()}</span>
                          </div>
                         {/* Delete button - only show for own profile */}
                         {isOwnProfile && (
                           <button
                             onClick={(e) => handleDeleteClick(entry, 'journal', e)}
                             className="p-1.5 bg-red-500 hover:bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                             disabled={isDeleting === entry.id}
                           >
                             <Trash2 className="w-3 h-3" />
                           </button>
                         )}
                          {entry.updated_at !== entry.created_at && (
                            <div className="flex items-center text-xs text-gray-400">
                              <span>Updated {new Date(entry.updated_at).toLocaleDateString()}</span>
                            </div>
                          )}
                        </div>
                        <div className="prose prose-sm max-w-none">
                          <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">
                            {entry.content}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-gray-50 rounded-lg">
                    <User className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No journal entries yet</h3>
                    <p className="text-gray-500">Journal entries will appear here</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Image Modal with Carousel */}
      <Dialog open={selectedAlbum.length > 0} onOpenChange={() => {
        setSelectedAlbum([]);
        setCurrentImageIndex(0);
        setShowControls(true);
        if (controlsTimeoutRef.current) {
          clearTimeout(controlsTimeoutRef.current);
        }
      }}>
        <DialogContent className="sm:max-w-4xl p-0 bg-black overflow-hidden">
          <DialogTitle className="sr-only">
            {selectedAlbum[currentImageIndex]?.title || 'Image Preview'}
          </DialogTitle>
          <div
            className="relative"
            onTouchStart={(e) => {
              setTouchEnd(null);
              setTouchStart(e.targetTouches[0].clientX);
              setShowControls(true);
              if (controlsTimeoutRef.current) {
                clearTimeout(controlsTimeoutRef.current);
              }
            }}
            onTouchMove={(e) => setTouchEnd(e.targetTouches[0].clientX)}
            onTouchEnd={() => {
              if (!touchStart || !touchEnd) return;
              const distance = touchStart - touchEnd;
              const isLeftSwipe = distance > 50;
              const isRightSwipe = distance < -50;

              if (isLeftSwipe && selectedAlbum.length > 1) {
                setCurrentImageIndex((prev) => (prev < selectedAlbum.length - 1 ? prev + 1 : 0));
              }
              if (isRightSwipe && selectedAlbum.length > 1) {
                setCurrentImageIndex((prev) => (prev > 0 ? prev - 1 : selectedAlbum.length - 1));
              }

              controlsTimeoutRef.current = window.setTimeout(() => {
                setShowControls(false);
              }, 3000);
            }}
            onMouseMove={() => {
              setShowControls(true);
              if (controlsTimeoutRef.current) {
                clearTimeout(controlsTimeoutRef.current);
              }
              controlsTimeoutRef.current = window.setTimeout(() => {
                setShowControls(false);
              }, 3000);
            }}
          >
            <button
              onClick={() => {
                setSelectedAlbum([]);
                setCurrentImageIndex(0);
                if (controlsTimeoutRef.current) {
                  clearTimeout(controlsTimeoutRef.current);
                }
              }}
              className={`absolute top-4 right-4 text-white hover:text-gray-300 z-10 transition-opacity duration-300 ${
                showControls ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <X className="w-6 h-6" />
            </button>

            {selectedAlbum.length > 1 && (
              <>
                <button
                  onClick={() => {
                    setCurrentImageIndex((prev) => (prev > 0 ? prev - 1 : selectedAlbum.length - 1));
                    setShowControls(true);
                    if (controlsTimeoutRef.current) {
                      clearTimeout(controlsTimeoutRef.current);
                    }
                    controlsTimeoutRef.current = window.setTimeout(() => {
                      setShowControls(false);
                    }, 3000);
                  }}
                  className={`absolute left-4 top-1/2 -translate-y-1/2 p-2 bg-black/60 hover:bg-black/80 text-white rounded-full z-10 transition-opacity duration-300 ${
                    showControls ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>

                <button
                  onClick={() => {
                    setCurrentImageIndex((prev) => (prev < selectedAlbum.length - 1 ? prev + 1 : 0));
                    setShowControls(true);
                    if (controlsTimeoutRef.current) {
                      clearTimeout(controlsTimeoutRef.current);
                    }
                    controlsTimeoutRef.current = window.setTimeout(() => {
                      setShowControls(false);
                    }, 3000);
                  }}
                  className={`absolute right-4 top-1/2 -translate-y-1/2 p-2 bg-black/60 hover:bg-black/80 text-white rounded-full z-10 transition-opacity duration-300 ${
                    showControls ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <ChevronRight className="w-6 h-6" />
                </button>

                <div className={`absolute top-4 left-4 px-3 py-1 bg-black/60 text-white text-sm rounded-full z-10 transition-opacity duration-300 ${
                  showControls ? 'opacity-100' : 'opacity-0'
                }`}>
                  {currentImageIndex + 1} / {selectedAlbum.length}
                </div>
              </>
            )}

            {selectedAlbum[currentImageIndex] && (
              <div className="relative">
                <img
                  src={selectedAlbum[currentImageIndex].url}
                  alt={selectedAlbum[currentImageIndex].title || 'Preview'}
                  className="w-full max-h-[80vh] object-contain"
                />

                <div className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-6 transition-opacity duration-300 ${
                  showControls ? 'opacity-100' : 'opacity-0'
                }`}>
                  <div className="text-white space-y-2">
                    <h3 className="text-xl font-medium">{selectedAlbum[currentImageIndex].title}</h3>
                    <div className="flex items-center space-x-4 text-sm text-gray-300">
                      <div className="flex items-center">
                        <Calendar className="w-4 h-4 mr-1" />
                        <span>{new Date(selectedAlbum[currentImageIndex].created_at).toLocaleDateString()}</span>
                      </div>
                      {selectedAlbum[currentImageIndex].location && (
                        <div className="flex items-center">
                          <MapPin className="w-4 h-4 mr-1" />
                          <span>{selectedAlbum[currentImageIndex].location}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* New Journal Entry Dialog */}
      <Dialog open={isNewJournalDialogOpen} onOpenChange={setIsNewJournalDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogTitle>New Journal Entry</DialogTitle>
          <div className="space-y-4">
            <div>
              <label htmlFor="journal-content" className="block text-sm font-medium text-gray-700 mb-2">
                What's on your mind?
              </label>
              <textarea
                id="journal-content"
                value={newJournalContent}
                onChange={(e) => setNewJournalContent(e.target.value)}
                rows={8}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                placeholder="Write your journal entry here..."
              />
            </div>
            <div className="flex justify-end space-x-3">
              <Button
                variant="outline"
                onClick={() => {
                  setNewJournalContent('');
                  setIsNewJournalDialogOpen(false);
                }}
                disabled={isSavingJournal}
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreateJournalEntry}
                disabled={!newJournalContent.trim() || isSavingJournal}
              >
                {isSavingJournal ? 'Saving...' : 'Save Entry'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Video Modal */}
      <Dialog open={!!selectedVideo} onOpenChange={() => setSelectedVideo(null)}>
        <DialogContent className="sm:max-w-4xl p-0 bg-black overflow-hidden">
          <DialogTitle className="sr-only">
            {selectedVideo?.title || 'Video Preview'}
          </DialogTitle>
          <div className="relative">
            <button
              onClick={() => setSelectedVideo(null)}
              className="absolute top-4 right-4 text-white hover:text-gray-300 z-10"
            >
              <X className="w-6 h-6" />
            </button>
            
            {selectedVideo && (
              <div className="relative">
                <video
                  src={selectedVideo.url}
                  controls
                  className="w-full max-h-[80vh]"
                  autoPlay
                  crossOrigin="anonymous"
                />
                
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-6">
                  <div className="text-white space-y-2">
                    <h3 className="text-xl font-medium">{selectedVideo.title}</h3>
                    <div className="flex items-center space-x-4 text-sm text-gray-300">
                      <div className="flex items-center">
                        <Calendar className="w-4 h-4 mr-1" />
                        <span>{new Date(selectedVideo.created_at).toLocaleDateString()}</span>
                      </div>
                      {selectedVideo.location && (
                        <div className="flex items-center">
                          <MapPin className="w-4 h-4 mr-1" />
                          <span>{selectedVideo.location}</span>
                        </div>
                      )}
                      {selectedVideo.duration && (
                        <div className="flex items-center">
                          <Clock className="w-4 h-4 mr-1" />
                          <span>{selectedVideo.duration}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmDialog.open} onOpenChange={(open) => !open && setDeleteConfirmDialog({ open: false, item: null, type: 'media' })}>
        <DialogContent>
          <DialogTitle>Delete {deleteConfirmDialog.type === 'media' ? 'Image' : deleteConfirmDialog.type === 'video' ? 'Video' : deleteConfirmDialog.type === 'track' ? 'Track' : 'Journal Entry'}</DialogTitle>
          <div className="space-y-4">
            <p className="text-gray-600">
              Are you sure you want to delete "{deleteConfirmDialog.item?.title || deleteConfirmDialog.item?.content?.substring(0, 50) + '...'}"? This action cannot be undone.
            </p>
            <div className="flex justify-end space-x-3">
              <Button
                variant="outline"
                onClick={() => setDeleteConfirmDialog({ open: false, item: null, type: 'media' })}
                disabled={isDeleting !== null}
              >
                Cancel
              </Button>
              <Button
                onClick={handleDeleteConfirm}
                className="bg-red-600 hover:bg-red-700 text-white"
                disabled={isDeleting !== null}
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex justify-around h-16 items-center">
            <Link
              to="/home/feed"
              className={`flex flex-col items-center space-y-1 ${
                location.pathname === '/home/feed'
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
                location.pathname === '/home/group'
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
                location.pathname === '/home/music'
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
                location.pathname === '/home/images'
                  ? 'text-blue-600' 
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <ImageIcon className="w-6 h-6" />
              <span className="text-xs">Images</span>
            </Link>
            <Link
              to="/home/videos"
              className={`flex flex-col items-center space-y-1 ${
                location.pathname === '/home/videos'
                  ? 'text-blue-600' 
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Film className="w-6 h-6" />
              <span className="text-xs">Videos</span>
            </Link>
            <Link
              to={currentUserData?.username ? `/profile/${currentUserData.username.startsWith('@') ? currentUserData.username.slice(1) : currentUserData.username}` : '#'}
              className="flex flex-col items-center space-y-1 text-blue-600"
            >
              <Avatar className="w-6 h-6">
                {currentUserData?.avatarUrl ? (
                  <img src={currentUserData.avatarUrl} alt={currentUserData.name} className="w-full h-full object-cover" />
                ) : (
                  <AvatarFallback>
                    <User className="w-4 h-4" />
                  </AvatarFallback>
                )}
              </Avatar>
              <span className="text-xs">Profile</span>
            </Link>
          </div>
        </div>
      </nav>
    </div>
  );
}