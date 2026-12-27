import fs from 'fs';
import path from 'path';

export interface ParsedPlatformGuide {
  title: string;
  allowedRoles: string[];
  targetRoute: string;
  content: string;
  keywords: string[];
}

export function resolvePlatformGuideDir(): string | null {
  const candidateDirs = [
    path.resolve(process.cwd(), 'docs/platform-guide'),
    path.resolve(process.cwd(), '../docs/platform-guide')
  ];
  return candidateDirs.find((d) => fs.existsSync(d)) ?? null;
}

export function parsePlatformGuideMarkdown(file: string, raw: string): ParsedPlatformGuide {
  const match = raw.match(/^---\s*([\s\S]*?)\s*---\s*([\s\S]*)$/);
  let title = path.basename(file, '.md').replace(/^\d+-/, '').replace(/-/g, ' ');
  let allowedRoles = ['ALL'];
  let targetRoute = '/';
  let content = raw;

  if (match) {
    const yamlContent = match[1];
    content = match[2].trim();

    const titleMatch = yamlContent.match(/title:\s*["']?([^"'\n\r]+)["']?/);
    if (titleMatch) title = titleMatch[1].trim();

    const routeMatch = yamlContent.match(/target_route:\s*["']?([^"'\n\r]+)["']?/);
    if (routeMatch) targetRoute = routeMatch[1].trim();

    const rolesMatch = yamlContent.match(/allowed_roles:\s*\[(.*?)\]/);
    if (rolesMatch) {
      allowedRoles = rolesMatch[1]
        .split(',')
        .map((r) => r.replace(/["'\s]/g, ''))
        .filter(Boolean);
    }
  }

  const titleWords = title.toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
  const fileWords = file.toLowerCase().replace('.md', '').split(/[-_]/).filter((w) => w.length >= 3);
  const keywords = Array.from(new Set([...titleWords, ...fileWords]));

  return { title, allowedRoles, targetRoute, content, keywords };
}
