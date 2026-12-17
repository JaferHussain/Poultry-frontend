import { createContext, useContext, useEffect, useState } from "react";

export type CompanySettings = {
  companyName: string;
  companyAddress: string | null;
  companyPhone: string | null;
  companyEmail: string | null;
  [key: string]: unknown;
};

const DEFAULT_SETTINGS: CompanySettings = {
  companyName: "Poultry ERP",
  companyAddress: null,
  companyPhone: null,
  companyEmail: null
};

type SettingsContextValue = {
  settings: CompanySettings;
  isLoading: boolean;
  refreshSettings: () => Promise<void>;
};

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  isLoading: true,
  refreshSettings: async () => {}
});

export function SettingsProvider({
  children,
  initialSettings
}: {
  children: React.ReactNode;
  initialSettings?: CompanySettings;
}) {
  const [settings, setSettings] = useState<CompanySettings>(initialSettings || DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(!initialSettings);

  const refreshSettings = async () => {
    try {
      const response = await fetch("/api/settings/public");
      const data = await response.json();
      setSettings(data);
    } catch (error) {
      console.error("Failed to refresh settings:", error);
    }
  };

  useEffect(() => {
    if (!initialSettings) {
      setIsLoading(true);
      refreshSettings().finally(() => setIsLoading(false));
    }
  }, [initialSettings]);

  return <SettingsContext.Provider value={{ settings, isLoading, refreshSettings }}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw Error("useSettings must be used within SettingsProvider");
  }
  return context;
}
