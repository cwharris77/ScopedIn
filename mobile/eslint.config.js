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
    },
  },
  {
    files: ['app.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },
]);
