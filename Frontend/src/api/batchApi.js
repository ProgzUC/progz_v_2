import axiosInstance from "./axiosInstance";

export const fetchBatches = async () => {
    try {
        const response = await axiosInstance.get("/batches");
        return response.data;
    } catch (error) {
        if (error.status === 404 || error.response?.status === 404) {
            console.warn("Batches endpoint returned 404, returning empty list.");
            return [];
        }
        throw error;
    }
};

export const createBatch = async (batchData) => {
    // Single call to create batch including trainers
    const response = await axiosInstance.post("/batches", batchData);
    return response.data;
};

export const getBatch = async (batchId) => {
    const response = await axiosInstance.get(`/batches/${batchId}`);
    return response.data;
};

export const enrollStudent = async (data) => {
    // data expected: { batchId, studentId, instructorId? }
    // endpoint: /api/batches/:id/enroll
    const { batchId, studentId, instructorId } = data;

    if (!batchId) {
        throw new Error("Batch ID is missing for enrollment.");
    }

    const payload = { studentId };
    if (instructorId) payload.instructorId = instructorId;

    const response = await axiosInstance.post(`/batches/${batchId}/enroll`, payload);
    return response.data;
};

export const bulkEnrollStudents = async (data) => {
    const { batchId, studentIds = [], pendingStudentIds = [], emails = [] } = data;

    if (!batchId) {
        throw new Error("Batch ID is missing for bulk enrollment.");
    }

    const response = await axiosInstance.post(`/batches/${batchId}/bulk-enroll`, {
        studentIds,
        pendingStudentIds,
        emails
    });
    return response.data;
};

export const removeStudent = async (batchId, studentId) => {
    const response = await axiosInstance.post(`/batches/${batchId}/remove-student`, { studentId });
    return response.data;
};

export const deleteBatch = async (batchId) => {
    const response = await axiosInstance.delete(`/batches/${batchId}`);
    return response.data;
};

export const updateBatch = async (batchId, batchData) => {
    const response = await axiosInstance.put(`/batches/${batchId}`, batchData);
    return response.data;
};

export const fetchTrainerBatches = async () => {
    try {
        // Same trainer-summary payload the popup needs (batches + upcoming/next class)
        const response = await axiosInstance.get("/trainer/trainer-summary");
        return {
            activeBatches: response.data.activeBatches || [],
            completedBatches: response.data.completedBatches || [],
            upcomingClasses: response.data.upcomingClasses || [],
            nextClass: response.data.nextClass || null,
        };
    } catch (error) {
        if (error.status === 404 || error.response?.status === 404) {
            console.warn("Trainer summary endpoint returned 404, returning empty list.");
            return {
                activeBatches: [],
                completedBatches: [],
                upcomingClasses: [],
                nextClass: null,
            };
        }
        throw error;
    }
};
