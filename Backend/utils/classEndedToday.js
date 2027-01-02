import ClassSession from "../models/ClassSession.js";
import { istDayRange } from "./getNextClassDate.js";

/**
 * Batch ids whose class session was ended during the current India calendar day.
 * Used so live-class popups move on to the next scheduled class after "End class".
 */
export async function batchIdsWithClassEndedToday(batchIds, now = new Date()) {
  const ids = (batchIds || []).filter(Boolean);
  if (!ids.length) return new Set();

  const { start, end } = istDayRange(now);
  const rows = await ClassSession.find({
    batch: { $in: ids },
    endTime: { $ne: null, $gte: start, $lt: end },
  })
    .select("batch")
    .lean();

  return new Set(rows.map((row) => String(row.batch)));
}
