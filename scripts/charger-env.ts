/** Next.js lit .env.local tout seul ; les scripts en ligne de commande, non.
 *  À importer en premier dans chaque script. */
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });
config({ path: '.env', quiet: true });
