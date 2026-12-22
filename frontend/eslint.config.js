import js from '@eslint/js'
import globals from 'globals'
import react from 'eslint-plugin-react'
import hooks from 'eslint-plugin-react-hooks'

export default [
  { ignores: ['dist'] },
  js.configs.recommended,
  { files: ['*.config.js'], languageOptions: { globals: globals.node } },
  react.configs.flat.recommended,
  react.configs.flat['jsx-runtime'],
  hooks.configs['recommended-latest'],
  {
    languageOptions: { globals: { ...globals.browser, ...globals.serviceworker }, parserOptions: { ecmaFeatures: { jsx: true } } },
    settings: { react: { version: 'detect' } },
    rules: { 'react/prop-types': 'off' },
  },
]
