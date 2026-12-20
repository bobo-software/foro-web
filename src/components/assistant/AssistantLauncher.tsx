import { LuLock, LuSparkles, LuX } from 'react-icons/lu';
import { useAssistantStore } from '../../stores/data/AssistantStore';
import { useActiveBusinessId, useAssistantBootstrap } from './AssistantProvider';
import { AssistantPanel } from './AssistantPanel';

/** Floating chat launcher + panel, mounted once inside AppLayout. */
export function AssistantLauncher() {
  useAssistantBootstrap();
  const businessId = useActiveBusinessId();
  const panelOpen = useAssistantStore((s) => s.panelOpen);
  const setPanelOpen = useAssistantStore((s) => s.setPanelOpen);
  const access = useAssistantStore((s) => s.access);

  if (businessId == null) return null;

  const locked = Boolean(access && (access.locked || !access.enabled));

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3 print:hidden">
      {panelOpen && <AssistantPanel onClose={() => setPanelOpen(false)} />}
      <button
        type="button"
        onClick={() => setPanelOpen(!panelOpen)}
        aria-label={panelOpen ? 'Close AI Assistant' : 'Open AI Assistant'}
        aria-expanded={panelOpen}
        title="AI Assistant"
        className="relative inline-flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 hover:bg-indigo-700 transition-all hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2"
      >
        {panelOpen ? <LuX className="h-5 w-5" /> : <LuSparkles className="h-5 w-5" />}
        {locked && !panelOpen && (
          <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-700 text-white ring-2 ring-white dark:ring-slate-800">
            <LuLock className="h-2.5 w-2.5" />
          </span>
        )}
      </button>
    </div>
  );
}

export default AssistantLauncher;
