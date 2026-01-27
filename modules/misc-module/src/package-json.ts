// TODO(imaman): rename this file
import { print } from '@moojo/misc'
import fs from 'fs'
import path from 'path'
import { dirname } from 'path'
import { fileURLToPath } from 'url'

import type { PackageJsonSnapshot } from './package-json-snapshot.js'

const __dirname = dirname(fileURLToPath(import.meta.url))

export interface PackageJson {
  name: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

export async function createPackageJson(module: string) {
  const rootDir = path.resolve(__dirname, '../../../..')
  const modulesDir = path.join(rootDir, 'modules')
  const modulesInfo = readPackageJsons(modulesDir)

  const dir = path.join(modulesDir, module)

  const publishDir = path.join(path.join(dir, '.out'), 'publish')

  print(`dir=${dir}`)

  const packageJsonByPath = modulesInfo.packageJsons

  const name = packageJsonByPath.get(path.join(dir, 'package.json'))?.name
  if (!name) {
    throw new Error(`not found: ${dir}`)
  }
  const pathByPackageName = new Map<string, string>()
  for (const [path, pj] of packageJsonByPath.entries()) {
    pathByPackageName.set(pj.name, path)
  }
  const deps = new Map<string, string>()
  const visited = new Set<string>()
  const recurse = (p: string) => {
    if (visited.has(p)) {
      return
    }
    visited.add(p)
    const pj = packageJsonByPath.get(p)
    if (!pj) {
      throw new Error(`packageJson not found: ${p}`)
    }
    for (const [d, v] of Object.entries(pj.dependencies ?? {})) {
      const depPath = pathByPackageName.get(d)
      if (depPath) {
        recurse(depPath)
      } else {
        deps.set(d, v)
      }
    }
  }

  recurse(path.join(dir, 'package.json'))

  // TODO(imaman): print here?
  print(`deps=${JSON.stringify([...deps])}`)

  const publishVersion = fs.readFileSync(path.join(rootDir, 'current-version')).toString()

  fs.rmSync(publishDir, { force: true, recursive: true })
  fs.mkdirSync(publishDir)

  const pj = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf-8'))
  pj.dependencies = Object.fromEntries([...deps.entries()])
  pj.version = publishVersion
  fs.writeFileSync(path.join(publishDir, 'package.json'), JSON.stringify(pj, null, 2))
}

export function readPackageJsons(modules: string): PackageJsonSnapshot {
  if (!path.isAbsolute(modules)) {
    throw new Error(`expected an absolute path (got: ${modules})`)
  }

  const dirs = fs
    .readdirSync(modules)
    .map(folder => path.join(modules, folder))
    .map(dir => ({ packageJsonPath: path.join(dir, 'package.json'), dir }))
    .filter(at => fs.existsSync(at.packageJsonPath))
    .map(at => ({ ...at, packageJson: readPackageJson(at.packageJsonPath) }))

  const packageJsons: Map<string, PackageJson> = new Map<string, PackageJson>()
  for (const at of dirs) {
    packageJsons.set(at.packageJsonPath, at.packageJson)
  }

  return { dirs, packageJsons }
}

export function readPackageJson(p: string) {
  // TODO(imaman): zod
  const ret = JSON.parse(fs.readFileSync(p, 'utf-8')) as PackageJson
  if (
    typeof ret.name !== 'string' ||
    (ret.dependencies !== undefined && typeof ret.dependencies !== 'object') ||
    (ret.devDependencies !== undefined && typeof ret.devDependencies !== 'object')
  ) {
    throw new Error(`Invalid package.json file at ${p}`)
  }

  return ret
}
