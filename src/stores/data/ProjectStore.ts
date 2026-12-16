import { create } from 'zustand';
import ProjectService from '../../services/projectService';
import { useBusinessStore } from './BusinessStore';
import type { Project } from '../../types/project';

interface ProjectState {
  /** Cached project lists keyed by company id */
  cache: Record<number, Project[]>;
  fetchProjectsForCompany: (companyId: number) => Promise<Project[]>;
  findProjectById: (projectId: number) => Promise<Project | null>;
  /** Create a project for a company and add it to that company's cache. */
  createProject: (companyId: number, name: string) => Promise<Project>;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  cache: {},

  fetchProjectsForCompany: async (companyId: number) => {
    const businessId = useBusinessStore.getState().currentBusiness?.id;
    const where: Record<string, unknown> = { company_id: companyId };
    if (businessId != null) where.business_id = businessId;
    const list = await ProjectService.findAll({
      where,
      orderBy: 'name',
      orderDirection: 'ASC',
      limit: 500,
    });
    set((s) => ({ cache: { ...s.cache, [companyId]: list } }));
    return list;
  },

  findProjectById: (projectId: number) => ProjectService.findById(projectId),

  createProject: async (companyId: number, name: string) => {
    const businessId = useBusinessStore.getState().currentBusiness?.id;
    const created = await ProjectService.create({
      company_id: companyId,
      name: name.trim(),
      ...(businessId != null && { business_id: businessId }),
    });
    const existing = get().cache[companyId] ?? [];
    const next = [...existing, created].sort((a, b) => a.name.localeCompare(b.name));
    set((s) => ({ cache: { ...s.cache, [companyId]: next } }));
    return created;
  },
}));
