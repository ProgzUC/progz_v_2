const DAY_PREFIX = /^Day\s+\d+\s*[:.)\-–]\s*/i;

function topicCode(moduleIndex, sectionIndex) {
  return `${Number(moduleIndex) + 1}.${Number(sectionIndex) + 1}`;
}

function stripLeadingNumber(title, code) {
  const escaped = code.replace(".", "\\.");
  return title
    .replace(new RegExp(`^${escaped}\\s*[:.)\\-–]?\\s*`), "")
    .replace(/^\d+\.\d+\s*[:.)\-–]?\s*/, "")
    .trim();
}

/** Professional lesson label such as "1.1 Internet, Web Architecture & HTML Overview". */
export function formatTopicLabel(title, moduleIndex, sectionIndex) {
  const code = topicCode(moduleIndex, sectionIndex);
  let name = String(title || "").trim().replace(DAY_PREFIX, "").trim();
  name = stripLeadingNumber(name, code);
  return name ? `${code} ${name}` : code;
}

export function hasDayTopicLabel(title) {
  return DAY_PREFIX.test(String(title || "").trim());
}
