import React from 'react';
import { useState, useEffect } from 'react';
import { Play, Pause, Share2, MoreHorizontal, X, SkipBack, SkipForward } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useAudioPlayerStore } from '@/store/audioPlayerStore';

interface MusicTrackProps {
  track: {
    id: number;
    title: string;
    artist: string;
    artwork: string;
    audio_url?: string;
    plays: string;
    reposts: string;
  };
  isCurrentlyPlaying: boolean;
  onTrackPlay: (trackId: string) => void;
  onTrackStop: () => void;
}

export const MusicTrackCard = ({ track, isCurrentlyPlaying, onTrackPlay, onTrackStop }: MusicTrackProps) => {
  const {
    currentTrack,
    isPlaying: globalIsPlaying,
    progress,
    playTrack,
    togglePlayPause,
    audioElement,
    seekTo
  } = useAudioPlayerStore();

  const [isExpanded, setIsExpanded] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragProgress, setDragProgress] = useState(0);

  const isThisTrackPlaying = currentTrack?.id === track.id.toString() && globalIsPlaying;
  const currentTime = audioElement?.currentTime || 0;
  const duration = audioElement?.duration || 0;

  const handlePlayPause = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    console.log('Track card play/pause clicked', { trackId: track.id, currentTrack: currentTrack?.id, isPlaying: globalIsPlaying });

    if (currentTrack?.id === track.id.toString()) {
      togglePlayPause();
    } else {
      playTrack({
        id: track.id.toString(),
        title: track.title,
        artist: track.artist,
        audio_url: track.audio_url || '',
        cover_url: track.artwork
      });
      onTrackPlay(track.id.toString());
    }
  };

  const handleClose = () => {
    setIsExpanded(false);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDragging || !audioElement) return;
    const progressBar = e.currentTarget;
    const rect = progressBar.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const newTime = (clickX / width) * duration;

    seekTo(newTime);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    setIsDragging(true);
    const progressBar = e.currentTarget;
    const rect = progressBar.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const progress = Math.max(0, Math.min(100, (clickX / width) * 100));
    setDragProgress(progress);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const progressBar = e.currentTarget;
    const rect = progressBar.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const progress = Math.max(0, Math.min(100, (clickX / width) * 100));
    setDragProgress(progress);
  };

  const handleMouseUp = () => {
    if (!isDragging || !audioElement) return;
    const newTime = (dragProgress / 100) * duration;
    seekTo(newTime);
    setIsDragging(false);
  };

  // Global mouse events for dragging
  React.useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const progressBar = document.querySelector('.progress-bar-draggable') as HTMLElement;
      if (!progressBar) return;

      const rect = progressBar.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const width = rect.width;
      const progress = Math.max(0, Math.min(100, (clickX / width) * 100));
      setDragProgress(progress);
    };

    const handleGlobalMouseUp = () => {
      if (isDragging && audioElement) {
        if (duration > 0) {
          const newTime = (dragProgress / 100) * duration;
          seekTo(newTime);
        }
        setIsDragging(false);
      }
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleGlobalMouseMove);
      document.addEventListener('mouseup', handleGlobalMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleGlobalMouseMove);
      document.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [isDragging, dragProgress, duration, audioElement, seekTo]);

  const handleRewind = () => {
    if (!audioElement) return;
    const newTime = Math.max(0, audioElement.currentTime - 10);
    seekTo(newTime);
  };

  const handleFastForward = () => {
    if (!audioElement) return;
    const newTime = Math.min(duration, audioElement.currentTime + 10);
    seekTo(newTime);
  };
  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };
  return (
    <>
      <div className="bg-gray-800 rounded-lg p-4 hover:bg-gray-700 transition-colors">
        <div className="flex gap-4">
          <div className="w-32 h-32 flex-shrink-0">
            <img 
              src={track.artwork}
              alt={track.title}
              className="w-full h-full object-cover rounded-lg"
            />
          </div>

          <div className="flex-1">
            <div className="flex items-start justify-between mb-2">
              <div>
                <button
                  type="button"
                  onClick={handlePlayPause}
                  className="w-10 h-10 rounded-full bg-blue-600 hover:bg-blue-700 flex items-center justify-center text-white mb-2 cursor-pointer"
                >
                  {isThisTrackPlaying ? <Pause size={20} className="pointer-events-none" /> : <Play size={20} className="ml-1 pointer-events-none" />}
                </button>
                <div>
                  <p className="text-gray-400 text-sm">{track.artist}</p>
                  <h3 className="text-lg font-bold text-white">{track.title}</h3>
                </div>
              </div>
              <div className="flex items-center space-x-4 text-gray-400">
                <button className="hover:text-blue-400"><Share2 size={20} /></button>
                <button className="hover:text-blue-400"><MoreHorizontal size={20} /></button>
              </div>
            </div>

            <div className="relative h-24 bg-gray-700 rounded-lg overflow-hidden">
              <div className="absolute inset-0 flex items-center">
                {Array.from({ length: 100 }).map((_, i) => (
                  <div
                    key={i}
                    className="w-1 mx-px bg-gray-600"
                    style={{
                      height: `${Math.sin(i * 0.2) * 50 + 50}%`,
                      opacity: isThisTrackPlaying && (i / 100) < (currentTime / duration) ? 1 : 0.5
                    }}
                  />
                ))}
              </div>

              <div
                className="progress-bar-draggable absolute inset-x-0 bottom-8 h-2 cursor-pointer"
                onMouseDown={handleMouseDown}
              >
                <div className="h-1 bg-gray-600 rounded-full mx-2 relative">
                  <div
                    className="absolute h-full bg-blue-600 rounded-full transition-all"
                    style={{
                      width: duration > 0
                        ? `${isDragging ? dragProgress : (currentTime / duration) * 100}%`
                        : '0%'
                    }}
                  />
                  {isThisTrackPlaying && duration > 0 && (
                    <div
                      className="absolute w-3 h-3 bg-blue-600 rounded-full top-1/2 transform -translate-y-1/2 -translate-x-1/2 cursor-grab active:cursor-grabbing shadow-lg"
                      style={{
                        left: `${isDragging ? dragProgress : (currentTime / duration) * 100}%`
                      }}
                    />
                  )}
                </div>
              </div>

              <div className="absolute bottom-2 left-2 right-2 flex justify-between text-xs text-gray-400">
                <span>
                  {isThisTrackPlaying ? formatTime(isDragging ? (dragProgress / 100) * duration : currentTime) : '0:00'} / {duration > 0 ? formatTime(duration) : '0:00'}
                </span>
                <div className="flex space-x-4">
                  <span className="flex items-center">
                    <Play size={12} className="mr-1" /> {track.plays}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={isExpanded} onOpenChange={setIsExpanded}>
        <DialogContent className="sm:max-w-md p-0 bg-black overflow-hidden">
          <DialogTitle className="sr-only">
            Now Playing: {track.title} by {track.artist}
          </DialogTitle>
          <div className="absolute top-4 right-4 z-10">
            <button
              onClick={handleClose}
              className="w-10 h-10 rounded-full bg-gray-800 hover:bg-gray-700 flex items-center justify-center text-white transition-colors"
            >
              <X size={20} />
            </button>
          </div>
          <div className="flex flex-col items-center">
            <div className="w-full aspect-square">
              <img 
                src={track.artwork}
                alt={track.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="w-full bg-gray-800 text-white p-8 flex flex-col items-center">
              <div className="flex items-center space-x-6 mb-4">
                <button
                  onClick={handleRewind}
                  className="w-12 h-12 rounded-full bg-gray-700 hover:bg-gray-600 flex items-center justify-center text-white transition-colors"
                >
                  <SkipBack size={24} />
                </button>
                <button
                  type="button"
                  onClick={handlePlayPause}
                  className="w-16 h-16 rounded-full bg-blue-600 hover:bg-blue-700 flex items-center justify-center text-white transition-colors cursor-pointer"
                >
                  {isThisTrackPlaying ? <Pause size={32} className="pointer-events-none" /> : <Play size={32} className="ml-1 pointer-events-none" />}
                </button>
                <button
                  onClick={handleFastForward}
                  className="w-12 h-12 rounded-full bg-gray-700 hover:bg-gray-600 flex items-center justify-center text-white transition-colors"
                >
                  <SkipForward size={24} />
                </button>
              </div>
              <h3 className="text-2xl font-bold text-center mb-1">{track.title}</h3>
              <p className="text-gray-400 text-center">{track.artist}</p>
              
              <div className="w-full mt-8">
                <div 
                  className="progress-bar-draggable relative h-1 bg-gray-700 rounded-full overflow-hidden cursor-pointer"
                  onClick={handleSeek}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                >
                  <div 
                    className="absolute h-full bg-blue-600 transition-all duration-300"
                    style={{ 
                      width: duration > 0 
                        ? `${isDragging ? dragProgress : (currentTime / duration) * 100}%` 
                        : '0%' 
                    }}
                  />
                  <div 
                    className="absolute w-3 h-3 bg-blue-600 rounded-full top-1/2 transform -translate-y-1/2 -translate-x-1/2 cursor-grab active:cursor-grabbing"
                    style={{ 
                      left: duration > 0 
                        ? `${isDragging ? dragProgress : (currentTime / duration) * 100}%` 
                        : '0%' 
                    }}
                  />
                </div>
                <div className="flex justify-between mt-2 text-sm text-gray-400">
                  <span>{formatTime(isDragging ? (dragProgress / 100) * duration : currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};