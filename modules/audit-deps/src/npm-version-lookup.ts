import { execSync } from 'child_process'

/**
 * Looks up the latest version of a package from npm registry.
 * @returns the latest version string (e.g., "4.3.5") or undefined if package not found
 */
export function lookupNpmVersion(packageName: string): string | undefined {
  try {
    const result = execSync(`npm view ${packageName} version`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    return result.trim()
  } catch {
    return undefined
  }
}

/**
 * Checks if a package exists in the npm registry.
 */
export function packageExistsOnNpm(packageName: string): boolean {
  return lookupNpmVersion(packageName) !== undefined
}
