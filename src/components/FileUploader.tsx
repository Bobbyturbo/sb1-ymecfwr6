import { useState, useRef, useEffect } from 'react';
import { Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase'; 
import { useAuthStore } from '@/lib/auth';

interface FileUploaderProps {
  bucket: 'images' | 'videos' | 'tracks' | 'avatars';
  onUploadComplete?: (url: string, file: File, metadata?: any) => void;
  onError?: (error: Error) => void;
  maxSizeMB?: number;
  allowedTypes?: string[];
  className?: string;
}

export function FileUploader({
  bucket,
  onUploadComplete,
  onError,
  maxSizeMB = 50,
  allowedTypes,
  className
}: FileUploaderProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const progressIntervalRef = useRef<number>();
  const user = useAuthStore(state => state.user);

  const maxSizeBytes = maxSizeMB * 1024 * 1024;

  const defaultAllowedTypes = {
    images: [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'image/x-canon-cr2', 'image/x-canon-crw', 'image/x-nikon-nef',
      'image/x-sony-arw', 'image/x-adobe-dng', 'image/x-panasonic-raw',
      'image/x-olympus-orf', 'image/x-fuji-raf', 'image/tiff'
    ],
    videos: ['video/mp4', 'video/webm'],
    tracks: [
      'audio/mpeg', 'audio/wav', 'audio/wave', 'audio/x-wav', 'audio/vnd.wave',
      'audio/mp3', 'audio/x-m4a', 'audio/m4a', 'audio/aac', 'audio/ogg',
      'audio/flac', 'audio/webm'
    ],
    avatars: ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
  };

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

    if (!user) return;

    const validTypes = allowedTypes || defaultAllowedTypes[bucket];
    const fileName = file.name.toLowerCase();

    let isValid = validTypes.includes(file.type);

    if (!isValid && bucket === 'tracks') {
      const allowedExtensions = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac', '.webm'];
      const hasValidExtension = allowedExtensions.some(ext => fileName.endsWith(ext));
      const isGeneralAudio = file.type.startsWith('audio/');
      isValid = hasValidExtension || isGeneralAudio;
    }

    if (!isValid) {
      console.error('Invalid file type:', file.type, 'Allowed types:', validTypes);
      onError?.(new Error(`Invalid file type. Allowed types: ${validTypes.join(', ')}`));
      return;
    }

    if (file.size > maxSizeBytes) {
      console.error('File too large:', file.size, 'Max size:', maxSizeBytes);
      onError?.(new Error(`File size exceeds ${maxSizeMB}MB limit`));
      return;
    }

    setSelectedFile(file);
    setUploadProgress(0);
  };

  const handleUpload = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    if (!selectedFile || !user) return;

    try {
      setIsUploading(true);
      setUploadProgress(5); // Show initial progress

      const timestamp = Date.now();
      const fileExt = selectedFile.name.split('.').pop();
      // Use user ID as the folder name to ensure proper permissions 
      const storagePath = `${user.id}/${timestamp}.${fileExt}`;

      // Simulate progress during upload
      progressIntervalRef.current = window.setInterval(() => {
        setUploadProgress(prev => Math.min(prev + 10, 90));
      }, 300);

      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(storagePath, selectedFile, {
          cacheControl: '3600',
          upsert: false
        });

      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }

      if (uploadError) {
        console.error('Storage upload error:', uploadError);
        
        throw uploadError;
      }

      setUploadProgress(100);

      const { data: { publicUrl } } = supabase.storage
        .from(bucket)
        .getPublicUrl(storagePath);

      // Pass storage path and bucket information to the callback
      onUploadComplete?.(publicUrl, selectedFile, {
        storagePath,
        bucketId: bucket
      });

      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      
      onError?.(error as Error);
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

  useEffect(() => {
    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, []);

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
          accept={allowedTypes?.join(',') || defaultAllowedTypes[bucket].join(',')}
          onChange={handleFileSelect}
        />

        {!selectedFile ? (
          <div className="text-center">
            <Upload className="mx-auto h-12 w-12 text-gray-400" />
            <div className="mt-4">
              <button
                type="button"
                onClick={handleChooseFile}
                className="text-sm font-medium text-blue-600 hover:text-blue-500"
              >
                Choose a file
              </button>
              <p className="mt-1 text-xs text-gray-500">
                or drag and drop
              </p>
            </div>
            <p className="mt-2 text-xs text-gray-500">
              Max size: {maxSizeMB}MB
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