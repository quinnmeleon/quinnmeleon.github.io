-- One row for each trace. `data` is the drawing itself (see src/app/trace-data.js in the website).
CREATE TABLE traces (
  id      TEXT PRIMARY KEY,
  page    INTEGER NOT NULL,
  slot    INTEGER NOT NULL,
  data    TEXT NOT NULL,
  created INTEGER NOT NULL,
  state   TEXT NOT NULL CHECK (state IN ('waiting', 'shown', 'hidden'))
);
-- a place on a page belongs to one trace; hidden traces give theirs back
CREATE UNIQUE INDEX place ON traces (page, slot) WHERE state <> 'hidden';
CREATE INDEX by_state ON traces (state, created);

-- For the sending limits only: a scrambled mark that changes every day, never an address. Emptied after two days.
CREATE TABLE hits (who TEXT NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX by_who ON hits (who, kind, at);
CREATE INDEX by_time ON hits (at);

CREATE TABLE settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO settings VALUES ('review', '1'), ('open', '1');
