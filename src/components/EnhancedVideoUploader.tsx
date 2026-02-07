import { useState, useRef } from 'react';
import { X, Film, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useVideoUpload } from '../hooks/useVideoUpload';

interface EnhancedVideoUploaderProps {
  onUploadComplete?: (data: { url: string; thumbnailUrl?: string; id: string }) => void;
  maxSizeMB?: number;
  className?: string;
  showPublicOption?: boolean;
  groupId?: string;
}

export function EnhancedVideoUploader({
  onUploadComplete,
  maxSizeMB = 1024,
  className,
  showPublicOption = true,
  groupId
}: EnhancedVideoUploaderProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const { 
    uploadVideo, 
    isUploading, 
    progress, 
    error, 
    resetState 
  } = useVideoUpload();

  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  const allowedTypes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo', 'video/mpeg'];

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
    if (!allowedTypes.some(type => file.type.includes(type.split('/')[1]))) {
      return;
    }

    if (file.size > maxSizeBytes) {
      return;
    }

    setSelectedFile(file);
  };

  const handleUpload = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    // Simplified upload - same pattern as music uploads
    if (!selectedFile) {
      return;
    }

    try {
      const result = await uploadVideo(selectedFile, {
        title: title.trim() || null,
        location,
        isPublic,
        groupId
      });
      
      setSelectedFile(null);
      setTitle('');
      setLocation('');
      setIsPublic(false);
      
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      
      onUploadComplete?.(result);
    } catch (error) {
      console.error('Upload failed:', error);
    }
  };

  const resetUpload = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
    setSelectedFile(null);
    setTitle('');
    setLocation('');
    setIsPublic(false);
    resetState();
    
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleChooseFile = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    fileInputRef.current?.click();
  };

  // Simplified auth check - same pattern as music uploads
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
          accept="video/mp4,video/webm,video/quicktime,video/x-msvideo,video/mpeg"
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
                MP4, WebM, MOV, AVI, MPEG up to {maxSizeMB}MB
              </p>
            </div>
            <p className="mt-2 text-xs text-gray-500">
              MP4, WebM, MOV, AVI, MPEG up to {maxSizeMB}MB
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

            <div>
              <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
                Title (optional)
              </label>
              <input
                type="text"
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter a title for your video"
              />
            </div>

            <div>
              <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-1">
                Location <span className="text-gray-500 text-xs">(optional - e.g., Paris, Tokyo, New York)</span>
              </label>
              <input
                type="text"
                id="location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="City, State, or Country"
              />
            </div>

            {showPublicOption && (
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="isPublic"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="isPublic" className="ml-2 block text-sm text-gray-700">
                  Make this video public
                </label>
              </div>
            )}

            {isUploading && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Uploading...</span>
                  <span className="text-gray-900 font-medium">{progress}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                <p className="text-sm text-red-600 flex items-center">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  {error.message}
                </p>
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