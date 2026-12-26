import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

const eslintConfig = [
  { ignores: ['.next/**', 'out/**', 'build/**', 'coverage/**', 'next-env.d.ts'] },
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
      // New in eslint-config-next 16. The hooks load localStorage in an effect on purpose, because
      // it doesn't exist during server rendering.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
]

export default eslintConfig
