import axiosInstance from "./axiosInstance";

export const createAssignment = async (payload) => {
  const { data } = await axiosInstance.post("/assignments", payload);
  return data;
};

export const fetchTrainerAssignments = async (batchId) => {
  const { data } = await axiosInstance.get("/assignments/trainer", {
    params: batchId ? { batchId } : undefined,
  });
  return data;
};

export const fetchStudentAssignments = async () => {
  const { data } = await axiosInstance.get("/assignments/mine");
  return data;
};

export const fetchAssignmentDetail = async (id) => {
  const { data } = await axiosInstance.get(`/assignments/${id}`);
  return data;
};

export const submitAssignment = async (id, payload) => {
  const { data } = await axiosInstance.post(`/assignments/${id}/submit`, payload);
  return data;
};

export const reviewAssignmentSubmission = async (assignmentId, studentId, payload) => {
  const { data } = await axiosInstance.patch(
    `/assignments/${assignmentId}/review/${studentId}`,
    payload
  );
  return data;
};
