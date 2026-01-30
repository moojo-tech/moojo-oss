/* eslint-disable no-console */
import type { CanUseTool, PermissionResult } from '@anthropic-ai/claude-agent-sdk'

import { now } from './now.js'

// Tools that are safe to auto-allow (read-only operations)
const readOnlyTools = ['Read', 'Glob', 'Grep', 'WebSearch', 'WebFetch', 'Task', 'TodoWrite', 'AskUserQuestion']

export interface LineReader {
  question(prompt: string): Promise<string | undefined>
  close(): void
}

// Interface for the logger used by permission handler (subset of SessionLogger)
// Uses unknown to be compatible with SessionLogger's discriminated union LogEntry type
export interface PermissionLogger {
  log(entry: unknown): void
}

// Tools that modify state
const writeTools = ['Edit', 'Write', 'Bash', 'NotebookEdit', 'KillShell']

/**
 * Creates a permission handler that prompts the user when write operations are requested.
 *
 * @param reader - The line reader for prompting the user, or undefined if not in interactive mode
 * @param logger - The session logger for recording permission events
 * @param allowWrites - If true, write tools are auto-allowed without prompting
 */
export function createPermissionHandler(
  reader: LineReader | undefined,
  logger: PermissionLogger,
  allowWrites: boolean,
): CanUseTool {
  // Track permissions granted during this session
  const grantedPermissions = new Set<string>()

  return async (toolName, input, options): Promise<PermissionResult> => {
    const { toolUseID } = options

    // Helper to create allow result - SDK requires updatedInput to be a record
    const allowResult = (): PermissionResult => ({ behavior: 'allow', updatedInput: input, toolUseID })

    // Read-only tools are always allowed
    if (readOnlyTools.includes(toolName)) {
      return allowResult()
    }

    // If allowWrites is enabled, auto-allow all write tools
    if (allowWrites && writeTools.includes(toolName)) {
      return allowResult()
    }

    // Check if this exact permission was already granted
    const permissionKey = `${toolName}:${input.file_path ?? input.command ?? '*'}`
    if (grantedPermissions.has(permissionKey) || grantedPermissions.has(`${toolName}:*`)) {
      return allowResult()
    }

    // Format the permission request for display
    const filePath = input.file_path as string | undefined
    const command = input.command as string | undefined
    let description: string
    if (toolName === 'Edit' && filePath) {
      description = `Edit file: ${filePath}`
    } else if (toolName === 'Write' && filePath) {
      description = `Write file: ${filePath}`
    } else if (toolName === 'Bash' && command) {
      const truncated = command.length > 100 ? command.substring(0, 100) + '...' : command
      description = `Run command: ${truncated}`
    } else {
      description = `${toolName}: ${JSON.stringify(input).substring(0, 100)}`
    }

    // Log the permission request
    logger.log({
      type: 'permission_request',
      timestamp: now(),
      tool: toolName,
      input,
      decisionReason: options.decisionReason,
    })

    // If no reader available (print mode), deny with clear message
    if (!reader) {
      const message = `Permission denied: ${description}. Run with --allow-writes to enable modifications.`
      logger.log({
        type: 'permission_denied',
        timestamp: now(),
        tool: toolName,
        reason: 'no_interactive_mode',
      })
      return { behavior: 'deny', message, toolUseID }
    }

    // Prompt the user
    console.log(`\n🔐 Permission requested: ${description}`)
    if (options.decisionReason) {
      console.log(`   Reason: ${options.decisionReason}`)
    }

    // Loop until we get a valid answer (y, n, or a)
    while (true) {
      const response = await reader.question('   Allow? [y]es / [n]o / [a]lways for this tool: ')

      if (response === undefined) {
        // EOF or closed
        return { behavior: 'deny', message: 'Permission denied: input closed', toolUseID }
      }

      // Normalize response: lowercase and trimmed
      const answer = response.trim().toLowerCase()
      const firstLetter = answer.charAt(0)

      if (firstLetter === 'y') {
        grantedPermissions.add(permissionKey)
        logger.log({
          type: 'permission_granted',
          timestamp: now(),
          tool: toolName,
          scope: 'once',
        })
        return allowResult()
      } else if (answer === 'a' || answer === 'always') {
        // Require exact match for "always" to prevent accidental grants
        // (e.g., "abort" or "actually no" should not grant permanent permissions)
        grantedPermissions.add(`${toolName}:*`)
        logger.log({
          type: 'permission_granted',
          timestamp: now(),
          tool: toolName,
          scope: 'always',
        })
        return allowResult()
      } else if (firstLetter === 'n') {
        logger.log({
          type: 'permission_denied',
          timestamp: now(),
          tool: toolName,
          reason: 'user_denied',
        })
        return { behavior: 'deny', message: `Permission denied by user for ${description}`, toolUseID }
      } else {
        // Invalid input - ask again
        console.log('   Please enter y (yes), n (no), or a (always).')
      }
    }
  }
}
