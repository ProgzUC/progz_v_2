const prefix = "progz_trainer_classroom_";

export function classroomStorageKey(batchId) {
  return `${prefix}${batchId}`;
}

export function readClassroomState(batchId) {
  try {
    const raw = sessionStorage.getItem(classroomStorageKey(batchId));
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeClassroomState(batchId, state) {
  try {
    sessionStorage.setItem(classroomStorageKey(batchId), JSON.stringify(state));
  } catch {
    /* ignore quota / private mode */
  }
}

export function clearClassroomState(batchId) {
  try {
    sessionStorage.removeItem(classroomStorageKey(batchId));
  } catch {
    /* ignore */
  }
}
