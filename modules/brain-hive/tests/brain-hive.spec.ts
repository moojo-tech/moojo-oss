import fs from 'fs'
import os from 'os'
import path from 'path'

import { createManagerSystemPrompt, formatTeamMembersForPrompt, teamMembersToAgents } from '../src/manager-agent.js'
import { type TeamMember, loadTeamConfig, TeamConfig } from '../src/team-config.js'

describe('team-config', () => {
  const sampleMembers: TeamMember[] = [
    {
      name: 'test-reviewer',
      description: 'A test code reviewer',
      systemPrompt: 'You are a test reviewer',
      tools: ['Read', 'Grep'],
      model: 'haiku',
    },
    {
      name: 'test-implementer',
      description: 'A test implementer',
      systemPrompt: 'You are a test implementer',
      tools: ['Read', 'Write', 'Edit'],
      model: 'sonnet',
    },
  ]

  describe('TeamConfigSchema', () => {
    test('validates valid team config', () => {
      const config = { members: sampleMembers }
      const result = TeamConfig.parse(config)
      expect(result.members).toHaveLength(2)
    })

    test('rejects invalid model value', () => {
      const invalidConfig = {
        members: [
          {
            name: 'test',
            description: 'test',
            systemPrompt: 'test',
            model: 'invalid-model',
          },
        ],
      }
      expect(() => TeamConfig.parse(invalidConfig)).toThrow()
    })
  })

  describe('loadTeamConfig', () => {
    test('loads team config from file', () => {
      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thoughtwave-test-'))
      const configPath = path.join(tempDir, 'team.json')
      const testConfig = {
        members: [
          {
            name: 'temp-agent',
            description: 'A temporary test agent',
            systemPrompt: 'You are a temporary agent',
            tools: ['Read', 'Write'],
            model: 'sonnet',
          },
        ],
      }
      fs.writeFileSync(configPath, JSON.stringify(testConfig))

      try {
        const config = loadTeamConfig(configPath)

        expect(config.members).toBeDefined()
        expect(config.members).toHaveLength(1)
        expect(config.members[0].name).toBe('temp-agent')
        expect(config.members[0].description).toBe('A temporary test agent')
        expect(config.members[0].systemPrompt).toBe('You are a temporary agent')
      } finally {
        fs.rmSync(tempDir, { recursive: true })
      }
    })
  })

  describe('teamMembersToAgents', () => {
    test('converts team members to agent definitions', () => {
      const agents = teamMembersToAgents(sampleMembers)

      expect(Object.keys(agents)).toEqual(['test-reviewer', 'test-implementer'])

      expect(agents['test-reviewer']).toEqual({
        description: 'A test code reviewer',
        prompt: 'You are a test reviewer',
        tools: ['Read', 'Grep'],
        model: 'haiku',
      })

      expect(agents['test-implementer']).toEqual({
        description: 'A test implementer',
        prompt: 'You are a test implementer',
        tools: ['Read', 'Write', 'Edit'],
        model: 'sonnet',
      })
    })

    test('handles inherit model value', () => {
      const members: TeamMember[] = [
        {
          name: 'test',
          description: 'test',
          systemPrompt: 'test',
          model: 'inherit',
        },
      ]

      const agents = teamMembersToAgents(members)
      expect(agents['test']?.model).toBeUndefined()
    })
  })

  describe('formatTeamMembersForPrompt', () => {
    test('formats team members for prompt display', () => {
      const formatted = formatTeamMembersForPrompt(sampleMembers)

      expect(formatted).toContain('**test-reviewer**')
      expect(formatted).toContain('A test code reviewer')
      expect(formatted).toContain('Tools: Read, Grep')
      expect(formatted).toContain('Model: haiku')

      expect(formatted).toContain('**test-implementer**')
      expect(formatted).toContain('A test implementer')
      expect(formatted).toContain('Tools: Read, Write, Edit')
      expect(formatted).toContain('Model: sonnet')
    })
  })
})

describe('manager-agent', () => {
  describe('createManagerSystemPrompt', () => {
    test('creates system prompt with team members', () => {
      const config = {
        members: [
          {
            name: 'test-agent',
            description: 'A test agent',
            systemPrompt: 'You are a test agent',
            tools: ['Read'],
            model: 'haiku' as const,
          },
        ],
      }

      const prompt = createManagerSystemPrompt(config)

      expect(prompt).toContain('team manager')
      expect(prompt).toContain('**test-agent**')
      expect(prompt).toContain('A test agent')
      expect(prompt).toContain('UNDERSTAND')
      expect(prompt).toContain('CLARIFY')
      expect(prompt).toContain('PLAN')
      expect(prompt).toContain('DELEGATE')
      expect(prompt).toContain('SYNTHESIZE')
      expect(prompt).toContain('ITERATE')
    })
  })
})
