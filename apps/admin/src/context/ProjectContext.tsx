import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ProjectSummary } from '@monitor/shared';
import { fetchProjects } from '../lib/api';

type ProjectContextValue = {
  projects: ProjectSummary[];
  currentProject: ProjectSummary | null;
  currentProjectId: string;
  loading: boolean;
  error: string | null;
  setCurrentProjectId: (projectId: string) => void;
};

const ProjectContext = createContext<ProjectContextValue | null>(null);

const STORAGE_KEY = 'admin.currentProjectId';

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [currentProjectId, setCurrentProjectIdState] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchProjects()
      .then((data) => {
        if (!active) return;
        setProjects(data);

        const saved = window.localStorage.getItem(STORAGE_KEY) ?? '';
        const fallback = data[0]?.id ?? '';
        const nextCurrent = data.some((item) => item.id === saved) ? saved : fallback;
        setCurrentProjectIdState(nextCurrent);
      })
      .catch((nextError: Error) => {
        if (!active) return;
        setError(nextError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function setCurrentProjectId(projectId: string) {
    setCurrentProjectIdState(projectId);
    window.localStorage.setItem(STORAGE_KEY, projectId);
  }

  const currentProject = useMemo(
    () => projects.find((item) => item.id === currentProjectId) ?? projects[0] ?? null,
    [projects, currentProjectId],
  );

  const value = useMemo<ProjectContextValue>(
    () => ({
      projects,
      currentProject,
      currentProjectId: currentProject?.id ?? '',
      loading,
      error,
      setCurrentProjectId,
    }),
    [projects, currentProject, loading, error],
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProjectContext() {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error('useProjectContext must be used within ProjectProvider');
  }

  return context;
}
