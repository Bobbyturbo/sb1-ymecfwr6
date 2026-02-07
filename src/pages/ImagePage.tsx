import { useState, useRef, useEffect } from 'react';
import { Upload, X, Image as ImageIcon, Calendar, MapPin, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';
import { getCountryFromLocation } from '@/lib/geocoding';

export function ImagePage() {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadLocation, setUploadLocation] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [images, setImages] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAlbum, setSelectedAlbum] = useState<any[]>([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const [showControls, setShowControls] = useState(true);
  const controlsTimeoutRef = useRef<number>();
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [deleteConfirmDialog, setDeleteConfirmDialog] = useState<{ open: boolean; item: any }>({ open: false, item: null });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const progressIntervalRef = useRef<number>();
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const user = useAuthStore((state) => state.user);

  // Define constants for this page
  const bucket = 'avatars';
  const maxSizeMB = 50;
  const allowedTypes = [
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'image/x-canon-cr2', 'image/x-canon-crw', 'image/x-nikon-nef',
    'image/x-sony-arw', 'image/x-adobe-dng', 'image/x-panasonic-raw',
    'image/x-olympus-orf', 'image/x-fuji-raf', 'image/tiff'
  ];
  const maxSizeBytes = maxSizeMB * 1024 * 1024;

  // Fetch images on component mount
  useEffect(() => {
    if (user) {
      fetchImages();
    }
  }, [user]);

  // Cleanup controls timeout on unmount
  useEffect(() => {
    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, []);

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

  const fetchImages = async () => {
    try {
      setIsLoading(true);
      
      // Get current session to ensure we have valid auth token
      const { data: session, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.session?.user) {
        console.error('No valid session:', sessionError);
        setError('Authentication required');
        return;
      }
      
      const { data, error } = await supabase
        .from('media_items')
        .select('*')
        .eq('user_id', session.session.user.id)
        .eq('type', 'image')
        .is('group_id', null)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Group images by album_id
      const groupedImages: any[] = [];
      const albumMap = new Map<string, any[]>();
      const singleImages: any[] = [];

      (data || []).forEach((img: any) => {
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

      setImages(groupedImages);
    } catch (error) {
      console.error('Error fetching images:', error);
      setError('Failed to load images');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    const files = e.target.files;
    if (files && files.length > 0) {
      validateAndSetFiles(Array.from(files));
    }
  };

  const validateAndSetFiles = (files: File[]) => {
    console.log('Validating files:', files.map(f => ({ name: f.name, type: f.type, size: f.size })));

    if (!user) return;

    const validFiles: File[] = [];
    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        console.error('Invalid file type:', file.type);
        setError(`Invalid file type for ${file.name}`);
        return;
      }

      if (file.size > maxSizeBytes) {
        console.error('File too large:', file.size);
        setError(`File size exceeds ${maxSizeMB}MB limit for ${file.name}`);
        return;
      }

      validFiles.push(file);
    }

    setSelectedFiles(validFiles);
    setUploadProgress(0);
    setError(null);
  };

  const handleUpload = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    console.log('Starting upload process');

    if (!selectedFiles.length || !user) {
      setError('Missing files or user authentication');
      return;
    }

    try {
      setIsUploading(true);
      setUploadProgress(5);
      setError(null);

      const { data: session } = await supabase.auth.getSession();
      if (!session?.session) {
        throw new Error('Authentication session expired. Please refresh and try again.');
      }

      // Geocode location to get country
      let country: string | null = null;
      if (uploadLocation.trim()) {
        const geocodingResult = await getCountryFromLocation(uploadLocation.trim());
        country = geocodingResult.country;

        if (!country) {
          console.warn(`Could not geocode location: "${uploadLocation.trim()}". Location will be saved but won't appear on the map.`);
        }
      }

      // Generate album_id and create album entry if multiple files
      let albumId: string | null = null;
      if (selectedFiles.length > 1) {
        const { data: albumData, error: albumError } = await supabase
          .from('albums')
          .insert({
            title: uploadTitle.trim() || `Album ${new Date().toLocaleDateString()}`,
            user_id: user.id,
            group_id: null,
            location: uploadLocation.trim() || null,
            is_public: true
          })
          .select()
          .single();

        if (albumError) {
          console.error('Album creation error:', albumError);
          throw albumError;
        }

        albumId = albumData.id;
      }

      const totalFiles = selectedFiles.length;
      let uploadedCount = 0;

      progressIntervalRef.current = window.setInterval(() => {
        const baseProgress = (uploadedCount / totalFiles) * 90;
        setUploadProgress(Math.min(baseProgress + 5, 90));
      }, 300);

      for (const file of selectedFiles) {
        const timestamp = Date.now() + uploadedCount;
        const fileExt = file.name.split('.').pop();
        const storagePath = `${session.session.user.id}/${timestamp}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from(bucket)
          .upload(storagePath, file, {
            cacheControl: '3600',
            upsert: false,
            contentType: file.type
          });

        if (uploadError) {
          console.error('Storage upload error:', uploadError);
          throw uploadError;
        }

        const { data: { publicUrl } } = supabase.storage
          .from(bucket)
          .getPublicUrl(storagePath);

        const { error: dbError } = await supabase
          .from('media_items')
          .insert({
            title: uploadTitle.trim() || null,
            type: 'image',
            url: publicUrl,
            user_id: user.id,
            group_id: null,
            album_id: albumId,
            storage_path: storagePath,
            file_name: file.name,
            bucket_id: bucket,
            location: uploadLocation.trim() || null,
            country: country,
            thumbnail_url: null
          });

        if (dbError) {
          console.error('Database error:', dbError);
          throw dbError;
        }

        // Set first image as album cover
        if (albumId && uploadedCount === 0) {
          await supabase
            .from('albums')
            .update({ cover_image_url: publicUrl })
            .eq('id', albumId);
        }

        uploadedCount++;
      }

      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      setUploadProgress(100);

      await fetchImages();

      setSelectedFiles([]);
      setUploadTitle('');
      setUploadLocation('');
      setUploadProgress(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      console.error('Upload failed:', error);
      setError((error as Error).message);
    } finally {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      setIsUploading(false);
    }
  };

  const resetUpload = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }

    console.log('Resetting upload');
    setSelectedFiles([]);
    setUploadTitle('');
    setUploadLocation('');
    setUploadProgress(0);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleChooseFile = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('Choose file clicked');
    fileInputRef.current?.click();
  };

  const handleDeleteConfirm = async () => {
    const item = deleteConfirmDialog.item;
    if (!item) return;

    try {
      setIsDeleting(item.id);

      // Delete from storage
      if (item.storage_path) {
        const { error: storageError } = await supabase.storage
          .from(item.bucket_id || bucket)
          .remove([item.storage_path]);

        if (storageError) {
          console.error('Storage deletion error:', storageError);
        }
      }

      // Delete from database
      const { error: dbError } = await supabase
        .from('media_items')
        .delete()
        .eq('id', item.id);

      if (dbError) throw dbError;

      // Refresh the images list
      await fetchImages();
      
      setDeleteConfirmDialog({ open: false, item: null });
    } catch (error) {
      console.error('Delete failed:', error);
      setError((error as Error).message);
    } finally {
      setIsDeleting(null);
    }
  };

  useEffect(() => {
    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, []);

  if (!user) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-500">Please log in to upload images</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className={`sticky top-16 bg-gray-50 z-10 transition-transform duration-300 ${
        isHeaderVisible ? 'translate-y-0' : '-translate-y-full'
      }`}>
        <div className="max-w-7xl mx-auto px-4 py-4 border-b border-gray-200 bg-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <ImageIcon className="w-6 h-6 text-blue-600" />
              <h1 className="text-2xl font-bold">Images</h1>
            </div>

            <Button
              onClick={handleChooseFile}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Upload className="w-4 h-4 mr-2" />
              Upload Image
            </Button>
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-6"></div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          accept={allowedTypes.join(',')}
          onChange={handleFileSelect}
        />

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-red-600">{error}</p>
          </div>
        )}

        {/* Upload Progress (only shown when uploading) */}
        {selectedFiles.length > 0 && (
          <div className="bg-white rounded-lg shadow p-4 mb-6">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gray-100 rounded flex items-center justify-center">
                  <ImageIcon className="w-5 h-5 text-gray-500" />
                </div>
                <div>
                  <p className="font-medium text-sm">
                    {selectedFiles.length} image{selectedFiles.length > 1 ? 's' : ''} selected
                  </p>
                  <p className="text-xs text-gray-500">
                    {Math.round(selectedFiles.reduce((sum, f) => sum + f.size, 0) / 1024 / 1024 * 10) / 10} MB total
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={resetUpload}
                  className="text-gray-400 hover:text-gray-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {!isUploading && (
              <div className="mt-3 space-y-3">
                <div>
                  <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
                    Title <span className="text-gray-500 text-xs">(optional)</span>
                  </label>
                  <input
                    type="text"
                    id="title"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter image title"
                  />
                </div>
                <div>
                  <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-1">
                    Location <span className="text-gray-500 text-xs">(optional - e.g., Paris, Tokyo, New York)</span>
                  </label>
                  <input
                    type="text"
                    id="location"
                    value={uploadLocation}
                    onChange={(e) => setUploadLocation(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="City, State, or Country"
                  />
                </div>
                <Button
                  onClick={handleUpload}
                  className="w-full"
                >
                  Upload
                </Button>
              </div>
            )}

            {isUploading && (
              <div className="space-y-2 mt-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Uploading...</span>
                  <span className="text-gray-900 font-medium">{uploadProgress}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Images Grid - This is now the main focus */}
        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <div key={n} className="aspect-square bg-gray-200 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : images.length === 0 ? (
          <div className="text-center py-16">
            <ImageIcon className="mx-auto h-16 w-16 text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No images yet</h3>
            <p className="text-gray-500 mb-6">Upload your first image to get started</p>
            <Button
              onClick={handleChooseFile}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Upload className="w-4 h-4 mr-2" />
              Upload Image
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {images.map((image) => (
              <div key={image.id} className="group relative aspect-square bg-white rounded-lg shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                <img
                  src={image.url}
                  alt={image.title}
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-opacity cursor-pointer"
                  onClick={() => {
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
                  }}
                />
                {/* Album indicator */}
                {image.isAlbum && (
                  <div className="absolute top-2 left-2 px-2 py-1 bg-black/60 text-white text-xs rounded-full flex items-center space-x-1">
                    <ImageIcon className="w-3 h-3" />
                    <span>{image.imageCount}</span>
                  </div>
                )}
                {/* Delete button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteConfirmDialog({ open: true, item: image });
                  }}
                  className="absolute top-2 right-2 p-1.5 bg-red-500 hover:bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                  disabled={isDeleting === image.id}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <p className="text-white text-sm font-medium truncate">{image.title}</p>
                  <p className="text-white/80 text-xs">
                    {new Date(image.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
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
                {/* Previous button */}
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

                {/* Next button */}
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

                {/* Image counter */}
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

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmDialog.open} onOpenChange={(open) => !open && setDeleteConfirmDialog({ open: false, item: null })}>
        <DialogContent>
          <DialogTitle>Delete Image</DialogTitle>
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
}