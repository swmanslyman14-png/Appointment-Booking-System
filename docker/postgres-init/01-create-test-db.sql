-- Runs once, the first time the postgres volume is created.
-- Separate database for `npm run test:integration` so tests never touch dev data.
CREATE DATABASE clinic_test OWNER clinic;
