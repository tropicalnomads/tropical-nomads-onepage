type PromptChoice = { outcome: 'accepted' | 'dismissed' };
type InstallResult = PromptChoice['outcome'] | 'manual';
type InstallPrompt = Event & {
  prompt(): Promise<PromptChoice | undefined>;
  userChoice?: Promise<PromptChoice>;
};

interface InstallState {
  installed: boolean;
  prompt?: InstallPrompt;
}

export type InstallNavigator = Pick<Navigator, 'userAgent' | 'maxTouchPoints'> & {
  standalone?: boolean;
  install?: () => Promise<object>;
};

declare global {
  interface Window {
    __tnAdminInstall?: InstallState;
  }
}

export const browserDisplayQuery = '(display-mode: browser)';
const iosUserAgent = /iPad|iPhone|iPod/i;
const mobileUserAgent = /Android|Mobile/i;
const ipadDesktopUserAgent = /Macintosh/i;

// The install event can fire before the admin client has hydrated.
export const captureInstallPrompt = `
(() => {
  const state = window.__tnAdminInstall = { installed: false };
  window.addEventListener('beforeinstallprompt', (event) => {
    if (state.installed || typeof event.prompt !== 'function') return;
    const { userAgent, maxTouchPoints, standalone } = window.navigator;
    const mobile = ${iosUserAgent}.test(userAgent) || ${mobileUserAgent}.test(userAgent) ||
      (${ipadDesktopUserAgent}.test(userAgent) && maxTouchPoints > 1);
    if (mobile && !standalone && window.location.pathname === '/' &&
        window.matchMedia('${browserDisplayQuery}').matches) {
      event.preventDefault();
    }
    state.prompt = event;
  });
  window.addEventListener('appinstalled', () => {
    state.installed = true;
    delete state.prompt;
  });
})();
`;

export function installPlatform(
  device: InstallNavigator,
  inBrowser: boolean,
  installed: boolean,
): 'ios' | 'mobile' | null {
  if (!inBrowser || installed || device.standalone) return null;
  const { userAgent, maxTouchPoints } = device;
  if (iosUserAgent.test(userAgent) || (ipadDesktopUserAgent.test(userAgent) && maxTouchPoints > 1)) return 'ios';
  return mobileUserAgent.test(userAgent) ? 'mobile' : null;
}

export async function requestInstall(
  device: Pick<InstallNavigator, 'install'>,
  state?: InstallState,
): Promise<InstallResult> {
  try {
    if (state?.prompt) {
      const { prompt } = state;
      // The browser permits only one use of each event. Call it in the click's activation.
      delete state.prompt;
      const choice = (await prompt.prompt()) ?? (await prompt.userChoice);
      return choice?.outcome ?? 'manual';
    }
    if (typeof device.install === 'function') {
      await device.install();
      return 'accepted';
    }
    return 'manual';
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError' ? 'dismissed' : 'manual';
  }
}
