const COMPILER_BASE_URL =
  import.meta.env.VITE_COMPILER_BASE_URL || "https://uccompiler.urbancode.in";

const buildCompilerUrl = (mode) => {
  const normalizedBase = COMPILER_BASE_URL.replace(/\/$/, "");
  return `${normalizedBase}/#/${mode}`;
};

export function getCompilerSrc(mode) {
  const key = String(mode || "python").toLowerCase();
  return buildCompilerUrl(key);
}

export function getLessonCompilerMode(section = {}) {
  const text = [
    section.language,
    section.type,
    section.lessonType,
    section.category,
    section.sectionName,
    section.title,
    section.moduleName,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/\b(css|styling)\b/.test(text)) return "css";
  if (/\b(javascript|js|scripting)\b/.test(text)) return "js";
  if (/\b(html|markup)\b/.test(text)) return "html";

  return "html";
}
