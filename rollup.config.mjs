import resolve from '@rollup/plugin-node-resolve'
import commonjs from '@rollup/plugin-commonjs'
import typescript from '@rollup/plugin-typescript'
import dts from 'rollup-plugin-dts'
import { defineConfig } from 'rollup'

const config = defineConfig([
  {
    input: 'src/index.ts',
    output: [
      {
        dir: `dist/esm`,
        format: 'esm',
        sourcemap: true,
        exports: 'named',
      },
    ],
    plugins: [
      resolve({
        preferBuiltins: true,
        extensions: ['.js', '.ts'],
      }),
      commonjs(),
      typescript({
        outDir: 'dist/esm',
        tsconfig: './tsconfig.json',
        declaration: true,
        declarationDir: './dist/esm',
      }),
    ],
    external: [/node_modules/],
  },
  {
    input: 'src/index.ts',
    output: [
      {
        dir: `dist/cjs`,
        format: 'cjs',
        sourcemap: true,
        exports: 'named',
      },
    ],
    plugins: [
      resolve({
        preferBuiltins: true,
        extensions: ['.js', '.ts'],
      }),
      commonjs(),
      typescript({
        outDir: 'dist/cjs',
        tsconfig: './tsconfig.json',
        declaration: true,
        declarationDir: './dist/cjs',
      }),
    ],
    external: [/node_modules/],
  },
  // Type declaration bundle configuration
  {
    input: 'dist/src/index.d.ts',
    output: [{ file: './dist/types/index.d.ts', format: 'es' }],
    plugins: [
      dts({
        respectExternal: true,
        compilerOptions: {
          preserveSymlinks: false,
        },
      }),
    ],
    external: [/zod/, /viem/],
  },
])

export default config
