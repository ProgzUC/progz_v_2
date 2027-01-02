import React from "react";

const DAY_SHORT = {
  Monday: "Mon",
  Tuesday: "Tue",
  Wednesday: "Wed",
  Thursday: "Thu",
  Friday: "Fri",
  Saturday: "Sat",
  Sunday: "Sun",
};

const BatchScheduleFields = ({
  batchData,
  weekDays,
  onChange,
  onDayToggle,
  onToggleAllDays,
}) => {
  const allDaysSelected = weekDays.every((day) => batchData.daysOfWeek.includes(day));

  return (
    <section className="batch-form-section">
      <div className="batch-form-section-head">
        <h4>Schedule</h4>
        <p>Set the batch dates and class time once. Trainers use this same schedule.</p>
      </div>

      <div className="batch-schedule-card">
        <div className="batch-schedule-block">
          <span className="batch-schedule-kicker">Starts</span>
          <div className="batch-datetime-pair">
            <label className="modal-field">
              <span className="modal-label">Date</span>
              <input
                type="date"
                name="startDate"
                className="modal-input"
                value={batchData.startDate}
                onChange={onChange}
              />
            </label>
            <label className="modal-field">
              <span className="modal-label">Time</span>
              <input
                type="time"
                name="startTime"
                className="modal-input"
                value={batchData.classTiming.startTime}
                onChange={onChange}
              />
            </label>
          </div>
        </div>

        <div className="batch-schedule-block">
          <span className="batch-schedule-kicker">Ends</span>
          <div className="batch-datetime-pair">
            <label className="modal-field">
              <span className="modal-label">Date</span>
              <input
                type="date"
                name="endDate"
                className="modal-input"
                value={batchData.endDate}
                onChange={onChange}
              />
            </label>
            <label className="modal-field">
              <span className="modal-label">Time</span>
              <input
                type="time"
                name="endTime"
                className="modal-input"
                value={batchData.classTiming.endTime}
                onChange={onChange}
              />
            </label>
          </div>
        </div>
      </div>

      <div className="modal-field batch-days-field">
        <span className="modal-label">Class days</span>
        <div className="batch-day-chips" role="group" aria-label="Class days">
          <button
            type="button"
            className={`batch-day-chip${allDaysSelected ? " is-on" : ""}`}
            onClick={onToggleAllDays}
            aria-pressed={allDaysSelected}
          >
            All
          </button>
          {weekDays.map((day) => {
            const selected = batchData.daysOfWeek.includes(day);
            return (
              <button
                key={day}
                type="button"
                className={`batch-day-chip${selected ? " is-on" : ""}`}
                onClick={() => onDayToggle(day)}
                aria-pressed={selected}
              >
                {DAY_SHORT[day] || day}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default BatchScheduleFields;
