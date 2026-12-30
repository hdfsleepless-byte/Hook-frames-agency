import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Film, Link2, Lock, Plus, Trash2, Upload, X } from 'lucide-react';
import type { CmsState } from '../cms/cmsTypes';
import type { WorkCategory, WorkFormat, WorkItem } from '../cms/workCollection';
import { slugifyWorkId } from '../lib/cmsValidation';
import {
  deriveTitleFromFilename,
  extractVideoPosterBlob,
  formatEta,
  formatFileSize,
  formatSpeed,
  startChunkedUpload,
  type ChunkedUploadController,
  type UploadProgressInfo,
} from '../lib/mediaUpload';
import { extractGoogleDriveFileId } from '../lib/urlSafety';
import { ActionPillButton } from './ActionPillButton';

interface OwnerEditorDrawerProps {
  open: boolean;
  token: string;
  cmsState: CmsState;
  onClose: () => void;
  onLock: () => void;
  onCmsSaved: (nextState: CmsState) => void;
}

type EditorTab = 'videos' | 'pricing' | 'site';

type ActiveUploadTarget =
  | { scope: 'new'; kind: 'video' | 'poster' }
  | { scope: 'item'; id: string; kind: 'video' | 'poster' };

const CATEGORIES: WorkCategory[] = [
  'UGC',
  'Dropshipping',
  'Video ads',
  'AI commercials',
  'Motion',
  'Static',
];

const FORMATS: WorkFormat[] = ['9:16', '4:5', '1:1', '16:9'];

function cloneCmsState(state: CmsState): CmsState {
  return {
    siteConfig: { ...state.siteConfig },
    pricingPlan: {
      ...state.pricingPlan,
      adTypes: [...state.pricingPlan.adTypes],
    },
    workItems: state.workItems.map((item) => ({ ...item })),
  };
}

export function OwnerEditorDrawer({
  open,
  token,
  cmsState,
  onClose,
  onLock,
  onCmsSaved,
}: OwnerEditorDrawerProps) {
  const [tab, setTab] = useState<EditorTab>('videos');
  const [draft, setDraft] = useState<CmsState>(() => cloneCmsState(cmsState));
  const [saving, setSaving] = useState(false);
  const [importingUrl, setImportingUrl] = useState(false);
  const [uploadTarget, setUploadTarget] = useState<ActiveUploadTarget | null>(null);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressInfo | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const wasOpenRef = useRef(false);
  const draftRef = useRef<CmsState>(draft);
  draftRef.current = draft;
  const videoUploadCtrlRef = useRef<ChunkedUploadController | null>(null);

  // New video form state
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<WorkCategory>('UGC');
  const [newFormat, setNewFormat] = useState<WorkFormat>('9:16');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newPosterUrl, setNewPosterUrl] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newFeatured, setNewFeatured] = useState(true);

  // New ad type input for [custome] plan
  const [newAdType, setNewAdType] = useState('');

  // Sync draft ONLY when opening the drawer (never wipe statusMessage on cmsState saves)
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const fresh = cloneCmsState(cmsState);
      setDraft(fresh);
      draftRef.current = fresh;
      setNewAdType('');
      setStatusMessage('');
      setErrorMessage('');
    }
    wasOpenRef.current = open;
  }, [open, cmsState]);

  useEffect(() => {
    if (!open) {
      videoUploadCtrlRef.current?.abort();
      videoUploadCtrlRef.current = null;
      setUploadTarget(null);
      setUploadProgress(null);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  const hasUnsavedChanges = useMemo(() => {
    if (newAdType.trim().length > 0) return true;
    return JSON.stringify(draft) !== JSON.stringify(cmsState);
  }, [cmsState, draft, newAdType]);

  if (!open) return null;

  const uploadingVideo = uploadTarget?.kind === 'video';
  const uploadingNewVideo =
    uploadTarget?.scope === 'new' && uploadTarget.kind === 'video';
  const uploadingNewPoster =
    uploadTarget?.scope === 'new' && uploadTarget.kind === 'poster';

  const persistDraft = async (nextState: CmsState, message = 'Changes saved.') => {
    setSaving(true);
    setErrorMessage('');
    setStatusMessage('');

    try {
      const res = await fetch('/api/cms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(nextState),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        state?: CmsState;
        error?: string;
      };

      if (res.status === 401) {
        setErrorMessage('Session expired. Please unlock again.');
        onLock();
        return false;
      }

      if (!res.ok || !data.ok || !data.state) {
        setErrorMessage(data.error || 'Could not save changes.');
        return false;
      }

      setDraft(data.state);
      draftRef.current = data.state;
      onCmsSaved(data.state);
      setStatusMessage(message);
      return true;
    } catch {
      setErrorMessage('Network error while saving changes. Please try again.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const prepareDraftForSave = (): { state: CmsState; addedPendingVideo: boolean } | null => {
    let nextState = cloneCmsState(draftRef.current);
    let addedPendingVideo = false;

    const pendingAdType = newAdType.trim();
    if (pendingAdType) {
      nextState = {
        ...nextState,
        pricingPlan: {
          ...nextState.pricingPlan,
          adTypes: [...nextState.pricingPlan.adTypes, pendingAdType],
        },
      };
    }

    // If user filled the "Add video" form and clicked top "Save changes", include it automatically
    const trimmedTitle = newTitle.trim();
    const trimmedVideo = newVideoUrl.trim();
    const trimmedPoster = newPosterUrl.trim();
    if (trimmedVideo && !trimmedTitle) {
      setErrorMessage('Enter a title for the video you uploaded, then click Add video.');
      return null;
    }
    if (trimmedTitle && (trimmedVideo || (newCategory === 'Static' && trimmedPoster))) {
      const existingIds = new Set(nextState.workItems.map((item) => item.id));
      const minOrder = nextState.workItems.reduce(
        (min, item) => Math.min(min, item.sortOrder),
        1
      );
      const newItem: WorkItem = {
        id: slugifyWorkId(trimmedTitle, existingIds),
        title: trimmedTitle,
        category: newCategory,
        format: newFormat,
        videoUrl: trimmedVideo,
        posterUrl: trimmedPoster,
        featured: newFeatured,
        sortOrder: minOrder - 1,
        note: newNote.trim() || undefined,
        posterTone: 'ember',
      };
      nextState = {
        ...nextState,
        workItems: [newItem, ...nextState.workItems],
      };
      addedPendingVideo = true;
    }

    return { state: nextState, addedPendingVideo };
  };

  const handleSaveAll = async (message = 'Changes saved.') => {
    if (uploadingVideo) {
      setErrorMessage('Wait for the active video upload to finish before saving.');
      return;
    }
    const prepared = prepareDraftForSave();
    if (!prepared) return;

    const ok = await persistDraft(prepared.state, message);
    if (ok) {
      setNewAdType('');
      if (prepared.addedPendingVideo) {
        setNewTitle('');
        setNewVideoUrl('');
        setNewPosterUrl('');
        setNewNote('');
      }
    }
  };

  const handleCancelVideoUpload = () => {
    videoUploadCtrlRef.current?.abort();
    videoUploadCtrlRef.current = null;
    setUploadTarget(null);
    setUploadProgress(null);
    setStatusMessage('Upload cancelled.');
  };

  const runPosterAutoCapture = (
    file: File,
    applyPosterUrl: (posterUrl: string) => void
  ) => {
    void extractVideoPosterBlob(file).then(async (posterFile) => {
      if (!posterFile) return;
      try {
        const posterCtrl = startChunkedUpload({
          file: posterFile,
          kind: 'poster',
          token,
        });
        const posterUrl = await posterCtrl.promise;
        applyPosterUrl(posterUrl);
      } catch {
        // Optional poster capture never blocks a finished video upload
      }
    });
  };

  const handleUploadFile = async (file: File, target: ActiveUploadTarget) => {
    if (target.kind === 'video') {
      videoUploadCtrlRef.current?.abort();
      setUploadProgress({
        loadedBytes: 0,
        totalBytes: file.size,
        percent: 0,
        bytesPerSecond: 0,
        etaSeconds: null,
      });
      if (target.scope === 'new' && !newTitle.trim()) {
        const derived = deriveTitleFromFilename(file.name);
        if (derived) setNewTitle(derived);
      }
    } else if (target.scope === 'new' && !newTitle.trim()) {
      const derived = deriveTitleFromFilename(file.name);
      if (derived) setNewTitle(derived);
    }

    setUploadTarget(target);
    setErrorMessage('');
    setStatusMessage('');

    const ctrl = startChunkedUpload({
      file,
      kind: target.kind,
      token,
      onProgress:
        target.kind === 'video' ? (info) => setUploadProgress(info) : undefined,
      onSessionExpired: () => {
        setErrorMessage('Session expired. Please unlock again.');
        onLock();
      },
    });

    if (target.kind === 'video') {
      videoUploadCtrlRef.current = ctrl;
    }

    try {
      const uploadedUrl = await ctrl.promise;

      if (target.scope === 'new') {
        if (target.kind === 'video') {
          setNewVideoUrl(uploadedUrl);
          setStatusMessage('Video uploaded. Click "Add video" below to publish it.');
          if (!newPosterUrl.trim()) {
            runPosterAutoCapture(file, (posterUrl) => {
              setNewPosterUrl((prev) => (prev.trim() ? prev : posterUrl));
            });
          }
        } else {
          setNewPosterUrl(uploadedUrl);
          setStatusMessage('Poster image uploaded.');
        }
      } else {
        const field = target.kind === 'video' ? 'videoUrl' : 'posterUrl';
        const updatedWorkItems = draftRef.current.workItems.map((item) =>
          item.id === target.id ? { ...item, [field]: uploadedUrl } : item
        );
        const nextState: CmsState = {
          ...draftRef.current,
          workItems: updatedWorkItems,
        };
        setDraft(nextState);
        draftRef.current = nextState;

        const targetItem = updatedWorkItems.find((item) => item.id === target.id);
        await persistDraft(
          nextState,
          `${target.kind === 'video' ? 'Video' : 'Image'} saved to "${targetItem?.title || 'item'}".`
        );

        if (target.kind === 'video' && targetItem && !targetItem.posterUrl.trim()) {
          runPosterAutoCapture(file, (posterUrl) => {
            const latestItem = draftRef.current.workItems.find(
              (item) => item.id === target.id
            );
            if (!latestItem || latestItem.posterUrl.trim()) return;
            const withPoster: CmsState = {
              ...draftRef.current,
              workItems: draftRef.current.workItems.map((item) =>
                item.id === target.id ? { ...item, posterUrl } : item
              ),
            };
            void persistDraft(
              withPoster,
              `Video and thumbnail saved to "${targetItem.title}".`
            );
          });
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setErrorMessage(
        err instanceof Error ? err.message : `Network error uploading ${target.kind}.`
      );
    } finally {
      if (target.kind === 'video' && videoUploadCtrlRef.current === ctrl) {
        videoUploadCtrlRef.current = null;
      }
      setUploadTarget((prev) =>
        prev?.scope === target.scope &&
        prev.kind === target.kind &&
        (prev.scope !== 'item' || target.scope !== 'item' || prev.id === target.id)
          ? null
          : prev
      );
      if (target.kind === 'video') {
        setUploadProgress(null);
      }
    }
  };

  const importRemoteVideoUrl = async (
    rawUrl: string
  ): Promise<string | null> => {
    setImportingUrl(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const res = await fetch('/api/cms/import-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: rawUrl.trim() }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };

      if (res.status === 401) {
        setErrorMessage('Session expired. Please unlock again.');
        onLock();
        return null;
      }

      if (!res.ok || !data.ok || !data.url) {
        setErrorMessage(data.error || 'Could not import video from that link.');
        return null;
      }

      return data.url;
    } catch {
      setErrorMessage('Network error while importing video URL.');
      return null;
    } finally {
      setImportingUrl(false);
    }
  };

  const handleAddVideoItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingNewVideo || uploadingNewPoster || importingUrl) {
      setErrorMessage('Wait for the upload or link import to finish before adding.');
      return;
    }

    const trimmedTitle = newTitle.trim();
    let trimmedVideo = newVideoUrl.trim();
    const trimmedPoster = newPosterUrl.trim();

    if (!trimmedTitle) {
      setErrorMessage('Please enter a title for the video or ad.');
      return;
    }

    if (newCategory === 'Static') {
      if (!trimmedPoster && !trimmedVideo) {
        setErrorMessage('Please upload an image or paste an image/video URL first.');
        return;
      }
    } else if (!trimmedVideo) {
      setErrorMessage(
        'Please upload a video or paste a video URL first so visitors can play it.'
      );
      return;
    }

    // Auto-import Google Drive links into a fast local MP4 stream when adding
    if (trimmedVideo && extractGoogleDriveFileId(trimmedVideo)) {
      const imported = await importRemoteVideoUrl(trimmedVideo);
      if (!imported) return;
      trimmedVideo = imported;
      setNewVideoUrl(imported);
    }

    const existingIds = new Set(draftRef.current.workItems.map((item) => item.id));
    const minOrder = draftRef.current.workItems.reduce(
      (min, item) => Math.min(min, item.sortOrder),
      1
    );

    const newItem: WorkItem = {
      id: slugifyWorkId(trimmedTitle, existingIds),
      title: trimmedTitle,
      category: newCategory,
      format: newFormat,
      videoUrl: trimmedVideo,
      posterUrl: trimmedPoster,
      featured: newFeatured,
      sortOrder: minOrder - 1,
      note: newNote.trim() || undefined,
      posterTone: 'ember',
    };

    const nextState: CmsState = {
      ...draftRef.current,
      workItems: [newItem, ...draftRef.current.workItems],
    };

    const ok = await persistDraft(nextState, `Added "${trimmedTitle}" to ${newCategory}.`);
    if (ok) {
      setNewTitle('');
      setNewVideoUrl('');
      setNewPosterUrl('');
      setNewNote('');
    }
  };

  const handleDeleteWorkItem = async (id: string, title: string) => {
    const nextState: CmsState = {
      ...draftRef.current,
      workItems: draftRef.current.workItems.filter((item) => item.id !== id),
    };
    await persistDraft(nextState, `Removed "${title}".`);
  };

  const updateWorkField = <K extends keyof WorkItem>(
    id: string,
    field: K,
    value: WorkItem[K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      workItems: prev.workItems.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      ),
    }));
  };

  const handleAddAdType = () => {
    const trimmed = newAdType.trim();
    if (!trimmed) return;
    setDraft((prev) => ({
      ...prev,
      pricingPlan: {
        ...prev.pricingPlan,
        adTypes: [...prev.pricingPlan.adTypes, trimmed],
      },
    }));
    setNewAdType('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-editor-title"
      data-testid="owner-editor-drawer"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#0B0908]/90 backdrop-blur-lg"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-[28px] bg-[#110D0B] border border-[rgba(255,232,214,0.18)] shadow-[0_32px_100px_-20px_rgba(255,90,31,0.4)] overflow-hidden">
        {/* Sticky Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-[rgba(255,232,214,0.12)] bg-[#171210] flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#FF8F45]">
              Owner CMS
            </p>
            <div className="flex items-center gap-2.5">
              <h2
                id="owner-editor-title"
                className="text-lg sm:text-xl font-bold text-[#F6EFE9]"
              >
                Edit Website
              </h2>
              {hasUnsavedChanges && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FF5A1F]/18 border border-[#FF8F45]/40 text-[#FF8F45]">
                  Unsaved edits
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onLock}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full border border-[rgba(255,232,214,0.18)] text-xs font-semibold text-[#A69D95] hover:text-[#F6EFE9] hover:border-[rgba(255,232,214,0.35)] transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock</span>
            </button>
            <ActionPillButton
              type="button"
              onClick={() => handleSaveAll('Changes saved.')}
              disabled={saving || uploadingVideo}
              variant="primary"
              compact
              data-testid="editor-save-all-btn"
            >
              {saving ? 'Saving...' : 'Save changes'}
            </ActionPillButton>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close editor"
              className="w-10 h-10 rounded-full border border-[rgba(255,232,214,0.18)] text-[#F6EFE9] flex items-center justify-center hover:border-[#FF8F45] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Status / Error banner */}
        {(statusMessage || errorMessage) && (
          <div
            role={errorMessage ? 'alert' : 'status'}
            data-testid="editor-status-banner"
            className={`px-5 sm:px-7 py-2.5 text-xs sm:text-sm font-medium flex items-center gap-2 border-b ${
              errorMessage
                ? 'bg-[#6D1A08]/45 border-[#FF5A1F]/40 text-[#FF8F45]'
                : 'bg-[#FF5A1F]/12 border-[#FF5A1F]/25 text-[#F6EFE9]'
            }`}
          >
            {!errorMessage && <Check className="w-4 h-4 text-[#FF8F45] shrink-0" />}
            <span>{errorMessage || statusMessage}</span>
          </div>
        )}

        {/* Editor Tabs */}
        <div
          role="tablist"
          aria-label="Website editor sections"
          className="px-5 sm:px-7 pt-4 pb-3 border-b border-[rgba(255,232,214,0.10)] flex flex-wrap gap-2 bg-[#110D0B]"
        >
          {(
            [
              { id: 'videos', label: `Videos & Categories (${draft.workItems.length})` },
              { id: 'pricing', label: `Price (${draft.pricingPlan.name})` },
              { id: 'site', label: 'Site & Socials' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F6EFE9] text-[#160B05]'
                    : 'bg-[#171210] text-[#A69D95] border border-[rgba(255,232,214,0.14)] hover:text-[#F6EFE9]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
          {tab === 'videos' && (
            <>
              {/* Add new video form */}
              <form
                onSubmit={handleAddVideoItem}
                className="rounded-[24px] bg-[#171210] border border-[rgba(255,232,214,0.14)] p-5 space-y-4"
              >
                <h3 className="text-base font-bold text-[#F6EFE9]">
                  Add video to a category
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-1">
                    <label
                      htmlFor="new-work-title"
                      className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                    >
                      Title
                    </label>
                    <input
                      id="new-work-title"
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="e.g. Skincare UGC hook"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-work-category"
                      className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                    >
                      Category
                    </label>
                    <select
                      id="new-work-category"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as WorkCategory)}
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="new-work-format"
                      className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                    >
                      Format
                    </label>
                    <select
                      id="new-work-format"
                      value={newFormat}
                      onChange={(e) => setNewFormat(e.target.value as WorkFormat)}
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                    >
                      {FORMATS.map((fmt) => (
                        <option key={fmt} value={fmt}>
                          {fmt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="new-work-video-url"
                      className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                    >
                      Video file or URL (MP4, WebM, MOV, or Google Drive link)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="new-work-video-url"
                        type="text"
                        value={newVideoUrl}
                        onChange={(e) => setNewVideoUrl(e.target.value)}
                        placeholder="/uploads/... or Google Drive / video URL"
                        className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                      />
                      {newVideoUrl.trim().startsWith('https://') && (
                        <button
                          type="button"
                          disabled={importingUrl || uploadingVideo}
                          onClick={async () => {
                            const imported = await importRemoteVideoUrl(newVideoUrl);
                            if (imported) {
                              setNewVideoUrl(imported);
                              setStatusMessage('Video imported from link.');
                            }
                          }}
                          className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl bg-[#211914] border border-[#FF8F45]/40 text-xs font-semibold text-[#FF8F45] hover:text-[#F6EFE9] cursor-pointer shrink-0"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>{importingUrl ? 'Importing...' : 'Import'}</span>
                        </button>
                      )}
                      <label className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-[#211914] border border-[rgba(255,232,214,0.18)] text-xs font-semibold text-[#F6EFE9] hover:border-[#FF8F45] cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5 text-[#FF8F45]" />
                        <span>
                          {uploadingNewVideo && uploadProgress
                            ? `${uploadProgress.percent}%`
                            : uploadingNewVideo
                              ? 'Uploading...'
                              : 'Upload'}
                        </span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime"
                          className="sr-only"
                          disabled={uploadingVideo}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              handleUploadFile(file, { scope: 'new', kind: 'video' });
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                    {uploadingNewVideo && uploadProgress && (
                      <div
                        data-testid="video-upload-progress"
                        className="mt-2 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.12)] px-3 py-2 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#A69D95] tabular-nums">
                          <span>
                            {formatFileSize(uploadProgress.loadedBytes)} /{' '}
                            {formatFileSize(uploadProgress.totalBytes)} ({uploadProgress.percent}%)
                            {formatSpeed(uploadProgress.bytesPerSecond)
                              ? ` · ${formatSpeed(uploadProgress.bytesPerSecond)}`
                              : ''}
                            {uploadProgress.etaSeconds
                              ? ` · ${formatEta(uploadProgress.etaSeconds)}`
                              : ''}
                          </span>
                          <button
                            type="button"
                            onClick={handleCancelVideoUpload}
                            className="text-[#FF8F45] hover:text-[#F6EFE9] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#211914] overflow-hidden">
                          <div
                            className="h-full bg-[#FF5A1F] transition-all duration-150"
                            style={{ width: `${uploadProgress.percent}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="new-work-poster-url"
                      className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                    >
                      Poster image (optional)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="new-work-poster-url"
                        type="text"
                        value={newPosterUrl}
                        onChange={(e) => setNewPosterUrl(e.target.value)}
                        placeholder="/uploads/... or https://..."
                        className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                      />
                      <label className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-[#211914] border border-[rgba(255,232,214,0.18)] text-xs font-semibold text-[#F6EFE9] hover:border-[#FF8F45] cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5 text-[#FF8F45]" />
                        <span>{uploadingNewPoster ? 'Uploading...' : 'Image'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={uploadingNewPoster}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              handleUploadFile(file, { scope: 'new', kind: 'poster' });
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    aria-label="Optional short note"
                    placeholder="Optional note (e.g. Skincare brand, TikTok UGC)"
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                  />

                  <div className="flex items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-[#F6EFE9] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newFeatured}
                        onChange={(e) => setNewFeatured(e.target.checked)}
                        className="w-4 h-4 accent-[#FF5A1F]"
                      />
                      <span>Feature in hero reel</span>
                    </label>

                    <ActionPillButton
                      type="submit"
                      variant="ember"
                      compact
                      disabled={saving || uploadingNewVideo || uploadingNewPoster}
                      data-testid="add-work-submit-btn"
                    >
                      {uploadingNewVideo ? 'Uploading...' : 'Add video'}
                    </ActionPillButton>
                  </div>
                </div>
              </form>

              {/* Existing collection items */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-base font-bold text-[#F6EFE9]">
                    Current videos &amp; ads
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleSaveAll('Video changes saved.')}
                    disabled={saving || uploadingVideo}
                    data-testid="save-video-edits-btn"
                    className="min-h-[36px] px-4 rounded-full bg-[#211914] border border-[#FF8F45]/40 text-xs font-semibold text-[#FF8F45] hover:text-[#F6EFE9] hover:border-[#FF8F45] cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save video edits'}
                  </button>
                </div>

                {draft.workItems.map((item) => {
                  const isUploadingItemVideo =
                    uploadTarget?.scope === 'item' &&
                    uploadTarget.id === item.id &&
                    uploadTarget.kind === 'video';
                  const isUploadingItemPoster =
                    uploadTarget?.scope === 'item' &&
                    uploadTarget.id === item.id &&
                    uploadTarget.kind === 'poster';
                  const missingVideo =
                    item.category !== 'Static' && !item.videoUrl.trim();

                  return (
                    <div
                      key={item.id}
                      data-testid={`editor-work-row-${item.id}`}
                      className="rounded-2xl bg-[#171210] border border-[rgba(255,232,214,0.12)] p-4 space-y-3"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                        <div className="md:col-span-5">
                          <input
                            type="text"
                            value={item.title}
                            aria-label={`Title for ${item.title}`}
                            onChange={(e) =>
                              updateWorkField(item.id, 'title', e.target.value)
                            }
                            className="w-full min-h-[38px] px-3 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.12)] text-sm text-[#F6EFE9]"
                          />
                        </div>
                        <div className="md:col-span-3">
                          <select
                            value={item.category}
                            aria-label={`Category for ${item.title}`}
                            onChange={(e) =>
                              updateWorkField(
                                item.id,
                                'category',
                                e.target.value as WorkCategory
                              )
                            }
                            className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.12)] text-xs text-[#F6EFE9]"
                          >
                            {CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="md:col-span-2">
                          <select
                            value={item.format}
                            aria-label={`Format for ${item.title}`}
                            onChange={(e) =>
                              updateWorkField(
                                item.id,
                                'format',
                                e.target.value as WorkFormat
                              )
                            }
                            className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.12)] text-xs text-[#F6EFE9]"
                          >
                            {FORMATS.map((fmt) => (
                              <option key={fmt} value={fmt}>
                                {fmt}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-2">
                          <label className="inline-flex items-center gap-1.5 text-xs text-[#A69D95] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={item.featured}
                              onChange={(e) =>
                                updateWorkField(item.id, 'featured', e.target.checked)
                              }
                              className="w-3.5 h-3.5 accent-[#FF5A1F]"
                            />
                            <span>Hero</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => handleDeleteWorkItem(item.id, item.title)}
                            aria-label={`Delete ${item.title}`}
                            className="w-9 h-9 rounded-full border border-[rgba(255,232,214,0.14)] text-[#A69D95] hover:text-[#FF8F45] hover:border-[#FF8F45]/60 flex items-center justify-center cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Media URLs & direct upload buttons for existing items */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={item.videoUrl}
                              aria-label={`Video URL for ${item.title}`}
                              placeholder="No video attached yet — upload or paste URL"
                              onChange={(e) =>
                                updateWorkField(item.id, 'videoUrl', e.target.value)
                              }
                              className={`flex-1 min-w-0 min-h-[38px] px-3 rounded-xl bg-[#110D0B] border text-xs ${
                                missingVideo
                                  ? 'border-[#FF5A1F]/40 text-[#F6EFE9]'
                                  : 'border-[rgba(255,232,214,0.12)] text-[#A69D95]'
                              }`}
                            />
                            <label className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#211914] border border-[rgba(255,232,214,0.18)] text-xs font-semibold text-[#F6EFE9] hover:border-[#FF8F45] cursor-pointer shrink-0">
                              <Film className="w-3.5 h-3.5 text-[#FF8F45]" />
                              <span>
                                {isUploadingItemVideo && uploadProgress
                                  ? `${uploadProgress.percent}%`
                                  : isUploadingItemVideo
                                    ? 'Uploading...'
                                    : item.videoUrl
                                      ? 'Replace'
                                      : 'Upload video'}
                              </span>
                              <input
                                type="file"
                                accept="video/mp4,video/webm,video/quicktime"
                                className="sr-only"
                                disabled={uploadingVideo}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    handleUploadFile(file, {
                                      scope: 'item',
                                      id: item.id,
                                      kind: 'video',
                                    });
                                  }
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                          {isUploadingItemVideo && uploadProgress && (
                            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[#A69D95] tabular-nums">
                              <span>
                                {formatFileSize(uploadProgress.loadedBytes)} /{' '}
                                {formatFileSize(uploadProgress.totalBytes)} (
                                {uploadProgress.percent}%)
                              </span>
                              <button
                                type="button"
                                onClick={handleCancelVideoUpload}
                                className="text-[#FF8F45] hover:text-[#F6EFE9] font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={item.posterUrl}
                            aria-label={`Poster URL for ${item.title}`}
                            placeholder="Poster image URL (optional)"
                            onChange={(e) =>
                              updateWorkField(item.id, 'posterUrl', e.target.value)
                            }
                            className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.12)] text-xs text-[#A69D95]"
                          />
                          <label className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#211914] border border-[rgba(255,232,214,0.18)] text-xs font-semibold text-[#F6EFE9] hover:border-[#FF8F45] cursor-pointer shrink-0">
                            <Upload className="w-3.5 h-3.5 text-[#FF8F45]" />
                            <span>
                              {isUploadingItemPoster ? 'Uploading...' : 'Image'}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="sr-only"
                              disabled={isUploadingItemPoster}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  handleUploadFile(file, {
                                    scope: 'item',
                                    id: item.id,
                                    kind: 'poster',
                                  });
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'pricing' && (
            <div className="rounded-[24px] bg-[#171210] border border-[rgba(255,232,214,0.14)] p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="plan-name-input"
                    className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                  >
                    Plan name
                  </label>
                  <input
                    id="plan-name-input"
                    type="text"
                    value={draft.pricingPlan.name}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        pricingPlan: { ...prev.pricingPlan, name: e.target.value },
                      }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="plan-price-input"
                    className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                  >
                    Price display
                  </label>
                  <input
                    id="plan-price-input"
                    type="text"
                    value={draft.pricingPlan.price}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        pricingPlan: { ...prev.pricingPlan, price: e.target.value },
                      }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="plan-subtitle-input"
                    className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                  >
                    Plan subtitle
                  </label>
                  <input
                    id="plan-subtitle-input"
                    type="text"
                    value={draft.pricingPlan.subtitle}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        pricingPlan: { ...prev.pricingPlan, subtitle: e.target.value },
                      }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="plan-cta-input"
                    className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                  >
                    Button text
                  </label>
                  <input
                    id="plan-cta-input"
                    type="text"
                    value={draft.pricingPlan.ctaLabel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        pricingPlan: { ...prev.pricingPlan, ctaLabel: e.target.value },
                      }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                  />
                </div>
              </div>

              {/* Ad types list */}
              <div>
                <p className="text-xs font-semibold text-[#A69D95] mb-2">
                  Kinds of ads you create (listed under {draft.pricingPlan.name})
                </p>
                <div className="space-y-2">
                  {draft.pricingPlan.adTypes.map((adType, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={adType}
                        aria-label={`Ad type ${idx + 1}`}
                        onChange={(e) => {
                          const updated = [...draft.pricingPlan.adTypes];
                          updated[idx] = e.target.value;
                          setDraft((prev) => ({
                            ...prev,
                            pricingPlan: { ...prev.pricingPlan, adTypes: updated },
                          }));
                        }}
                        className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                      />
                      <button
                        type="button"
                        aria-label={`Remove ad type ${idx + 1}`}
                        onClick={() => {
                          const updated = draft.pricingPlan.adTypes.filter(
                            (_, i) => i !== idx
                          );
                          setDraft((prev) => ({
                            ...prev,
                            pricingPlan: { ...prev.pricingPlan, adTypes: updated },
                          }));
                        }}
                        className="w-9 h-9 rounded-full border border-[rgba(255,232,214,0.14)] text-[#A69D95] hover:text-[#FF8F45] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={newAdType}
                    onChange={(e) => setNewAdType(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddAdType();
                      }
                    }}
                    aria-label="Add a new ad type"
                    placeholder="Add another ad type..."
                    className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                  />
                  <button
                    type="button"
                    onClick={handleAddAdType}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#211914] border border-[rgba(255,232,214,0.18)] text-xs font-semibold text-[#F6EFE9] hover:border-[#FF8F45] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              <label className="inline-flex items-center gap-2.5 text-sm text-[#F6EFE9] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.siteConfig.showPricing}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      siteConfig: { ...prev.siteConfig, showPricing: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-[#FF5A1F]"
                />
                <span>Also show Price section on the Home page</span>
              </label>
              <p className="text-xs text-[#A69D95] -mt-3">
                Your custom price card always appears on the Price section (/our-works#pricing). Check the box above to also display it directly on the Home page.
              </p>

              <div className="pt-2 flex justify-end">
                <ActionPillButton
                  type="button"
                  onClick={() => handleSaveAll('Pricing plan updated.')}
                  disabled={saving || uploadingVideo}
                  variant="primary"
                  compact
                  data-testid="save-pricing-btn"
                >
                  {saving ? 'Saving...' : 'Save pricing'}
                </ActionPillButton>
              </div>
            </div>
          )}

          {tab === 'site' && (
            <div className="rounded-[24px] bg-[#171210] border border-[rgba(255,232,214,0.14)] p-5 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="site-agency-name"
                    className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                  >
                    Agency name
                  </label>
                  <input
                    id="site-agency-name"
                    type="text"
                    value={draft.siteConfig.agencyName}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        siteConfig: { ...prev.siteConfig, agencyName: e.target.value },
                      }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="site-email"
                    className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                  >
                    Email
                  </label>
                  <input
                    id="site-email"
                    type="text"
                    value={draft.siteConfig.email}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        siteConfig: { ...prev.siteConfig, email: e.target.value },
                      }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="site-tiktok"
                    className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                  >
                    TikTok handle
                  </label>
                  <input
                    id="site-tiktok"
                    type="text"
                    value={draft.siteConfig.tiktokHandle}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        siteConfig: { ...prev.siteConfig, tiktokHandle: e.target.value },
                      }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="site-instagram"
                    className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                  >
                    Instagram handle
                  </label>
                  <input
                    id="site-instagram"
                    type="text"
                    value={draft.siteConfig.instagramHandle}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        siteConfig: {
                          ...prev.siteConfig,
                          instagramHandle: e.target.value,
                        },
                      }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="site-x"
                    className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                  >
                    X (Twitter) handle
                  </label>
                  <input
                    id="site-x"
                    type="text"
                    value={draft.siteConfig.xHandle}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        siteConfig: { ...prev.siteConfig, xHandle: e.target.value },
                      }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="site-whatsapp"
                    className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                  >
                    WhatsApp number (with country code, no +)
                  </label>
                  <input
                    id="site-whatsapp"
                    type="text"
                    value={draft.siteConfig.whatsappNumber}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        siteConfig: { ...prev.siteConfig, whatsappNumber: e.target.value },
                      }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="site-telegram"
                    className="block text-xs font-semibold text-[#A69D95] mb-1.5"
                  >
                    Telegram username
                  </label>
                  <input
                    id="site-telegram"
                    type="text"
                    value={draft.siteConfig.telegramUsername}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        siteConfig: {
                          ...prev.siteConfig,
                          telegramUsername: e.target.value,
                        },
                      }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#110D0B] border border-[rgba(255,232,214,0.14)] text-sm text-[#F6EFE9]"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <ActionPillButton
                  type="button"
                  onClick={() => handleSaveAll('Site & social details saved.')}
                  disabled={saving || uploadingVideo}
                  variant="primary"
                  compact
                  data-testid="save-site-btn"
                >
                  {saving ? 'Saving...' : 'Save site details'}
                </ActionPillButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
