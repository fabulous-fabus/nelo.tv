-- Test Database Setup Script
-- Run this before executing integration tests
-- Assumes PostgreSQL is running and nelo_user exists

-- Create test database
CREATE DATABASE nelo_test_db;

-- Grant privileges to nelo_user
ALTER DATABASE nelo_test_db OWNER TO nelo_user;
GRANT CONNECT ON DATABASE nelo_test_db TO nelo_user;
GRANT CREATE ON DATABASE nelo_test_db TO nelo_user;

-- Connect to test database and create schemas
-- \c nelo_test_db

-- Create backoffice schema
CREATE SCHEMA IF NOT EXISTS backoffice;
GRANT USAGE ON SCHEMA backoffice TO nelo_user;
GRANT CREATE ON SCHEMA backoffice TO nelo_user;

-- The actual table creation happens via Prisma migrations
-- Run: BACKOFFICE_DATABASE_URL=postgresql://nelo_user:nelo_password@localhost:5432/nelo_test_db?schema=backoffice npx prisma migrate deploy
