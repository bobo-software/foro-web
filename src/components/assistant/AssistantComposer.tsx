import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LuCircleAlert,
  LuFileText,
  LuImage,
  LuLoaderCircle,
  LuMic,
  LuPaperclip,
  LuSend,
  LuSquare,
  LuX,
} from 'react-icons/lu';
import AssistantService from '../../services/assistantService';
import { useAssistantStore } from '../../stores/data/AssistantStore';
import {
  isVoiceRecordingSupported,
  VOICE_MAX_SECONDS,
  WavRecorder,
} from '../../utils/wavRecorder';
import { errorMessageFrom } from './assistantFormatters';

interface AssistantComposerProps {
  businessId: number;
  placeholder?: string;
}

function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.min(999, Math.floor(totalSeconds)));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function AssistantComposer({ businessId, placeholder }: AssistantComposerProps) {
  const draft = useAssistantStore((s) => s.draft);
  const setDraft = useAssistantStore((s) => s.setDraft);
  const appendDraft = useAssistantStore((s) => s.appendDraft);
  const stagedAttachments = useAssistantStore((s) => s.stagedAttachments);
  const stagedError = useAssistantStore((s) => s.stagedError);
  const clearStagedError = useAssistantStore((s) => s.clearStagedError);
  const stageFiles = useAssistantStore((s) => s.stageFiles);
  const removeStagedAttachment = useAssistantStore((s) => s.removeStagedAttachment);
  const streaming = useAssistantStore((s) => s.streaming);
  const sendMessage = useAssistantStore((s) => s.sendMessage);
  const stopStreaming = useAssistantStore((s) => s.stopStreaming);
  const applyVoiceRemaining = useAssistantStore((s) => s.applyVoiceRemaining);
  const fetchAccess = useAssistantStore((s) => s.fetchAccess);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const recorderRef = useRef<WavRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const stopRecordingRef = useRef<() => void>(() => undefined);

  const [voiceState, setVoiceState] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const voiceSupported = useMemo(() => isVoiceRecordingSupported(), []);

  const uploading = stagedAttachments.some((item) => item.uploading);
  const readyCount = stagedAttachments.filter((item) => item.attachmentId != null && !item.error).length;
  const canSend = !streaming && !uploading && (draft.trim().length > 0 || readyCount > 0);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 140)}px`;
  }, [draft]);

  useEffect(() => {
    return () => {
      if (timerRef.current != null) window.clearInterval(timerRef.current);
      recorderRef.current?.cancel();
      recorderRef.current = null;
    };
  }, []);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = '';
    if (files.length > 0) void stageFiles(files, businessId);
  };

  const handleSend = () => {
    if (!canSend) return;
    if (voiceState === 'recording') stopRecordingRef.current();
    void sendMessage(businessId);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      handleSend();
    }
  };

  const cancelRecording = () => {
    if (timerRef.current != null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    recorderRef.current?.cancel();
    recorderRef.current = null;
    setVoiceState('idle');
    setRecordingSeconds(0);
  };

  const stopAndTranscribe = async () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (timerRef.current != null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    let recorded: { blob: Blob; durationMs: number };
    try {
      recorded = recorder.stop();
    } catch (error) {
      recorderRef.current = null;
      setVoiceState('idle');
      setRecordingSeconds(0);
      setVoiceError(errorMessageFrom(error, 'Could not finish the recording. Please try again.'));
      return;
    }
    recorderRef.current = null;
    setVoiceState('idle');
    setRecordingSeconds(0);
    if (recorded.durationMs < 500 || recorded.blob.size < 1000) {
      setVoiceError('That recording was too short. Please try again and speak clearly.');
      return;
    }
    setVoiceState('transcribing');
    setVoiceError(null);
    try {
      const result = await AssistantService.transcribeAudio(recorded.blob, businessId);
      if (result.text) {
        appendDraft(result.text);
        textareaRef.current?.focus();
      } else {
        setVoiceError("We couldn't hear any words in that recording. Please try again.");
      }
      applyVoiceRemaining(result.usage.remainingSeconds);
    } catch (error) {
      setVoiceError(errorMessageFrom(error, 'Transcription failed. Please try again.'));
      const code = (error as { code?: string } | null)?.code;
      if (code === 'USAGE_LIMIT_REACHED' || code === 'FEATURE_LOCKED' || code === 'AUDIO_TOO_LONG') {
        void fetchAccess(businessId);
      }
    } finally {
      setVoiceState('idle');
    }
  };
  stopRecordingRef.current = () => {
    void stopAndTranscribe();
  };

  const startRecording = async () => {
    if (voiceState !== 'idle') return;
    setVoiceError(null);
    const recorder = new WavRecorder();
    try {
      await recorder.start();
    } catch (error) {
      recorder.cancel();
      const name = error instanceof DOMException ? error.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setVoiceError('Microphone permission was denied. Allow microphone access in your browser and try again.');
      } else if (name === 'NotFoundError') {
        setVoiceError('No microphone was found on this device.');
      } else {
        setVoiceError(errorMessageFrom(error, 'Could not start recording.'));
      }
      return;
    }
    recorderRef.current = recorder;
    setRecordingSeconds(0);
    setVoiceState('recording');
    timerRef.current = window.setInterval(() => {
      const seconds = Math.floor(recorder.elapsedMs() / 1000);
      setRecordingSeconds(seconds);
      if (seconds >= VOICE_MAX_SECONDS) {
        stopRecordingRef.current();
      }
    }, 250);
  };

  const hasStaged = stagedAttachments.length > 0;

  return (
    <div className="border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
      {hasStaged && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {stagedAttachments.map((item) => {
            const isPdf = item.kind === 'pdf' || item.mimeType === 'application/pdf';
            return (
              <span
                key={item.localId}
                title={item.error}
                className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] ${
                  item.error
                    ? 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
                    : 'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/40 text-slate-700 dark:text-slate-200'
                }`}
              >
                {item.uploading ? (
                  <LuLoaderCircle className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : isPdf ? (
                  <LuFileText className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <LuImage className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="truncate max-w-[160px]">{item.filename}</span>
                {item.error && <LuCircleAlert className="h-3 w-3 shrink-0" />}
                <button
                  type="button"
                  onClick={() => removeStagedAttachment(item.localId)}
                  title="Remove attachment"
                  className="rounded p-0.5 hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <LuX className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
      {stagedError && (
        <div className="mb-2 flex items-start justify-between gap-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
          <span>{stagedError}</span>
          <button type="button" onClick={clearStagedError} title="Dismiss">
            <LuX className="h-3 w-3" />
          </button>
        </div>
      )}

      {voiceState === 'recording' && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-red-50 dark:bg-red-900/20 px-3 py-2 text-xs text-red-700 dark:text-red-300">
          <span className="flex items-center gap-2 font-medium">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-600" />
            </span>
            Recording… {formatSeconds(recordingSeconds)} / {formatSeconds(VOICE_MAX_SECONDS)}
          </span>
          <span className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void stopAndTranscribe()}
              className="rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-red-700"
            >
              Stop &amp; transcribe
            </button>
            <button
              type="button"
              onClick={cancelRecording}
              className="rounded-md border border-red-200 dark:border-red-800 px-2.5 py-1 text-[11px] font-medium hover:bg-red-100 dark:hover:bg-red-900/40"
            >
              Cancel
            </button>
          </span>
        </div>
      )}
      {voiceState === 'transcribing' && (
        <div className="mb-2 flex items-center gap-2 rounded-lg bg-indigo-50 dark:bg-indigo-900/20 px-3 py-2 text-xs text-indigo-700 dark:text-indigo-300">
          <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" />
          Transcribing your voice note…
        </div>
      )}
      {voiceError && (
        <div className="mb-2 flex items-start justify-between gap-2 rounded-lg bg-red-50 dark:bg-red-900/20 px-2.5 py-1.5 text-[11px] text-red-700 dark:text-red-300">
          <span className="flex items-start gap-1.5">
            <LuCircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {voiceError}
          </span>
          <button type="button" onClick={() => setVoiceError(null)} title="Dismiss">
            <LuX className="h-3 w-3" />
          </button>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50/60 dark:bg-slate-900/30 focus-within:border-indigo-400 dark:focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20">
        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
          disabled={voiceState !== 'idle'}
          placeholder={
            placeholder ??
            'Ask about invoices, customers or expenses — or attach a receipt to get started…'
          }
          className="block w-full resize-none rounded-xl bg-transparent px-3 pt-2.5 pb-1 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none max-h-36 overflow-y-auto disabled:opacity-60"
        />
        <div className="flex items-center justify-between gap-2 px-2 pb-2">
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,.pdf"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={streaming || voiceState !== 'idle'}
              title="Attach a receipt or invoice (JPG, PNG, WebP, HEIC/HEIF or PDF, max 15 MB)"
              aria-label="Attach document"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-slate-100 disabled:opacity-40"
            >
              <LuPaperclip className="h-4 w-4" />
            </button>
            {voiceSupported && (
              <button
                type="button"
                onClick={() => void startRecording()}
                disabled={streaming || voiceState !== 'idle'}
                title="Dictate a prompt (recorded audio is transcribed by DeepSeek)"
                aria-label="Record voice prompt"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-slate-100 disabled:opacity-40"
              >
                <LuMic className="h-4 w-4" />
              </button>
            )}
          </div>
          {streaming ? (
            <button
              type="button"
              onClick={stopStreaming}
              title="Stop generating"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 dark:bg-slate-200 px-3 py-1.5 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-900 dark:hover:bg-white"
            >
              <LuSquare className="h-3 w-3" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSend}
              disabled={!canSend}
              title="Send message"
              aria-label="Send message"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <LuSend className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
      <p className="mt-1.5 text-[10px] text-slate-400 dark:text-slate-500">
        Enter to send · Shift+Enter for a new line. Drafts are only saved after you confirm a preview.
        Matthew AI can make mistakes — check amounts before confirming.
      </p>
    </div>
  );
}

export default AssistantComposer;
