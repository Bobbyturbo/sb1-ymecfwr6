import { useState, useRef } from 'react';
import { X, Music, Image } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';
import { APP_CONFIG } from '@/config/constants';

interface TrackUploaderProps {
  onUploadComplete?: (url: string, file: File, coverUrl?: string) => void;
  onError?: (error: Error) => void;
  maxSizeMB?: number;
  className?: string;
}

export function TrackUploader({
  onUploadComplete,
  onError,
  maxSizeMB = 50,
  className
}: TrackUploaderProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedCover, setSelectedCover] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const user = useAuthStore(state => state.user);

  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  const allowedTypes = [
    'audio/mpeg',
    'audio/wav',
    'audio/wave',
    'audio/x-wav',
    'audio/vnd.wave',
    'audio/mp3',
    'audio/x-m4a',
    'audio/m4a',
    'audio/aac',
    'audio/ogg',
    'audio/flac',
    'audio/webm'
  ];
  const allowedImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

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
    console.log('Validating file:', { name: file.name, type: file.type, size: file.size });

    if (!user) {
      console.error('No user logged in');
      onError?.(new Error('You must be logged in to upload files'));
      return;
    }

    const fileName = file.name.toLowerCase();
    const allowedExtensions = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac', '.webm', '.wave'];
    const hasValidExtension = allowedExtensions.some(ext => fileName.endsWith(ext));
    const hasValidMimeType = file.type && allowedTypes.includes(file.type);
    const isGeneralAudio = file.type && file.type.startsWith('audio/');

    // Accept file if it has a valid extension, MIME type, or starts with audio/
    // Also accept if MIME type is empty but extension is valid (some systems don't set MIME type)
    const isValid = hasValidExtension || hasValidMimeType || isGeneralAudio || (!file.type && hasValidExtension);

    if (!isValid) {
      console.error('Invalid file - type:', file.type, 'name:', fileName, 'hasValidExtension:', hasValidExtension);
      onError?.(new Error(`Invalid file type. Allowed types: MP3, WAV, M4A, AAC, OGG, FLAC, WEBM`));
      return;
    }

    if (file.size > maxSizeBytes) {
      console.error('File too large:', file.size, 'max:', maxSizeBytes);
      onError?.(new Error(`File size exceeds ${maxSizeMB}MB limit`));
      return;
    }

    console.log('File validated successfully');
    setSelectedFile(file);
    setUploadProgress(0);
  };

  const handleCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!allowedImageTypes.includes(file.type)) {
        onError?.(new Error('Invalid image type. Allowed types: JPEG, PNG, GIF, WebP'));
        return;
      }

      if (file.size > 5 * 1024 * 1024) { // 5MB limit for images
        onError?.(new Error('Cover image size exceeds 5MB limit'));
        return;
      }

      setSelectedCover(file);
      const previewUrl = URL.createObjectURL(file);
      setCoverPreview(previewUrl);
    }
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

      const { error: uploadError } = await supabase.storage
        .from('tracks')
        .upload(fileName, selectedFile, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        throw uploadError;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('tracks')
        .getPublicUrl(fileName);

      let coverUrl: string | undefined = undefined;
      
      // Upload cover image if provided
      if (selectedCover) {
        const coverExt = selectedCover.name.split('.').pop();
        const coverFileName = `${user.id}/${timestamp}_cover.${coverExt}`;

        const { error: coverUploadError } = await supabase.storage
          .from('avatars')
          .upload(coverFileName, selectedCover, {
            cacheControl: '3600',
            upsert: false
          });

        if (coverUploadError) {
          console.error('Cover upload error:', coverUploadError);
          // Don't fail the entire upload if cover fails
        } else {
          const { data: { publicUrl: coverPublicUrl } } = supabase.storage
            .from('avatars')
            .getPublicUrl(coverFileName);
          coverUrl = coverPublicUrl;
        }
      }
      setSelectedFile(null);
      setSelectedCover(null);
      setCoverPreview(null);
      setUploadProgress(100);
      
      onUploadComplete?.(publicUrl, selectedFile, coverUrl);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      if (coverInputRef.current) {
        coverInputRef.current.value = '';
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
    setSelectedCover(null);
    setCoverPreview(null);
    setUploadProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (coverInputRef.current) {
      coverInputRef.current.value = '';
    }
  };

  const handleChooseFile = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('Choose file clicked, input ref:', fileInputRef.current);
    if (fileInputRef.current) {
      fileInputRef.current.click();
      console.log('File input clicked');
    } else {
      console.error('File input ref is null');
    }
  };

  const handleChooseCover = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    coverInputRef.current?.click();
  };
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
          onChange={handleFileSelect}
          multiple={false}
        />
        <input
          ref={coverInputRef}
          type="file"
          className="hidden"
          accept="image/jpeg,image/png,image/gif,image/webp"
          onChange={handleCoverSelect}
        />

        {!selectedFile ? (
          <div className="text-center">
            <Music className="mx-auto h-12 w-12 text-gray-400" />
            <div className="mt-4">
              <button
                type="button"
                onClick={handleChooseFile}
                className="text-sm font-medium text-blue-600 hover:text-blue-500 cursor-pointer"
              >
                Choose a track
              </button>
              <p className="mt-1 text-xs text-gray-500">
                or drag and drop
              </p>
            </div>
            <p className="mt-2 text-xs text-gray-500">
              MP3, WAV, M4A, AAC, OGG, FLAC, WEBM up to {maxSizeMB}MB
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

            {/* Cover Image Section */}
            <div className="border-t border-gray-200 pt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Cover Image (Optional)
              </label>
              {!selectedCover ? (
                <button
                  type="button"
                  onClick={handleChooseCover}
                  className="w-full border-2 border-dashed border-gray-300 rounded-lg p-6 hover:border-gray-400 transition-colors bg-gray-50 hover:bg-gray-100"
                >
                  <div className="text-center">
                    <Image className="mx-auto h-12 w-12 text-gray-400 mb-3" />
                    <p className="text-base font-medium text-gray-700 mb-1">Add Cover Image</p>
                    <p className="text-sm text-gray-600 mb-2">Choose an image for your track</p>
                    <p className="text-xs text-gray-500">JPEG, PNG, GIF, WebP • Max 5MB</p>
                  </div>
                </button>
              ) : (
                <div className="flex items-center space-x-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                  {coverPreview && (
                    <img
                      src={coverPreview}
                      alt="Cover preview"
                      className="w-20 h-20 object-cover rounded-lg border border-gray-300"
                    />
                  )}
                  <div className="flex-1">
                    <p className="font-medium text-sm text-gray-900">{selectedCover.name}</p>
                    <p className="text-xs text-gray-600 mt-1">
                      {Math.round(selectedCover.size / 1024 / 1024 * 10) / 10} MB
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCover(null);
                      setCoverPreview(null);
                      if (coverInputRef.current) {
                        coverInputRef.current.value = '';
                      }
                    }}
                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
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