const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'supabase/functions/*', 'web/*', '.agents/*'],
  },
  {
    rules: {
      'react/display-name': 'off',
      'no-nested-ternary': 'off',
      'no-restricted-syntax': [
        'warn',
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
      'max-len': [
        'warn',
        { code: 120, ignoreComments: true, ignoreStrings: true, ignoreTemplateLiterals: true },
      ],
      'no-param-reassign': ['error', { ignorePropertyModificationsFor: ['draft'] }],
    },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx', '**/*.test.js', '**/*.test.jsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  {
    files: ['app.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },
]);
