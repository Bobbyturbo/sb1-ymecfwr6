import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import BiographyTabs from '@/components/BiographyTabs';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Image as ImageIcon, Music, User, Users, X, Calendar, MapPin, Play, Pause, Clock, Upload, Trash2, Album, ChevronLeft, ChevronRight, Globe } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { supabase } from '@/lib/supabase';
import { uploadAvatar } from '@/lib/storage';
import { useAuthStore } from '@/lib/auth';
import { useGroupStore } from '@/store/groupStore';
import { useUserStore } from '@/store/userStore';
import { useAudioPlayerStore } from '@/store/audioPlayerStore';
import { WorldMap } from '@/components/WorldMap';
import { backfillCountries } from '@/utils/backfillCountries';


export const FeedPage = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState({
    name: '',
    username: '',
    location: '',
    avatarUrl: null as string | null
  });
  const [editProfile, setEditProfile] = useState({
    name: profile.name,
    username: profile.username
  });
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<any | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState<any | null>(null);
  const [showMediaControls, setShowMediaControls] = useState(true);
  const mediaControlsTimeoutRef = useRef<number>();
  const [selectedAvatar, setSelectedAvatar] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [recentMedia, setRecentMedia] = useState<any[]>([]);
  const [last72HoursMedia, setLast72HoursMedia] = useState<any[]>([]);
  const [recentTracks, setRecentTracks] = useState<any[]>([]);
  const [isLoadingMedia, setIsLoadingMedia] = useState(true);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [deleteConfirmDialog, setDeleteConfirmDialog] = useState<{ open: boolean; item: any; type: 'media' | 'track' }>({ open: false, item: null, type: 'media' });
  const [currentMediaIndex, setCurrentMediaIndex] = useState(0);
  const [touchStart, setTouchStart] = useState(0);
  const [touchEnd, setTouchEnd] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isBackfilling, setIsBackfilling] = useState(false);
  const [itemsNeedingGeocode, setItemsNeedingGeocode] = useState(0);
  const user = useAuthStore(state => state.user);
  const { groups } = useGroupStore();

  // Global audio player
  const { currentTrack, isPlaying: isTrackPlaying, progress, duration, playTrack, togglePlayPause, seekTo } = useAudioPlayerStore();

  useEffect(() => {
    const loadProfile = async () => {
      if (!user) return;

      try {
        const { data, error } = await supabase
          .from('users')
          .select('full_name, username, avatar_url, location')
          .eq('id', user.id)
          .maybeSingle();

        if (error) throw error;

        if (data) {
          const profileData = {
            name: data.full_name || '',
            username: data.username ? `@${data.username}` : '',
            location: data.location || '',
            avatarUrl: data.avatar_url
          };
          setProfile(profileData);
          setEditProfile({
            name: profileData.name,
            username: profileData.username
          });
        } else {
          console.log('No profile found for user');
          setProfile({
            name: '',
            username: '',
            location: '',
            avatarUrl: null
          });
          setEditProfile({
            name: '',
            username: ''
          });
        }
      } catch (error) {
        console.error('Error loading profile:', error);
      }
    };

    loadProfile();
  }, [user]);

  useEffect(() => {
    const autoGeocodeItems = async () => {
      if (!user || isBackfilling) return;

      try {
        const { count: mediaCount } = await supabase
          .from('media_items')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .not('location', 'is', null)
          .is('country', null);

        const { count: trackCount } = await supabase
          .from('tracks')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .not('location', 'is', null)
          .is('country', null);

        const total = (mediaCount || 0) + (trackCount || 0);
        setItemsNeedingGeocode(total);

        if (total > 0) {
          console.log(`Auto-geocoding ${total} items in background...`);
          handleBackfillCountries();
        }
      } catch (error) {
        console.error('Error checking geocode status:', error);
      }
    };

    autoGeocodeItems();
  }, [user]);

  useEffect(() => {
    const { fetchGroups } = useGroupStore.getState();
    fetchGroups();
  }, [user]);

  useEffect(() => {
    const loadGroupActivity = async () => {
      if (!user) return;

      if (groups.length === 0) {
        const { fetchGroups } = useGroupStore.getState();
        await fetchGroups();
        const updatedGroups = useGroupStore.getState().groups;
        if (updatedGroups.length === 0) return;
      }

      try {
        setIsLoadingMedia(true);

        const currentGroups = groups.length > 0 ? groups : useGroupStore.getState().groups;
        const userGroupIds = currentGroups.map(group => group.id);

        if (userGroupIds.length === 0) {
          setRecentMedia([]);
          setRecentTracks([]);
          setIsLoadingMedia(false);
          return;
        }

        const seventyTwoHoursAgo = new Date();
        seventyTwoHoursAgo.setHours(seventyTwoHoursAgo.getHours() - 72);

        const [mostRecentResult, last72HoursResult] = await Promise.all([
          supabase
            .from('media_items')
            .select('*')
            .in('group_id', userGroupIds)
            .order('created_at', { ascending: false })
            .limit(4),
          supabase
            .from('media_items')
            .select('*')
            .in('group_id', userGroupIds)
            .gte('created_at', seventyTwoHoursAgo.toISOString())
            .order('created_at', { ascending: false })
        ]);

        if (mostRecentResult.error) throw mostRecentResult.error;
        if (last72HoursResult.error) throw last72HoursResult.error;

        const processMediaData = async (mediaData: any[]) => {
          if (!mediaData || mediaData.length === 0) return [];

          const userIds = [...new Set(mediaData.map(item => item.user_id))];

          const { data: usersData, error: usersError } = await supabase
            .from('users')
            .select('id, username, full_name')
            .in('id', userIds);

          if (usersError) throw usersError;

          const { data: groupsData, error: groupsError } = await supabase
            .from('groups')
            .select('id, name')
            .in('id', userGroupIds);

          if (groupsError) throw groupsError;

          return mediaData.map(item => ({
            ...item,
            users: usersData?.find(user => user.id === item.user_id) || {
              username: 'Unknown',
              full_name: null
            },
            group_id: groupsData?.find(group => group.id === item.group_id) || {
              name: 'Unknown Group'
            }
          }));
        };

        const recentMediaWithDetails = await processMediaData(mostRecentResult.data || []);
        const last72HoursWithDetails = await processMediaData(last72HoursResult.data || []);

        setRecentMedia(recentMediaWithDetails);
        setLast72HoursMedia(last72HoursWithDetails);

        const { data: tracksData, error: tracksError } = await supabase
          .from('tracks')
          .select('*')
          .in('group_id', userGroupIds)
          .order('created_at', { ascending: false })
          .limit(3);

        if (tracksError) throw tracksError;
        
        if (tracksData && tracksData.length > 0) {
          // Fetch group details for tracks
          const { data: groupsData, error: groupsError } = await supabase
            .from('groups')
            .select('id, name')
            .in('id', userGroupIds);

          if (groupsError) throw groupsError;

          // Manually join the data
          const tracksWithGroups = tracksData.map(track => ({
            ...track,
            group_id: groupsData?.find(group => group.id === track.group_id) || {
              name: 'Unknown Group'
            }
          }));

          setRecentTracks(tracksWithGroups);
        } else {
          setRecentTracks([]);
        }
      } catch (error) {
        console.error('Error loading group activity:', error);
      } finally {
        setIsLoadingMedia(false);
      }
    };

    loadGroupActivity();
  }, [user, groups]);
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedAvatar(file);
      const previewUrl = URL.createObjectURL(file);
      setAvatarPreview(previewUrl);
    }
  };

  const handleSaveProfile = async () => {
    if (!user) return;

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
          avatar_url: avatarUrlBase
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      const updatedUsername = editProfile.username.startsWith('@')
        ? editProfile.username
        : `@${editProfile.username}`;

      setProfile({
        name: editProfile.name,
        username: updatedUsername,
        avatarUrl
      });

      // Update user store to refresh avatar everywhere
      useUserStore.getState().setUser({
        ...useUserStore.getState().user!,
        name: editProfile.name,
        username: updatedUsername,
        avatarUrl
      });

      setIsDialogOpen(false);
    } catch (error) {
      console.error('Error updating profile:', error);
    } finally {
      setIsUploading(false);
      setSelectedAvatar(null);
      setAvatarPreview(null);
    }
  };

  const handleDeleteClick = (item: any, type: 'media' | 'track', e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteConfirmDialog({ open: true, item, type });
  };

  const handleDeleteConfirm = async () => {
    const { item, type } = deleteConfirmDialog;
    if (!item || !user) return;

    try {
      setIsDeleting(item.id);
      
      if (type === 'media') {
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
          .eq('user_id', user.id);
          
        if (dbError) throw dbError;
        
        // Refresh media list
        const { fetchGroups } = useGroupStore.getState();
        await fetchGroups();
        const updatedGroups = useGroupStore.getState().groups;
        if (updatedGroups.length > 0) {
          const userGroupIds = updatedGroups.map(group => group.id);
          
          const { data: mediaData, error: mediaError } = await supabase
            .from('media_items')
            .select(`
              *,
              users(username, full_name),
              groups(name)
            `)
            .in('group_id', userGroupIds)
            .order('created_at', { ascending: false })
            .limit(4);

          if (!mediaError) {
            setRecentMedia(mediaData || []);
          }
        }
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
          .eq('user_id', user.id);
          
        if (dbError) throw dbError;
        
        // Refresh tracks list
        const { fetchGroups } = useGroupStore.getState();
        await fetchGroups();
        const updatedGroups = useGroupStore.getState().groups;
        if (updatedGroups.length > 0) {
          const userGroupIds = updatedGroups.map(group => group.id);
          
          const { data: tracksData, error: tracksError } = await supabase
            .from('tracks')
            .select(`
              *,
              groups(name)
            `)
            .in('group_id', userGroupIds)
            .order('created_at', { ascending: false })
            .limit(3);

          if (!tracksError) {
            setRecentTracks(tracksData || []);
          }
        }
      }
      
      setDeleteConfirmDialog({ open: false, item: null, type: 'media' });
    } catch (error) {
      console.error('Delete failed:', error);
    } finally {
      setIsDeleting(null);
    }
  };

  const handleBackfillCountries = async () => {
    try {
      setIsBackfilling(true);

      const result = await backfillCountries();

      console.log(`Auto-geocode complete! Updated: ${result.updated}, Failed: ${result.failed}`);
      setItemsNeedingGeocode(0);
    } catch (error) {
      console.error('Auto-geocode failed:', error);
    } finally {
      setIsBackfilling(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return `${(date.getMonth() + 1).toString().padStart(2, '0')}/${date.getDate().toString().padStart(2, '0')}/${date.getFullYear()}`;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (touchStart - touchEnd > 75) {
      handleNextMediaItem();
    }

    if (touchStart - touchEnd < -75) {
      handlePrevMediaItem();
    }
  };

  const handlePrevMediaItem = () => {
    if (currentMediaIndex > 0) {
      const newIndex = currentMediaIndex - 1;
      setCurrentMediaIndex(newIndex);
      setSelectedMedia(last72HoursMedia[newIndex]);
      setIsPlaying(false);
      setShowMediaControls(true);
    }
  };

  const handleNextMediaItem = () => {
    if (currentMediaIndex < last72HoursMedia.length - 1) {
      const newIndex = currentMediaIndex + 1;
      setCurrentMediaIndex(newIndex);
      setSelectedMedia(last72HoursMedia[newIndex]);
      setIsPlaying(false);
      setShowMediaControls(true);
    }
  };

  const handleMediaClick = (media: any) => {
    const index = last72HoursMedia.findIndex(item => item.id === media.id);
    setCurrentMediaIndex(index);
    setSelectedMedia(media);
    setIsPlaying(false);
    setShowMediaControls(true);
    if (mediaControlsTimeoutRef.current) {
      clearTimeout(mediaControlsTimeoutRef.current);
    }
    mediaControlsTimeoutRef.current = window.setTimeout(() => {
      setShowMediaControls(false);
    }, 3000);
  };

  const handleMediaInteraction = () => {
    setShowMediaControls(true);
    if (mediaControlsTimeoutRef.current) {
      clearTimeout(mediaControlsTimeoutRef.current);
    }
    mediaControlsTimeoutRef.current = window.setTimeout(() => {
      setShowMediaControls(false);
    }, 3000);
  };

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  const handleTrackClick = (track: any, e: React.MouseEvent) => {
    e.stopPropagation();

    // Use global audio player
    playTrack({
      id: track.id,
      title: track.title,
      artist: track.artist,
      audio_url: track.audio_url,
      cover_url: track.cover_url
    });
  };

  const handleTrackTitleClick = (track: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedTrack(track);

    // Play track using global audio player
    playTrack({
      id: track.id,
      title: track.title,
      artist: track.artist,
      audio_url: track.audio_url,
      cover_url: track.cover_url
    });
  };

  const togglePlayback = (e: React.MouseEvent) => {
    e.stopPropagation();
    togglePlayPause();
  };

  const handleDialogSeek = (value: number[]) => {
    if (duration > 0) {
      const newTime = (value[0] / 100) * duration;
      seekTo(newTime);
    }
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || !isFinite(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    return () => {
      if (mediaControlsTimeoutRef.current) {
        clearTimeout(mediaControlsTimeoutRef.current);
      }
    };
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-start space-x-8 mb-8">
        <div className="flex-1 max-w-md">
          <BiographyTabs profileName={profile.name} username={profile.username} location={profile.location} isOwnProfile={true} />
        </div>
        <div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <div className="cursor-pointer group" onClick={() => setIsDialogOpen(true)}>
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
                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 rounded-full transition-all flex items-center justify-center">
                  <Upload className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>
              <div className="text-center">
                <p className="font-medium text-gray-900 group-hover:text-blue-600">{profile.name}</p>
                <p className="text-sm text-gray-500">{profile.username}</p>
                <p className="text-xs text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity">
                  Click to edit
                </p>
              </div>
            </div>
            <DialogContent>
              <DialogTitle>Edit Profile</DialogTitle>
              <div className="space-y-4">
                <div className="flex justify-end">
                  <button 
                    onClick={() => setIsDialogOpen(false)}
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
                </div>
                <div className="flex justify-end space-x-3 mt-6">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEditProfile({
                        name: profile.name,
                        username: profile.username
                      });
                      setSelectedAvatar(null);
                      setAvatarPreview(null);
                      setIsDialogOpen(false);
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
        </div>
      </div>

      <div className="h-px bg-gray-200 mb-6" />

      <div>
        <h2 className="text-2xl font-semibold mb-6">Group Activity</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-lg shadow-sm">
            <h3 className="text-lg font-medium mb-4 flex items-center">
              <ImageIcon className="w-5 h-5 mr-2" />
              Recent Media
            </h3>
            {isLoadingMedia ? (
              <div className="grid grid-cols-2 gap-2">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="aspect-square bg-gray-100 rounded animate-pulse" />
                ))}
              </div>
            ) : recentMedia.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {recentMedia.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleMediaClick(item)}
                    className="relative aspect-square bg-gray-100 rounded overflow-hidden cursor-pointer group"
                  >
                    {item.type === 'video' ? (
                      <video
                        src={item.url}
                        className="w-full h-full object-cover"
                        muted
                        loop
                        playsInline
                        onMouseEnter={(e) => e.currentTarget.play()}
                        onMouseLeave={(e) => {
                          e.currentTarget.pause();
                          e.currentTarget.currentTime = 0;
                        }}
                      />
                    ) : (
                      <img
                        src={item.url}
                        alt={item.title || 'Media item'}
                        className="w-full h-full object-cover"
                      />
                    )}
                    {user && item.user_id === user.id && (
                      <button
                        onClick={(e) => handleDeleteClick(item, 'media', e)}
                        className="absolute top-2 right-2 p-1.5 bg-red-500 hover:bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        disabled={isDeleting === item.id}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                    {item.type === 'video' && (
                      <>
                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-opacity flex items-center justify-center pointer-events-none">
                          <Play className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                        <div className="absolute bottom-1 right-1 bg-black bg-opacity-75 text-white text-xs px-1 rounded">
                          {item.duration}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <ImageIcon className="w-8 h-8 mx-auto text-gray-400 mb-2" />
                <p className="text-sm text-gray-500">No recent media</p>
              </div>
            )}
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm">
            <h3 className="text-lg font-medium mb-4 flex items-center">
              <Music className="w-5 h-5 mr-2" />
              Recent Tracks
            </h3>
            {isLoadingMedia ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-16 bg-gray-100 rounded animate-pulse" />
                ))}
              </div>
            ) : recentTracks.length > 0 ? (
              <div className="space-y-3">
                {recentTracks.map((track) => {
                  const isCurrentTrack = currentTrack?.id === track.id;
                  return (
                    <div
                      key={track.id}
                      className={`bg-gray-50 rounded-lg p-3 ${
                        isCurrentTrack ? 'ring-2 ring-blue-500' : 'hover:bg-gray-100'
                      }`}
                    >
                      <div className="flex items-center space-x-3 relative group">
                        <div className="relative group">
                          <img
                            src={track.cover_url || 'https://picsum.photos/seed/track/48/48'}
                            alt={track.title}
                            className="w-12 h-12 rounded object-cover cursor-pointer"
                            onClick={(e) => handleTrackClick(track, e)}
                          />
                          <button
                            onClick={(e) => handleTrackClick(track, e)}
                            className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-40 group-hover:bg-opacity-50 transition-opacity rounded"
                          >
                            {isCurrentTrack && isTrackPlaying ? (
                              <Pause className="w-6 h-6 text-white" />
                            ) : (
                              <Play className="w-6 h-6 text-white ml-1" />
                            )}
                          </button>
                        </div>
                        <div className="flex-1 min-w-0">
                          <button
                            onClick={(e) => handleTrackTitleClick(track, e)}
                            className="font-medium text-sm truncate hover:text-blue-600 text-left w-full"
                          >
                            {track.title}
                          </button>
                          <p className="text-xs text-gray-500 truncate">{track.artist}</p>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (track.group_id?.id) {
                                navigate(`/home/groups/${track.group_id.id}`);
                              }
                            }}
                            className="flex items-center space-x-1 text-xs text-gray-500 hover:text-blue-600 transition-colors mt-1"
                          >
                            <Users className="w-3 h-3" />
                            <span>{track.group_id?.name || 'Unknown Group'}</span>
                          </button>
                          {isCurrentTrack && (
                            <div className="mt-2 space-y-1">
                              <div className="flex justify-start text-xs text-gray-500">
                                <span>{track.duration}</span>
                              </div>
                            </div>
                          )}
                        </div>
                        {/* Delete button - only show for tracks owned by current user */}
                        {user && track.user_id === user.id && (
                          <button
                            onClick={(e) => handleDeleteClick(track, 'track', e)}
                            className="absolute top-2 right-2 p-1.5 bg-red-500 hover:bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                            disabled={isDeleting === track.id}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8">
                <Music className="w-8 h-8 mx-auto text-gray-400 mb-2" />
                <p className="text-sm text-gray-500">No recent tracks</p>
              </div>
            )}
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm">
            <h3 className="text-lg font-medium mb-4 flex items-center">
              <Globe className="w-5 h-5 mr-2" />
              Media Locations
            </h3>
            <WorldMap />
          </div>
        </div>
      </div>

      <Dialog open={!!selectedMedia} onOpenChange={() => {
        setSelectedMedia(null);
        setShowMediaControls(true);
        if (mediaControlsTimeoutRef.current) {
          clearTimeout(mediaControlsTimeoutRef.current);
        }
      }}>
        <DialogContent className="sm:max-w-4xl p-0 bg-black overflow-hidden">
          <DialogTitle className="sr-only">
            {selectedMedia?.title || 'Media Preview'}
          </DialogTitle>
          <div
            className="relative"
            onMouseMove={handleMediaInteraction}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onClick={handleMediaInteraction}
          >
            <button
              onClick={() => setSelectedMedia(null)}
              className={`absolute top-4 right-4 text-white hover:text-gray-300 z-20 transition-opacity duration-300 ${
                showMediaControls ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <X className="w-6 h-6" />
            </button>

            {currentMediaIndex > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrevMediaItem();
                }}
                className={`absolute left-4 top-1/2 -translate-y-1/2 text-white hover:text-gray-300 z-20 bg-black bg-opacity-50 rounded-full p-3 transition-opacity duration-300 ${
                  showMediaControls ? 'opacity-100' : 'opacity-0'
                }`}
                aria-label="Previous media"
              >
                <ChevronLeft className="w-8 h-8" />
              </button>
            )}

            {currentMediaIndex < last72HoursMedia.length - 1 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleNextMediaItem();
                }}
                className={`absolute right-4 top-1/2 -translate-y-1/2 text-white hover:text-gray-300 z-20 bg-black bg-opacity-50 rounded-full p-3 transition-opacity duration-300 ${
                  showMediaControls ? 'opacity-100' : 'opacity-0'
                }`}
                aria-label="Next media"
              >
                <ChevronRight className="w-8 h-8" />
              </button>
            )}

            {selectedMedia && (
              <div className="relative">
                {selectedMedia.type === 'image' ? (
                  <img
                    src={selectedMedia.url}
                    alt={selectedMedia.title || 'Preview'}
                    className="w-full max-h-[80vh] object-contain"
                  />
                ) : (
                  <div className="relative aspect-video bg-black">
                    <video
                      src={selectedMedia.url}
                      controls
                      autoPlay
                      className="w-full h-full"
                    />
                  </div>
                )}

                <div className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black to-transparent p-6 transition-opacity duration-300 ${
                  showMediaControls ? 'opacity-100' : 'opacity-0'
                }`}>
                  <div className="space-y-2">
                    <h3 className="text-white text-xl font-medium">{selectedMedia.title}</h3>
                    <div className="flex items-center space-x-4 text-gray-300 text-sm">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (selectedMedia.users?.username) {
                            navigate(`/profile/${selectedMedia.users.username}`);
                            setSelectedMedia(null);
                          }
                        }}
                        className="flex items-center hover:text-white transition-colors"
                      >
                        <User className="w-4 h-4 mr-1" />
                        <span className="hover:underline">@{selectedMedia.users?.username || 'Unknown'}</span>
                      </button>
                      <div className="flex items-center">
                        <Calendar className="w-4 h-4 mr-1" />
                        <span>{formatDate(selectedMedia.created_at)}</span>
                      </div>
                      {selectedMedia.location && (
                        <div className="flex items-center">
                          <MapPin className="w-4 h-4 mr-1" />
                          <span>{selectedMedia.location}</span>
                        </div>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const group = groups.find(g => g.name === selectedMedia.group_id?.name);
                          if (group) {
                            navigate('/home/group');
                            setSelectedMedia(null);
                            setTimeout(() => {
                              useGroupStore.getState().setSelectedGroup(group);
                            }, 100);
                          }
                        }}
                        className="flex items-center hover:text-white transition-colors"
                      >
                        <Users className="w-4 h-4 mr-1" />
                        <span className="hover:underline">{selectedMedia.group_id?.name || 'Unknown Group'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedTrack} onOpenChange={(open) => !open && setSelectedTrack(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>Track Details</DialogTitle>
          <div className="flex justify-end">
            <button
              onClick={() => setSelectedTrack(null)}
              className="text-gray-500 hover:text-gray-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-4 space-y-6">
            <div className="aspect-square overflow-hidden rounded-lg relative group">
              <img
                src={selectedTrack?.cover_url || 'https://picsum.photos/seed/track/400/400'}
                alt={selectedTrack?.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black bg-opacity-30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={togglePlayback}
                  className="w-16 h-16 rounded-full bg-white bg-opacity-90 hover:bg-opacity-100 flex items-center justify-center text-black transition-transform transform group-hover:scale-110"
                >
                  {currentTrack?.id === selectedTrack?.id && isTrackPlaying ? (
                    <Pause className="w-8 h-8" />
                  ) : (
                    <Play className="w-8 h-8 ml-1" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="text-center">
                <h3 className="text-xl font-semibold">{selectedTrack?.title}</h3>
                <p className="text-gray-500">{selectedTrack?.artist}</p>
              </div>

              <div className="space-y-3">
                <div className="flex items-center text-gray-600">
                  <Album className="w-4 h-4 mr-2" />
                  <span>From {selectedTrack?.group_id?.name || 'Unknown Group'}</span>
                </div>
                <div className="flex items-center text-gray-600">
                  <Clock className="w-4 h-4 mr-2" />
                  <span>Duration: {selectedTrack?.duration}</span>
                </div>
              </div>

              {selectedTrack && currentTrack?.id === selectedTrack.id && (
                <div className="space-y-2">
                  <Slider
                    value={[progress]}
                    max={100}
                    step={0.1}
                    onValueChange={handleDialogSeek}
                    className="w-full cursor-pointer"
                  />
                  <div className="flex justify-between text-sm text-gray-500">
                    <span>{formatTime((progress / 100) * duration)}</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmDialog.open} onOpenChange={(open) => !open && setDeleteConfirmDialog({ open: false, item: null, type: 'media' })}>
        <DialogContent>
          <DialogTitle>Delete {deleteConfirmDialog.type === 'media' ? 'Media' : 'Track'}</DialogTitle>
          <div className="space-y-4">
            <p className="text-gray-600">
              Are you sure you want to delete "{deleteConfirmDialog.item?.title}"? This action cannot be undone.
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
    </div>
  );
};