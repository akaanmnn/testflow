/** Backend entegrasyon testleri — gerçek Postgres'e karşı koşar. */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  testMatch: ['**/*.e2e-spec.ts'],
  testTimeout: 30000,
};
