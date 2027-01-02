import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchBatches, createBatch, enrollStudent, bulkEnrollStudents, deleteBatch, updateBatch, getBatch, fetchTrainerBatches, removeStudent } from "../api/batchApi";
import { fetchBatchDetails, toggleSectionCompletion, updateTopicProgress, addTopicVideo } from "../api/trainerApi";
import { getErrorMessage } from "../utils/apiError";

import { showError, showSuccess } from "../utils/toast";

/** Keep admin lists + trainer/student upcoming-class popups in sync after batch writes */
const invalidateBatchScheduleQueries = (queryClient, batchId) => {
    queryClient.invalidateQueries({ queryKey: ["batches"] });
    queryClient.invalidateQueries({ queryKey: ["allUsers"] });
    queryClient.invalidateQueries({ queryKey: ["trainerBatches"] });
    queryClient.invalidateQueries({ queryKey: ["trainerBootstrap"] });
    queryClient.invalidateQueries({ queryKey: ["studentCourses"] });
    queryClient.invalidateQueries({ queryKey: ["studentBatches"] });
    if (batchId) {
        queryClient.invalidateQueries({ queryKey: ["batch", batchId] });
        queryClient.invalidateQueries({ queryKey: ["trainerBatch", batchId] });
    }
};

export const useBatches = () =>
    useQuery({
        queryKey: ["batches"],
        queryFn: fetchBatches,
    });

export const useBatch = (batchId) =>
    useQuery({
        queryKey: ["batch", batchId],
        queryFn: () => getBatch(batchId),
        enabled: !!batchId,
    });

export const useCreateBatch = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: createBatch,
        onSuccess: () => {
            invalidateBatchScheduleQueries(queryClient);
            queryClient.invalidateQueries({ queryKey: ["courses"] });
        },
    });
};

export const useEnrollStudent = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: enrollStudent,
        onSuccess: () => {
            invalidateBatchScheduleQueries(queryClient);
            queryClient.invalidateQueries({ queryKey: ["courses"] });
        },
    });
};

export const useRemoveStudent = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ batchId, studentId }) => removeStudent(batchId, studentId),
        onSuccess: (_data, variables) => {
            invalidateBatchScheduleQueries(queryClient, variables?.batchId);
            queryClient.invalidateQueries({ queryKey: ["courses"] });
        },
    });
};

export const useBulkEnrollStudents = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: bulkEnrollStudents,
        onSuccess: () => {
            invalidateBatchScheduleQueries(queryClient);
            queryClient.invalidateQueries({ queryKey: ["pendingUsers"] });
            queryClient.invalidateQueries({ queryKey: ["courses"] });
        },
    });
};

export const useDeleteBatch = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (batchId) => deleteBatch(batchId), // Import this!
        onSuccess: () => {
            invalidateBatchScheduleQueries(queryClient);
            queryClient.invalidateQueries({ queryKey: ["courses"] });
            showSuccess("Batch has been deleted.");
        },
        onError: (err) => {
            showError(getErrorMessage(err, "Failed to delete batch"));
        }
    });
};

export const useUpdateBatch = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ batchId, batchData }) => updateBatch(batchId, batchData),
        onSuccess: (_data, variables) => {
            invalidateBatchScheduleQueries(queryClient, variables?.batchId);
        },
    });
};

export const useTrainerBatches = () =>
    useQuery({
        queryKey: ["trainerBatches"],
        queryFn: fetchTrainerBatches,
        staleTime: 0,
        refetchOnMount: "always",
        refetchOnWindowFocus: true,
    });

export const useTrainerBatchDetails = (batchId) =>
    useQuery({
        queryKey: ["trainerBatch", batchId],
        queryFn: () => fetchBatchDetails(batchId),
        enabled: !!batchId,
    });

// export const useToggleSectionCompletion = () => {
//     const queryClient = useQueryClient();
//     return useMutation({
//         mutationFn: toggleSectionCompletion,
//         onSuccess: (data, variables) => {
//             // Invalidate the batch details to refresh the section progress
//             if (variables.batchId) {
//                 queryClient.invalidateQueries(["trainerBatch", variables.batchId]);
//             }
//         },
//     });
// };
export const useToggleSectionCompletion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: toggleSectionCompletion,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["trainerBatch", variables.batchId],
      });
      queryClient.invalidateQueries({ queryKey: ["studentCourses"] });
      queryClient.invalidateQueries({ queryKey: ["courseProgress"] });
    },
  });
};

export const useUpdateTopicProgress = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateTopicProgress,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["trainerBatch", variables.batchId],
      });
      queryClient.invalidateQueries({ queryKey: ["studentCourses"] });
      queryClient.invalidateQueries({ queryKey: ["courseProgress"] });
    },
  });
};

export const useAddTopicVideo = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: addTopicVideo,
    onSuccess: (_data, variables) => {
      if (variables?.batchId) {
        queryClient.invalidateQueries({
          queryKey: ["trainerBatch", variables.batchId],
        });
      }
      queryClient.invalidateQueries({ queryKey: ["studentCourses"] });
      queryClient.invalidateQueries({ queryKey: ["courseProgress"] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
  });
};
