import { useState, useEffect } from 'react';
import { Play, Film, X, Upload, Calendar, MapPin, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { EnhancedVideoUploader } from '@/components/EnhancedVideoUploader';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';

interface MediaPost {
  id: string;
  title: string;
  url: string;
  type: string;
  thumbnail_url?: string;
  duration?: string;
  location?: string;
  created_at: string;
  user_id: string;
  is_public?: boolean;
  storage_path?: string;
  bucket_id?: string;
}

export const VideoPage = () => {
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [selectedVideo, setSelectedVideo] = useState<MediaPost | null>(null);
  const [videos, setVideos] = useState<MediaPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deleteConfirmDialog, setDeleteConfirmDialog] = useState<{ open: boolean; item: MediaPost | null }>({ open: false, item: null });
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const user = useAuthStore(state => state.user);

  // Initialize auth checking state properly
  useEffect(() => {
    setIsAuthChecking(true);
    if (user) {
      setIsAuthChecking(false);
      fetchVideos();
    } else {
      setIsAuthChecking(false);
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

  // Handle upload completion
  const handleUploadComplete = async (data: { url: string; thumbnailUrl?: string; id: string }) => {
    console.log('Video upload complete called', data);
    setIsUploadDialogOpen(false);
    setUploadError(null);
    fetchVideos();
  };

  const handleOpenDialog = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('Opening video upload dialog');
    setIsUploadDialogOpen(true);
  };

  const handleCloseDialog = () => {
    console.log('Closing video upload dialog');
    setIsUploadDialogOpen(false);
    setUploadError(null);
  };

  const fetchVideos = async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('media_items')
        .select('*')
        .eq('user_id', user.id)
        .eq('type', 'video')
        .is('group_id', null)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setVideos(data || []);
    } catch (error) {
      console.error('Error fetching videos:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return `${(date.getMonth() + 1).toString().padStart(2, '0')}/${date.getDate().toString().padStart(2, '0')}/${date.getFullYear()}`;
  };

  const handleDelete = (e: React.MouseEvent, video: MediaPost) => {
    e.preventDefault();
    e.stopPropagation();
    setDeleteConfirmDialog({ open: true, item: video });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmDialog.item) return;

    const video = deleteConfirmDialog.item;
    setIsDeleting(video.id);

    try {
      // Delete from storage if storage_path exists
      if (video.storage_path && video.bucket_id) {
        const { error: storageError } = await supabase.storage
          .from(video.bucket_id)
          .remove([video.storage_path]);
        
        if (storageError) {
          console.error('Storage deletion error:', storageError);
        }
      }

      // Delete from database
      const { error: dbError } = await supabase
        .from('media_items')
        .delete()
        .eq('id', video.id);

      if (dbError) throw dbError;

      // Update local state
      setVideos(prev => prev.filter(v => v.id !== video.id));
      setDeleteConfirmDialog({ open: false, item: null });
    } catch (error) {
      console.error('Error deleting video:', error);
    } finally {
      setIsDeleting(null);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <div className={`sticky top-16 bg-white z-10 transition-transform duration-300 ${
        isHeaderVisible ? 'translate-y-0' : '-translate-y-full'
      }`}>
        <div className="border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 py-4">
            {!user && !isAuthChecking && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
                <p>You must be logged in to upload and view videos.</p>
              </div>
            )}
            <div className="flex justify-between items-center">
              <h1 className="text-2xl font-semibold">My Videos</h1>
              <Button
                type="button"
                onClick={handleOpenDialog}
                className="bg-blue-600 hover:bg-blue-700"
              >
                <Upload className="w-4 h-4 mr-2" />
                Upload Video
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="aspect-video bg-gray-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : videos.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {videos.map((video) => (
              <div
                key={video.id}
                className="relative aspect-video bg-gray-100 rounded-lg overflow-hidden cursor-pointer group"
                onClick={() => setSelectedVideo(video)}
              >
                {user?.id === video.user_id && (
                  <button
                    onClick={(e) => handleDelete(e, video)}
                    className="absolute top-2 right-2 z-10 bg-red-500 hover:bg-red-600 text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                    disabled={isDeleting === video.id}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                {video.thumbnail_url ? (
                  <img
                    src={video.thumbnail_url}
                    alt={video.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <video
                    src={video.url}
                    className="w-full h-full object-cover"
                    poster={video.thumbnail_url}
                  />
                )}
                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-opacity flex items-center justify-center">
                  <Play className="w-12 h-12 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                {video.duration && (
                  <div className="absolute bottom-2 right-2 bg-black bg-opacity-75 text-white text-xs px-2 py-1 rounded">
                    {video.duration}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 bg-gray-50 rounded-lg">
            <Film className="w-12 h-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No videos yet</h3>
            <p className="text-gray-500 mb-4">Upload some videos to get started</p>
            <Button
              type="button"
              onClick={handleOpenDialog}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Upload className="w-4 h-4 mr-2" />
              Upload Video
            </Button>
          </div>
        )}
      </div>

      {isUploadDialogOpen && (
        <Dialog open={isUploadDialogOpen} onOpenChange={handleCloseDialog}>
          <DialogContent className="sm:max-w-md">
            <DialogTitle>Upload Video</DialogTitle>
            <div className="mt-4 space-y-4">
              <EnhancedVideoUploader
                onUploadComplete={handleUploadComplete}
                maxSizeMB={1024}
                showPublicOption={false}
              />
              {uploadError && (
                <div className="text-red-500">{uploadError}</div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}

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
                />
                
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black to-transparent p-6">
                  <div className="text-white space-y-2">
                    <h3 className="text-xl font-medium">{selectedVideo.title}</h3>
                    <div className="flex items-center space-x-4 text-sm text-gray-300">
                      {selectedVideo.location && (
                        <div className="flex items-center">
                          <MapPin className="w-4 h-4 mr-1" />
                          <span>{selectedVideo.location}</span>
                        </div>
                      )}
                      <div className="flex items-center">
                        <Calendar className="w-4 h-4 mr-1" />
                        <span>{formatDate(selectedVideo.created_at)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmDialog.open} onOpenChange={(open) => !open && setDeleteConfirmDialog({ open: false, item: null })}>
        <DialogContent>
          <DialogTitle>Delete Video</DialogTitle>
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
  );
};