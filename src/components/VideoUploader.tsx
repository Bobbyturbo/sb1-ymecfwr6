import { useState, useRef, useEffect } from 'react';
import { X, Film } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';

interface VideoUploaderProps {
  onUploadComplete?: (url: string, file: File, thumbnailUrl?: string) => void;
  onError?: (error: Error) => void;
  maxSizeMB?: number;
  className?: string;
}

export function VideoUploader({
  onUploadComplete,
  onError,
  maxSizeMB = 1024,
  className
}: VideoUploaderProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const user = useAuthStore(state => state.user);

  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  const allowedTypes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo'];

  // Check authentication on component mount
  useEffect(() => {
    const checkAuth = async () => {
      const { data } = await supabase.auth.getSession();
      setAuthChecked(true);
      if (!data.session) {
        onError?.(new Error('You must be logged in to upload videos'));
      }
    };
    
    checkAuth();
  }, [onError]);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      validateAndSetFile(file);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    const file = e.target.files?.[0];
    if (file) {
      validateAndSetFile(file);
    }
  };

  const validateAndSetFile = (file: File) => {
    if (!user) {
      onError?.(new Error('You must be logged in to upload videos'));
      return;
    }

    if (!allowedTypes.includes(file.type)) {
      onError?.(new Error(`Invalid file type. Allowed types: MP4, WebM, MOV, AVI`));
      return;
    }

    if (file.size > maxSizeBytes) {
      onError?.(new Error(`File size exceeds ${maxSizeMB}MB limit`));
      return;
    }

    setSelectedFile(file);
    setUploadProgress(0);
  };

  const generateThumbnail = async (file: File): Promise<string | null> => {
    return new Promise((resolve) => {
      try {
        const video = document.createElement('video');
        video.preload = 'metadata';
        
        video.onloadedmetadata = () => {
          // Seek to the first frame
          video.currentTime = 1;
        };
        
        video.onseeked = () => {
          // Create a canvas and draw the video frame
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const thumbnailUrl = canvas.toDataURL('image/jpeg', 0.7);
            resolve(thumbnailUrl);
          } else {
            resolve(null);
          }
        };
        
        video.onerror = () => {
          console.error('Error generating thumbnail');
          resolve(null);
        };
        
        video.src = URL.createObjectURL(file);
      } catch (error) {
        console.error('Error generating thumbnail:', error);
        resolve(null);
      }
    });
  };

  const handleUpload = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    if (!selectedFile || !user) {
      onError?.(new Error('Missing required information for upload'));
      return;
    }

    try {
      setIsUploading(true);

      const timestamp = Date.now();
      const fileExt = selectedFile.name.split('.').pop();
      // Use user ID as the folder name to ensure proper permissions
      const fileName = `${user.id}/${timestamp}.${fileExt}`;

      // Generate thumbnail before uploading
      const thumbnailDataUrl = await generateThumbnail(selectedFile);
      let thumbnailUrl = null;

      // Upload the video file
      const { error: uploadError } = await supabase.storage
        .from('videos')
        .upload(fileName, selectedFile, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        throw uploadError;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('videos')
        .getPublicUrl(fileName);

      // If we have a thumbnail, upload it too
      if (thumbnailDataUrl) {
        // Convert data URL to Blob
        const response = await fetch(thumbnailDataUrl);
        const thumbnailBlob = await response.blob();
        
        const thumbnailFileName = `${user.id}/${timestamp}_thumb.jpg`;
        
        const { data: thumbnailData, error: thumbnailError } = await supabase.storage
          .from('videos')
          .upload(thumbnailFileName, thumbnailBlob, {
            cacheControl: '3600',
            upsert: false,
            contentType: 'image/jpeg'
          });
          
        if (!thumbnailError && thumbnailData) {
          const { data: { publicUrl: thumbPublicUrl } } = supabase.storage
            .from('videos')
            .getPublicUrl(thumbnailFileName);
            
          thumbnailUrl = thumbPublicUrl;
        }
      }

      setSelectedFile(null);
      setUploadProgress(100);
      
      onUploadComplete?.(publicUrl, selectedFile, thumbnailUrl || undefined);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      onError?.(error as Error);
    } finally {
      setIsUploading(false);
    }
  };

  const resetUpload = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
    setSelectedFile(null);
    setUploadProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleChooseFile = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    fileInputRef.current?.click();
  };

  // Don't render until we've checked authentication
  if (!authChecked) {
    return <div className="text-center py-4">Checking authentication...</div>;
  }

  // Don't allow uploads if not authenticated
  if (authChecked && !user) {
    return (
      <div className="text-center py-4 text-red-600">
        You must be logged in to upload videos
      </div>
    );
  }

  return (
    <div className={className}>
      <div
        className={`relative border-2 border-dashed rounded-lg p-6 ${
          dragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept="video/mp4,video/webm,video/quicktime,video/x-msvideo"
          onChange={handleFileSelect}
        />

        {!selectedFile ? (
          <div className="text-center">
            <Film className="mx-auto h-12 w-12 text-gray-400" />
            <div className="mt-4">
              <button
                type="button"
                onClick={handleChooseFile}
                className="text-sm font-medium text-blue-600 hover:text-blue-500"
              >
                Choose a video
              </button>
              <p className="mt-1 text-xs text-gray-500">
                or drag and drop
              </p>
            </div>
            <p className="mt-2 text-xs text-gray-500">
              MP4, WebM, MOV, AVI up to {maxSizeMB}MB
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-sm">{selectedFile.name}</p>
                <p className="text-xs text-gray-500">
                  {Math.round(selectedFile.size / 1024 / 1024 * 10) / 10} MB
                </p>
              </div>
              <button
                type="button"
                onClick={resetUpload}
                className="text-gray-400 hover:text-gray-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isUploading && (
              <div className="space-y-2">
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

            <div className="flex justify-end space-x-3">
              <Button
                type="button"
                variant="outline"
                onClick={resetUpload}
                disabled={isUploading}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleUpload}
                disabled={isUploading}
              >
                {isUploading ? 'Uploading...' : 'Upload'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}