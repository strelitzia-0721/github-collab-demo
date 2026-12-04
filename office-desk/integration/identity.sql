CREATE TABLE IF NOT EXISTS ea_companion_signups (username VARCHAR(64) PRIMARY KEY, verification VARCHAR(160) NOT NULL);
CREATE TABLE IF NOT EXISTS ea_companion_invites (family INT NOT NULL, elder INT NOT NULL, PRIMARY KEY(family,elder));
CREATE TABLE IF NOT EXISTS ea_companion_cards (username VARCHAR(64) PRIMARY KEY, photo MEDIUMBLOB NOT NULL);
