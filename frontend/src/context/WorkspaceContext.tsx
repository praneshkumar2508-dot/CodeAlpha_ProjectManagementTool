import React, { createContext, useContext, useState, useEffect } from 'react';
import { Workspace, Project } from '../types';
import { projectService } from '../services/projects';
import { useAuth } from './AuthContext';
import { wsClient } from '../services/websocket';

interface WorkspaceContextType {
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  projects: Project[];
  activeProject: Project | null;
  isLoading: boolean;
  setActiveWorkspace: (ws: Workspace) => void;
  setActiveProject: (proj: Project | null) => void;
  refreshWorkspaces: () => Promise<Workspace[]>;
  refreshProjects: () => Promise<Project[]>;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspace, setActiveWorkspaceState] = useState<Workspace | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProject, setActiveProjectState] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshWorkspaces = async (): Promise<Workspace[]> => {
    if (!user) return [];
    try {
      const data = await projectService.getWorkspaces();
      setWorkspaces(data);
      if (data.length > 0 && !activeWorkspace) {
        const prodWs = data.find((w) => !w.is_sandbox && !w.is_practice);
        setActiveWorkspaceState(prodWs || data[0]);
      }
      return data;
    } catch (err) {
      console.error('Failed to load workspaces:', err);
      return [];
    }
  };

  const refreshProjects = async (): Promise<Project[]> => {
    if (!activeWorkspace) return [];
    try {
      const data = await projectService.getProjects({ workspace_id: activeWorkspace.id });
      setProjects(data);
      if (data.length > 0 && !activeProject) {
        setActiveProjectState(data[0]);
      }
      return data;
    } catch (err) {
      console.error('Failed to load projects:', err);
      return [];
    }
  };

  useEffect(() => {
    if (user) {
      refreshWorkspaces().finally(() => setIsLoading(false));
    }
  }, [user]);

  useEffect(() => {
    if (activeWorkspace) {
      refreshProjects();
    }
  }, [activeWorkspace]);

  useEffect(() => {
    if (activeProject) {
      wsClient.joinProject(activeProject.id);
      return () => {
        wsClient.leaveProject(activeProject.id);
      };
    }
  }, [activeProject]);

  const setActiveWorkspace = (ws: Workspace) => {
    setActiveWorkspaceState(ws);
    setActiveProjectState(null);
  };

  const setActiveProject = (proj: Project | null) => {
    setActiveProjectState(proj);
  };

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        projects,
        activeProject,
        isLoading,
        setActiveWorkspace,
        setActiveProject,
        refreshWorkspaces,
        refreshProjects
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = () => {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
};

