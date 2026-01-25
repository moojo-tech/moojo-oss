import chaiFriendly from 'eslint-plugin-chai-friendly'
import json from '@eslint/json'
import typescriptEslint from '@typescript-eslint/eslint-plugin'
import typescriptParser from '@typescript-eslint/parser'
import prettier from 'eslint-plugin-prettier'
import jest from 'eslint-plugin-jest'
import simpleImportSort from 'eslint-plugin-simple-import-sort'
import unicorn from 'eslint-plugin-unicorn'
import unusedImports from 'eslint-plugin-unused-imports'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import js from '@eslint/js'
import globals from 'globals'

// Helper function to clean globals
const cleanGlobals = globalsObj => {
  const cleaned = {}
  for (const [key, value] of Object.entries(globalsObj)) {
    const cleanKey = key.trim()
    if (cleanKey) {
      cleaned[cleanKey] = value
    }
  }
  return cleaned
}

// Handle plugins that might not be ESLint 9 compatible
let html
try {
  html = (await import('eslint-plugin-html')).default
} catch (e) {
  console.warn('eslint-plugin-html not available or not compatible with ESLint 9')
}

// Additional Node.js globals that might not be in globals.node
const additionalNodeGlobals = {
  // Node.js 18+ globals that might not be in globals.node yet
  crypto: 'readonly',
  Crypto: 'readonly',
  SubtleCrypto: 'readonly',
  CryptoKey: 'readonly',
  AbortController: 'readonly',
  AbortSignal: 'readonly',
  Blob: 'readonly',
  BroadcastChannel: 'readonly',
  ByteLengthQueuingStrategy: 'readonly',
  CompressionStream: 'readonly',
  CountQueuingStrategy: 'readonly',
  DecompressionStream: 'readonly',
  Event: 'readonly',
  EventTarget: 'readonly',
  fetch: 'readonly',
  FormData: 'readonly',
  Headers: 'readonly',
  MessageChannel: 'readonly',
  MessageEvent: 'readonly',
  MessagePort: 'readonly',
  ReadableStream: 'readonly',
  Request: 'readonly',
  Response: 'readonly',
  TextDecoder: 'readonly',
  TextEncoder: 'readonly',
  TextDecoderStream: 'readonly',
  TextEncoderStream: 'readonly',
  TransformStream: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  URLPattern: 'readonly',
  WritableStream: 'readonly',
  BufferSource: 'readonly',
  Console: 'readonly',
  NodeJS: 'readonly',

  BufferEncoding: 'readonly',
}

// Language option configurations
const baseLanguageOptions = {
  parser: typescriptParser,
  parserOptions: {
    sourceType: 'module',
    ecmaVersion: 2022,
  },
  globals: cleanGlobals({
    ...globals.browser,
    ...globals.es2022,
    ...globals.node,
    ...additionalNodeGlobals,
  }),
}

const typescriptLanguageOptions = {
  ...baseLanguageOptions,
  parserOptions: {
    ...baseLanguageOptions.parserOptions,
    project: null, // Don't require tsconfig for basic linting
  },
  globals: {
    ...baseLanguageOptions.globals,
    JSX: 'readonly',
  },
}

const reactLanguageOptions = {
  ...typescriptLanguageOptions,
  parserOptions: {
    ...typescriptLanguageOptions.parserOptions,
    ecmaFeatures: {
      jsx: true,
    },
  },
}

const testLanguageOptions = {
  ...reactLanguageOptions,
  globals: {
    ...reactLanguageOptions.globals,
    ...globals.jest,
  },
}

const browserLanguageOptions = {
  parser: typescriptParser,
  parserOptions: {
    sourceType: 'module',
    ecmaVersion: 2022,
  },
  globals: {
    ...cleanGlobals(globals.browser),
  },
}

// Common rule sets
const baseRules = {
  ...js.configs.recommended.rules,
  'no-console': 'error',
  'no-process-env': 'error',
  'no-process-exit': 'error',
  'no-useless-escape': 'off',
  'object-shorthand': 'error',
  'prettier/prettier': 'error',
  'unicorn/no-await-in-promise-methods': 'error',
  'simple-import-sort/imports': 'error',
  'simple-import-sort/exports': 'error',
  'unused-imports/no-unused-imports': 'error',
}

const typescriptBaseRules = {
  ...baseRules,
  ...typescriptEslint.configs['eslint-recommended'].rules,
  ...typescriptEslint.configs.recommended.rules,
  '@typescript-eslint/no-unused-expressions': 'off',
  'no-redeclare': 'off',
  'no-unused-vars': 'off',
  '@typescript-eslint/no-unused-vars': [
    'warn',
    {
      vars: 'all',
      varsIgnorePattern: '^_',
      args: 'after-used',
      argsIgnorePattern: '^_',
      destructuredArrayIgnorePattern: '^_',
      caughtErrors: 'none', // TODO(imaman): reinforce
    },
  ],
}

const typescriptExtendedRules = {
  ...typescriptBaseRules,
  '@typescript-eslint/consistent-type-assertions': [
    'error',
    { assertionStyle: 'as', objectLiteralTypeAssertions: 'never' },
  ],
  '@typescript-eslint/consistent-type-imports': [
    'error',
    {
      prefer: 'type-imports',
      disallowTypeAnnotations: true,
    },
  ],
  '@typescript-eslint/member-delimiter-style': 'off',
  '@typescript-eslint/explicit-function-return-type': 'off',
  '@typescript-eslint/explicit-module-boundary-types': 'off',
  '@typescript-eslint/no-use-before-define': 'off',
  '@typescript-eslint/no-empty-interface': 'off',
  '@typescript-eslint/ban-ts-ignore': 'off',
  '@typescript-eslint/no-empty-function': 'off',
  '@typescript-eslint/camelcase': 'off',
  '@typescript-eslint/no-namespace': 'off',
  '@typescript-eslint/no-this-alias': 'off',
  'no-constant-condition': ['error', { checkLoops: false }],
  'no-inner-declarations': 'off',
  curly: ['error'],
}

// Plugin configurations
const basePlugins = {
  '@typescript-eslint': typescriptEslint,
  prettier,
  'simple-import-sort': simpleImportSort,
  unicorn,
  'unused-imports': unusedImports,
}

const typescriptPlugins = {
  ...basePlugins,
}

const reactPlugins = {
  ...typescriptPlugins,
  react,
  'react-hooks': reactHooks,
}

export default [
  // Global ignores - MUST come first
  {
    ignores: ['!.huskyrc.js', '!.openzeppelin', '!.solhint.json', '**/node_modules/*', '**/dist/*', '**/scripts/*.js'],
  },

  // JSON files configuration
  {
    files: ['**/*.json'],
    language: 'json/json',
    plugins: {
      json,
    },
    rules: {
      ...json.configs.recommended.rules,
    },
  },

  // HTML files
  {
    files: ['*.html'],
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
    plugins: {
      ...(html && { html }),
    },
  },

  // Regular JavaScript files (non-test, non-extension)
  {
    files: ['**/*.js'],
    ignores: [
      '**/*.spec.js',
      '**/*.test.js',
      '**/tests/**/*.js',
      '**/vf-extensions/**/*.js',
      '**/*extension*.js',
      '*.septima.js',
    ],
    languageOptions: baseLanguageOptions,
    plugins: basePlugins,
    rules: {
      ...baseRules,
    },
  },

  // TypeScript files (non-React, non-test)
  {
    files: ['**/*.ts'],
    ignores: ['**/*.spec.ts', '**/*.test.ts'],
    languageOptions: typescriptLanguageOptions,
    plugins: typescriptPlugins,
    rules: {
      ...typescriptExtendedRules,
    },
  },

  // TSX files (React components, non-test)
  {
    files: ['**/*.tsx'],
    ignores: ['**/*.spec.tsx', '**/*.test.tsx'],
    languageOptions: reactLanguageOptions,
    plugins: reactPlugins,
    rules: {
      ...typescriptExtendedRules,
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', disallowTypeAnnotations: true },
      ],
      'arrow-body-style': ['error', 'as-needed'],
      'react/self-closing-comp': ['error', { component: true, html: true }],
      'react-hooks/exhaustive-deps': 'error',
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
  },

  // Test files (all types)
  {
    files: ['**/*.{spec,test,contract,hardhat-test}.{ts,tsx}'],
    languageOptions: testLanguageOptions,
    plugins: {
      ...reactPlugins,
      jest,
      'chai-friendly': chaiFriendly,
    },
    rules: {
      ...typescriptBaseRules,
      ...jest.configs.recommended.rules,
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-non-null-assertion': 'off',
      // TODO(imaman): reinforce
      '@typescript-eslint/no-unused-expressions': 'off',
      'chai-friendly/no-unused-expressions': 'error',
      'jest/no-disabled-tests': 'off',
      'jest/require-top-level-describe': [
        'off', // TODO(imaman): reinforce
        {
          maxNumberOfTopLevelDescribes: 1,
        },
      ],
      'jest/no-focused-tests': 'error',
      'jest/no-alias-methods': 'off',
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
  },

  // Septima files
  {
    files: ['*.septima.js'],
    languageOptions: baseLanguageOptions,
    plugins: basePlugins,
    rules: {
      ...baseRules,
      'no-extra-boolean-cast': 'off',
    },
  },

  // Extension files
  {
    files: ['**/vf-extensions/**/*.js', '**/*extension*.js'],
    languageOptions: browserLanguageOptions,
    plugins: basePlugins,
    rules: baseRules,
  },
]
