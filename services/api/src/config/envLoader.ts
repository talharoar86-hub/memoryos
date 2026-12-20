import dotenv from 'dotenv';
import path from 'path';

const serviceRoot = path.resolve(__dirname, '..', '..');
const serviceEnvPath = path.resolve(serviceRoot, '.env');

const result = dotenv.config({ path: serviceEnvPath });
if (result.error) {
  console.warn(`[env] failed to load ${serviceEnvPath}: ${result.error.message}`);
} else {
  const keyCount = result.parsed ? Object.keys(result.parsed).length : 0;
  console.log(`[env] loaded ${serviceEnvPath} (${keyCount} keys)`);
}

const rootEnvPath = path.resolve(serviceRoot, '..', '..', '.env.local');
// Repository-local values are the canonical development configuration.
// Override stale service-level values so every API route uses the same real DB.
const rootResult = dotenv.config({ path: rootEnvPath, override: true });
if (rootResult.error) {
  console.warn(`[env] failed to load ${rootEnvPath}: ${rootResult.error.message}`);
} else {
  console.log(`[env] applied repository environment from ${rootEnvPath}`);
}
