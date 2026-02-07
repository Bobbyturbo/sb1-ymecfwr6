import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { LogoUploader } from '@/components/LogoUploader';

export function SettingsPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-4">
          <Link to="/home/feed" className="text-gray-600 hover:text-gray-900">
            <ArrowLeft className="w-6 h-6" />
          </Link>
          <h1 className="text-xl font-semibold">Settings</h1>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <LogoUploader />
      </main>
    </div>
  );
}
