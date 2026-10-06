// E2E tests: need `pnpm infra:up` + migrations. Files: test/<name>.e2e.test.ts
/** @type {import('jest').Config} */
module.exports = {
  rootDir: '.',
  testEnvironment: 'node',
  testRegex: '\\.e2e\\.test\\.ts$',
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/../tsconfig.json' }] },
  moduleFileExtensions: ['ts', 'js', 'json'],
  setupFiles: ['<rootDir>/setup-env.ts'],
  testTimeout: 30000,
};
