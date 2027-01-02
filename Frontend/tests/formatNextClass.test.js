import test from "node:test";
import assert from "node:assert/strict";
import {
  formatNextClass,
  resolveClassInstant,
} from "../src/pagesStudent/utils/formatNextClass.js";

test("next class labels are empty when the date is missing or invalid", () => {
  assert.equal(formatNextClass(""), "");
  assert.equal(formatNextClass("not-a-date"), "");
});

test("next class labels include the weekday and time", () => {
  const label = formatNextClass("2026-09-28T04:30:00.000Z");
  assert.match(label, /Sep/);
  assert.match(label, /\d/);
});

test("ended class today resolves to the next scheduled session", () => {
  const now = new Date();
  const weekday = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
  }).format(now);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    hourCycle: "h23",
  }).formatToParts(now);
  const map = Object.fromEntries(parts.filter((p) => p.type !== "literal").map((p) => [p.type, p.value]));
  const hour = Number(map.hour === "24" ? "0" : map.hour);
  const minute = Number(map.minute);
  const startMinuteTotal = hour * 60 + minute - 10;
  const endMinuteTotal = hour * 60 + minute + 50;
  const wrap = (value) => ((value % 1440) + 1440) % 1440;
  const startWrapped = wrap(startMinuteTotal);
  const endWrapped = wrap(endMinuteTotal);
  const timing = {
    startTime: `${String(Math.floor(startWrapped / 60)).padStart(2, "0")}:${String(startWrapped % 60).padStart(2, "0")}`,
    endTime: `${String(Math.floor(endWrapped / 60)).padStart(2, "0")}:${String(endWrapped % 60).padStart(2, "0")}`,
  };

  const live = resolveClassInstant(null, timing, [weekday]);
  const ended = resolveClassInstant(null, timing, [weekday], undefined, { classEndedToday: true });
  assert.ok(live instanceof Date);
  assert.ok(ended instanceof Date);
  assert.ok(ended.getTime() > live.getTime());
});
