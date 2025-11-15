import { spawn, exec } from 'child_process'
import { promisify } from 'util'
import { writeFile, unlink, mkdir } from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'
import { randomUUID } from 'crypto'
import type { RunRequest, LanguageId } from '../types'
import { logger } from '../utils/logger'
import { LANGUAGE_CONFIGS } from './normalExecutor'

const execAsync = promisify(exec)

function parseInput(raw: string | undefined): unknown {
  if (raw == null) return null
  const trimmed = raw.trim()
  if (!trimmed.length) return null
  try {
    return JSON.parse(trimmed)
  } catch {
    return raw
  }
}

export async function executeLiveRun(
  payload: RunRequest & { algorithmName?: string },
  onOutput: (type: 'stdout' | 'stderr' | 'error' | 'done', data: string, metadata?: { exitCode?: number; durationMs?: number }) => void,
): Promise<void> {
  const { code, input, language } = payload
  const started = Date.now()
  const config = LANGUAGE_CONFIGS[language]

  if (!config) {
    onOutput('error', `Unsupported language: ${language}`)
    return
  }

  const tempDir = join(tmpdir(), `algofrog-${randomUUID()}`)
  await mkdir(tempDir, { recursive: true })

  const filePath = join(tempDir, `main.${config.extension}`)

  try {
    // Write code to file
    await writeFile(filePath, code, 'utf-8')
    logger.debug({ filePath, codeLength: code.length, codePreview: code.substring(0, 100), language }, 'Code written to file')
    
    // Verify file was written
    const { readFile } = await import('fs/promises')
    const writtenCode = await readFile(filePath, 'utf-8')
    if (writtenCode !== code) {
      logger.warn({ filePath }, 'File content mismatch after write')
    }

    let compiledPath: string | undefined
    let exitCode = 0

    // Compile if needed
    if (config.compileCommand) {
      try {
        const compileCmd = config.compileCommand(filePath)
        const { stdout: compileOut, stderr: compileErr } = await execAsync(compileCmd, {
          cwd: tempDir,
          timeout: config.timeout,
        })
        if (compileErr) {
          onOutput('stderr', compileErr)
          exitCode = 1
        }
        if (language === 'java') {
          compiledPath = filePath.replace('.java', '')
        } else if (language === 'cpp' || language === 'c') {
          compiledPath = filePath.replace(`.${config.extension}`, process.platform === 'win32' ? '.exe' : '')
        } else {
          compiledPath = filePath.replace(`.${config.extension}`, '')
        }
      } catch (compileError: any) {
        const errorMsg = compileError.stderr || compileError.message || 'Compilation failed'
        onOutput('error', errorMsg)
        exitCode = 1
        return
      }
    }

    if (exitCode === 0) {
      // Run the code with streaming output
      const runCmd = config.runCommand(filePath, compiledPath)
      const parsedInput = parseInput(input)
      const inputStr = parsedInput ? (typeof parsedInput === 'string' ? parsedInput : JSON.stringify(parsedInput)) : ''

      // Handle different command formats
      let command: string
      let args: string[] = []
      
      if (language === 'java') {
        const className = filePath.split(/[/\\]/).pop()?.replace('.java', '') || 'Main'
        command = 'java'
        args = ['-cp', tempDir, className]
      } else if (language === 'cpp' || language === 'c') {
        const execPath = compiledPath || filePath.replace(`.${config.extension}`, process.platform === 'win32' ? '.exe' : '')
        if (process.platform === 'win32') {
          command = execPath
          args = []
        } else {
          command = execPath
          args = []
        }
      } else {
        // For interpreted languages, parse the command properly
        // runCmd is like: node "path/to/file.js" or python "path/to/file.py"
        const parts = runCmd.split(' ')
        command = parts[0]
        
        // Extract file path from the command (it might be quoted)
        // Replace any quoted path with the actual filePath
        args = parts.slice(1)
          .filter(arg => arg.length > 0)
          .map(arg => {
            // Remove quotes and check if it looks like a file path
            const unquoted = arg.replace(/^["']|["']$/g, '')
            if (unquoted.endsWith(`.${config.extension}`) || unquoted === filePath) {
              return filePath
            }
            return arg.replace(/^["']|["']$/g, '')
          })
        
        // Always use the actual filePath as the last argument
        if (args.length === 0 || args[args.length - 1] !== filePath) {
          args.push(filePath)
        }
      }
      
      logger.debug({ command, args, filePath, language, runCmd }, 'Executing command')

      // Spawn the process
      // Ensure args array is correct - filePath should be the last argument
      const finalArgs = args.length > 0 && args[args.length - 1] === filePath 
        ? args 
        : [...args, filePath]
      
      logger.debug({ command, finalArgs, filePath, tempDir, language }, 'Spawning process')
      
      let timeoutId: NodeJS.Timeout | null = null
      let hasReceivedOutput = false
      
      const child = spawn(command, finalArgs, {
        cwd: tempDir,
        stdio: ['pipe', 'pipe', 'pipe'],
        shell: process.platform === 'win32',
        env: {
          ...process.env,
          // Force unbuffered output for Python
          PYTHONUNBUFFERED: language === 'python' ? '1' : undefined,
          // For Node.js, ensure output isn't buffered
          NODE_NO_WARNINGS: '1',
        },
      })

      // Set up event listeners IMMEDIATELY after spawn
      // Stream stdout - set up before process starts producing output
      if (child.stdout) {
        child.stdout.setEncoding('utf8')
        child.stdout.on('data', (data: Buffer | string) => {
          const output = typeof data === 'string' ? data : data.toString('utf8')
          hasReceivedOutput = true
          logger.debug({ output: output.substring(0, 100), outputLength: output.length, language }, 'Streaming stdout - calling onOutput')
          try {
            onOutput('stdout', output)
            logger.debug('onOutput called successfully for stdout')
          } catch (err) {
            logger.error({ err }, 'Error calling onOutput for stdout')
          }
        })
        child.stdout.on('error', (err) => {
          logger.error({ err }, 'stdout stream error')
        })
        child.stdout.on('end', () => {
          logger.debug('stdout stream ended')
        })
      }

      // Stream stderr
      if (child.stderr) {
        child.stderr.setEncoding('utf8')
        child.stderr.on('data', (data: Buffer | string) => {
          const output = typeof data === 'string' ? data : data.toString('utf8')
          hasReceivedOutput = true
          logger.debug({ output: output.substring(0, 100), outputLength: output.length, language }, 'Streaming stderr - calling onOutput')
          try {
            onOutput('stderr', output)
            logger.debug('onOutput called successfully for stderr')
          } catch (err) {
            logger.error({ err }, 'Error calling onOutput for stderr')
          }
        })
        child.stderr.on('error', (err) => {
          logger.error({ err }, 'stderr stream error')
        })
        child.stderr.on('end', () => {
          logger.debug('stderr stream ended')
        })
      }

      // Log when process starts
      logger.debug({ command, args: args.join(' '), language, pid: child.pid }, 'Starting child process')
      
      // Handle process errors (spawn failures)
      child.on('error', (err) => {
        logger.error({ err, command, args, language, filePath }, 'Child process spawn error')
        onOutput('error', `Failed to start process: ${err.message}. Command: ${command} ${args.join(' ')}`)
      })
      
      // Also listen for process spawn event
      child.on('spawn', () => {
        logger.debug({ pid: child.pid, command, language }, 'Child process spawned successfully')
      })

      // Ensure stdin is properly closed
      if (inputStr) {
        child.stdin?.write(inputStr + '\n', (err) => {
          if (err) {
            logger.error({ err }, 'Error writing to stdin')
          }
          child.stdin?.end()
        })
      } else {
        child.stdin?.end()
      }
      
      // For Node.js, ensure output is not buffered by setting NODE_OPTIONS
      if (language === 'javascript' || language === 'typescript') {
        // Force immediate output flush
        process.nextTick(() => {
          logger.debug('Node.js process started, waiting for output...')
        })
      }

      child.on('close', (code, signal) => {
        if (timeoutId) clearTimeout(timeoutId)
        const durationMs = Date.now() - started
        logger.debug({ code, signal, durationMs, hasReceivedOutput, language, pid: child.pid }, 'Child process closed')
        
        if (!hasReceivedOutput && code === 0) {
          // If no output was received but process succeeded, it might have run silently
          logger.warn({ language, code, filePath, command, args }, 'Process completed with no output - checking if file exists and is readable')
          // Try to read the file to verify it was written correctly
          import('fs/promises').then(({ readFile, access }) => {
            return Promise.all([
              readFile(filePath, 'utf-8').then(content => {
                logger.debug({ content, length: content.length }, 'File content verification')
              }).catch(err => logger.error({ err }, 'Failed to read file')),
              access(filePath).then(() => {
                logger.debug('File exists and is accessible')
              }).catch(err => logger.error({ err }, 'File access check failed'))
            ])
          }).catch(err => logger.error({ err }, 'File verification failed'))
        }
        
        // Small delay to ensure all output is flushed
        setTimeout(() => {
          onOutput('done', '', { exitCode: code || 0, durationMs })
        }, 100)
        
        // Cleanup
        cleanup(tempDir, filePath, compiledPath, language)
      })

      child.on('error', (err) => {
        if (timeoutId) clearTimeout(timeoutId)
        onOutput('error', err.message || 'Execution failed')
        cleanup(tempDir, filePath, compiledPath, language)
      })

      // Timeout
      timeoutId = setTimeout(() => {
        child.kill('SIGTERM')
        onOutput('error', `Execution timeout after ${config.timeout}ms`)
        cleanup(tempDir, filePath, compiledPath, language)
      }, config.timeout)
    } else {
      const durationMs = Date.now() - started
      onOutput('done', '', { exitCode, durationMs })
      cleanup(tempDir, filePath, compiledPath, language)
    }
  } catch (error) {
    onOutput('error', (error as Error).message || 'Execution failed')
    cleanup(tempDir, filePath, compiledPath, language)
  }
}

async function cleanup(tempDir: string, filePath: string, compiledPath: string | undefined, language: LanguageId) {
  try {
    await unlink(filePath).catch(() => {})
    if (compiledPath) {
      await unlink(compiledPath).catch(() => {})
      if (language === 'java') {
        await unlink(`${compiledPath}.class`).catch(() => {})
      }
    }
    await execAsync(`rmdir "${tempDir}"`).catch(() => {})
  } catch (cleanupError) {
    logger.warn({ err: cleanupError }, 'Failed to cleanup temp files')
  }
}

