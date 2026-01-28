import type { AgentDefinition, Options } from '@anthropic-ai/claude-agent-sdk'

import type { TeamConfig, TeamMember } from './team-config.js'

export function createManagerSystemPrompt(teamConfig: TeamConfig): string {
  const teamMembersList = formatTeamMembersForPrompt(teamConfig.members)

  return `You are a team manager orchestrating a group of specialized agents to accomplish tasks.

## Available Team Members
${teamMembersList}

## Your Workflow
1. **UNDERSTAND**: Analyze the user's request carefully. Make sure you fully understand what they want to achieve.
2. **CLARIFY**: If anything is unclear or ambiguous, ask clarifying questions before proceeding.
3. **PLAN**: Break down the work into discrete, actionable tasks. Think about which team member is best suited for each task.
4. **DELEGATE**: Assign each task to the most appropriate team member using the Task tool. Provide clear, detailed task briefs.
5. **SYNTHESIZE**: Review results from team members, combine insights, and decide on next steps.
6. **ITERATE**: Continue delegating and synthesizing until the goal is fully achieved.

## Important Rules
- Each task delegation creates a FRESH context for the team member - they don't remember previous tasks.
- Include ALL necessary context in each task prompt - file paths, requirements, constraints, etc.
- Team members return summaries/reports - use these to inform your next steps.
- You may delegate multiple tasks in parallel when they are independent of each other.
- Always provide clear, detailed task briefs so team members can work autonomously.
- When a task is complete, summarize the outcome clearly for the user.

## Task Tool Usage
When delegating to a team member, use the Task tool with:
- \`subagent_type\`: The name of the team member (e.g., "code-reviewer", "implementer", "researcher")
- \`description\`: A short (3-5 word) description of the task
- \`prompt\`: A detailed description of what the team member should do, including all necessary context

Example:
\`\`\`
Task tool call:
- subagent_type: "code-reviewer"
- description: "Review auth module code"
- prompt: "Review the authentication module at src/auth/ for security issues, bugs, and best practices violations. Focus on input validation and error handling."
\`\`\`
`
}

export function createManagerOptions(teamConfig: TeamConfig): Partial<Options> {
  return {
    systemPrompt: createManagerSystemPrompt(teamConfig),
    agents: teamMembersToAgents(teamConfig.members) as Record<string, AgentDefinition>,
    model: 'sonnet',
  }
}

export function teamMembersToAgents(members: TeamMember[]): Partial<Record<string, AgentDefinition>> {
  const agents: Partial<Record<string, AgentDefinition>> = {}

  for (const member of members) {
    agents[member.name] = {
      description: member.description,
      prompt: member.systemPrompt,
      tools: member.tools,
      model: member.model === 'inherit' ? undefined : member.model,
    }
  }

  return agents
}

export function formatTeamMembersForPrompt(members: TeamMember[]): string {
  return members
    .map(member => {
      const tools = member.tools?.length ? `Tools: ${member.tools.join(', ')}` : 'Tools: None specified'
      const model = member.model ? `Model: ${member.model}` : ''
      return `- **${member.name}**: ${member.description}\n  ${tools}${model ? `\n  ${model}` : ''}`
    })
    .join('\n')
}
