import React, { useState, useEffect, useRef } from "react";
import "./CourseBuilder.css";
import { BiX, BiTrash, BiChevronDown, BiGridVertical, BiPlus, BiVideo } from "react-icons/bi";
import { useCreateCourse, useUpdateCourse, useCourse } from "../../hooks/useCourses";
import { confirmDelete } from "../../utils/confirmDelete";
import { promptInput } from "../../utils/promptInput";
import { showSuccess, showError, showWarning } from "../../utils/toast";
import { getErrorMessage } from "../../utils/apiError";
import Loader from "../../components/common/Loader/Loader";
import SortableList from "../../components/common/Sortable/SortableList";
import SortableItem from "../../components/common/Sortable/SortableItem";
import FileDropZone from "../../components/common/FileDropZone/FileDropZone";
import AppSelect from "../../components/common/AppSelect/AppSelect";
import CoursePreviewModal from "../../components/common/CoursePreviewModal/CoursePreviewModal";
import ModalPortal from "../../components/common/ModalPortal";
import RichTextEditor from "../../components/common/RichTextEditor/RichTextEditor";
import { COURSE_FILE_ACCEPT } from "../../utils/fileDrop";
import {
  createEmptyModule,
  createEmptySection,
} from "../../utils/courseBuilder";
import {
  emptyCourseState,
  hydrateCourseState,
  validateCourseInformation,
} from "./courseState";
import { buildCoursePayload } from "./coursePayload";
import {
  getYouTubeId,
  getGoogleDriveFileId,
  toGoogleDrivePreviewUrl,
  normalizeVideoUrlForStorage,
  isValidVideoUrl,
} from "../../utils/videoUrl";
import CourseTitleModal from "../../components/common/CourseBuilder/CourseTitleModal";
import CourseBuilderShell from "../../components/common/CourseBuilder/CourseBuilderShell";
import CourseInformationPanel from "../../components/common/CourseBuilder/CourseInformationPanel";
import "../../components/common/CourseBuilder/CourseBuilder.css";

const CourseBuilder = ({ onBack, onSave, initialData, isEditMode = false, courseIdToEdit, extraHeader }) => {
  const [loading, setLoading] = useState(false);
  const [builderStarted, setBuilderStarted] = useState(isEditMode);
  const [activeStep, setActiveStep] = useState("information");
  const [showPreview, setShowPreview] = useState(false);
  const [errors, setErrors] = useState({});
  const [lightbox, setLightbox] = useState({ isOpen: false, type: "", src: "" });
  const [hoveredVideo, setHoveredVideo] = useState(null);
  const [activeModuleIndex, setActiveModuleIndex] = useState(0);
  const [activeSectionIndex, setActiveSectionIndex] = useState(-1);
  const [editingField, setEditingField] = useState(null);
  const moduleRefs = useRef({});
  const sectionRefs = useRef({});

  useEffect(() => {
    setActiveSectionIndex(-1);
  }, [activeModuleIndex]);

  const { mutate: createCourseMutation } = useCreateCourse();
  const { mutate: updateCourseMutation } = useUpdateCourse();

  const editCourseId = courseIdToEdit || (isEditMode ? (initialData?._id || initialData?.courseId) : null);
  const { data: fullCourse, isLoading: isFetchingCourse } = useCourse(editCourseId);

  const [course, setCourse] = useState(() => emptyCourseState());

  useEffect(() => {
    if (isEditMode && fullCourse) {
      setCourse(hydrateCourseState(fullCourse));
    }
  }, [fullCourse, isEditMode]);

  const validateForm = () => {
    const { valid, errors: nextErrors } = validateCourseInformation(course);
    setErrors((prev) => ({ ...prev, ...nextErrors }));
    return valid;
  };

  const handleTitleContinue = (title) => {
    setCourse((prev) => ({ ...prev, courseName: title }));
    setBuilderStarted(true);
    setActiveStep("information");
  };

  const handleStepChange = (step) => {
    setActiveStep(step);
  };

  const updateField = (field, value) => {
    setCourse((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
  };

  // ===============
  // MODULE HANDLERS
  // ===============

  const goToModule = (index) => {
    setActiveModuleIndex((prev) => (prev === index ? -1 : index));
    if (index === activeModuleIndex) return;
    requestAnimationFrame(() => {
      const moduleId = course.modules[index]?.id;
      moduleRefs.current[moduleId]?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  };

  const addModule = () => {
    setCourse((prev) => ({
      ...prev,
      modules: [...prev.modules, createEmptyModule({ sections: [] })],
    }));
    setActiveModuleIndex(course.modules.length);
  };

  const removeModule = async (index) => {
    const moduleName = course.modules[index]?.title?.trim() || `Module ${index + 1}`;
    const confirmed = await confirmDelete(
      `Delete ${moduleName}?`,
      "Its lessons and videos go too, once you save the course.",
      "Delete module"
    );
    if (!confirmed) return;

    setCourse((prev) => ({
      ...prev,
      modules: prev.modules.filter((_, i) => i !== index),
    }));
    setActiveModuleIndex((prev) => {
      if (prev === index) return Math.max(0, index - 1);
      if (prev > index) return prev - 1;
      return prev;
    });
    showSuccess("Module deleted");
  };

  const updateModuleTitle = (index, value) => {
    const updated = [...course.modules];
    updated[index].title = value;
    setCourse({ ...course, modules: updated });
    if (errors[`module-${index}`]) {
      setErrors((prev) => ({ ...prev, [`module-${index}`]: null }));
    }
  };

  // =================
  // SECTION HANDLERS
  // =================

  const goToSection = (mIndex, sIndex) => {
    if (mIndex !== activeModuleIndex) {
      setActiveModuleIndex(mIndex);
      setActiveSectionIndex(sIndex);
    } else {
      setActiveSectionIndex((prev) => (prev === sIndex ? -1 : sIndex));
    }
    requestAnimationFrame(() => {
      const sectionId = course.modules[mIndex]?.sections[sIndex]?.id;
      sectionRefs.current[sectionId]?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  };

  const addSection = (mIndex) => {
    const newSection = createEmptySection();
    const nextIndex = course.modules[mIndex]?.sections?.length || 0;
    setCourse((prev) => {
      const modules = prev.modules.map((mod, i) => {
        if (i !== mIndex) return mod;
        return { ...mod, sections: [...(mod.sections || []), newSection] };
      });
      return { ...prev, modules };
    });
    // Append below existing sections; Add button stays last in the list
    setActiveSectionIndex(nextIndex);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        sectionRefs.current[newSection.id]?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      });
    });
  };

  const removeSection = async (mIndex, sIndex) => {
    const sectionName =
      course.modules[mIndex]?.sections[sIndex]?.title?.trim() || `Section ${sIndex + 1}`;
    const confirmed = await confirmDelete(
      `Delete ${sectionName}?`,
      "Its notes and videos go too, once you save the course.",
      "Delete lesson"
    );
    if (!confirmed) return;

    const updated = [...course.modules];
    updated[mIndex].sections.splice(sIndex, 1);
    setCourse({ ...course, modules: updated });
    setActiveSectionIndex((prev) => {
      if (prev === sIndex) return Math.max(0, sIndex - 1);
      if (prev > sIndex) return prev - 1;
      return prev;
    });
    showSuccess("Section deleted");
  };

  const updateSectionField = (mIndex, sIndex, field, value) => {
    const updated = [...course.modules];
    updated[mIndex].sections[sIndex][field] = value;
    setCourse({ ...course, modules: updated });
    if (field === "title" && errors[`section-${mIndex}-${sIndex}`]) {
      setErrors((prev) => ({ ...prev, [`section-${mIndex}-${sIndex}`]: null }));
    }
  };

  const removeSectionFile = (mIndex, sIndex, field, fileIndex) => {
    const updated = [...course.modules];
    const currentFiles = updated[mIndex].sections[sIndex][field] || [];
    updated[mIndex].sections[sIndex][field] = currentFiles.filter((_, i) => i !== fileIndex);
    setCourse({ ...course, modules: updated });
  };

  const addVideo = async (mIndex, sIndex) => {
    const link = await promptInput({
      title: "Add a video",
      placeholder: "Paste a YouTube or Google Drive link",
      confirmText: "Add video",
      validate: (value) =>
        isValidVideoUrl(value)
          ? undefined
          : "Paste a YouTube or Google Drive link",
    });
    if (!link) return;

    const updated = [...course.modules];
    updated[mIndex].sections[sIndex].videos.push(normalizeVideoUrlForStorage(link));
    setCourse({ ...course, modules: updated });
  };

  const removeVideo = (mIndex, sIndex, vIndex) => {
    const updated = [...course.modules];
    updated[mIndex].sections[sIndex].videos = updated[mIndex].sections[sIndex].videos.filter((_, i) => i !== vIndex);
    setCourse({ ...course, modules: updated });
  };

  const addModuleVideo = async (mIndex) => {
    const link = await promptInput({
      title: "Add a module video",
      placeholder: "Paste a YouTube or Google Drive link",
      confirmText: "Add video",
      validate: (value) =>
        isValidVideoUrl(value)
          ? undefined
          : "Paste a YouTube or Google Drive link",
    });
    if (!link) return;

    setCourse((prev) => {
      const updated = [...prev.modules];
      const videos = [...(updated[mIndex].videos || [])];
      videos.push(normalizeVideoUrlForStorage(link));
      updated[mIndex] = { ...updated[mIndex], videos };
      return { ...prev, modules: updated };
    });
  };

  const removeModuleVideo = (mIndex, vIndex) => {
    setCourse((prev) => {
      const updated = [...prev.modules];
      updated[mIndex] = {
        ...updated[mIndex],
        videos: (updated[mIndex].videos || []).filter((_, i) => i !== vIndex),
      };
      return { ...prev, modules: updated };
    });
  };

  const openLightbox = (type, src) => {
    setLightbox({ isOpen: true, type, src });
  };

  // =================
  // PREVIEW + SUBMIT
  // =================

  const handlePreview = () => {
    if (!validateForm()) {
      showWarning("Fill in the fields marked in red");
      return;
    }
    setShowPreview(true);
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      showWarning("Fill in the fields marked in red");
      return;
    }

    setLoading(true);
    try {
      const payload = await buildCoursePayload(course);

      const mutationOptions = {
        onSuccess: (data) => {
          showSuccess(isEditMode ? "Course saved" : "Course created");
          setShowPreview(false);
          if (typeof onSave === "function") onSave(data);
          setLoading(false);
        },
        onError: (err) => {
          showError(getErrorMessage(err, "Couldn't save the course. Try again."));
          setLoading(false);
        },
      };

      if (isEditMode) {
        if (!editCourseId) throw new Error("Missing Course ID for update");
        updateCourseMutation({ id: editCourseId, data: payload }, mutationOptions);
      } else {
        createCourseMutation(payload, mutationOptions);
      }
    } catch (err) {
      showError(getErrorMessage(err, "Couldn't upload the file. Try again."));
      setLoading(false);
    }
  };

  const curriculumSection = (
    <div className="create-course-page course-curriculum-wrap">
        <div className="curriculum-page-header">
          <h3>Course Content</h3>
          <p>Organize your course into modules and add sections</p>
        </div>

        <SortableList
          items={course.modules}
          className="curriculum-module-list"
          onReorder={(reordered) =>
            setCourse((prev) => ({ ...prev, modules: reordered }))
          }
        >
          {course.modules.map((module, mIndex) => (
            <SortableItem key={module.id} id={module.id} className="module-box">
              {({ setNodeRef, style, attributes, listeners, className }) => (
                <div
                  ref={(el) => {
                    setNodeRef(el);
                    moduleRefs.current[module.id] = el;
                  }}
                  style={style}
                  className={`${className} ${mIndex === activeModuleIndex ? "is-active" : ""}`}
                >
                  <div
                    className={`module-header-wrapper ${mIndex === activeModuleIndex ? "is-open" : ""}`}
                    onClick={() => goToModule(mIndex)}
                  >
                    <button
                      type="button"
                      className={`module-chevron ${mIndex === activeModuleIndex ? "rotate" : ""}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        goToModule(mIndex);
                      }}
                      title={mIndex === activeModuleIndex ? "Collapse" : "Expand"}
                    >
                      <BiChevronDown />
                    </button>
                    <span className="module-num-badge">
                      {String(mIndex + 1).padStart(2, "0")}
                    </span>
                    <div className="module-content">
                      <div className="module-title-row">
                        <input
                          value={module.title}
                          onChange={(e) => updateModuleTitle(mIndex, e.target.value)}
                          placeholder="Enter module name"
                          readOnly={editingField !== `module-${mIndex}`}
                          onClick={(e) => e.stopPropagation()}
                          onBlur={() => setEditingField(null)}
                          ref={(el) => { if (editingField === `module-${mIndex}` && el) el.focus(); }}
                        />
                        <span className="chapter-count-badge">
                          {module.sections.length} {module.sections.length === 1 ? "section" : "sections"}
                        </span>
                        {errors[`module-${mIndex}`] && (
                          <span className="error-text">{errors[`module-${mIndex}`]}</span>
                        )}
                      </div>
                    </div>
                    <div className="section-actions" onClick={(e) => e.stopPropagation()}>
                      {mIndex === activeModuleIndex && (
                        <>
                          <i className="bi bi-pencil section-action-icon" onClick={() => setEditingField(`module-${mIndex}`)} title="Edit module" />
                          <button
                            type="button"
                            className="section-action-icon module-video-action"
                            onClick={() => addModuleVideo(mIndex)}
                            title="Add module video"
                            aria-label="Add module video"
                          >
                            <BiVideo />
                            {(module.videos || []).length > 0 ? (
                              <span className="module-video-count">{(module.videos || []).length}</span>
                            ) : null}
                          </button>
                          <BiTrash
                            className="section-action-icon section-action-delete"
                            onClick={() => removeModule(mIndex)}
                            title="Delete module"
                          />
                        </>
                      )}
                      <div
                        className="section-action-icon drag-handle"
                        {...attributes}
                        {...listeners}
                        title="Drag to reorder"
                      >
                        <BiGridVertical />
                      </div>
                    </div>
                  </div>

                  {mIndex === activeModuleIndex && (
                    <>
                  <div className="module-body">
                  <SortableList
                    items={module.sections}
                    className="sections-droppable"
                    onReorder={(reordered) => {
                      setCourse((prev) => {
                        const updated = [...prev.modules];
                        updated[mIndex] = { ...updated[mIndex], sections: reordered };
                        return { ...prev, modules: updated };
                      });
                    }}
                  >
                    {module.sections.map((section, sIndex) => (
                      <SortableItem key={section.id} id={section.id} className="section-block">
                        {({ setNodeRef, style, attributes, listeners, className: sectionClass }) => (
                          <div
                            ref={(el) => {
                              setNodeRef(el);
                              sectionRefs.current[section.id] = el;
                            }}
                            style={style}
                            className={`${sectionClass} ${sIndex === activeSectionIndex ? "is-active" : ""}`}
                          >
                            <div className="section-header-wrapper" onClick={() => goToSection(mIndex, sIndex)}>
                              <button
                                type="button"
                                className={`chapter-chevron ${sIndex === activeSectionIndex ? "rotate" : ""}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  goToSection(mIndex, sIndex);
                                }}
                              >
                                <BiChevronDown />
                              </button>
                              <span className="chapter-label">SECTION {sIndex + 1}</span>
                              <span className="chapter-sep">|</span>
                              <i className="bi bi-file-earmark-text chapter-doc-icon"></i>
                              <div className="section-content">
                                <div className="section-header-row">
                                  <input
                                    value={section.title}
                                    onChange={(e) =>
                                      updateSectionField(mIndex, sIndex, "title", e.target.value)
                                    }
                                    placeholder={`Section ${sIndex + 1} name`}
                                    readOnly={editingField !== `section-${mIndex}-${sIndex}`}
                                    onClick={(e) => e.stopPropagation()}
                                    onBlur={() => setEditingField(null)}
                                    ref={(el) => { if (editingField === `section-${mIndex}-${sIndex}` && el) el.focus(); }}
                                  />
                                  {errors[`section-${mIndex}-${sIndex}`] && (
                                    <span className="error-text">
                                      {errors[`section-${mIndex}-${sIndex}`]}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="section-actions" onClick={(e) => e.stopPropagation()}>
                                {sIndex === activeSectionIndex && (
                                  <>
                                    <i className="bi bi-pencil section-action-icon" onClick={() => setEditingField(`section-${mIndex}-${sIndex}`)} title="Edit section" />
                                    <BiTrash
                                      className="section-action-icon section-action-delete"
                                      onClick={() => removeSection(mIndex, sIndex)}
                                      title="Delete section"
                                    />
                                  </>
                                )}
                                <div
                                  className="section-action-icon drag-handle"
                                  {...attributes}
                                  {...listeners}
                                  title="Drag to reorder"
                                >
                                  <BiGridVertical />
                                </div>
                              </div>
                            </div>

                                      {sIndex === activeSectionIndex && (
                                        <div className="section-details">
                                          {/* Lesson Type */}
                                          <label>Lesson Type</label>
                                          <div style={{ marginBottom: "15px" }}>
                                            <AppSelect
                                              value={section.lessonType || "Theory"}
                                              onChange={(e) => updateSectionField(mIndex, sIndex, "lessonType", e.target.value)}
                                              aria-label="Lesson Type"
                                              options={[
                                                { value: "Theory", label: "Theory" },
                                                { value: "Coding Practice", label: "Coding Practice" },
                                              ]}
                                            />
                                          </div>

                                          {/* Materials Upload */}
                                          <label>Learning Material Files</label>
                                          {/* Saved Files */}
                                          {section.savedMaterialFiles && section.savedMaterialFiles.length > 0 && (
                                            <div className="file-existing-list">
                                              <p style={{ fontSize: '12px', color: "var(--color-text-secondary)" }}>Saved:</p>
                                              {section.savedMaterialFiles.map((f, i) => (
                                                <div key={i} className="file-preview-mini">
                                                  <a href={f.url} target="_blank" rel="noopener noreferrer">{f.originalName || `File ${i + 1}`}</a>
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                          <FileDropZone
                                            compact
                                            multiple
                                            accept={COURSE_FILE_ACCEPT}
                                            hint="Drop learning material files here"
                                            onFiles={(files) => {
                                              const newFiles = Array.isArray(files) ? files : [files];
                                              const current = section.materialFiles || [];
                                              updateSectionField(mIndex, sIndex, "materialFiles", [...current, ...newFiles]);
                                            }}
                                          />
                                          {/* Preview New Materials */}
                                          <div className="file-preview-list">
                                            {(section.materialFiles || []).map((file, idx) => {
                                              const isImage = file.type.includes("image");
                                              const isVideo = file.type.includes("video");
                                              const isPdf = file.type.includes("pdf");

                                              if (isPdf) {
                                                return (
                                                  <div key={idx} className="pdf-preview-card" onClick={() => window.open(URL.createObjectURL(file), "_blank")}>
                                                    <span className="remove-file-btn" onClick={(e) => { e.stopPropagation(); removeSectionFile(mIndex, sIndex, "materialFiles", idx); }}>×</span>
                                                    <div className="pdf-icon-wrapper">
                                                      <i className="bi bi-file-earmark-pdf text-danger" style={{ fontSize: "24px" }}></i>
                                                    </div>
                                                    <span className="pdf-filename" title={file.name}>{file.name}</span>
                                                  </div>
                                                );
                                              }

                                              const isMedia = isImage || isVideo;
                                              return (
                                                <div key={idx} className={`file-preview ${isMedia ? 'file-preview-media' : 'file-preview-chip'}`}>
                                                  <span className="remove-file-btn" onClick={() => removeSectionFile(mIndex, sIndex, "materialFiles", idx)}>×</span>
                                                  {isMedia ? (
                                                    <>
                                                      {isImage && (
                                                        <div className="image-preview-wrapper" onClick={() => openLightbox("image", URL.createObjectURL(file))}>
                                                          <img src={URL.createObjectURL(file)} className="preview-image-consistent" alt="preview" />
                                                        </div>
                                                      )}
                                                      {isVideo && (
                                                        <video controls className="preview-video" style={{ height: '50px', marginTop: '5px', borderRadius: '4px' }}>
                                                          <source src={URL.createObjectURL(file)} />
                                                        </video>
                                                      )}
                                                      <p className="file-name-media" title={file.name}>{file.name}</p>
                                                    </>
                                                  ) : (
                                                    <span className="file-chip-text" title={file.name}>{file.name}</span>
                                                  )}
                                                </div>
                                              );
                                            })}
                                          </div>

                                          <label>Learning Notes</label>
                                          <RichTextEditor
                                            value={section.notes}
                                            onChange={(html) => updateSectionField(mIndex, sIndex, "notes", html)}
                                            placeholder="Add learning notes with formatting..."
                                          />

                                          <label>Challenge File</label>
                                          {/* Saved Challenge Files */}
                                          {section.savedChallengeFiles && section.savedChallengeFiles.length > 0 && (
                                            <div className="file-existing-list">
                                              <p style={{ fontSize: '12px', color: "var(--color-text-secondary)" }}>Saved:</p>
                                              {section.savedChallengeFiles.map((f, i) => (
                                                <div key={i} className="file-preview-mini">
                                                  <a href={f.url} target="_blank" rel="noopener noreferrer">{f.originalName || `Challenge ${i + 1}`}</a>
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                          <FileDropZone
                                            compact
                                            multiple
                                            accept={COURSE_FILE_ACCEPT}
                                            hint="Drop challenge files here"
                                            onFiles={(files) => {
                                              const newFiles = Array.isArray(files) ? files : [files];
                                              const current = section.challengeFiles || [];
                                              updateSectionField(mIndex, sIndex, "challengeFiles", [...current, ...newFiles]);
                                            }}
                                          />
                                          {/* Preview New Challenges */}
                                          <div className="file-preview-list">
                                            {(section.challengeFiles || []).map((file, idx) => {
                                              const isImage = file.type.includes("image");
                                              const isVideo = file.type.includes("video");
                                              const isPdf = file.type.includes("pdf");

                                              if (isPdf) {
                                                return (
                                                  <div key={idx} className="pdf-preview-card" onClick={() => window.open(URL.createObjectURL(file), "_blank")}>
                                                    <span className="remove-file-btn" onClick={(e) => { e.stopPropagation(); removeSectionFile(mIndex, sIndex, "challengeFiles", idx); }}>×</span>
                                                    <div className="pdf-icon-wrapper">
                                                      <i className="bi bi-file-earmark-pdf text-danger" style={{ fontSize: "24px" }}></i>
                                                    </div>
                                                    <span className="pdf-filename" title={file.name}>{file.name}</span>
                                                  </div>
                                                );
                                              }

                                              const isMedia = isImage || isVideo;
                                              return (
                                                <div key={idx} className={`file-preview ${isMedia ? 'file-preview-media' : 'file-preview-chip'}`}>
                                                  <span className="remove-file-btn" onClick={() => removeSectionFile(mIndex, sIndex, "challengeFiles", idx)}>×</span>
                                                  {isMedia ? (
                                                    <>
                                                      {isImage && (
                                                        <div className="image-preview-wrapper" onClick={() => openLightbox("image", URL.createObjectURL(file))}>
                                                          <img src={URL.createObjectURL(file)} className="preview-image-consistent" alt="preview" />
                                                        </div>
                                                      )}
                                                      {isVideo && (
                                                        <video controls className="preview-video" style={{ height: '50px', marginTop: '5px', borderRadius: '4px' }}>
                                                          <source src={URL.createObjectURL(file)} />
                                                        </video>
                                                      )}
                                                      <p className="file-name-media" title={file.name}>{file.name}</p>
                                                    </>
                                                  ) : (
                                                    <span className="file-chip-text" title={file.name}>{file.name}</span>
                                                  )}
                                                </div>
                                              );
                                            })}
                                          </div>

                                          <label>Challenge Instructions</label>
                                          <RichTextEditor
                                            value={section.challengeInstructions}
                                            onChange={(html) => updateSectionField(mIndex, sIndex, "challengeInstructions", html)}
                                            placeholder="Add challenge instructions with formatting..."
                                          />

                                          <div className="video-add-row">
                                            <label>Video References</label>
                                            <button
                                              type="button"
                                              className="add-video-btn-small"
                                              onClick={() => addVideo(mIndex, sIndex)}
                                            >
                                              <span className="add-video-btn-icon">
                                                <BiPlus />
                                              </span>
                                              <span>Add Video</span>
                                            </button>
                                          </div>
                                          <div className="video-list-container" style={{ marginTop: '10px', display: 'flex', flexWrap: 'wrap', gap: '15px' }}>
                                            {section.videos.map((v, i) => {
                                              const params = getYouTubeId(v);
                                              const drivePreview = toGoogleDrivePreviewUrl(v);
                                              const isHovered = hoveredVideo?.mIndex === mIndex && hoveredVideo?.sIndex === sIndex && hoveredVideo?.vIndex === i;
                                              const lightboxSrc = params
                                                ? params
                                                : drivePreview
                                                  ? drivePreview
                                                  : null;

                                              return (
                                                <div
                                                  key={i}
                                                  className="video-item-wrapper"
                                                  onMouseEnter={() => setHoveredVideo({ mIndex, sIndex, vIndex: i })}
                                                  onMouseLeave={() => setHoveredVideo(null)}
                                                  onClick={() => lightboxSrc && openLightbox("video", lightboxSrc)}
                                                >
                                                  <span
                                                    className="remove-video-btn"
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      removeVideo(mIndex, sIndex, i);
                                                    }}
                                                  >×</span>

                                                  {params ? (
                                                    <>
                                                      {isHovered ? (
                                                        <iframe
                                                          className="video-preview-iframe"
                                                          src={`https://www.youtube.com/embed/${params}?autoplay=1&mute=1&controls=0&modestbranding=1`}
                                                          title="YouTube video player"
                                                          frameBorder="0"
                                                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                                          style={{ pointerEvents: 'none' }}
                                                        ></iframe>
                                                      ) : (
                                                        <img
                                                          src={`https://img.youtube.com/vi/${params}/mqdefault.jpg`}
                                                          alt="Video Thumbnail"
                                                          className="video-preview-thumb"
                                                        />
                                                      )}
                                                    </>
                                                  ) : drivePreview ? (
                                                    <iframe
                                                      className="video-preview-iframe"
                                                      src={drivePreview}
                                                      title="Google Drive video"
                                                      frameBorder="0"
                                                      allow="autoplay; encrypted-media"
                                                      style={{ pointerEvents: 'none' }}
                                                    ></iframe>
                                                  ) : (
                                                    <p className="video-item error-text">Invalid Video Link: {v}</p>
                                                  )}
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </SortableItem>
                              ))}
                  </SortableList>

                  {(module.videos || []).length > 0 ? (
                    <div className="module-video-block">
                      <label className="module-video-label">Module videos</label>
                      <div
                        className="video-list-container"
                        style={{ marginTop: "8px", display: "flex", flexWrap: "wrap", gap: "15px" }}
                      >
                        {(module.videos || []).map((v, i) => {
                          const params = getYouTubeId(v);
                          const drivePreview = toGoogleDrivePreviewUrl(v);
                          const isHovered =
                            hoveredVideo?.scope === "module" &&
                            hoveredVideo?.mIndex === mIndex &&
                            hoveredVideo?.vIndex === i;
                          const lightboxSrc = params || drivePreview || null;

                          return (
                            <div
                              key={`mod-vid-${i}`}
                              className="video-item-wrapper"
                              onMouseEnter={() =>
                                setHoveredVideo({ scope: "module", mIndex, vIndex: i })
                              }
                              onMouseLeave={() => setHoveredVideo(null)}
                              onClick={() => lightboxSrc && openLightbox("video", lightboxSrc)}
                            >
                              <span
                                className="remove-video-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeModuleVideo(mIndex, i);
                                }}
                              >
                                ×
                              </span>
                              {params ? (
                                isHovered ? (
                                  <iframe
                                    className="video-preview-iframe"
                                    src={`https://www.youtube.com/embed/${params}?autoplay=1&mute=1&controls=0&modestbranding=1`}
                                    title="YouTube video player"
                                    frameBorder="0"
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                    style={{ pointerEvents: "none" }}
                                  />
                                ) : (
                                  <img
                                    src={`https://img.youtube.com/vi/${params}/mqdefault.jpg`}
                                    alt="Video Thumbnail"
                                    className="video-preview-thumb"
                                  />
                                )
                              ) : drivePreview ? (
                                <iframe
                                  className="video-preview-iframe"
                                  src={drivePreview}
                                  title="Google Drive video"
                                  frameBorder="0"
                                  allow="autoplay; encrypted-media"
                                  style={{ pointerEvents: "none" }}
                                />
                              ) : (
                                <p className="video-item error-text">Invalid Video Link: {v}</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  <div className="module-footer-actions">
                    <button type="button" className="add-chapter-btn" onClick={() => addSection(mIndex)}>
                      <span className="add-chapter-icon" aria-hidden="true">
                        <BiPlus />
                      </span>
                      <span className="add-chapter-label">Add more sections</span>
                    </button>
                  </div>
                  </div>
                    </>
                  )}
                </div>
              )}
            </SortableItem>
          ))}
        </SortableList>

        <button type="button" className="add-module-dashed-btn" onClick={addModule}>
          <span className="add-module-dashed-icon">
            <BiPlus />
          </span>
          <span>
            <strong>Add new module</strong>
            <small>Organize your course into chapters of related sections</small>
          </span>
        </button>
    </div>
  );

  return (
    <>
      {!builderStarted && !isEditMode && (
        <CourseTitleModal onContinue={handleTitleContinue} onClose={onBack} />
      )}

      {builderStarted && (
        <CourseBuilderShell
          activeStep={activeStep}
          onStepChange={handleStepChange}
          courseName={course.courseName}
          headerActions={extraHeader}
          footer={
            <div className="step-footer">
              <button type="button" className="cancel-btn" onClick={onBack} disabled={loading}>
                Cancel
              </button>
              {activeStep === "information" ? (
                <button
                  type="button"
                  className="submit-btn"
                  onClick={() => handleStepChange("curriculum")}
                  disabled={loading || (isEditMode && isFetchingCourse)}
                >
                  Continue to Curriculum
                </button>
              ) : (
                <button
                  type="button"
                  className="submit-btn"
                  onClick={handlePreview}
                  disabled={loading || (isEditMode && isFetchingCourse)}
                >
                  {isEditMode ? "Preview & Save" : "Preview & Create"}
                </button>
              )}
            </div>
          }
        >
          {(loading || (isEditMode && isFetchingCourse)) && (
            <Loader
              message={
                isFetchingCourse
                  ? "Loading course data..."
                  : isEditMode
                    ? "Updating Course..."
                    : "Creating Course..."
              }
            />
          )}

          {activeStep === "information" && (
            <div className="course-info-wrap">
              <CourseInformationPanel
                course={course}
                errors={errors}
                updateField={updateField}
                setErrors={setErrors}
                onThumbnailPreview={(src) => openLightbox("image", src)}
              />
            </div>
          )}

          {activeStep === "curriculum" && curriculumSection}
        </CourseBuilderShell>
      )}

      {showPreview && (
        <CoursePreviewModal
          course={course}
          isEditMode={isEditMode}
          loading={loading}
          onClose={() => setShowPreview(false)}
          onConfirmSave={handleSubmit}
        />
      )}

      {/* LIGHTBOX MODAL */}
      {lightbox.isOpen && (
        <ModalPortal>
          <div className="lightbox-overlay" onClick={() => setLightbox({ ...lightbox, isOpen: false })}>
            <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
              <BiX className="lightbox-close" onClick={() => setLightbox({ ...lightbox, isOpen: false })} />
              {lightbox.type === "image" && (
                <img src={lightbox.src} alt="Full Preview" className="lightbox-image" />
              )}
              {lightbox.type === "video" && (
                <iframe
                  width="100%"
                  height="100%"
                  src={
                    getGoogleDriveFileId(lightbox.src)
                      ? lightbox.src
                      : `https://www.youtube.com/embed/${lightbox.src}?autoplay=1`
                  }
                  title="Video player"
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                ></iframe>
              )}
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
};

export default CourseBuilder;
