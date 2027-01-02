import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import './ClassStudio.css';
import { listStoredPdfs, saveStoredPdf, deleteStoredPdf } from './classStudioStorage';
import { showSuccess, showError } from '../../../utils/toast';
import { useLocation } from 'react-router-dom';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.25;

function formatFileSize(bytes = 0) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isPdfFile(file) {
    if (!file) return false;
    const type = String(file.type || '').toLowerCase();
    const name = String(file.name || '').toLowerCase();
    return type === 'application/pdf' || name.endsWith('.pdf');
}

export default function ClassStudio() {
    const location = useLocation();
    const isStudentStudio = location.pathname.startsWith('/student-dashboard');
    const [pdfs, setPdfs] = useState([]);
    const [activePdfId, setActivePdfId] = useState(null);
    const [numPages, setNumPages] = useState(0);
    const [pageNumber, setPageNumber] = useState(1);
    const [zoom, setZoom] = useState(1);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [isLoadingDoc, setIsLoadingDoc] = useState(false);
    const [docError, setDocError] = useState('');

    const fileInputRef = useRef(null);
    const viewerContainerRef = useRef(null);
    const canvasRef = useRef(null);
    const pdfDocRef = useRef(null);
    const renderTaskRef = useRef(null);

    const activePdf = pdfs.find((item) => item.id === activePdfId) || null;
    const activePdfKey = activePdf?.id || "";
    const [seenPdfKey, setSeenPdfKey] = useState(activePdfKey);
    if (activePdfKey !== seenPdfKey) {
        setSeenPdfKey(activePdfKey);
        setNumPages(0);
        setPageNumber(1);
        setDocError("");
        setIsLoadingDoc(Boolean(activePdf?.data));
        setZoom(1);
    }

    useEffect(() => {
        let mounted = true;
        listStoredPdfs().then((stored) => {
            if (!mounted) return;
            setPdfs(stored);
            if (stored.length > 0) {
                setActivePdfId(stored[0].id);
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    useEffect(() => {
        const handleFullscreenChange = () => {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
            setIsFullscreen(Boolean(fsEl && fsEl === viewerContainerRef.current));
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
        return () => {
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
        };
    }, []);

    useEffect(() => {
        let cancelled = false;

        const destroyPreviousDoc = () => {
            if (renderTaskRef.current) {
                try {
                    renderTaskRef.current.cancel();
                } catch {
                    // ignore cancel error
                }
                renderTaskRef.current = null;
            }
            if (pdfDocRef.current) {
                try {
                    pdfDocRef.current.destroy();
                } catch {
                    // ignore destroy error
                }
                pdfDocRef.current = null;
            }
        };

        if (!activePdf?.data) {
            destroyPreviousDoc();
            return undefined;
        }

        destroyPreviousDoc();

        // Clone ArrayBuffer so pdf.js worker transfer does not detach stored buffer
        const bytes = new Uint8Array(activePdf.data.slice(0));
        const loadingTask = pdfjsLib.getDocument({ data: bytes });

        loadingTask.promise
            .then((pdfDoc) => {
                if (cancelled) {
                    pdfDoc.destroy();
                    return;
                }
                pdfDocRef.current = pdfDoc;
                setNumPages(pdfDoc.numPages);
                setPageNumber(1);
                setZoom(1);
                setIsLoadingDoc(false);
            })
            .catch(() => {
                if (cancelled) return;
                setDocError('This PDF could not be opened. Try uploading a valid PDF file.');
                setNumPages(0);
                setIsLoadingDoc(false);
            });

        return () => {
            cancelled = true;
            try {
                loadingTask.destroy();
            } catch {
                // ignore
            }
        };
    }, [activePdf]);

    useEffect(() => {
        const pdfDoc = pdfDocRef.current;
        const canvas = canvasRef.current;
        if (!pdfDoc || !canvas || numPages < 1) return undefined;

        let cancelled = false;

        const renderPage = async () => {
            if (renderTaskRef.current) {
                try {
                    renderTaskRef.current.cancel();
                } catch {
                    // ignore
                }
                renderTaskRef.current = null;
            }

            try {
                const page = await pdfDoc.getPage(pageNumber);
                if (cancelled) return;

                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                const viewport = page.getViewport({ scale: zoom * 1.25 });
                const renderViewport = page.getViewport({ scale: zoom * 1.25 * dpr });

                const context = canvas.getContext('2d');
                canvas.width = Math.floor(renderViewport.width);
                canvas.height = Math.floor(renderViewport.height);
                canvas.style.width = `${Math.floor(viewport.width)}px`;
                canvas.style.height = `${Math.floor(viewport.height)}px`;

                const renderTask = page.render({
                    canvasContext: context,
                    viewport: renderViewport,
                });
                renderTaskRef.current = renderTask;
                await renderTask.promise;
                if (!cancelled) {
                    renderTaskRef.current = null;
                }
            } catch (err) {
                if (err?.name !== 'RenderingCancelledException' && !cancelled) {
                    setDocError('Could not render this page.');
                }
            }
        };

        renderPage();

        return () => {
            cancelled = true;
            if (renderTaskRef.current) {
                try {
                    renderTaskRef.current.cancel();
                } catch {
                    // ignore
                }
                renderTaskRef.current = null;
            }
        };
    }, [activePdf, numPages, pageNumber, zoom]);

    const goPrevPage = useCallback(() => {
        setPageNumber((prev) => Math.max(1, prev - 1));
    }, []);

    const goNextPage = useCallback(() => {
        setPageNumber((prev) => Math.min(numPages || 1, prev + 1));
    }, [numPages]);

    const zoomOut = useCallback(() => {
        setZoom((prev) => Math.max(MIN_ZOOM, Number((prev - ZOOM_STEP).toFixed(2))));
    }, []);

    const zoomIn = useCallback(() => {
        setZoom((prev) => Math.min(MAX_ZOOM, Number((prev + ZOOM_STEP).toFixed(2))));
    }, []);

    const resetZoom = useCallback(() => {
        setZoom(1);
    }, []);

    const toggleFullscreen = useCallback(async () => {
        const el = viewerContainerRef.current;
        if (!el) return;
        try {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
            if (fsEl) {
                if (document.exitFullscreen) await document.exitFullscreen();
                else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
            } else if (el.requestFullscreen) {
                await el.requestFullscreen();
            } else if (el.webkitRequestFullscreen) {
                await el.webkitRequestFullscreen();
            }
        } catch {
            showError('Fullscreen mode is not supported in this browser.');
        }
    }, []);

    useEffect(() => {
        if (!activePdf || numPages < 1) return undefined;

        const handleKeyDown = (event) => {
            const tag = event.target?.tagName?.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

            if (event.key === 'ArrowRight' || event.key === 'PageDown') {
                event.preventDefault();
                goNextPage();
            } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
                event.preventDefault();
                goPrevPage();
            } else if (event.key === '+' || event.key === '=') {
                event.preventDefault();
                zoomIn();
            } else if (event.key === '-') {
                event.preventDefault();
                zoomOut();
            } else if (event.key === '0') {
                event.preventDefault();
                resetZoom();
            } else if (event.key.toLowerCase() === 'f') {
                event.preventDefault();
                toggleFullscreen();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [activePdf, numPages, goNextPage, goPrevPage, zoomIn, zoomOut, resetZoom, toggleFullscreen]);

    const handleFiles = async (fileList) => {
        const files = Array.from(fileList || []);
        if (!files.length) return;

        const validPdfs = files.filter(isPdfFile);
        const invalidCount = files.length - validPdfs.length;

        if (invalidCount > 0) {
            showError('Only PDF files (.pdf) can be uploaded in Class Studio.');
        }
        if (!validPdfs.length) return;

        const added = [];
        for (const file of validPdfs) {
            try {
                const buffer = await file.arrayBuffer();
                const record = {
                    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                    name: file.name,
                    size: file.size,
                    uploadedAt: Date.now(),
                    data: buffer,
                };
                await saveStoredPdf(record);
                added.push(record);
            } catch {
                showError(`Failed to read ${file.name}`);
            }
        }

        if (added.length > 0) {
            setPdfs((prev) => [...added.reverse(), ...prev]);
            setActivePdfId(added[added.length - 1].id);
            showSuccess(
                added.length === 1
                    ? `"${added[0].name}" ready in Class Studio`
                    : `${added.length} PDF files uploaded`
            );
        }
    };

    const handleInputChange = (event) => {
        handleFiles(event.target.files);
        event.target.value = '';
    };

    const handleDrop = (event) => {
        event.preventDefault();
        setIsDragging(false);
        handleFiles(event.dataTransfer?.files);
    };

    const handleDeletePdf = async (event, id) => {
        event.stopPropagation();
        await deleteStoredPdf(id);
        setPdfs((prev) => {
            const next = prev.filter((item) => item.id !== id);
            if (activePdfId === id) {
                setActivePdfId(next[0]?.id || null);
            }
            return next;
        });
        showSuccess('PDF removed from Class Studio');
    };

    return (
        <section className="class-studio-page">
            <header className="cs-header">
                <div>
                    <p className="cs-kicker">{isStudentStudio ? 'This device' : 'Teaching materials'}</p>
                    <h1>Class Studio</h1>
                    <p className="cs-lead">
                        {isStudentStudio
                            ? 'Open a PDF on this device to read slides. Trainer class files are shared in the live classroom, not from this page.'
                            : 'Upload PDF slides or notes and present them directly inside ProgZ.'}
                    </p>
                </div>

                <div className="cs-header-actions">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/pdf,.pdf"
                        multiple
                        onChange={handleInputChange}
                        className="cs-hidden-input"
                        aria-label="Upload PDF files"
                    />
                    <button
                        type="button"
                        className="cs-upload-btn"
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <i className="bi bi-file-earmark-arrow-up" aria-hidden="true"></i>
                        <span>Upload PDF</span>
                    </button>
                </div>
            </header>

            <div className="cs-workspace">
                <aside className="cs-library" aria-label="Uploaded PDFs">
                    <div className="cs-library-head">
                        <h2>Uploaded PDFs</h2>
                        <span className="cs-count">{pdfs.length}</span>
                    </div>

                    <div
                        className={`cs-dropzone${isDragging ? ' is-dragging' : ''}`}
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                fileInputRef.current?.click();
                            }
                        }}
                    >
                        <i className="bi bi-cloud-arrow-up" aria-hidden="true"></i>
                        <strong>Drop PDF here or browse</strong>
                        <span>Opens inside ProgZ viewer</span>
                    </div>

                    <div className="cs-file-list">
                        {pdfs.length === 0 ? (
                            <p className="cs-empty-list">No PDFs uploaded yet.</p>
                        ) : (
                            pdfs.map((item) => {
                                const isActive = item.id === activePdfId;
                                return (
                                    <div
                                        key={item.id}
                                        className={`cs-file-item${isActive ? ' active' : ''}`}
                                        onClick={() => setActivePdfId(item.id)}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                setActivePdfId(item.id);
                                            }
                                        }}
                                    >
                                        <span className="cs-file-icon" aria-hidden="true">
                                            <i className="bi bi-file-earmark-pdf-fill"></i>
                                        </span>
                                        <div className="cs-file-meta">
                                            <strong title={item.name}>{item.name}</strong>
                                            <span>{formatFileSize(item.size)}</span>
                                        </div>
                                        <button
                                            type="button"
                                            className="cs-file-delete"
                                            onClick={(e) => handleDeletePdf(e, item.id)}
                                            aria-label={`Remove ${item.name}`}
                                            title="Remove PDF"
                                        >
                                            <i className="bi bi-trash3"></i>
                                        </button>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </aside>

                <div
                    ref={viewerContainerRef}
                    className={`cs-viewer${isFullscreen ? ' is-fullscreen' : ''}`}
                >
                    <div className="cs-toolbar">
                        <div className="cs-toolbar-title">
                            <i className="bi bi-file-earmark-pdf" aria-hidden="true"></i>
                            <span title={activePdf?.name || 'No PDF selected'}>
                                {activePdf ? activePdf.name : 'PDF Viewer'}
                            </span>
                        </div>

                        <div className="cs-toolbar-controls">
                            <div className="cs-control-group" aria-label="Page navigation">
                                <button
                                    type="button"
                                    className="cs-tool-btn"
                                    onClick={goPrevPage}
                                    disabled={!activePdf || pageNumber <= 1}
                                    title="Previous page"
                                    aria-label="Previous page"
                                >
                                    <i className="bi bi-chevron-left" aria-hidden="true"></i>
                                    <span className="cs-btn-label">Prev</span>
                                </button>

                                <span className="cs-page-indicator" aria-live="polite">
                                    {numPages > 0 ? `${pageNumber} / ${numPages}` : '0 / 0'}
                                </span>

                                <button
                                    type="button"
                                    className="cs-tool-btn"
                                    onClick={goNextPage}
                                    disabled={!activePdf || pageNumber >= numPages}
                                    title="Next page"
                                    aria-label="Next page"
                                >
                                    <span className="cs-btn-label">Next</span>
                                    <i className="bi bi-chevron-right" aria-hidden="true"></i>
                                </button>
                            </div>

                            <div className="cs-control-group" aria-label="Zoom controls">
                                <button
                                    type="button"
                                    className="cs-tool-btn"
                                    onClick={zoomOut}
                                    disabled={!activePdf || zoom <= MIN_ZOOM}
                                    title="Zoom out"
                                    aria-label="Zoom out"
                                >
                                    <i className="bi bi-zoom-out" aria-hidden="true"></i>
                                </button>

                                <button
                                    type="button"
                                    className="cs-zoom-pill"
                                    onClick={resetZoom}
                                    disabled={!activePdf}
                                    title="Reset zoom to 100%"
                                >
                                    {Math.round(zoom * 100)}%
                                </button>

                                <button
                                    type="button"
                                    className="cs-tool-btn"
                                    onClick={zoomIn}
                                    disabled={!activePdf || zoom >= MAX_ZOOM}
                                    title="Zoom in"
                                    aria-label="Zoom in"
                                >
                                    <i className="bi bi-zoom-in" aria-hidden="true"></i>
                                </button>
                            </div>

                            <button
                                type="button"
                                className="cs-tool-btn cs-tool-btn--primary"
                                onClick={toggleFullscreen}
                                disabled={!activePdf}
                                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                                aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                            >
                                <i
                                    className={`bi ${isFullscreen ? 'bi-fullscreen-exit' : 'bi-arrows-fullscreen'}`}
                                    aria-hidden="true"
                                ></i>
                                <span className="cs-btn-label">
                                    {isFullscreen ? 'Exit' : 'Fullscreen'}
                                </span>
                            </button>
                        </div>
                    </div>

                    <div className="cs-stage">
                        {!activePdf ? (
                            <div className="cs-empty-stage">
                                <span className="cs-empty-icon" aria-hidden="true">
                                    <i className="bi bi-easel2"></i>
                                </span>
                                <h3>No PDF selected</h3>
                                <p>
                                    {isStudentStudio
                                        ? 'Choose a PDF from this device to read it here. Files stay on this browser only.'
                                        : 'Upload a PDF file to view and present it right here inside ProgZ — without opening a new browser tab.'}
                                </p>
                                <button
                                    type="button"
                                    className="cs-upload-btn"
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    <i className="bi bi-upload" aria-hidden="true"></i>
                                    <span>Choose PDF file</span>
                                </button>
                            </div>
                        ) : docError ? (
                            <div className="cs-empty-stage">
                                <span className="cs-empty-icon cs-empty-icon--error" aria-hidden="true">
                                    <i className="bi bi-exclamation-triangle"></i>
                                </span>
                                <h3>Unable to display PDF</h3>
                                <p>{docError}</p>
                            </div>
                        ) : (
                            <div className="cs-canvas-wrap">
                                {isLoadingDoc ? (
                                    <p className="cs-loading">Loading PDF…</p>
                                ) : null}
                                <canvas
                                    ref={canvasRef}
                                    className={`cs-canvas${isLoadingDoc ? ' is-hidden' : ''}`}
                                />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}
