import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e as BeforeInstallPromptEvent;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    listeners.forEach((fn) => fn());
  });
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((window.navigator as unknown as { standalone?: boolean }).standalone)
  );
}

export function InstallAppButton({
  size = 'sm',
  variant = 'outline',
  label = 'Download Web App',
}: {
  size?: 'sm' | 'md';
  variant?: 'outline' | 'primary' | 'ghost';
  label?: string;
}) {
  const [canPrompt, setCanPrompt] = useState(Boolean(deferredInstallPrompt));
  const [standalone, setStandalone] = useState(isStandaloneMode);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const sync = () => {
      setCanPrompt(Boolean(deferredInstallPrompt));
      setStandalone(isStandaloneMode());
    };
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  if (standalone) return null;

  const isIos =
    typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent);

  const handleClick = async () => {
    if (canPrompt && deferredInstallPrompt) {
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice.catch(() => null);
      if (choice?.outcome === 'accepted') {
        deferredInstallPrompt = null;
        setCanPrompt(false);
      }
      return;
    }
    setHelpOpen(true);
  };

  return (
    <>
      <Button type="button" size={size} variant={variant} onClick={() => void handleClick()}>
        <Download className="h-3.5 w-3.5" />
        {label}
      </Button>
      <Modal
        open={helpOpen}
        onOpenChange={setHelpOpen}
        title="Install CASENO Web App"
        description="Run Ocean Hunter fullscreen from your home screen."
      >
        <div className="space-y-3 text-xs text-[var(--text-secondary)]">
          {isIos ? (
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>Tap the <strong>Share</strong> button in Safari.</li>
              <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
              <li>Open <strong>CASENO</strong> from your home screen for fullscreen play.</li>
            </ol>
          ) : (
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>Open your browser menu (<strong>⋮</strong> in Chrome on Android).</li>
              <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
              <li>Launch <strong>CASENO</strong> from your home screen for fullscreen play.</li>
            </ol>
          )}
          <div className="flex justify-end pt-1">
            <Button type="button" size="sm" onClick={() => setHelpOpen(false)}>
              Got it
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
