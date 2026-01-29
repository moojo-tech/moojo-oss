import fs from 'fs'
import { z } from 'zod'

export const TeamMember = z.object({
  name: z.string(),
  description: z.string(),
  systemPrompt: z.string(),
  tools: z.array(z.string()).optional(),
  model: z.enum(['sonnet', 'opus', 'haiku', 'inherit']).optional(),
  contextFilePath: z.string().optional(),
})
export type TeamMember = z.infer<typeof TeamMember>

export const TeamConfig = z.object({
  members: z.array(TeamMember),
})
export type TeamConfig = z.infer<typeof TeamConfig>

export function loadTeamConfig(configPath: string): TeamConfig {
  const content = fs.readFileSync(configPath, 'utf-8')
  const parsed = JSON.parse(content)
  return TeamConfig.parse(parsed)
}
