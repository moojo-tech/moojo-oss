import fs from 'fs'
import os from 'os'
import path from 'path'

import {
  buildMemberPrompt,
  createChiefOfStaffSystemPrompt,
  formatTeamMembersForPrompt,
  teamMemberGuardrails,
  teamMembersToAgents,
} from '../src/chief-of-staff-agent.js'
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

    test('accepts member with contextFilePath', () => {
      const config = {
        members: [
          {
            name: 'test',
            description: 'test',
            systemPrompt: 'test',
            contextFilePath: '/path/to/context.md',
          },
        ],
      }
      const result = TeamConfig.parse(config)
      expect(result.members[0].contextFilePath).toBe('/path/to/context.md')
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
        prompt: teamMemberGuardrails + 'You are a test reviewer',
        tools: ['Read', 'Grep'],
        model: 'haiku',
      })

      expect(agents['test-implementer']).toEqual({
        description: 'A test implementer',
        prompt: teamMemberGuardrails + 'You are a test implementer',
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

    test('augments prompt with context file instructions when contextFilePath exists', () => {
      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thoughtwave-test-'))
      const contextFilePath = path.join(tempDir, 'context.md')
      fs.writeFileSync(contextFilePath, '# Context')

      try {
        const members: TeamMember[] = [
          {
            name: 'test-agent',
            description: 'A test agent',
            systemPrompt: 'You are a test agent',
            contextFilePath,
          },
        ]

        const agents = teamMembersToAgents(members)
        expect(agents['test-agent']?.prompt).toContain(contextFilePath)
        expect(agents['test-agent']?.prompt).toContain('MUST read the file')
        expect(agents['test-agent']?.prompt).toContain('You are a test agent')
      } finally {
        fs.rmSync(tempDir, { recursive: true })
      }
    })

    test('does not add context file instruction when contextFilePath does not exist', () => {
      const members: TeamMember[] = [
        {
          name: 'test-agent',
          description: 'A test agent',
          systemPrompt: 'You are a test agent',
          contextFilePath: '/nonexistent/path/to/context.md',
        },
      ]

      const agents = teamMembersToAgents(members)
      // Should have guardrails but no context file instruction
      expect(agents['test-agent']?.prompt).toBe(teamMemberGuardrails + 'You are a test agent')
    })
  })

  describe('buildMemberPrompt', () => {
    test('prepends guardrails when contextFilePath is not set', () => {
      const member: TeamMember = {
        name: 'test',
        description: 'test',
        systemPrompt: 'You are a test agent',
      }

      const prompt = buildMemberPrompt(member)
      expect(prompt).toBe(teamMemberGuardrails + 'You are a test agent')
    })

    test('prepends guardrails when contextFilePath does not exist', () => {
      const member: TeamMember = {
        name: 'test',
        description: 'test',
        systemPrompt: 'You are a test agent',
        contextFilePath: '/nonexistent/path/INSTRUCTIONS.md',
      }

      const prompt = buildMemberPrompt(member)
      expect(prompt).toBe(teamMemberGuardrails + 'You are a test agent')
    })

    test('prepends guardrails and context file instructions when contextFilePath exists', () => {
      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thoughtwave-test-'))
      const contextFilePath = path.join(tempDir, 'INSTRUCTIONS.md')
      fs.writeFileSync(contextFilePath, '# Instructions')

      try {
        const member: TeamMember = {
          name: 'test',
          description: 'test',
          systemPrompt: 'You are a test agent',
          contextFilePath,
        }

        const prompt = buildMemberPrompt(member)
        // Guardrails come first
        expect(prompt.startsWith(teamMemberGuardrails)).toBe(true)
        // Then context file instruction
        expect(prompt).toContain('IMPORTANT:')
        expect(prompt).toContain(contextFilePath)
        expect(prompt).toContain('MUST read the file')
        // Then the system prompt
        expect(prompt).toContain('You are a test agent')
        // Verify order: guardrails < context instruction < system prompt
        const guardrailsEnd = prompt.indexOf(teamMemberGuardrails) + teamMemberGuardrails.length
        const importantIdx = prompt.indexOf('IMPORTANT:')
        const systemPromptIdx = prompt.indexOf('You are a test agent')
        expect(guardrailsEnd).toBeLessThanOrEqual(importantIdx)
        expect(importantIdx).toBeLessThan(systemPromptIdx)
      } finally {
        fs.rmSync(tempDir, { recursive: true })
      }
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

describe('chief-of-staff-agent', () => {
  describe('createChiefOfStaffSystemPrompt', () => {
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

      const prompt = createChiefOfStaffSystemPrompt(config)

      expect(prompt).toContain('Chief of Staff')
      expect(prompt).toContain('**test-agent**')
      expect(prompt).toContain('A test agent')
      expect(prompt).toContain('UNDERSTAND')
      expect(prompt).toContain('CLARIFY')
      expect(prompt).toContain('PLAN')
      expect(prompt).toContain('DIRECT')
      expect(prompt).toContain('REVIEW')
      expect(prompt).toContain('DRIVE')
    })
  })
})
