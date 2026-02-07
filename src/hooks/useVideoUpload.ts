import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';
import { getCountryFromLocation } from '@/lib/geocoding';

interface VideoUploadOptions {
  title?: string | null;
  location?: string;
  isPublic?: boolean;
  groupId?: string;
}

interface VideoUploadResult {
  url: string;
  thumbnailUrl?: string;
  id: string;
}

export function useVideoUpload() {
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const user = useAuthStore(state => state.user);

  const generateThumbnail = useCallback(async (file: File): Promise<string | null> => {
    return new Promise((resolve) => {
      try {
        const video = document.createElement('video');
        video.preload = 'metadata';
        
        video.onloadedmetadata = () => {
          video.currentTime = 1;
        };
        
        video.onseeked = () => {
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
  }, []);

  const uploadVideo = useCallback(async (
    file: File,
    options: VideoUploadOptions = {}
  ): Promise<VideoUploadResult> => {
    // Simplified authentication check - same pattern as music uploads
    if (!user) {
      throw new Error('You must be logged in to upload videos');
    }

    setIsUploading(true);
    setProgress(0);
    setError(null);

    try {
      // Generate thumbnail
      const thumbnailDataUrl = await generateThumbnail(file);
      setProgress(10);

      // Prepare file path - same pattern as music uploads
      const timestamp = Date.now();
      const fileExt = file.name.split('.').pop();
      const filePath = `${user.id}/${timestamp}.${fileExt}`;

      // Simulate progress during upload
      const progressInterval = setInterval(() => {
        setProgress(prev => {
          if (prev < 80) return prev + 5;
          return prev;
        });
      }, 500);

      // Upload video file
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false
        });

      clearInterval(progressInterval);

      if (uploadError) throw uploadError;
      setProgress(90);

      // Get video URL
      const { data: { publicUrl: videoUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      // Upload thumbnail if available
      let thumbnailUrl: string | undefined = undefined;
      if (thumbnailDataUrl) {
        const response = await fetch(thumbnailDataUrl);
        const thumbnailBlob = await response.blob();
        const thumbnailPath = `${user.id}/${timestamp}_thumb.jpg`;

        const { error: thumbnailError } = await supabase.storage
          .from('avatars')
          .upload(thumbnailPath, thumbnailBlob, {
            cacheControl: '3600',
            upsert: false,
            contentType: 'image/jpeg'
          });

        if (!thumbnailError) {
          const { data: { publicUrl: thumbUrl } } = supabase.storage
            .from('avatars')
            .getPublicUrl(thumbnailPath);

          thumbnailUrl = thumbUrl;
        }
      }

      // Geocode location to get country
      let country: string | null = null;
      if (options.location?.trim()) {
        const geocodingResult = await getCountryFromLocation(options.location.trim());
        country = geocodingResult.country;

        if (!country) {
          console.warn(`Could not geocode location: "${options.location.trim()}". Location will be saved but won't appear on the map.`);
        }
      }

      // Create database record - simplified insert, same pattern as music
      const { data, error: dbError } = await supabase
        .from('media_items')
        .insert([{
          title: options.title || null,
          type: 'video',
          url: videoUrl,
          thumbnail_url: thumbnailUrl,
          location: options.location,
          country: country,
          user_id: user.id,
          group_id: options.groupId || null,
          is_public: options.isPublic || false,
          file_path: filePath,
          content_type: file.type,
          file_name: file.name,
          bucket_name: 'avatars'
        }])
        .select()
        .single();

      if (dbError) throw dbError;

      setProgress(100);

      return {
        url: videoUrl,
        thumbnailUrl,
        id: data.id
      };
    } catch (err) {
      const error = err as Error;
      setError(error);
      throw error;
    } finally {
      setIsUploading(false);
    }
  }, [generateThumbnail]);

  const resetState = useCallback(() => {
    setIsUploading(false);
    setProgress(0);
    setError(null);
  }, []);

  return {
    uploadVideo,
    isUploading,
    progress,
    error,
    resetState
  };
}