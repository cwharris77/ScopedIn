import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import unicorn from 'eslint-plugin-unicorn';
import { defineConfig, globalIgnores } from 'eslint/config';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    plugins: { unicorn },
    rules: {
      'no-nested-ternary': 'error',
      'max-len': ['error', { code: 120, ignoreComments: true, ignoreStrings: true }],
      'no-param-reassign': ['error', { ignorePropertyModificationsFor: ['draft'] }],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'CallExpression[callee.name="useEffect"]',
          message:
            'Avoid useEffect. Use useMountEffect from @shared/hooks/useMountEffect for one-time external sync, or derive/event handlers/React Query. See .claude/rules/react-hooks-policy.md',
        },
        {
          selector:
            'CallExpression[callee.object.name="React"][callee.property.name="useEffect"]',
          message:
            'Avoid useEffect. Use useMountEffect from @shared/hooks/useMountEffect for one-time external sync, or derive/event handlers/React Query. See .claude/rules/react-hooks-policy.md',
        },
      ],
    },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx', '**/*.test.js', '**/*.test.jsx'],
    rules: {
      'react/display-name': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
  ]),
]);

export default eslintConfig;
