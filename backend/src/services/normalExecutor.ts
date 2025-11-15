import { exec, spawn } from 'child_process'
import { promisify } from 'util'
import { writeFile, unlink, mkdir } from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'
import { randomUUID } from 'crypto'
import type { RunRequest, NormalRunResult, LanguageId } from '../types'
import { logger } from '../utils/logger'

const execAsync = promisify(exec)

export const LANGUAGE_CONFIGS: Record<
  LanguageId,
  {
    extension: string
    compileCommand?: (filePath: string) => string
    runCommand: (filePath: string, compiledPath?: string) => string
    timeout: number
  }
> = {
  javascript: {
    extension: 'js',
    runCommand: (filePath) => `node "${filePath}"`,
    timeout: 5000,
  },
  typescript: {
    extension: 'ts',
    runCommand: (filePath) => `ts-node "${filePath}"`,
    timeout: 5000,
  },
  python: {
    extension: 'py',
    runCommand: (filePath) => `python "${filePath}"`,
    timeout: 5000,
  },
  cpp: {
    extension: 'cpp',
    compileCommand: (filePath) => {
      const execPath = filePath.replace('.cpp', process.platform === 'win32' ? '.exe' : '')
      return `g++ -o "${execPath}" "${filePath}" -std=c++17`
    },
    runCommand: (filePath, compiledPath) => {
      const execPath = compiledPath || filePath.replace('.cpp', process.platform === 'win32' ? '.exe' : '')
      return process.platform === 'win32' ? `"${execPath}"` : `./${execPath.split(/[/\\]/).pop()}`
    },
    timeout: 10000,
  },
  c: {
    extension: 'c',
    compileCommand: (filePath) => {
      const execPath = filePath.replace('.c', process.platform === 'win32' ? '.exe' : '')
      return `gcc -o "${execPath}" "${filePath}"`
    },
    runCommand: (filePath, compiledPath) => {
      const execPath = compiledPath || filePath.replace('.c', process.platform === 'win32' ? '.exe' : '')
      return process.platform === 'win32' ? `"${execPath}"` : `./${execPath.split(/[/\\]/).pop()}`
    },
    timeout: 10000,
  },
  java: {
    extension: 'java',
    compileCommand: (filePath) => `javac "${filePath}"`,
    runCommand: (filePath) => {
      const className = filePath.split(/[/\\]/).pop()?.replace('.java', '') || 'Main'
      const dir = filePath.substring(0, filePath.lastIndexOf('/') || filePath.lastIndexOf('\\'))
      return `java -cp "${dir}" ${className}`
    },
    timeout: 10000,
  },
}

function wrapCodeWithInput(code: string, input: string, language: LanguageId): string {
  // For most languages, just return the code as-is
  // The input will be provided via stdin if needed
  return code
}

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

export async function executeNormalRun(
  payload: RunRequest & { algorithmName?: string },
): Promise<NormalRunResult> {
  const { code, input, language } = payload
  const started = Date.now()
  const config = LANGUAGE_CONFIGS[language]

  if (!config) {
    throw new Error(`Unsupported language: ${language}`)
  }

  const tempDir = join(tmpdir(), `algofrog-${randomUUID()}`)
  await mkdir(tempDir, { recursive: true })

  const filePath = join(tempDir, `main.${config.extension}`)
  const wrappedCode = wrapCodeWithInput(code, input, language)

  try {
    // Write code to file
    await writeFile(filePath, wrappedCode, 'utf-8')

    let compiledPath: string | undefined
    let output = ''
    let error = ''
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
          error = compileErr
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
        error = compileError.stderr || compileError.message || 'Compilation failed'
        exitCode = 1
        throw compileError
      }
    }

    if (exitCode === 0) {
      // Run the code
      const runCmd = config.runCommand(filePath, compiledPath)
      const parsedInput = parseInput(input)
      const inputStr = parsedInput ? (typeof parsedInput === 'string' ? parsedInput : JSON.stringify(parsedInput)) : ''

      try {
        const result = await new Promise<{ stdout: string; stderr: string; exitCode: number }>((resolve, reject) => {
          // Handle different command formats
          let command: string
          let args: string[] = []
          
          if (language === 'java') {
            // Java needs special handling
            const className = filePath.split(/[/\\]/).pop()?.replace('.java', '') || 'Main'
            command = 'java'
            args = ['-cp', tempDir, className]
          } else if (language === 'cpp' || language === 'c') {
            // Compiled languages - run the executable
            const execPath = compiledPath || filePath.replace(`.${config.extension}`, process.platform === 'win32' ? '.exe' : '')
            if (process.platform === 'win32') {
              command = execPath
              args = []
            } else {
              // On Unix-like systems, use the full path
              command = execPath
              args = []
            }
          } else {
            // Interpreted languages
            const parts = runCmd.split(' ')
            command = parts[0]
            args = parts.slice(1).filter(arg => arg.length > 0)
          }

          const child = spawn(command, args, {
            cwd: tempDir,
            stdio: ['pipe', 'pipe', 'pipe'],
            shell: process.platform === 'win32', // Use shell on Windows for better compatibility
          })

          let stdout = ''
          let stderr = ''

          child.stdout?.on('data', (data) => {
            stdout += data.toString()
          })

          child.stderr?.on('data', (data) => {
            stderr += data.toString()
          })

          if (inputStr) {
            child.stdin?.write(inputStr + '\n')
            child.stdin?.end()
          } else {
            child.stdin?.end()
          }

          let timeoutId: NodeJS.Timeout | null = null

          child.on('close', (code) => {
            if (timeoutId) clearTimeout(timeoutId)
            resolve({
              stdout,
              stderr,
              exitCode: code || 0,
            })
          })

          child.on('error', (err) => {
            if (timeoutId) clearTimeout(timeoutId)
            reject(err)
          })

          // Timeout
          timeoutId = setTimeout(() => {
            child.kill('SIGTERM')
            reject(new Error(`Execution timeout after ${config.timeout}ms`))
          }, config.timeout)
        })

        output = result.stdout
        if (result.stderr) {
          error = result.stderr
        }
        exitCode = result.exitCode
      } catch (runError: any) {
        error = runError.message || 'Execution failed'
        exitCode = 1
      }
    }

    const durationMs = Date.now() - started

    // Cleanup
    try {
      await unlink(filePath).catch(() => {})
      if (compiledPath) {
        await unlink(compiledPath).catch(() => {})
        if (language === 'java') {
          await unlink(`${compiledPath}.class`).catch(() => {})
        }
      }
      // Try to remove temp dir (may fail if files are locked)
      await execAsync(`rmdir "${tempDir}"`).catch(() => {})
    } catch (cleanupError) {
      logger.warn({ err: cleanupError }, 'Failed to cleanup temp files')
    }

    return {
      output: output.trim(),
      error: error.trim() || undefined,
      exitCode,
      durationMs,
    }
  } catch (error) {
    // Cleanup on error
    try {
      await unlink(filePath).catch(() => {})
      await execAsync(`rmdir "${tempDir}"`).catch(() => {})
    } catch (cleanupError) {
      logger.warn({ err: cleanupError }, 'Failed to cleanup temp files on error')
    }

    logger.error({ err: error }, 'Normal execution failed')
    throw error
  }
}

