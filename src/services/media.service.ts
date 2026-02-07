import { supabase } from '@/lib/supabase';
import { uploadFile } from '@/lib/supabase/storage';
import type { MediaUpload } from '@/types/media.types';

export const mediaService = {
  supabase,
  
  uploadMedia: async (file: File, data: MediaUpload) => {
    const bucketName = file.type.startsWith('image/') ? 'images' : 'videos';
    const sizeLimit = bucketName === 'images' ? 10 * 1024 * 1024 : 50 * 1024 * 1024;

    if (file.size > sizeLimit) {
      throw new Error(`File size exceeds the ${bucketName === 'images' ? '10MB' : '50MB'} limit.`);
    }

    const timestamp = Date.now();
    const fileExt = file.name.split('.').pop();
    const fileName = `${timestamp}.${fileExt}`;

    const url = await uploadFile(bucketName, file, fileName);

    const { error: dbError } = await supabase
      .from('media_items')
      .insert([{
        ...data,
        url,
        type: file.type.startsWith('image/') ? 'image' : 'video',
        file_path: fileName,
        content_type: file.type,
        file_name: file.name,
        bucket_name: bucketName
      }]);

    if (dbError) throw dbError;
  },

  getGroupMedia: async (groupId: string) => {
    const { data, error } = await supabase
      .from('media_items')
      .select(`
        *,
        users(username, full_name)
      `)
      .eq('group_id', groupId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }
};