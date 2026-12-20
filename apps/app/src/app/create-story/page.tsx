'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRelationship } from '@/contexts/RelationshipContext';
import { useCreateImport } from '@/hooks/useData';
import { EmptyState } from '@/components/EmptyState';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { HomeEmptyIllustration } from '@/components/empty-states/HomeEmptyIllustration';
import TutorialModal from '@/components/TutorialModal';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb >= 10 ? Math.round(mb) : mb.toFixed(1)} MB`;
}

export const dynamic = 'force-dynamic';

export default function CreateStoryPage() {
  return (
    <Suspense fallback={<div className="create-story-page"><LoadingState variant="full" /></div>}>
      <CreateStoryPageInner />
    </Suspense>
  );
}

function CreateStoryPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselected = searchParams.get('collectionId');
  const { relationship, relationships, ready, error: relError } = useRelationship();
  const { create, loading: uploading, error: uploadError } = useCreateImport();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialDismissed, setTutorialDismissed] = useState(false);
  const [collectionId, setCollectionId] = useState(preselected || '');

  useEffect(() => {
    const seen = sessionStorage.getItem('memoryos_tutorial_seen');
    if (!seen) {
      setShowTutorial(true);
    }
  }, []);

  useEffect(() => {
    if (preselected) setCollectionId(preselected);
    else if (!collectionId && relationships.length === 1) setCollectionId(relationships[0].id);
  }, [preselected, relationships, collectionId]);

  useEffect(() => {
    if (ready && relationships.length === 0 && !relError) {
      router.push('/home');
    }
  }, [ready, relationships.length, relError, router]);

  const handleFileSelect = useCallback((file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['txt', 'zip'].includes(ext)) {
      alert('Unsupported file type. Please upload a TXT or ZIP file.');
      return;
    }
    if (file.size === 0) {
      alert('File is empty. Please select a valid file.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      alert('File is too large. Maximum size is 50MB.');
      return;
    }
    setSelectedFile(file);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const handleUpload = useCallback(async () => {
    if (!selectedFile || !collectionId) return;
    const result = await create(collectionId, selectedFile);
    if (result?.importId) {
      sessionStorage.setItem('memoryos_last_import_id', result.importId);
      router.push(`/create-story/processing?importId=${result.importId}`);
    }
  }, [selectedFile, collectionId, create, router]);

  const clearSelectedFile = useCallback(() => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const handleTutorialClose = useCallback(() => {
    setShowTutorial(false);
    setTutorialDismissed(true);
    sessionStorage.setItem('memoryos_tutorial_seen', 'true');
  }, []);

  if (!ready) {
    return (
      <div className="create-story-page">
        <LoadingState variant="full" />
      </div>
    );
  }

  if (relError) {
    return (
      <div className="create-story-page">
        <ErrorState message={relError.message} onRetry={() => router.push('/home')} />
      </div>
    );
  }

  return (
    <div className="create-story-page">
      <div className="create-story-hero">
        <div className="create-story-hero-content">
          <h1 className="create-story-title">Create Our Story</h1>
          <p className="create-story-subtitle">
            Import a WhatsApp export into a collection. Memories are created from that collection only.
          </p>
          <div className="create-story-hero-visual">
            <HomeEmptyIllustration />
          </div>
        </div>
      </div>

      <div className="create-story-actions">
          <div className="create-story-upload-card">
            {relationships.length > 1 && !preselected && (
              <label className="create-story-collection-field">
                Destination collection
                <select value={collectionId} onChange={(e) => setCollectionId(e.target.value)} required>
                  <option value="">Select a collection</option>
                  {relationships.map((rel) => (
                    <option key={rel.id} value={rel.id}>{rel.partnerName || 'Our Story'}</option>
                  ))}
                </select>
              </label>
            )}
            {preselected && (
              <p className="create-story-destination">
                <span className="create-story-destination-label">Importing into</span>
                <strong>{relationships.find((r) => r.id === preselected)?.partnerName || 'this collection'}</strong>
              </p>
            )}
          <div
            className={`create-story-dropzone ${dragOver ? 'create-story-dropzone-active' : ''} ${selectedFile ? 'create-story-dropzone-selected' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.zip"
              onChange={handleInputChange}
              className="create-story-file-input"
              id="create-story-file"
            />
            <label htmlFor="create-story-file" className="create-story-dropzone-label">
              {selectedFile ? (
                <>
                  <span className="create-story-dropzone-icon" aria-hidden="true">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  </span>
                  <span className="create-story-dropzone-copy">
                    <span className="create-story-dropzone-text">{selectedFile.name}</span>
                    <span className="create-story-dropzone-hint">{formatFileSize(selectedFile.size)} · Tap to change</span>
                  </span>
                </>
              ) : (
                <>
                  <span className="create-story-dropzone-icon" aria-hidden="true">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                  </span>
                  <span className="create-story-dropzone-copy">
                    <span className="create-story-dropzone-text">Upload Chat</span>
                    <span className="create-story-dropzone-hint">Tap to choose a WhatsApp export</span>
                  </span>
                  <span className="create-story-formats">
                    <span>TXT</span>
                    <span>ZIP</span>
                    <span>Up to 50 MB</span>
                  </span>
                </>
              )}
            </label>
            {selectedFile && (
              <button type="button" className="create-story-file-clear" onClick={clearSelectedFile}>
                Remove file
              </button>
            )}
          </div>

          <div className="create-story-actions-row">
            <button
              className="btn btn-primary btn-lg"
              onClick={handleUpload}
              disabled={!selectedFile || uploading || !collectionId}
            >
              {uploading ? 'Uploading...' : 'Start Analysis'}
            </button>
            <button
              className="btn btn-secondary create-story-help"
              onClick={() => setShowTutorial(true)}
            >
              How to Upload
            </button>
          </div>

          {uploadError && (
            <div className="create-story-error">
              <ErrorState message={uploadError.message} onRetry={handleUpload} />
            </div>
          )}
        </div>

        <p className="create-story-privacy">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          <span>Your conversation stays private. Processed for your MemoryOS experience only.</span>
        </p>
      </div>

      {showTutorial && (
        <TutorialModal onClose={handleTutorialClose} />
      )}
    </div>
  );
}
