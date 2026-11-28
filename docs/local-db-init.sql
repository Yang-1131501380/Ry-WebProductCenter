-- MariaDB 11.4. Replace CHANGE_ME before running this file as a DB administrator.
CREATE DATABASE IF NOT EXISTS ry_collab CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'ry_collab'@'127.0.0.1' IDENTIFIED BY 'CHANGE_ME';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES
  ON ry_collab.* TO 'ry_collab'@'127.0.0.1';
