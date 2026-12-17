import { createContext, Suspense, useContext, useEffect, useState } from "react";
import {
  getActiveBusinessModeOptions,
  getActiveBusinessModes,
  getBusinessModeDisplayLabel,
  getBusinessModeLabel,
  getDefaultBusinessMode,
  hasMultipleBusinessModes,
  isActiveBusinessMode,
  type BusinessMode,
  type BusinessModeOption
} from "@/lib/business-mode";
import { usePathname, useRouter, useSearchParams } from "@/lib/navigation";

type BusinessModeContextValue = {
  mode: BusinessMode;
  setMode: (mode: BusinessMode) => void;
  activeModes: BusinessMode[];
  activeModeOptions: BusinessModeOption[];
  canSwitch: boolean;
  modeLabel: string;
  modeDisplayLabel: string;
  /** While a save is in progress the mode cannot be switched. */
  isBusy: boolean;
  setIsBusy: (busy: boolean) => void;
};

const BusinessModeContext = createContext<BusinessModeContextValue | null>(null);

const STORAGE_KEY = "poultry-business-mode";
const COOKIE_NAME = "business-mode";

export function BusinessModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<BusinessMode>(getDefaultBusinessMode());
  const [isBusy, setIsBusy] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const activeModes = getActiveBusinessModes();
  const activeModeOptions = getActiveBusinessModeOptions();
  const router = useRouter();
  const pathname = usePathname();

  const setCookie = (value: BusinessMode) => {
    document.cookie = `${COOKIE_NAME}=${value}; path=/; max-age=31536000; SameSite=Lax`;
  };

  // Initial mode: ?mode=, then the cookie, then localStorage.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("mode");
    const initial =
      (isActiveBusinessMode(fromUrl) ? fromUrl : null) ||
      (() => {
        const fromCookie = document.cookie
          .split("; ")
          .find(cookie => cookie.startsWith(`${COOKIE_NAME}=`))
          ?.split("=")[1];
        const cookieMode = isActiveBusinessMode(fromCookie) ? fromCookie : null;
        if (cookieMode) {
          return cookieMode;
        }
        const stored = localStorage.getItem(STORAGE_KEY);
        return isActiveBusinessMode(stored) ? stored : null;
      })();
    if (initial) {
      setModeState(initial);
    }
    setIsHydrated(true);
  }, []);

  if (!isHydrated) {
    return null;
  }

  const setMode = (next: BusinessMode) => {
    if (isBusy || !isActiveBusinessMode(next)) {
      return;
    }
    setModeState(next);
    localStorage.setItem(STORAGE_KEY, next);
    setCookie(next);
    const params = new URLSearchParams(new URL(window.location.href).search);
    params.set("mode", next);
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <BusinessModeContext.Provider
      value={{
        mode,
        setMode,
        activeModes,
        activeModeOptions,
        canSwitch: hasMultipleBusinessModes(),
        modeLabel: getBusinessModeLabel(mode),
        modeDisplayLabel: getBusinessModeDisplayLabel(mode),
        isBusy,
        setIsBusy
      }}
    >
      <Suspense fallback={null}>
        <ModeUrlSync mode={mode} setModeState={setModeState} isHydrated={isHydrated} setCookie={setCookie} />
      </Suspense>
      {children}
    </BusinessModeContext.Provider>
  );
}

/** Keeps ?mode= and the selected mode in sync (adds ?mode= when missing, follows it when changed). */
function ModeUrlSync({
  mode,
  setModeState,
  isHydrated,
  setCookie
}: {
  mode: BusinessMode;
  setModeState: (mode: BusinessMode) => void;
  isHydrated: boolean;
  setCookie: (mode: BusinessMode) => void;
}) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    const fromUrl = searchParams.get("mode");
    if (isActiveBusinessMode(fromUrl)) {
      if (fromUrl !== mode) {
        setModeState(fromUrl!);
        localStorage.setItem(STORAGE_KEY, fromUrl!);
        setCookie(fromUrl!);
      }
    } else {
      const params = new URLSearchParams(searchParams.toString());
      params.set("mode", mode);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }
  }, [searchParams, mode, isHydrated, pathname, router, setModeState, setCookie]);

  return null;
}

export function useBusinessMode() {
  const context = useContext(BusinessModeContext);
  if (!context) {
    throw Error("useBusinessMode must be used within BusinessModeProvider");
  }
  return context;
}
