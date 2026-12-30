import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "progz-theme";
const ThemeContext = createContext(null);

const readTheme = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};

/** Paints the whole document. The admin portal calls this with its own mode. */
// eslint-disable-next-line react-refresh/only-export-components
export const applyDocumentTheme = (theme) => {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.setAttribute("data-bs-theme", theme);
  root.classList.toggle("dark-mode", theme === "dark");
  root.style.colorScheme = theme;
};

/** Light by default; students and trainers can switch to dark from the top bar. */
export const ThemeProvider = ({ children }) => {
  const [theme, setThemeState] = useState(readTheme);

  useEffect(() => {
    applyDocumentTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next) => {
    const value = next === "dark" ? "dark" : "light";
    setThemeState(value);
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      /* the choice just lasts for this visit */
    }
  }, []);

  const value = useMemo(
    () => ({
      theme,
      dark: theme === "dark",
      setTheme,
      toggleTheme: () => setTheme(theme === "dark" ? "light" : "dark"),
    }),
    [theme, setTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
};
