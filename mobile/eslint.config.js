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
      'no-restricted-syntax': ['warn'],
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
