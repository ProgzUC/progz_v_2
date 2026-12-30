import { useEffect, useMemo, useRef, useState } from "react";
import {
  formatRangeLabel,
  getMonthRange,
  getWeekContaining,
  monthValueFromRange,
  parseYmd,
  shiftRange,
  toYmd,
} from "./dateRange";
import "./DateRangeFilter.css";

export default function DateRangeFilter({ range, onChange, busy = false }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef(null);

  const rangeLabel = formatRangeLabel(range.startDate, range.endDate);
  const isCurrentWeek = useMemo(() => {
    const cur = getWeekContaining();
    return range.startDate === cur.startDate && range.endDate === cur.endDate;
  }, [range.startDate, range.endDate]);

  const applyStartDate = (value) => {
    if (!value) return;
    let end = range.endDate;
    if (parseYmd(value) && parseYmd(end) && parseYmd(value) > parseYmd(end)) {
      end = value;
    }
    onChange({ startDate: value, endDate: end });
  };

  const applyEndDate = (value) => {
    if (!value) return;
    let start = range.startDate;
    if (parseYmd(value) && parseYmd(start) && parseYmd(value) < parseYmd(start)) {
      start = value;
    }
    onChange({ startDate: start, endDate: value });
  };

  const applyMonth = (yearMonth) => {
    if (!yearMonth) return;
    onChange(getMonthRange(yearMonth));
  };

  const jumpToDate = (value) => {
    if (!value) return;
    onChange(getWeekContaining(value));
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setPickerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!pickerOpen) return undefined;
    const onPointer = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [pickerOpen]);

  return (
    <div
      className={`date-chip${busy ? " is-fetching" : ""}`}
      role="group"
      aria-label="Dates shown"
      ref={pickerRef}
    >
        <button
          type="button"
          className="date-nav"
          onClick={() => onChange(shiftRange(range.startDate, range.endDate, -7))}
          aria-label="Previous period"
          title="Previous 7 days"
        >
          <i className="bi bi-chevron-left"></i>
        </button>

        <button
          type="button"
          className="date-chip-toggle"
          onClick={() => setPickerOpen((o) => !o)}
          aria-expanded={pickerOpen}
          aria-haspopup="dialog"
          title="Edit date range"
        >
          <i className="bi bi-calendar3"></i>
          <span>{rangeLabel}</span>
          <i className={`bi bi-chevron-${pickerOpen ? "up" : "down"} date-caret`}></i>
        </button>

        <button
          type="button"
          className="date-nav"
          onClick={() => onChange(shiftRange(range.startDate, range.endDate, 7))}
          aria-label="Next period"
          title="Next 7 days"
        >
          <i className="bi bi-chevron-right"></i>
        </button>

        {!isCurrentWeek && (
          <button
            type="button"
            className="date-today"
            onClick={() => {
              onChange(getWeekContaining());
              setPickerOpen(false);
            }}
            title="Back to this week"
          >
            Today
          </button>
        )}

        {pickerOpen && (
          <div className="date-picker-panel" role="dialog" aria-label="Select date range">
            <div className="date-picker-row">
              <label>
                <span>From</span>
                <input
                  type="date"
                  value={range.startDate}
                  max={range.endDate}
                  onChange={(e) => applyStartDate(e.target.value)}
                />
              </label>
              <label>
                <span>To</span>
                <input
                  type="date"
                  value={range.endDate}
                  min={range.startDate}
                  onChange={(e) => applyEndDate(e.target.value)}
                />
              </label>
            </div>

            <div className="date-picker-row">
              <label className="date-picker-month">
                <span>Month</span>
                <input
                  type="month"
                  value={monthValueFromRange(range.startDate)}
                  onChange={(e) => applyMonth(e.target.value)}
                />
              </label>
              <label>
                <span>Jump to date</span>
                <input
                  type="date"
                  value={range.startDate}
                  onChange={(e) => jumpToDate(e.target.value)}
                />
              </label>
            </div>

            <div className="date-picker-actions">
        <button
                type="button"
                className="date-preset"
                onClick={() => onChange(getWeekContaining())}
              >
                This week
              </button>
        <button
                type="button"
                className="date-preset"
                onClick={() => onChange(getMonthRange(monthValueFromRange(toYmd(new Date()))))}
              >
                This month
              </button>
        <button
                type="button"
                className="date-preset date-preset-done"
                onClick={() => setPickerOpen(false)}
              >
                Done
              </button>
            </div>
          </div>
        )}
    </div>
  );
}
