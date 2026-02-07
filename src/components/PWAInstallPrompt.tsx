import { useState, useEffect } from 'react';
import { Download, X, Share } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Navigator {
    standalone?: boolean;
  }
}

const isIOS = () => {
  const ua = window.navigator.userAgent;
  const isIOSDevice = /iPad|iPhone|iPod/.test(ua);
  // Check if it's iOS Safari (not Chrome, Firefox, Opera, or other browsers on iOS)
  const isIOSSafari = isIOSDevice && !ua.match(/CriOS|FxiOS|OPiOS|mercury/i);
  // Also check for standalone mode - iOS reports this differently
  const isStandalone = ('standalone' in window.navigator && window.navigator.standalone === true) ||
    window.matchMedia('(display-mode: standalone)').matches;

  console.log('[PWA] iOS Detection:', {
    userAgent: ua,
    isIOSDevice,
    isIOSSafari,
    isStandalone,
    standalone: window.navigator.standalone,
    displayMode: window.matchMedia('(display-mode: standalone)').matches
  });

  return isIOSSafari && !isStandalone;
};

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOSDevice, setIsIOSDevice] = useState(false);
  const [showTestButton, setShowTestButton] = useState(false);
  const [beforeInstallPromptFired, setBeforeInstallPromptFired] = useState(false);

  useEffect(() => {
    console.log('[PWA] Starting install prompt check...');
    let promptFired = false;

    // Check if app is already installed (via standalone mode)
    const isStandalone = ('standalone' in window.navigator && window.navigator.standalone === true) ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches;

    console.log('[PWA] Standalone check:', {
      standalone: isStandalone,
      displayMode: window.matchMedia('(display-mode: standalone)').matches,
      fullscreen: window.matchMedia('(display-mode: fullscreen)').matches,
      minimalUi: window.matchMedia('(display-mode: minimal-ui)').matches
    });

    if (isStandalone) {
      console.log('[PWA] App running in installed mode, hiding prompt');
      localStorage.setItem('pwa-app-installed', 'true');
      setIsInstalled(true);
      return;
    }

    // Check if user has already installed the app (via localStorage flag)
    const hasInstalledApp = localStorage.getItem('pwa-app-installed') === 'true';

    if (hasInstalledApp) {
      console.log('[PWA] App already installed (localStorage flag), hiding prompt');
      setIsInstalled(true);
      return;
    }

    // Check if running on Android and already installed using getInstalledRelatedApps
    const checkAndroidInstall = async () => {
      if ('getInstalledRelatedApps' in navigator) {
        try {
          const relatedApps = await (navigator as any).getInstalledRelatedApps();
          if (relatedApps && relatedApps.length > 0) {
            console.log('[PWA] App already installed (getInstalledRelatedApps)');
            localStorage.setItem('pwa-app-installed', 'true');
            setIsInstalled(true);
            return true;
          }
        } catch (err) {
          console.log('[PWA] getInstalledRelatedApps check failed:', err);
        }
      }
      return false;
    };

    checkAndroidInstall().then((isAndroidInstalled) => {
      if (isAndroidInstalled) return;
    });

    // Setup event handlers for non-iOS browsers
    const handler = (e: Event) => {
      e.preventDefault();
      console.log('[PWA] beforeinstallprompt event fired');
      promptFired = true;
      setBeforeInstallPromptFired(true);
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowPrompt(true);
    };

    const installedHandler = () => {
      console.log('[PWA] App installed event fired');
      localStorage.setItem('pwa-app-installed', 'true');
      setIsInstalled(true);
      setShowPrompt(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', installedHandler);

    // Delay check slightly to ensure page is loaded, then check for iOS
    const timer = setTimeout(() => {
      const iosDevice = isIOS();
      console.log('[PWA] Is iOS device:', iosDevice);
      setIsIOSDevice(iosDevice);

      if (iosDevice) {
        const dismissed = localStorage.getItem('pwa-install-dismissed');
        console.log('[PWA] Dismissed timestamp:', dismissed);

        if (dismissed) {
          const dismissedTime = parseInt(dismissed);
          const daysSinceDismissed = (Date.now() - dismissedTime) / (1000 * 60 * 60 * 24);
          console.log('[PWA] Days since dismissed:', daysSinceDismissed);

          if (daysSinceDismissed < 7) {
            console.log('[PWA] Prompt was dismissed recently, not showing');
            setShowTestButton(true); // Show test button if dismissed
            return;
          }
        }

        console.log('[PWA] Showing iOS install prompt');
        setShowPrompt(true);
      }
    }, 500);

    // For Android: If beforeinstallprompt hasn't fired after 3 seconds,
    // the app is likely already installed
    const androidCheckTimer = setTimeout(() => {
      const ua = window.navigator.userAgent;
      const isAndroid = /Android/i.test(ua);

      if (isAndroid && !promptFired && !isIOS()) {
        console.log('[PWA] Android device, beforeinstallprompt did not fire, app likely installed');
        localStorage.setItem('pwa-app-installed', 'true');
        setIsInstalled(true);
      }
    }, 3000);

    return () => {
      clearTimeout(timer);
      clearTimeout(androidCheckTimer);
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', installedHandler);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();

    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === 'accepted') {
      localStorage.setItem('pwa-app-installed', 'true');
      setShowPrompt(false);
      setIsInstalled(true);
    }

    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    setShowTestButton(true);
    localStorage.setItem('pwa-install-dismissed', Date.now().toString());
  };

  const handleTestButton = () => {
    localStorage.removeItem('pwa-install-dismissed');
    setShowTestButton(false);
    setShowPrompt(true);
  };

  useEffect(() => {
    if (!isIOSDevice) {
      const dismissed = localStorage.getItem('pwa-install-dismissed');
      if (dismissed) {
        const dismissedTime = parseInt(dismissed);
        const daysSinceDismissed = (Date.now() - dismissedTime) / (1000 * 60 * 60 * 24);
        if (daysSinceDismissed < 7) {
          setShowPrompt(false);
        }
      }
    }
  }, [isIOSDevice]);

  // Show test button for debugging (only on iOS)
  if (showTestButton && !showPrompt && !isInstalled && isIOSDevice) {
    return (
      <div className="fixed bottom-4 right-4 z-50">
        <button
          onClick={handleTestButton}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          Show Install Instructions
        </button>
      </div>
    );
  }

  if (isInstalled || !showPrompt) {
    return null;
  }

  if (!isIOSDevice && !deferredPrompt) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 p-4 z-50 animate-slide-up">
      <button
        onClick={handleDismiss}
        className="absolute top-2 right-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
        aria-label="Dismiss"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 w-12 h-12 bg-black dark:bg-white rounded-lg flex items-center justify-center">
          {isIOSDevice ? (
            <Share className="w-6 h-6 text-white dark:text-black" />
          ) : (
            <Download className="w-6 h-6 text-white dark:text-black" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-1">
            Install App
          </h3>

          {isIOSDevice ? (
            <>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                Tap the <Share className="inline w-4 h-4 mx-1" /> Share button below, then select "Add to Home Screen"
              </p>
              <div className="bg-gray-100 dark:bg-gray-700 rounded-lg p-3 space-y-2">
                <div className="flex items-start gap-2 text-xs text-gray-700 dark:text-gray-300">
                  <span className="font-semibold min-w-[20px]">1.</span>
                  <span>Tap the <Share className="inline w-3 h-3" /> Share button in your browser</span>
                </div>
                <div className="flex items-start gap-2 text-xs text-gray-700 dark:text-gray-300">
                  <span className="font-semibold min-w-[20px]">2.</span>
                  <span>Scroll and tap "Add to Home Screen"</span>
                </div>
                <div className="flex items-start gap-2 text-xs text-gray-700 dark:text-gray-300">
                  <span className="font-semibold min-w-[20px]">3.</span>
                  <span>Tap "Add" to install</span>
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                Install this app on your device for quick access and offline use.
              </p>
              <button
                onClick={handleInstallClick}
                className="w-full bg-black dark:bg-white text-white dark:text-black font-medium py-2 px-4 rounded-lg hover:bg-gray-800 dark:hover:bg-gray-100 transition-colors"
              >
                Install Now
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
