export interface FunctionItemDto {
  id: string;
  name: string;
  description: string | null;
  projects_count: number;
  users_count: number;
  created_at: Date;
  updated_at: Date;
}

export interface ProjectItemDto {
  id: string;
  project_name: string;
  function_id: string;
  division: string;
  description: string | null;
  image_url: string | null;
  team_leader: { id: string; name: string; email: string } | null;
  manager: { id: string; name: string; email: string } | null;
  vp: { id: string; name: string; email: string } | null;
  applications_count: number;
  members_count: number;
  created_at: Date;
  updated_at: Date;
}

export class ProjectMapper {
  static toFunctionDto(item: any): FunctionItemDto {
    return {
      id: item.id,
      name: item.name,
      description: item.description ?? null,
      projects_count: item._count?.projects ?? 0,
      users_count: item._count?.users ?? 0,
      created_at: item.created_at,
      updated_at: item.updated_at
    };
  }

  static toProjectDto(item: any): ProjectItemDto {
    return {
      id: item.id,
      project_name: item.project_name,
      function_id: item.function_id,
      division: item.function?.name ?? '',
      description: item.description ?? null,
      image_url: item.image_url ?? null,
      team_leader: item.team_leader
        ? { id: item.team_leader.id, name: item.team_leader.name, email: item.team_leader.email }
        : null,
      manager: item.manager
        ? { id: item.manager.id, name: item.manager.name, email: item.manager.email }
        : null,
      vp: item.vp
        ? { id: item.vp.id, name: item.vp.name, email: item.vp.email }
        : null,
      applications_count: item._count?.applications ?? 0,
      members_count: item._count?.members ?? 0,
      created_at: item.created_at,
      updated_at: item.updated_at
    };
  }
}

export default ProjectMapper;
