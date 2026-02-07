import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Clock, Upload, X, Pause, Calendar, MapPin, User, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';
import { useAudioPlayerStore } from '@/store/audioPlayerStore';
import type { MediaItem } from '@/types/media.types';

interface MediaFeedProps {
  groupId: string;
  key?: string; // Add key prop to force re-render
}

export function MediaFeed({ groupId }: MediaFeedProps) {
  const navigate = useNavigate();
  const [items, setItems] = useState<MediaItem[]>([]);
  const [tracks, setTracks] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [deleteConfirmDialog, setDeleteConfirmDialog] = useState<{ open: boolean; item: any; type: 'media' | 'track' }>({ open: false, item: null, type: 'media' });
  const [showControls, setShowControls] = useState(true);
  const controlsTimeoutRef = useRef<number>();
  const user = useAuthStore(state => state.user);
  const {
    currentTrack,
    isPlaying: globalIsPlaying,
    playTrack,
    togglePlayPause
  } = useAudioPlayerStore();

  const fetchMediaItems = async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      console.log('Fetching media items for group:', groupId);
      
      // First, fetch media items only
      const { data, error } = await supabase
        .from('media_items')
        .select('*')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      if (!data || data.length === 0) {
        setItems([]);
        return;
      }

      // Extract unique user IDs
      const userIds = [...new Set(data.map(item => item.user_id))];

      // Fetch user details separately
      const { data: usersData, error: usersError } = await supabase
        .from('users')
        .select('id, username, full_name')
        .in('id', userIds);

      if (usersError) throw usersError;

      // Manually join the data
      const itemsWithUsers = data.map(item => ({
        ...item,
        users: usersData?.find(user => user.id === item.user_id) || {
          username: 'Unknown',
          full_name: null
        }
      }));

      setItems(itemsWithUsers);
    } catch (error) {
      console.error('Error fetching media items:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTracks = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('tracks')
        .select('*')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTracks(data || []);
    } catch (error) {
      console.error('Error fetching tracks:', error);
    }
  };

  const refreshData = useCallback(async () => {
    console.log('MediaFeed: Refreshing data for group:', groupId);
    await Promise.all([fetchMediaItems(), fetchTracks()]);
  }, [groupId, user?.id]);

  useEffect(() => {
    if (user?.id && groupId) {
      console.log('MediaFeed: Loading data for group:', groupId, 'user:', user.id);
      fetchMediaItems();
      fetchTracks();
    }
  }, [user?.id, groupId]);

  useEffect(() => {
    (window as any).refreshMediaFeed = refreshData;
    return () => {
      delete (window as any).refreshMediaFeed;
    };
  }, [refreshData]);

  const handleTrackClick = (track: any, e: React.MouseEvent) => {
    e.stopPropagation();

    if (currentTrack?.id === track.id.toString()) {
      togglePlayPause();
    } else {
      playTrack({
        id: track.id.toString(),
        title: track.title || 'Unknown Track',
        artist: track.artist || 'Unknown Artist',
        audio_url: track.audio_url,
        cover_url: track.cover_url
      });
    }
  };


  const handleDeleteClick = (item: any, type: 'media' | 'track', e: React.MouseEvent) => {
    e.stopPropagation();
    console.log('🗑️ Delete clicked for:', item.id, type);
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
      }
      
      // Refresh the data
      await refreshData();
      setDeleteConfirmDialog({ open: false, item: null, type: 'media' });
    } catch (error) {
      console.error('Delete failed:', error);
    } finally {
      setIsDeleting(null);
    }
  };


  // Handle controls fade effect for expanded image
  useEffect(() => {
    if (selectedMedia) {
      setShowControls(true);

      const resetTimeout = () => {
        if (controlsTimeoutRef.current) {
          clearTimeout(controlsTimeoutRef.current);
        }
        controlsTimeoutRef.current = window.setTimeout(() => {
          setShowControls(false);
        }, 3000);
      };

      resetTimeout();

      return () => {
        if (controlsTimeoutRef.current) {
          clearTimeout(controlsTimeoutRef.current);
        }
      };
    }
  }, [selectedMedia]);

  const handleMouseMove = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = window.setTimeout(() => {
      setShowControls(false);
    }, 3000);
  };

  // Combine and sort all media items
  const allMediaItems = [
    ...items.map(item => ({ ...item, mediaType: 'media' as const })),
    ...tracks.map(track => ({ 
      ...track, 
      mediaType: 'track' as const,
      type: 'audio',
      url: track.audio_url,
      thumbnail_url: track.cover_url
    }))
  ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  console.log('MediaFeed render:', {
    groupId,
    itemsCount: items.length,
    tracksCount: tracks.length,
    totalItems: allMediaItems.length,
    isLoading
  });
  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Group Media Feed</h2>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <div key={n} className="aspect-square bg-gray-200 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : allMediaItems.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {allMediaItems.map((item) => (
            <div 
              key={`${item.mediaType}-${item.id}`} 
              className="group relative aspect-square bg-white rounded-lg shadow-sm overflow-hidden hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => {
                console.log('🎯 Container clicked for item:', item.id, item.type);
                if (item.mediaType === 'media' && (item.type === 'image' || item.type === 'video')) {
                  console.log('🖼️ Setting selectedMedia to:', item.id);
                  setSelectedMedia(item);
                } else if (item.mediaType === 'track') {
                  console.log('🎵 Playing track:', item.id);
                  handleTrackClick(item, { stopPropagation: () => {} } as any);
                }
              }}
            >
              {item.mediaType === 'track' ? (
                <div className="w-full h-full bg-gray-200 flex items-center justify-center relative">
                  {item.thumbnail_url ? (
                    <img
                      src={item.thumbnail_url}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gray-300 flex items-center justify-center">
                      <Play className="w-12 h-12 text-gray-500" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black bg-opacity-40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    {currentTrack?.id === item.id.toString() && globalIsPlaying ? (
                      <Pause className="w-12 h-12 text-white" />
                    ) : (
                      <Play className="w-12 h-12 text-white" />
                    )}
                  </div>
                  {currentTrack?.id === item.id.toString() && globalIsPlaying && (
                    <div className="absolute top-2 right-2 bg-blue-600 text-white text-xs px-2 py-1 rounded flex items-center gap-1">
                      <div className="flex space-x-0.5">
                        <div className="w-0.5 h-3 bg-white animate-pulse" />
                        <div className="w-0.5 h-3 bg-white animate-pulse" style={{ animationDelay: '0.2s' }} />
                        <div className="w-0.5 h-3 bg-white animate-pulse" style={{ animationDelay: '0.4s' }} />
                      </div>
                      Playing
                    </div>
                  )}
                </div>
              ) : (
                <div className="w-full h-full">
                  {item.type === 'video' ? (
                    <div className="relative w-full h-full">
                      {item.thumbnail_url ? (
                        <img
                          src={item.thumbnail_url}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <video
                          src={item.url}
                          className="w-full h-full object-cover"
                          muted
                        />
                      )}
                      {item.duration && (
                        <div className="absolute bottom-2 right-2 bg-black bg-opacity-75 text-white text-xs px-2 py-1 rounded">
                          {item.duration}
                        </div>
                      )}
                    </div>
                  ) : (
                    <img
                      src={item.url}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              )}
              
              {/* Delete button - only show for user's own content */}
              {item.user_id === user?.id && (
                <button
                  onClick={(e) => handleDeleteClick(item, item.mediaType, e)}
                  className="absolute top-2 right-2 p-1.5 bg-red-500 hover:bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                  disabled={isDeleting === item.id}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
              
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                {item.title && <p className="text-white text-sm font-medium truncate">{item.title}</p>}
                <p className="text-white/80 text-xs">
                  {new Date(item.created_at).toLocaleDateString()}
                  {item.mediaType === 'track' && ` • ${(item as any).artist}`}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-16">
          <Upload className="w-12 h-12 mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No media shared yet</h3>
          <p className="text-gray-500">Group members can upload images, videos, and music to share with everyone</p>
        </div>
      )}

      <Dialog open={!!selectedMedia} onOpenChange={() => setSelectedMedia(null)}>
        <DialogContent className="sm:max-w-4xl p-0 bg-black overflow-hidden">
          <DialogTitle className="sr-only">
            {selectedMedia?.title || 'Media Preview'}
          </DialogTitle>
          <div className="relative" onMouseMove={handleMouseMove}>
            <button
              onClick={() => setSelectedMedia(null)}
              className={`absolute top-4 right-4 text-white hover:text-gray-300 z-10 transition-opacity duration-300 ${
                showControls ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <X className="w-6 h-6" />
            </button>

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
                  showControls ? 'opacity-100' : 'opacity-0'
                }`}>
                  <div className="text-white space-y-2">
                    {selectedMedia.title && <h3 className="text-xl font-medium">{selectedMedia.title}</h3>}
                    <div className="flex items-center space-x-4 text-sm text-gray-300">
                      <div className="flex items-center">
                        <Calendar className="w-4 h-4 mr-1" />
                        <span>{new Date(selectedMedia.created_at).toLocaleDateString()}</span>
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
                          if (selectedMedia.users?.username) {
                            navigate(`/profile/${selectedMedia.users.username}`);
                          }
                        }}
                        className="flex items-center hover:text-white transition-colors"
                      >
                        <User className="w-4 h-4 mr-1" />
                        <span className="hover:underline">@{selectedMedia.users?.username || 'Unknown'}</span>
                      </button>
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
}