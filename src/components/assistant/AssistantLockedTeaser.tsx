import { LuSparkles } from 'react-icons/lu';
import type { AssistantAccessState } from '../../types/assistant';

interface AssistantLockedTeaserProps {
  access?: AssistantAccessState | null;
  compact?: boolean;
  onUpgradeClick?: () => void;
}

/**
 * Shown only when the assistant is unavailable (e.g. the server kill switch is
 * off). Every plan tier has access with tier-based monthly allowances, so
 * non-Gold users get the real workspace plus upgrade prompts in the usage meter.
 */
export function AssistantLockedTeaser({ compact = false }: AssistantLockedTeaserProps) {
  if (compact) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-slate-600 dark:text-slate-300">
        <LuSparkles className="h-6 w-6 text-slate-400" />
        <p className="text-sm font-medium">The AI Assistant is currently unavailable.</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Please try again later or contact support if this persists.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <div className="flex w-full max-w-md flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 text-center text-slate-600 dark:text-slate-300 shadow-sm">
        <LuSparkles className="h-6 w-6 text-slate-400" />
        <p className="text-sm font-medium">The AI Assistant is currently unavailable.</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Please try again later or contact support if this persists.
        </p>
      </div>
    </div>
  );
}

export default AssistantLockedTeaser;
