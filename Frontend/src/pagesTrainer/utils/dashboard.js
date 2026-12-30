/** Submissions of one task that still need the trainer's answer. */
export const reviewsLeft = (assignment) => {
  const { submitted = 0, reviewed = 0, needsChanges = 0 } = assignment?.stats || {};
  return Math.max(0, submitted - reviewed - needsChanges);
};

export const countToReview = (assignments) =>
  (Array.isArray(assignments) ? assignments : []).reduce((sum, task) => sum + reviewsLeft(task), 0);
