import { Link } from 'react-router-dom';

export type PageTab = {
  label: string;
  path: string;
  isActive: boolean;
};

export function PageTabs({ tabs, ariaLabel }: { tabs: PageTab[]; ariaLabel: string }) {
  return (
    <div
      className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-700"
      role="tablist"
      aria-label={ariaLabel}
    >
      {tabs.map((tab) => (
        <Link
          key={tab.path}
          to={tab.path}
          role="tab"
          aria-selected={tab.isActive}
          className={`px-3 py-1.5 text-xs font-medium border-b-2 -mb-px transition-colors no-underline ${
            tab.isActive
              ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </div>
  );
}

export default PageTabs;
