import { shouldNeverHappen } from '@moojo/misc-constructs'
import path from 'path'

import type { FindViolationsOptions } from './find-violations.js'
import { findViolations } from './find-violations.js'
import type { FixViolationsOptions } from './fix-violations.js'
import { fixViolations } from './fix-violations.js'
import type { Span } from './span.js'
import type { Violation } from './violation.js'

export interface AuditDepsOptions extends FindViolationsOptions, FixViolationsOptions {
  doFix: boolean
  useJson: boolean
}

/**
 * Scans module directories for anomalies in their package.json vs. actual usage.
 * If doFix is true, it fixes these violations by editing the revleant files, otherwise - it simply reports.
 * @param doFix a boolean flag indicating whether to fix the missing dependencies or not.
 */
export async function auditDeps(
  startDir: string,
  print: (s: string) => void,
  paths: string[] = [],
  options: AuditDepsOptions,
): Promise<'success' | 'err'> {
  const found = await findViolations(
    startDir,
    options,
    paths.map(p => path.normalize(p)),
  )
  if (found.violations.length === 0) {
    return 'success'
  }

  const violations = found.violations
  if (!options.doFix) {
    if (options.useJson) {
      print(JSON.stringify(violations, null, 2))
    } else {
      // Format the output in the requested human-readable format
      print(`📢 Dependency Audit Complete 📢`)
      print('')
      print(`Found ${pluralize(violations.length, 'issue')} requiring fixes:`)
      print('')

      violations.forEach((violation, index) => {
        print(`${index + 1}. ${formatViolation(violation, startDir)}`)
        print(``)
      })

      print('')
      print(`👉 To automatically fix these issues, run:`)
      print(`yarn deps:fix`)
      print('')
    }
    return 'err'
  }

  const packageNameToVersion = new Map<string, string>()
  found.modulesInfo.packageJsons.forEach(packageJson => {
    Object.entries(packageJson.dependencies ?? {}).forEach(([dep, version]) => {
      packageNameToVersion.set(dep, version)
    })
    Object.entries(packageJson.devDependencies ?? {}).forEach(([dep, version]) => {
      packageNameToVersion.set(dep, version)
    })
  })

  const { unfixed, changedFiles } = fixViolations(
    startDir,
    violations,
    packageNameToVersion,
    found.inRepoPackageNames,
    options,
  )
  const numFixed = violations.length - unfixed.length
  const allGood = unfixed.length === 0
  if (allGood) {
    print(
      [
        `🔧 Fixed ${pluralize(numFixed, 'dependency issue')}`,
        `📦 Updated ${pluralize(changedFiles.length, 'file')}`,
      ].join('\n'),
    )
    return 'success'
  }
  print(`⚠️  ${pluralize(unfixed.length, 'issue')} to fix manually.`)
  print('')
  unfixed.forEach((violation, index) => {
    print(`${index + 1}. ${formatViolation(violation, startDir)}`)
    print('')
  })
  return 'err'
}

function pluralize(n: number, noun: string) {
  if (n === 1) {
    return `1 ${noun}`
  }

  if (noun.endsWith('s')) {
    return `${n} ${noun}es`
  }

  return `${n} ${noun}s`
}

function formatViolation(violation: Violation, startDir: string): string {
  const pj = path.relative(startDir, violation.packageJsonPath)

  const formatLocation = (span: Span) =>
    `${path.relative(startDir, span.filePath)}:${span.from.line + 1}:${span.from.character + 1}`
  switch (violation.tag) {
    case 'missing':
      return `Missing${violation.isDev ? ' Dev ' : ' '}Dependency:
   • In File: ${pj}
   • Dependency: ${violation.dep}
   • This dependency is imported by ${path.relative(startDir, violation.dir)}/${violation.pathInModule}`

    case 'obsolete':
      return `Obsolete Dependency:
   • In File: ${pj}
   • Dependency: ${violation.dep}
   • This dependency is listed but not imported by your code`

    case 'selfImport':
      return `Self Import:
   • Location: ${formatLocation(violation.span)}
   • This file imports its own package (${
     violation.imported
   }) which blocks compilation due to output file location conflicts`

    case 'deepImport':
      return `Deep Import:
   • Location: ${formatLocation(violation.span)}
   • Import: ${violation.importedPath}
   • This import creates an implicit dependency not declared in package.json, which compromises the correctness of bundling/compilation.`

    case 'localFileImportExtension':
      return `Missing ${violation.extensionToAdd} extension in local import:
   • Location: ${formatLocation(violation.span)}
   • Import: ${violation.importedPath}
   • Fix: Local file imports must include ${violation.extensionToAdd} extension for ESM compatibility`

    default:
      shouldNeverHappen(violation)
  }
}

// TODO log
// stop using depcheck
