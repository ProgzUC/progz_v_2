import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createAssignment,
  fetchAssignmentDetail,
  fetchStudentAssignments,
  fetchTrainerAssignments,
  reviewAssignmentSubmission,
  submitAssignment,
} from "../api/assignmentApi";

export const useTrainerAssignments = (batchId) =>
  useQuery({
    queryKey: ["assignments", "trainer", batchId || "all"],
    queryFn: () => fetchTrainerAssignments(batchId),
  });

export const useStudentAssignments = () =>
  useQuery({
    queryKey: ["assignments", "mine"],
    queryFn: fetchStudentAssignments,
  });

export const useAssignmentDetail = (id) =>
  useQuery({
    queryKey: ["assignments", "detail", id],
    queryFn: () => fetchAssignmentDetail(id),
    enabled: Boolean(id),
  });

export const useCreateAssignment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createAssignment,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["assignments"] });
    },
  });
};

export const useSubmitAssignment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => submitAssignment(id, payload),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["assignments"] });
      qc.invalidateQueries({ queryKey: ["assignments", "detail", vars.id] });
    },
  });
};

export const useReviewSubmission = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ assignmentId, studentId, payload }) =>
      reviewAssignmentSubmission(assignmentId, studentId, payload),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["assignments"] });
      qc.invalidateQueries({ queryKey: ["assignments", "detail", vars.assignmentId] });
    },
  });
};
