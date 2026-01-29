/* eslint-disable no-console */
import { query } from '@anthropic-ai/claude-agent-sdk'
import * as readline from 'readline'

import { createChiefOfStaffOptions } from './chief-of-staff-agent.js'
import { defaultTeam } from './default-team.js'
import { inputTimestamp, now, startTimestamp } from './now.js'
import { createPermissionHandler } from './permission-handler.js'
import type { AgentTracker, ToolCallTracker } from './print-message.js'
import { printMessage } from './print-message.js'
import { SessionLogger } from './session-logger.js'
import { loadTeamConfig } from './team-config.js'

function createLineReader(input = process.stdin, output = process.stdout) {
  const rl = readline.createInterface({
    input,
    output,
    terminal: process.stdin.isTTY ?? false,
    crlfDelay: Infinity,
    historySize: 100,
  })

  let closed = false

  rl.on('close', () => {
    closed = true
  })

  return {
    async question(prompt: string): Promise<string | undefined> {
      if (closed) {
        return undefined
      }

      return new Promise(resolve => {
        const onClose = () => {
          resolve(undefined)
        }

        rl.question(prompt, answer => {
          rl.removeListener('close', onClose)
          resolve(answer)
        })

        // Handle Ctrl+D (EOF) during question
        rl.once('close', onClose)
      })
    },
    close() {
      rl.close()
    },
  }
}

export interface ThoughtwaveOptions {
  configPath?: string
  logDir: string
  allowWrites: boolean
  printMode: boolean
  prompt?: string
}

export async function runThoughtwave(options: ThoughtwaveOptions): Promise<void> {
  const { configPath, logDir, allowWrites, printMode, prompt } = options

  // Load team configuration
  let teamConfig = defaultTeam
  if (configPath) {
    try {
      teamConfig = loadTeamConfig(configPath)
      console.log(`Loaded team configuration from ${configPath}`)
    } catch (cause) {
      throw new Error(`Failed to load team configuration from ${configPath}:`, { cause })
    }
  } else {
    console.log('Using built-in default team configuration')
  }
  console.log(`Team members: ${teamConfig.members.map(m => m.name).join(', ')}`)

  // Create session logger
  const logger = new SessionLogger(logDir)
  const mode = allowWrites ? 'write-enabled' : 'read-only'

  logger.log({
    type: 'session_start',
    timestamp: now(),
    config: {
      teamMembers: teamConfig.members.map(m => m.name),
      mode,
    },
  })

  // Create Chief of Staff options
  const chiefOfStaffOptions = createChiefOfStaffOptions(teamConfig)

  // Print-and-exit mode: process single prompt and exit
  if (printMode) {
    // Note: prompt is guaranteed to exist here (validated in CLI)
    await runPrintMode(prompt!, chiefOfStaffOptions, logger, allowWrites)
    return
  }

  // Interactive mode (with optional initial prompt for first turn)
  await runInteractiveMode(chiefOfStaffOptions, logger, allowWrites, prompt)
}

async function runPrintMode(
  prompt: string,
  chiefOfStaffOptions: ReturnType<typeof createChiefOfStaffOptions>,
  logger: SessionLogger,
  allowWrites: boolean,
): Promise<void> {
  logger.log({
    type: 'user_input',
    timestamp: now(),
    content: prompt,
  })

  try {
    const agentTracker: AgentTracker = new Map()
    const toolCallTracker: ToolCallTracker = new Map()

    // In print mode, there's no interactive reader, so permission requests will be denied
    // unless allowWrites is enabled (in which case canUseTool auto-allows writes)
    const canUseTool = createPermissionHandler(undefined, logger, allowWrites)

    const response = query({
      prompt,
      options: {
        ...chiefOfStaffOptions,
        canUseTool,
      },
    })

    for await (const message of response) {
      printMessage(message, agentTracker, toolCallTracker, logger)
    }

    logger.log({
      type: 'session_end',
      timestamp: now(),
      reason: 'print_complete',
    })
    logger.close()
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error)
    logger.log({
      type: 'error',
      timestamp: now(),
      error: errorMsg,
    })
    logger.close()
    console.error('Error:', error)
    process.exitCode = 1
  }
}

async function runInteractiveMode(
  chiefOfStaffOptions: ReturnType<typeof createChiefOfStaffOptions>,
  logger: SessionLogger,
  allowWrites: boolean,
  initialPrompt?: string,
): Promise<void> {
  console.log('\n=== Thoughtwave ===')
  console.log(`Started: ${startTimestamp()}`)
  console.log('Your Chief of Staff will orchestrate your tasks across specialized team members.')
  if (allowWrites) {
    console.log('Mode: WRITE ENABLED - agents can modify files and run commands')
  } else {
    console.log('Mode: PROMPT FOR WRITES - you will be asked to approve file modifications')
  }
  console.log(`Session log: ${logger.getLogPath()}`)
  console.log('Type your request and press Enter. Type "exit" or Ctrl+D to quit.\n')

  const reader = createLineReader()

  // Create permission handler with reader for interactive prompting
  const canUseTool = createPermissionHandler(reader, logger, allowWrites)

  let sessionId: string | undefined
  let isFirstTurn = true

  while (true) {
    let userInput: string | undefined

    // Use initial prompt for first turn if provided
    if (isFirstTurn && initialPrompt) {
      userInput = initialPrompt
      console.log(`[${inputTimestamp()}] You: ${initialPrompt}`)
    } else {
      userInput = await reader.question(`[${inputTimestamp()}] You: `)
    }
    isFirstTurn = false

    if (!userInput || userInput.toLowerCase() === 'exit') {
      logger.log({
        type: 'session_end',
        timestamp: now(),
        reason: userInput ? 'user_exit' : 'eof',
      })
      logger.close()
      console.log('\nGoodbye!')
      reader.close()
      break
    }

    if (!userInput.trim()) {
      continue
    }

    // Log user input
    logger.log({
      type: 'user_input',
      timestamp: now(),
      content: userInput,
    })

    try {
      // Query the Chief of Staff agent
      console.log('\n[Processing...]')

      // Track tool_use_id -> agent name mappings for this query
      const agentTracker: AgentTracker = new Map()
      // Track all tool calls for result matching
      const toolCallTracker: ToolCallTracker = new Map()

      const response = query({
        prompt: userInput,
        options: {
          ...chiefOfStaffOptions,
          resume: sessionId, // Resume from previous session if available
          canUseTool,
        },
      })

      // Process the response
      for await (const message of response) {
        printMessage(message, agentTracker, toolCallTracker, logger)

        // Capture session ID for continuing conversation
        if ('session_id' in message && message.session_id) {
          sessionId = message.session_id
        }
      }

      console.log('\n')
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error)
      logger.log({
        type: 'error',
        timestamp: now(),
        error: errorMsg,
      })
      console.error('\nError:', error)
    }
  }
}
