const BLOCK_TAGS = new Set(["P", "DIV", "LI", "H1", "H2", "H3", "H4", "H5", "H6", "PRE", "BLOCKQUOTE"]);

function normalizeLine(value) {
  return String(value || "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+$/g, "")
    .replace(/^[ \t]+/g, (spaces) => (spaces.length >= 2 ? spaces : ""));
}

function extractLines(html) {
  if (typeof DOMParser === "undefined") {
    return String(html || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6]|pre)>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .split("\n")
      .map(normalizeLine);
  }

  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const root = doc.body.firstElementChild;
  const lines = [];

  const walk = (node) => {
    if (!node) return;
    if (node.nodeType === Node.TEXT_NODE) {
      const text = normalizeLine(node.textContent);
      if (text.trim()) lines.push(text);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const tag = node.tagName;
    if (tag === "BR") {
      lines.push("");
      return;
    }

    const children = [...node.childNodes];
    const hasBlockChild = [...node.children].some((child) => BLOCK_TAGS.has(child.tagName) || child.tagName === "UL" || child.tagName === "OL");

    if (BLOCK_TAGS.has(tag) && !hasBlockChild) {
      const text = normalizeLine(node.innerText || node.textContent || "");
      lines.push(text);
      return;
    }

    children.forEach(walk);
  };

  [...(root?.childNodes || [])].forEach(walk);
  return lines;
}

function isCodeLine(line) {
  const text = String(line || "").trim();
  if (!text) return false;
  if (/^<\/?[a-zA-Z!/?]/.test(text)) {
    if (text.endsWith(">") || /^<!DOCTYPE/i.test(text) && !/\s[a-z]{3,}/i.test(text.replace(/<!DOCTYPE[^>]*>/i, ""))) {
      return true;
    }
    const leftover = text
      .replace(/<!DOCTYPE[^>]*>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return leftover.split(" ").filter(Boolean).length <= 2;
  }
  if (/^[{}[\];]/.test(text) && text.length <= 90) return true;
  if (/^[.#]?[A-Za-z][\w-]*\s*\{$/.test(text)) return true;
  if (/^[A-Za-z-]+\s*:\s*[^;]+;?$/.test(text) && text.length <= 90) return true;
  if (/^(const|let|var|function|import|export|return|if|else|for|while|class|public|private)\b/.test(text)) return true;
  return false;
}

function isListLine(line) {
  return /^([-*•]|\d+[.)])\s+\S/.test(String(line || "").trim());
}

function isLabelLine(line) {
  const text = String(line || "").trim();
  return /^[A-Za-z][A-Za-z0-9 /&+-]{0,40}:$/.test(text);
}

function isTitleLine(line, index) {
  const text = String(line || "").trim();
  if (index !== 0 || !text) return false;
  if (text.length > 72) return false;
  if (/[.!?]$/.test(text)) return false;
  if (isCodeLine(text) || isLabelLine(text)) return false;
  return true;
}

export function notesNeedStructuredLayout(html) {
  if (!html) return false;
  return !/<(ul|ol|h[1-6]|pre|table|blockquote)\b/i.test(html);
}

export function formatLessonNotes(html) {
  const lines = extractLines(html);
  const blocks = [];
  let index = 0;

  while (index < lines.length) {
    const raw = lines[index];
    const text = String(raw || "").trim();

    if (!text) {
      index += 1;
      continue;
    }

    if (isCodeLine(raw) || isCodeLine(text)) {
      const codeLines = [];
      while (index < lines.length) {
        const current = lines[index];
        const currentText = String(current || "").trim();
        if (!currentText) {
          const next = String(lines[index + 1] || "").trim();
          if (isCodeLine(next) || isCodeLine(lines[index + 1])) {
            codeLines.push("");
            index += 1;
            continue;
          }
          break;
        }
        if (!(isCodeLine(current) || isCodeLine(currentText))) break;
        codeLines.push(String(current || "").replace(/\u00a0/g, " "));
        index += 1;
      }
      while (codeLines.length && !codeLines[codeLines.length - 1].trim()) codeLines.pop();
      if (codeLines.length) blocks.push({ type: "code", text: codeLines.join("\n") });
      continue;
    }

    if (blocks.length === 0 && isTitleLine(text, 0)) {
      blocks.push({ type: "title", text });
      index += 1;
      continue;
    }

    if (isLabelLine(text)) {
      blocks.push({ type: "label", text: text.replace(/:$/, "") });
      index += 1;
      continue;
    }

    if (isListLine(text)) {
      const items = [];
      while (index < lines.length && isListLine(lines[index])) {
        items.push(String(lines[index]).trim().replace(/^([-*•]|\d+[.)])\s+/, ""));
        index += 1;
      }
      blocks.push({ type: "list", items });
      continue;
    }

    blocks.push({ type: "paragraph", text });
    index += 1;
  }

  return blocks;
}
