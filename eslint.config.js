import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      'react-refresh/only-export-components': ['error', {
        allowExportNames: ['layoutLoader', 'listLoader', 'wordListsLoader', 'wordLoader', 'wordsLoader', 'adminLoader', 'adminWordsLoader', 'dictionaryWordsLoader', 'adminPronunciationsLoader', 'pronunciationCategoriesLoader', 'partsOfSpeechLoader', 'propertiesLoader', 'thesaurusLoader', 'searchLoader', 'profileLoader', 'accessLoader', 'homeLoader', 'adminWordLoader', 'gamesLoader', 'gameLoader', 'roomsLoader', 'roomLoader', 'friendsLoader', 'userProfileLoader'],
      }],
    },
  },
])
