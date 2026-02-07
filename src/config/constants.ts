export const APP_CONFIG = {
  maxUploadSizes: {
    image: 10 * 1024 * 1024, // 10MB
    video: 50 * 1024 * 1024, // 50MB
    avatar: 5 * 1024 * 1024   // 5MB
  },
  allowedFileTypes: {
    image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    video: ['video/mp4', 'video/webm'],
    avatar: ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
  },
  buckets: {
    avatars: 'avatars',
    images: 'images',
    videos: 'videos'
  }
};