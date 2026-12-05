CREATE TABLE IF NOT EXISTS ea_companion_signups (username VARCHAR(64) PRIMARY KEY, verification VARCHAR(160) NOT NULL);
CREATE TABLE IF NOT EXISTS ea_companion_invites (family INT NOT NULL, elder INT NOT NULL, PRIMARY KEY(family,elder));
CREATE TABLE IF NOT EXISTS ea_companion_cards (username VARCHAR(64) PRIMARY KEY, photo MEDIUMBLOB NOT NULL);

CREATE TABLE IF NOT EXISTS ea_companion_link_codes (elder INT PRIMARY KEY, code CHAR(10) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS ea_companion_messages (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, appointment INT NOT NULL, sender INT NOT NULL, request_id VARCHAR(64) NOT NULL, body VARCHAR(500) NOT NULL, sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY(appointment,sender,request_id), KEY(appointment,id), FOREIGN KEY(appointment) REFERENCES ea_appointments(id) ON DELETE CASCADE) ENGINE=InnoDB;
