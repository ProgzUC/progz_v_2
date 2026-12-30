import "./ModuleNavigator.css";

function moduleTitleOf(mod, index, itemPrefix) {
  const raw = String(mod?.title || mod?.moduleName || mod?.moduleTitle || "").trim();
  return raw || `${itemPrefix} ${index + 1}`;
}

export default function ModuleNavigator({
  modules,
  activeIndex,
  onSelect,
  itemPrefix = "Module",
}) {
  if (!modules?.length) return null;

  return (
    <div className="module-navigator">
      <span className="module-navigator-label">Modules</span>
      <div className="module-navigator-list" role="tablist" aria-label="Modules">
        {modules.map((mod, index) => {
          const label = moduleTitleOf(mod, index, itemPrefix);
          const selected = Number(activeIndex) === index;

          return (
            <button
              key={mod.key ?? mod.id ?? index}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`module-nav-chip ${selected ? "active" : ""}`}
              onClick={() => onSelect(index)}
              title={label}
            >
              <span className="module-nav-num">{String(index + 1).padStart(2, "0")}</span>
              <span className="module-nav-text">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
