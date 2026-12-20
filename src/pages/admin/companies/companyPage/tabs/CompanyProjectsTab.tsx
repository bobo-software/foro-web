import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuFolderPlus } from 'react-icons/lu';
import ProjectService from '@/services/projectService';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import { projectSchema } from '@/validation/schemas';
import type { CompanyTabProps } from './types';

export function CompanyProjectsTab({
  company,
  projects = [],
  selectedProjectId = 'all',
  onProjectsChange,
}: CompanyTabProps) {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [projectError, setProjectError] = useState<string | null>(null);

  const queryString = useMemo(() => {
    const params = new URLSearchParams({ company_id: String(company.id) });
    if (typeof selectedProjectId === 'number') params.set('project_id', String(selectedProjectId));
    return params.toString();
  }, [company.id, selectedProjectId]);

  const selectedProject =
    typeof selectedProjectId === 'number'
      ? projects.find((project) => project.id === selectedProjectId) ?? null
      : null;

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.id) return;
    const validation = projectSchema.safeParse({
      company_id: company.id,
      business_id: businessId ?? undefined,
      name: name.trim(),
      code: code.trim() || undefined,
      description: description.trim() || undefined,
    });
    if (!validation.success) {
      setProjectError(validation.error.issues[0]?.message ?? 'Please check your input');
      return;
    }
    setProjectError(null);
    setCreating(true);
    try {
      await ProjectService.create({
        ...validation.data,
        status: 'active',
      });
      setName('');
      setCode('');
      setDescription('');
      await onProjectsChange?.();
      toast.success('Project created');
    } catch (err) {
      setProjectError(err instanceof Error ? err.message : 'Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Projects</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {selectedProject
                ? `Working in ${selectedProject.name}. Use the project scope dropdown above to switch.`
                : 'Work across all projects or choose one in the scope dropdown above.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/app/invoices/create?${queryString}`}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white no-underline hover:bg-indigo-500"
            >
              Create invoice
            </Link>
            <Link
              to={`/app/quotations/create?${queryString}`}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white no-underline hover:bg-indigo-500"
            >
              Create quotation
            </Link>
            <Link
              to={`/app/finance/payments/create?${queryString}&company=${encodeURIComponent(company.name)}`}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white no-underline hover:bg-indigo-500"
            >
              Record payment
            </Link>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="mb-3 flex items-center gap-2">
          <span className="text-indigo-600 dark:text-indigo-400 [&>svg]:h-4 [&>svg]:w-4" aria-hidden>
            <LuFolderPlus />
          </span>
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">New project</h2>
        </div>
        <form onSubmit={handleCreateProject} className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Project name *"
            required
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Code (optional)"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={creating}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {creating ? 'Creating…' : 'Create project'}
          </button>
        </form>
        {projectError && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{projectError}</p>}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <h2 className="mb-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
          Projects ({projects.length})
        </h2>
        {projects.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No projects yet for this client.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-700">
            {projects.map((project) => (
              <li key={project.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-slate-800 dark:text-slate-200">{project.name}</p>
                    {project.status && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                        {project.status.replace('_', ' ')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {project.code ? `Code: ${project.code}` : 'No code'}
                    {project.description ? ` · ${project.description}` : ''}
                  </p>
                </div>
                {project.id != null && (
                  <Link
                    to={`/app/companies/${company.id}/projects/${project.id}`}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white no-underline hover:bg-indigo-500"
                  >
                    Open project
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default CompanyProjectsTab;
