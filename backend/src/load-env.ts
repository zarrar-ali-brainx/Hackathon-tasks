import { config } from 'dotenv';
import { existsSync } from 'fs';
import { join } from 'path';

// Must run before AppModule (and ConfigModule.forRoot) is evaluated.
const root = join(__dirname, '..');
const dotEnv = join(root, '.env');
const dotEnvUpper = join(root, '.ENV');

if (existsSync(dotEnv)) {
  config({ path: dotEnv });
} else if (existsSync(dotEnvUpper)) {
  config({ path: dotEnvUpper });
}
