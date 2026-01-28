/* eslint-disable no-console */
import { type SDKMessage } from '@anthropic-ai/claude-agent-sdk'

import { now } from './now.js'
import type { SessionLogger } from './session-logger.js'

export function printMessage(
  message: SDKMessage,
  agentTracker: AgentTracker,
  toolCallTracker: ToolCallTracker,
  logger: SessionLogger,
): void {
  // Log raw message for debugging
  const hasParentToolUseId = 'parent_tool_use_id' in message && message.parent_tool_use_id !== null
  logger.log({
    type: 'raw_message',
    timestamp: now(),
    messageType: message.type,
    hasParentToolUseId,
    summary: summarizeMessage(message),
  })

  if (message.type === 'assistant') {
    const agentLabel = getAgentLabel(message, agentTracker)
    const isSubAgent = message.parent_tool_use_id !== null

    // Extract text content from the message
    const textBlocks = message.message.content.filter(
      (
        block: (typeof message.message.content)[number],
      ): block is Extract<(typeof message.message.content)[number], { type: 'text' }> => block.type === 'text',
    )
    for (const block of textBlocks) {
      if (block.type === 'text' && block.text.trim()) {
        // Log agent output
        logger.log({
          type: 'agent_output',
          timestamp: now(),
          agent: agentLabel,
          content: block.text,
          isSubAgent,
        })

        if (isSubAgent) {
          // Subagent output is already indented by console.group
          console.log(`[${agentLabel}]:`, block.text)
        } else {
          console.log(`\n[${agentLabel}]:`, block.text)
        }
      }
    }

    // Check for tool use - track delegations and show write operations
    const toolUseBlocks = message.message.content.filter(
      (
        block: (typeof message.message.content)[number],
      ): block is Extract<(typeof message.message.content)[number], { type: 'tool_use' }> => block.type === 'tool_use',
    )
    for (const block of toolUseBlocks) {
      if (block.type === 'tool_use') {
        const input = block.input as Record<string, unknown>

        // Track all tool calls
        toolCallTracker.set(block.id, { agent: agentLabel, tool: block.name })

        // Log all tool calls
        logger.log({
          type: 'tool_call',
          timestamp: now(),
          agent: agentLabel,
          tool: block.name,
          toolUseId: block.id,
          input,
        })

        if (block.name === 'Task') {
          // Task delegation - track the agent mapping
          const agentName = (input.subagent_type as string) || 'unknown'
          agentTracker.set(block.id, agentName)

          logger.log({
            type: 'delegation',
            timestamp: now(),
            from: agentLabel,
            to: agentName,
            taskId: block.id,
            description: (input.description as string) || '',
          })

          console.log(`\n>>> Delegating to [${agentName}]: ${input.description}`)
          console.group(agentName)
        } else if (block.name === 'Edit') {
          // File edit
          const filePath = input.file_path as string | undefined
          if (filePath) {
            console.log(`\n[${agentLabel}] ✏️  Editing: ${filePath}`)
          }
        } else if (block.name === 'Write') {
          // File write
          const filePath = input.file_path as string | undefined
          if (filePath) {
            console.log(`\n[${agentLabel}] 📝 Writing: ${filePath}`)
          }
        } else if (block.name === 'Bash') {
          // Command execution
          const command = (input.command as string) ?? ''
          if (command) {
            const truncated = command.length > 80 ? command.substring(0, 80) + '...' : command
            console.log(`\n[${agentLabel}] 💻 Running: ${truncated}`)
          }
        } else if (block.name === 'Read') {
          // Only show Read for subagents to reduce noise
          if (isSubAgent) {
            const filePath = input.file_path as string | undefined
            if (filePath) {
              console.log(`\n[${agentLabel}] 📖 Reading: ${filePath}`)
            }
          }
        } else if (block.name === 'Glob' || block.name === 'Grep') {
          // Only show search operations for subagents
          if (isSubAgent) {
            const pattern = (input.pattern as string) || ''
            console.log(`\n[${agentLabel}] 🔍 Searching: ${pattern}`)
          }
        }
      }
    }
  } else if (message.type === 'result') {
    if (message.subtype === 'success') {
      console.log('\n[Task completed successfully]')
      if (message.result) {
        console.log(message.result)
      }
    } else {
      logger.log({
        type: 'error',
        timestamp: now(),
        error: `Task failed: ${message.subtype}${'errors' in message ? ' - ' + message.errors.join(', ') : ''}`,
      })
      console.log('\n[Task failed]:', message.subtype)
      if ('errors' in message && message.errors.length > 0) {
        console.log('Errors:', message.errors.join(', '))
      }
    }
  } else if (message.type === 'user') {
    const result = message.tool_use_result

    // Check if this is a Task completion (structured result with status: "completed")
    // These come with parent_tool_use_id = null, but contain the subagent's response
    if (
      typeof result === 'object' &&
      result !== null &&
      'status' in result &&
      (result as Record<string, unknown>).status === 'completed'
    ) {
      const taskResult = result as Record<string, unknown>
      // The subagent's response is in the 'content' field
      // content can be a string or an object (with text blocks)
      let responseText = ''
      const content = taskResult.content
      if (typeof content === 'string') {
        responseText = content
      } else if (Array.isArray(content)) {
        // Content might be an array of blocks (like Claude's message content)
        responseText = content
          .filter(
            (block): block is { type: string; text: string } =>
              block?.type === 'text' && typeof block?.text === 'string',
          )
          .map(block => block.text)
          .join('\n')
      } else if (typeof content === 'object' && content !== null) {
        // Try to extract text from various possible structures
        const contentObj = content as Record<string, unknown>
        if (typeof contentObj.text === 'string') {
          responseText = contentObj.text
        } else if (typeof contentObj.message === 'string') {
          responseText = contentObj.message
        } else {
          // Last resort: stringify the whole thing
          responseText = JSON.stringify(content, null, 2)
        }
      }
      // Fallback to other fields if content didn't yield anything
      if (!responseText) {
        responseText = String(taskResult.result ?? taskResult.response ?? '')
      }

      // Find the most recent pending Task to associate this result with
      // (agentTracker contains Task delegations)
      const pendingTasks = Array.from(agentTracker.entries())
      const lastTask = pendingTasks[pendingTasks.length - 1]

      if (lastTask && responseText.trim()) {
        const [taskId, agentName] = lastTask
        logger.log({
          type: 'subagent_response',
          timestamp: now(),
          agent: agentName,
          taskId,
          response: responseText,
        })

        // Subagent response - already indented by console.group
        console.log(`[${agentName} response]:`)
        const lines = responseText.split('\n')
        const displayLines = lines.slice(0, 30)
        for (const line of displayLines) {
          console.log(line)
        }
        if (lines.length > 30) {
          console.log(`... (${lines.length - 30} more lines)`)
        }
        console.groupEnd()
      }
    } else if (message.parent_tool_use_id) {
      // This is an intermediate tool result message
      const toolUseId = message.parent_tool_use_id
      const toolCallInfo = toolCallTracker.get(toolUseId)
      const subagentName = agentTracker.get(toolUseId)

      // Extract result text
      let resultText: string
      if (typeof result === 'string') {
        resultText = result
      } else if (typeof result === 'object' && result !== null) {
        resultText = JSON.stringify(result, null, 2)
      } else {
        resultText = String(result ?? '')
      }

      const isError = resultText.startsWith('Error:') || resultText.includes('error')

      if (subagentName && resultText.trim()) {
        // This is a subagent's intermediate result (shouldn't happen often)
        logger.log({
          type: 'subagent_response',
          timestamp: now(),
          agent: subagentName,
          taskId: toolUseId,
          response: resultText,
        })

        // Subagent response - already indented by console.group
        console.log(`[${subagentName} response]:`)
        const lines = resultText.split('\n')
        const displayLines = lines.slice(0, 30)
        for (const line of displayLines) {
          console.log(line)
        }
        if (lines.length > 30) {
          console.log(`... (${lines.length - 30} more lines)`)
        }
        console.groupEnd()
      } else if (toolCallInfo) {
        // This is an intermediate tool result (from a tool call we tracked)
        logger.log({
          type: 'tool_result',
          timestamp: now(),
          agent: toolCallInfo.agent,
          tool: toolCallInfo.tool,
          toolUseId,
          result: resultText.length > 500 ? resultText.substring(0, 500) + '...' : resultText,
          isError,
        })

        // Only print errors to console to reduce noise
        if (isError) {
          console.log(`\n[${toolCallInfo.agent}] ⚠️ ${toolCallInfo.tool} error: ${resultText.substring(0, 100)}`)
        }
      }
    }
  } else if (message.type === 'system' && 'subtype' in message && message.subtype === 'task_notification') {
    // Task notification shows when a delegated task completes
    const taskMsg = message as { task_id: string; status: string; summary: string }

    logger.log({
      type: 'task_notification',
      timestamp: now(),
      taskId: taskMsg.task_id,
      status: taskMsg.status,
      summary: taskMsg.summary,
    })

    console.log(`\n<<< Task ${taskMsg.status}: ${taskMsg.summary}`)
  } else if (message.type === 'tool_use_summary') {
    // Tool use summary provides a summary of what tools did
    console.log(`\n[Tool Summary]: ${message.summary}`)
  }
}

function getAgentLabel(message: SDKMessage, agentTracker: AgentTracker): string {
  if (message.type === 'assistant' && message.parent_tool_use_id) {
    const agentName = agentTracker.get(message.parent_tool_use_id)
    if (agentName) {
      return agentName
    }
    return 'SubAgent'
  }
  return 'Manager'
}

function summarizeMessage(message: SDKMessage): string {
  if (message.type === 'assistant') {
    const textBlocks = message.message.content.filter(
      (
        b: (typeof message.message.content)[number],
      ): b is Extract<(typeof message.message.content)[number], { type: 'text' }> => b.type === 'text',
    )
    const toolBlocks = message.message.content.filter(
      (
        b: (typeof message.message.content)[number],
      ): b is Extract<(typeof message.message.content)[number], { type: 'tool_use' }> => b.type === 'tool_use',
    )
    return `assistant: ${textBlocks.length} text blocks, ${toolBlocks.length} tool_use blocks`
  }
  if (message.type === 'user') {
    const result = message.tool_use_result
    // For Task completions, show the structure with keys
    if (typeof result === 'object' && result !== null && 'status' in result) {
      const taskResult = result as Record<string, unknown>
      const keys = Object.keys(taskResult)
      // Show content type for debugging
      const content = taskResult.content
      const contentType = Array.isArray(content) ? `array[${content.length}]` : typeof content
      const preview = JSON.stringify(result)?.substring(0, 200)
      return `user: Task result (keys: ${keys.join(', ')}, contentType: ${contentType}) = ${preview}`
    }
    const resultPreview =
      typeof result === 'string' ? result.substring(0, 50) : JSON.stringify(result)?.substring(0, 50)
    return `user: tool_use_result=${resultPreview ?? 'undefined'}`
  }
  if (message.type === 'result') {
    return `result: subtype=${message.subtype}`
  }
  return `${message.type}: ${JSON.stringify(message).substring(0, 100)}`
}

// Tracks which tool_use_id corresponds to which agent (for Task delegations)
export type AgentTracker = Map<string, string>

// Tracks all tool calls: toolUseId -> { agent, tool }
export type ToolCallTracker = Map<string, { agent: string; tool: string }>
