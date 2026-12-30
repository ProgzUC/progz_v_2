import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'BACKEND_TEMPLATE_*.js', 'public/pwabuilder-sw.js', 'public/api-docs/**']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
    },
  },
  {
    files: [
      'src/pagesAdmin/context/ThemeContext.jsx',
      'src/pagesAdmin/context/AdminThemeContext.jsx',
      'src/utils/promptInput.jsx',
      'src/components/common/CoursePreviewModal/StudentCoursePreviewView.jsx',
    ],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },
])
