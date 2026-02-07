import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { MusicTrackCard } from '@/components/MusicTrackCard';
import { Upload, Music, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { TrackUploader } from '@/components/TrackUploader';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';

interface Track {
  id: string;
  title: string;
  artist: string;
  cover_url: string | null;
  audio_url: string;
  duration: string;
  created_at: string;
}

export const MusicPage = () => {
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadArtist, setUploadArtist] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deleteConfirmDialog, setDeleteConfirmDialog] = useState<{ open: boolean; item: Track | null }>({ open: false, item: null });
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [currentPlayingTrack, setCurrentPlayingTrack] = useState<string | null>(null);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const user = useAuthStore(state => state.user);

  const handleTrackPlay = (trackId: string) => {
    // Stop any currently playing track
    if (currentPlayingTrack && currentPlayingTrack !== trackId) {
      setCurrentPlayingTrack(null);
    }
    setCurrentPlayingTrack(trackId);
  };

  const handleTrackStop = () => {
    setCurrentPlayingTrack(null);
  };

  useEffect(() => {
    if (user) {
      fetchTracks();
    }
  }, [user]);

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

  const fetchTracks = async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('tracks')
        .select('*')
        .eq('user_id', user?.id)
        .is('group_id', null)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTracks(data || []);
    } catch (error) {
      console.error('Error fetching tracks:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUploadComplete = async (audioUrl: string, file: File, coverUrl?: string) => {
    console.log('Upload complete called', { audioUrl, fileName: file.name });
    
    if (!user) {
      console.error('No user found');
      return;
    }

    try {
      const { error: dbError } = await supabase
        .from('tracks')
        .insert([{
          title: uploadTitle || null,
          artist: uploadArtist || 'Unknown Artist',
          audio_url: audioUrl,
          cover_url: coverUrl,
          duration: '0:00',
          user_id: user.id,
          group_id: null
        }]);

      if (dbError) throw dbError;

      console.log('Track saved to database');
      setIsUploadDialogOpen(false);
      setUploadTitle('');
      setUploadArtist('');
      setUploadError(null);
      fetchTracks();
    } catch (error) {
      console.error('Error creating track:', error);
      setUploadError((error as Error).message);
    }
  };

  const handleUploadError = (error: Error) => {
    console.error('Upload error:', error);
    setUploadError(error.message);
  };

  const handleOpenDialog = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('Opening upload dialog');
    setIsUploadDialogOpen(true);
  };

  const handleCloseDialog = () => {
    console.log('Closing upload dialog');
    setIsUploadDialogOpen(false);
    setUploadTitle('');
    setUploadArtist('');
    setUploadError(null);
  };

  const handleDelete = (track: Track) => {
    setDeleteConfirmDialog({ open: true, item: track });
  };

  const handleDeleteConfirm = async () => {
    const track = deleteConfirmDialog.item;
    if (!track || !user) return;

    try {
      setIsDeleting(track.id);

      // Delete from storage if it exists
      if (track.audio_url) {
        const urlParts = track.audio_url.split('/');
        const fileName = urlParts[urlParts.length - 1];
        if (fileName) {
          const { error: storageError } = await supabase.storage
            .from('tracks')
            .remove([`${user.id}/${fileName}`]);
          
          if (storageError) {
            console.error('Error deleting from storage:', storageError);
          }
        }
      }

      // Delete from database
      const { error: dbError } = await supabase
        .from('tracks')
        .delete()
        .eq('id', track.id)
        .eq('user_id', user.id);

      if (dbError) throw dbError;

      // Refresh tracks list
      await fetchTracks();
      setDeleteConfirmDialog({ open: false, item: null });
    } catch (error) {
      console.error('Error deleting track:', error);
    } finally {
      setIsDeleting(null);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <div className={`sticky top-16 bg-black z-10 transition-transform duration-300 ${
        isHeaderVisible ? 'translate-y-0' : '-translate-y-full'
      }`}>
        <div className="max-w-7xl mx-auto px-4 py-4 border-b border-gray-800">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-semibold">Your Music</h2>
            <Button
              type="button"
              onClick={handleOpenDialog}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Upload className="w-4 h-4 mr-2" />
              Upload Track
            </Button>
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8"></div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-32 bg-gray-800 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : tracks.length > 0 ? (
          <div className="space-y-4">
            {tracks.map((track) => (
              <div key={track.id} className="relative group">
                <MusicTrackCard
                  track={{
                    id: track.id,
                    title: track.title,
                    artist: track.artist,
                    artwork: track.cover_url || 'https://picsum.photos/seed/1/128/128',
                    audio_url: track.audio_url,
                    plays: '0',
                    reposts: '0'
                  }}
                  isCurrentlyPlaying={currentPlayingTrack === track.id}
                  onTrackPlay={handleTrackPlay}
                  onTrackStop={handleTrackStop}
                />
                <button
                  onClick={() => handleDelete(track)}
                  className="absolute top-2 right-2 p-2 bg-red-600 hover:bg-red-700 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10"
                  disabled={isDeleting === track.id}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 bg-gray-800 rounded-lg">
            <Music className="w-12 h-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium mb-2">No tracks yet</h3>
            <p className="text-gray-400 mb-4">Upload some tracks to get started</p>
            <Button
              type="button"
              onClick={handleOpenDialog}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Upload className="w-4 h-4 mr-2" />
              Upload Track
            </Button>
          </div>
        )}

        {isUploadDialogOpen && (
          <Dialog open={isUploadDialogOpen} onOpenChange={handleCloseDialog}>
            <DialogContent className="sm:max-w-md">
              <DialogTitle>Upload Track</DialogTitle>
              <div className="mt-4 space-y-4">
                <TrackUploader
                  onUploadComplete={handleUploadComplete}
                  onError={handleUploadError}
                  maxSizeMB={50}
                />

                <div>
                  <label htmlFor="title" className="block text-sm font-medium text-gray-700">
                    Track Title
                  </label>
                  <input
                    type="text"
                    id="title"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                    placeholder="Enter track title"
                  />
                </div>

                <div>
                  <label htmlFor="artist" className="block text-sm font-medium text-gray-700">
                    Artist Name
                  </label>
                  <input
                    type="text"
                    id="artist"
                    value={uploadArtist}
                    onChange={(e) => setUploadArtist(e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                    placeholder="Enter artist name"
                  />
                </div>

                {uploadError && (
                  <p className="text-sm text-red-600">{uploadError}</p>
                )}
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteConfirmDialog.open} onOpenChange={(open) => !open && setDeleteConfirmDialog({ open: false, item: null })}>
          <DialogContent>
            <DialogTitle>Delete Track</DialogTitle>
            <div className="space-y-4">
              <p className="text-gray-600">
                Are you sure you want to delete "{deleteConfirmDialog.item?.title}"? This action cannot be undone.
              </p>
              <div className="flex justify-end space-x-3">
                <Button
                  variant="outline"
                  onClick={() => setDeleteConfirmDialog({ open: false, item: null })}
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
    </div>
  );
};