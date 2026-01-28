import fs from 'fs'
import path from 'path'
// Log entry types for JSONL logging
type LogEntry =
  | { type: 'session_start'; timestamp: string; config: { teamMembers: string[]; mode: string } }
  | { type: 'user_input'; timestamp: string; content: string }
  | { type: 'delegation'; timestamp: string; from: string; to: string; taskId: string; description: string }
  | {
      type: 'tool_call'
      timestamp: string
      agent: string
      tool: string
      toolUseId: string
      input: Record<string, unknown>
    }
  | {
      type: 'tool_result'
      timestamp: string
      agent: string
      tool: string
      toolUseId: string
      result: string
      isError: boolean
    }
  | { type: 'agent_output'; timestamp: string; agent: string; content: string; isSubAgent: boolean }
  | {
      type: 'subagent_response'
      timestamp: string
      agent: string
      taskId: string
      response: string
    }
  | { type: 'task_notification'; timestamp: string; taskId: string; status: string; summary: string }
  | { type: 'session_end'; timestamp: string; reason: string }
  | { type: 'error'; timestamp: string; error: string }
  | { type: 'raw_message'; timestamp: string; messageType: string; hasParentToolUseId: boolean; summary: string }
  | {
      type: 'permission_request'
      timestamp: string
      tool: string
      input: Record<string, unknown>
      decisionReason?: string
    }
  | { type: 'permission_granted'; timestamp: string; tool: string; scope: 'once' | 'always' }
  | { type: 'permission_denied'; timestamp: string; tool: string; reason: string }

export class SessionLogger {
  private logPath: string
  private stream: fs.WriteStream

  constructor(logDir: string) {
    // Create log directory if it doesn't exist
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true })
    }

    // Generate log filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    this.logPath = path.join(logDir, `thoughtwave-session-${timestamp}.jsonl`)
    this.stream = fs.createWriteStream(this.logPath, { flags: 'a' })
  }

  log(entry: LogEntry): void {
    const line = JSON.stringify(entry)
    this.stream.write(line + '\n')
  }

  getLogPath(): string {
    return this.logPath
  }

  close(): void {
    this.stream.end()
  }
}
