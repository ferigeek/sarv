SELECT 'CREATE DATABASE sarv_analytics'
WHERE NOT EXISTS (
    SELECT FROM pg_database WHERE datname = 'sarv_analytics'
)\gexec
