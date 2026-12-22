// A controllable stand-in for the device's light or dark setting. jsdom has no matchMedia.
type Listener = () => void;

let deviceIsDark = false;
const listeners = new Set<Listener>();

/** The device switches mode, and everything listening is told. */
export function setDeviceDark(dark: boolean) {
  deviceIsDark = dark;
  listeners.forEach((listener) => listener());
}

export function resetDeviceColorScheme() {
  deviceIsDark = false;
  listeners.clear();
}

export function fakeMatchMedia(query: string) {
  return {
    media: query,
    get matches() {
      return deviceIsDark;
    },
    addEventListener: (_type: string, listener: Listener) => listeners.add(listener),
    removeEventListener: (_type: string, listener: Listener) => listeners.delete(listener),
  };
}
