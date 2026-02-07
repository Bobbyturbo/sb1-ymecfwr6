import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from './pages/LoginPage';
import HomePage from './pages/HomePage';
import { AuthGuard } from './components/AuthGuard';
import { ProfilePage } from './pages/ProfilePage';
import { MusicPage } from './pages/MusicPage';
import { ImagePage } from './pages/ImagePage';
import { VideoPage } from './pages/VideoPage';
import { GroupPage } from './pages/GroupPage';
import { FeedPage } from './pages/FeedPage';
import { SettingsPage } from './pages/SettingsPage';
import { PWAInstallPrompt } from './components/PWAInstallPrompt';
import { GlobalMusicPlayer } from './components/GlobalMusicPlayer';

function App() {
  return (
    <div className="min-h-screen">
      <Router>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/home/*" element={<AuthGuard><HomePage /></AuthGuard>}>
            <Route index element={<Navigate to="feed" replace />} />
            <Route path="feed" element={<FeedPage />} />
            <Route path="group" element={<GroupPage />} />
            <Route path="music" element={<MusicPage />} />
            <Route path="images" element={<ImagePage />} />
            <Route path="videos" element={<VideoPage />} />
          </Route>
          <Route path="/profile/:username" element={<AuthGuard><ProfilePage /></AuthGuard>} />
          <Route path="/settings" element={<AuthGuard><SettingsPage /></AuthGuard>} />
          <Route path="/" element={<Navigate to="/login" replace />} />
        </Routes>
        <GlobalMusicPlayer />
        <PWAInstallPrompt />
      </Router>
    </div>
  );
}

export default App;