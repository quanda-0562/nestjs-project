type AppEnvironment = 'development' | 'test' | 'production';

type EnvValue = string | undefined;
type EnvRecord = Record<string, EnvValue>;

const APP_ENVIRONMENTS: AppEnvironment[] = ['development', 'test', 'production'];

const isAppEnvironment = (value: string): value is AppEnvironment =>
  APP_ENVIRONMENTS.includes(value as AppEnvironment);

export const getEnvFilePaths = (nodeEnv = process.env.NODE_ENV): string[] => {
  if (nodeEnv === 'test') {
    return ['.env.test', '.env'];
  }

  if (nodeEnv === 'production') {
    return ['.env.production.local', '.env.production', '.env'];
  }

  return ['.env.local', '.env.development', '.env'];
};

const parsePositiveInteger = (value: EnvValue, key: string): void => {
  const parsedValue = Number(value);

  if (!Number.isInteger(parsedValue) || parsedValue <= 0) {
    throw new Error(`${key} must be a positive integer`);
  }
};

const parseBoolean = (value: EnvValue, key: string): void => {
  if (value === undefined) {
    return;
  }

  if (value !== 'true' && value !== 'false') {
    throw new Error(`${key} must be either "true" or "false"`);
  }
};

export const validateEnv = (config: EnvRecord): EnvRecord => {
  const nodeEnv = config.NODE_ENV ?? 'development';

  if (!isAppEnvironment(nodeEnv)) {
    throw new Error('NODE_ENV must be one of: development, test, production');
  }

  parseBoolean(config.DATABASE_LOGGING, 'DATABASE_LOGGING');
  parseBoolean(config.DATABASE_SYNCHRONIZE, 'DATABASE_SYNCHRONIZE');
  parseBoolean(config.DATABASE_DROP_SCHEMA, 'DATABASE_DROP_SCHEMA');
  parseBoolean(config.DATABASE_RUN_MIGRATIONS, 'DATABASE_RUN_MIGRATIONS');

  const requiredKeys = [
    'PORT',
    'DATABASE_HOST',
    'DATABASE_PORT',
    'DATABASE_USER',
    'DATABASE_NAME',
  ];

  for (const key of requiredKeys) {
    if (!config[key]?.trim()) {
      throw new Error(`${key} is required`);
    }
  }

  parsePositiveInteger(config.PORT, 'PORT');
  parsePositiveInteger(config.DATABASE_PORT, 'DATABASE_PORT');

  return config;
};
