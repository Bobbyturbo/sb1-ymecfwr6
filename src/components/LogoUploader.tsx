import { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, X, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import imageCompression from 'browser-image-compression';

export function LogoUploader() {
  const [isUploading, setIsUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const user = useAuthStore(state => state.user);

  const loadCurrentLogo = useCallback(async () => {
    if (!user) return;

    try {
      const [settingsResult, userResult] = await Promise.all([
        supabase
          .from('app_settings')
          .select('logo_url')
          .eq('id', '00000000-0000-0000-0000-000000000001')
          .maybeSingle(),
        supabase
          .from('users')
          .select('is_admin')
          .eq('id', user.id)
          .maybeSingle()
      ]);

      if (settingsResult.data?.logo_url) {
        setLogoUrl(settingsResult.data.logo_url);
        setPreview(settingsResult.data.logo_url);
      }

      if (userResult.data?.is_admin) {
        setIsAdmin(true);
      }
    } catch (error) {
      console.error('Error loading logo:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadCurrentLogo();
  }, [loadCurrentLogo]);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (!user || acceptedFiles.length === 0) return;

    const file = acceptedFiles[0];
    setIsUploading(true);

    try {
      let uploadFile = file;

      if (file.size > 1024 * 1024) {
        const options = {
          maxSizeMB: 1,
          maxWidthOrHeight: 1024,
          useWebWorker: true,
        };
        uploadFile = await imageCompression(file, options);
      }

      const fileExt = uploadFile.name.split('.').pop();
      const fileName = `${user.id}/logo.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('logos')
        .upload(fileName, uploadFile, {
          cacheControl: '3600',
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('logos')
        .getPublicUrl(fileName);

      const { error: updateError } = await supabase
        .from('app_settings')
        .update({
          logo_url: publicUrl,
          updated_at: new Date().toISOString(),
          updated_by: user.id
        })
        .eq('id', '00000000-0000-0000-0000-000000000001');

      if (updateError) throw updateError;

      localStorage.setItem('app_logo_url', publicUrl);
      setLogoUrl(publicUrl);
      setPreview(publicUrl);
    } catch (error) {
      console.error('Error uploading logo:', error);
      alert('Failed to upload logo. Please try again.');
    } finally {
      setIsUploading(false);
    }
  }, [user]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
      'image/svg+xml': ['.svg'],
    },
    maxFiles: 1,
    disabled: isUploading,
  });

  const removeLogo = async () => {
    if (!user) return;

    try {
      setIsUploading(true);

      const { error } = await supabase
        .from('app_settings')
        .update({
          logo_url: '/new logo.jpeg',
          updated_at: new Date().toISOString(),
          updated_by: user.id
        })
        .eq('id', '00000000-0000-0000-0000-000000000001');

      if (error) throw error;

      localStorage.setItem('app_logo_url', '/new logo.jpeg');
      setLogoUrl(null);
      setPreview(null);
    } catch (error) {
      console.error('Error removing logo:', error);
      alert('Failed to remove logo. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="w-full max-w-2xl mx-auto p-6 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-gray-400" />
        <p className="mt-2 text-gray-500">Loading...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="w-full max-w-2xl mx-auto p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-red-800 font-semibold">Access Denied</h3>
          <p className="text-red-600 mt-1">Only administrators can change the app logo.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-6">Upload App Logo</h2>
      <p className="text-gray-600 mb-4">This logo will be visible to all users throughout the application.</p>

      <div
        {...getRootProps()}
        className={`
          relative border-2 border-dashed rounded-lg p-8
          transition-colors cursor-pointer
          ${isDragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'}
          ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}
        `}
      >
        <input {...getInputProps()} />

        {preview ? (
          <div className="flex flex-col items-center gap-4">
            <div className="relative w-48 h-48 bg-white rounded-lg shadow-sm overflow-hidden">
              <img
                src={preview}
                alt="Logo preview"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                }}
                variant="outline"
                disabled={isUploading}
              >
                Change Logo
              </Button>
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  removeLogo();
                }}
                variant="outline"
                disabled={isUploading}
              >
                <X className="w-4 h-4 mr-2" />
                Remove
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 text-center">
            {isUploading ? (
              <>
                <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />
                <p className="text-gray-600">Uploading logo...</p>
              </>
            ) : (
              <>
                <Upload className="w-12 h-12 text-gray-400" />
                <div>
                  <p className="text-lg font-medium text-gray-700">
                    {isDragActive ? 'Drop your logo here' : 'Drag and drop your logo here'}
                  </p>
                  <p className="text-sm text-gray-500 mt-1">
                    or click to browse files
                  </p>
                  <p className="text-xs text-gray-400 mt-2">
                    Supports: JPG, PNG, WebP, SVG (max 5MB)
                  </p>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
