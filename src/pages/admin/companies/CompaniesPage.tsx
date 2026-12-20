import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppDataTable, type AppDataTableColumn } from '@/components/elements/AppDataTable';
import {
  TableCount,
  TableCreateButton,
  TableFilterSelect,
  TableSearchInput,
  TableToolbarEnd,
  TableToolbarStart,
} from '@/components/elements/AppTableToolbar';
import { CompanyLogo } from '@/components/elements/CompanyLogo';
import useAuthStore from '@/stores/data/AuthStore';
import { useCompanyStore } from '@/stores/data/CompanyStore';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import { useAutoRefresh, useProjectId, useSubscriptionLimits } from '@/hooks';
import type { Company, CompanyType } from '@/types/company';
import { COMPANY_TYPE_LABELS } from '@/types/company';

const companyColumns: AppDataTableColumn<Company>[] = [
  {
    id: 'name',
    header: 'Name',
    cellClassName: 'font-medium text-slate-800 dark:text-slate-100',
    render: (c) => (
      <span className="inline-flex items-center gap-2.5">
        <CompanyLogo path={c.logo_url} name={c.name} size="sm" />
        <span>{c.name}</span>
        {c.is_owner_company && (
          <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
            Business
          </span>
        )}
        {c.linked_business_id != null && (
          <span
            className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
            title="Linked to their Foro business"
          >
            Linked on Foro
          </span>
        )}
      </span>
    ),
  },
  {
    id: 'email',
    header: 'Email',
    cellClassName: 'text-slate-600 dark:text-slate-300',
    render: (c) => c.email ?? '—',
  },
  {
    id: 'phone',
    header: 'Phone',
    cellClassName: 'text-slate-600 dark:text-slate-300',
    render: (c) => c.phone ?? '—',
  },
  {
    id: 'tax_id',
    header: 'Tax ID',
    cellClassName: 'text-slate-600 dark:text-slate-300',
    render: (c) => c.tax_id ?? '—',
  },
  {
    id: 'company_type',
    header: 'Type',
    cellClassName: 'text-slate-600 dark:text-slate-300',
    render: (c) => COMPANY_TYPE_LABELS[(c.company_type ?? 'customer') as CompanyType],
  },
];

export function CompaniesPage() {
  const navigate = useNavigate();
  const isSuperAdmin = useAuthStore((s) => s.sessionUser?.isSuperAdmin);
  const { companies, loading, error, fetchCompanies } = useCompanyStore();
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const projectId = useProjectId();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CompanyType>('all');
  const { tier, limits } = useSubscriptionLimits();

  const clientCompanyCount = useMemo(
    () => companies.filter((c) => !c.is_owner_company).length,
    [companies]
  );
  const atCompanyLimit = clientCompanyCount >= limits.companies;

  useEffect(() => {
    fetchCompanies();
  }, [fetchCompanies, businessId]);

  useAutoRefresh(projectId, 'companies', fetchCompanies);

  const filteredCompanies = useMemo(() => {
    return companies.filter((c) => {
      if (typeFilter !== 'all') {
        const type = c.company_type ?? 'customer';
        if (typeFilter === 'customer' && type !== 'customer' && type !== 'both') return false;
        if (typeFilter === 'supplier' && type !== 'supplier' && type !== 'both') return false;
        if (typeFilter === 'both' && type !== 'both') return false;
      }
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        c.name?.toLowerCase().includes(q) ||
        c.company_name?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q) ||
        c.tax_id?.toLowerCase().includes(q)
      );
    });
  }, [companies, search, typeFilter]);

  const companiesEmptyMessage = search.trim() ? 'No clients match your search.' : 'No clients yet.';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Clients</h1>
        <p className="text-slate-500 dark:text-slate-400">
          {isSuperAdmin ? 'Every client company on Foro.' : 'Manage your clients'}
        </p>
      </div>
      {!isSuperAdmin && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {clientCompanyCount} of {limits.companies} companies used on your plan.
        </p>
      )}

      <AppDataTable<Company>
        toolbar={
          <>
            <TableToolbarStart>
              <TableSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search clients…"
                ariaLabel="Search clients"
              />
              <TableFilterSelect
                value={typeFilter}
                onChange={(value) => setTypeFilter(value as 'all' | CompanyType)}
                options={[
                  { value: 'all', label: 'All types' },
                  { value: 'customer', label: 'Customers' },
                  { value: 'supplier', label: 'Suppliers' },
                  { value: 'both', label: 'Both' },
                ]}
                ariaLabel="Filter clients by type"
              />
            </TableToolbarStart>
            <TableToolbarEnd>
              <TableCount count={filteredCompanies.length} noun="client" loading={loading} />
              {!isSuperAdmin && atCompanyLimit ? (
                <Link
                  to="/app/billing"
                  title={`${tier === 'free' ? 'Free' : tier} plan is limited to ${limits.companies} companies — upgrade to add more`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 no-underline hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600"
                >
                  Limit reached — upgrade
                </Link>
              ) : (
                <TableCreateButton to="/app/companies/create" label="Add client" />
              )}
            </TableToolbarEnd>
          </>
        }
        columns={companyColumns}
        data={filteredCompanies}
        loading={loading}
        getRowKey={(row, index) => row.id ?? `company-${index}`}
        onRowClick={(c) => {
          if (c.id != null) navigate(`/app/companies/${c.id}`);
        }}
        error={error}
        emptyMessage={companiesEmptyMessage}
      />
    </div>
  );
}
