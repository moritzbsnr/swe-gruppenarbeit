-- Copyright (C) 2022 - present Juergen Zimmermann, Hochschule Karlsruhe
--
-- This program is free software: you can redistribute it and/or modify
-- it under the terms of the GNU General Public License as published by
-- the Free Software Foundation, either version 3 of the License, or
-- (at your option) any later version.
--
-- This program is distributed in the hope that it will be useful,
-- but WITHOUT ANY WARRANTY; without even the implied warranty of
-- MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
-- GNU General Public License for more details.
--
-- You should have received a copy of the GNU General Public License
-- along with this program.  If not, see <https://www.gnu.org/licenses/>.

-- Aufruf:   psql --dbname=film --username=film --file=/init/film/sql/create-table.sql

-- text statt varchar(n):
-- "There is no performance difference among these three types, apart from a few extra CPU cycles
-- to check the length when storing into a length-constrained column"
-- ggf. CHECK(char_length(nachname) <= 255)

-- Indexe auflisten:
-- psql --dbname=film --username=film
--  SELECT   tablename, indexname, indexdef, tablespace
--  FROM     pg_indexes
--  WHERE    schemaname = 'film'
--  ORDER BY tablename, indexname;
--  \q

-- https://www.postgresql.org/docs/current/manage-ag-tablespaces.html
SET default_tablespace = filmspace;

-- https://www.postgresql.org/docs/current/app-psql.html
-- https://www.postgresql.org/docs/current/ddl-schemas.html
-- https://www.postgresql.org/docs/current/ddl-schemas.html#DDL-SCHEMAS-CREATE
-- "user-private schema" (Default-Schema: public)
CREATE SCHEMA IF NOT EXISTS AUTHORIZATION film;

ALTER ROLE film SET search_path = 'film';
set search_path to 'film';

-- https://www.postgresql.org/docs/current/sql-createtable.html
-- https://www.postgresql.org/docs/current/datatype.html
CREATE TABLE IF NOT EXISTS film (
                      -- https://www.postgresql.org/docs/current/datatype-numeric.html#DATATYPE-INT
                      -- https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-PRIMARY-KEYS
                      -- impliziter Index fuer Primary Key
                      -- "GENERATED ALWAYS AS IDENTITY" gemaess SQL-Standard
                      -- entspricht SERIAL mit generierter Sequenz film_id_seq
    id                integer GENERATED ALWAYS AS IDENTITY(START WITH 1000) PRIMARY KEY,
                      -- https://www.postgresql.org/docs/current/ddl-constraints.html#id-1.5.4.6.6
    version           integer NOT NULL DEFAULT 0,
    titel             text NOT NULL,
                      -- https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-CHECK-CONSTRAINTS
    rating            integer NOT NULL CHECK (rating >= 0 AND rating <= 5) DEFAULT 0,
                      -- https://www.postgresql.org/docs/current/datatype-datetime.html
    erscheinungsdatum date,
                      -- Laufzeit in Minuten
    dauer             integer CHECK (dauer > 0),
                      -- https://www.postgresql.org/docs/current/datatype-json.html
    genres            jsonb
);

-- 1:1 zu film: UNIQUE auf film_id
CREATE TABLE IF NOT EXISTS drehbuch (
    id            integer GENERATED ALWAYS AS IDENTITY(START WITH 1000) PRIMARY KEY,
    autor         text NOT NULL,
    sprache       text,
    seitenanzahl  integer CHECK (seitenanzahl > 0),
                  -- https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK
    film_id       integer NOT NULL UNIQUE REFERENCES film ON DELETE CASCADE
);

-- 1:N zu film
CREATE TABLE IF NOT EXISTS schauspieler (
    id        integer GENERATED ALWAYS AS IDENTITY(START WITH 1000) PRIMARY KEY,
    vorname   text,
    nachname  text NOT NULL,
    rolle     text,
    film_id   integer NOT NULL REFERENCES film ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS schauspieler_film_id_idx ON schauspieler(film_id);

CREATE TABLE IF NOT EXISTS film_file (
    id        integer GENERATED ALWAYS AS IDENTITY(START WITH 1000) PRIMARY KEY,
    data      bytea NOT NULL,
    filename  text NOT NULL,
    mimetype  text,
    film_id   integer NOT NULL UNIQUE REFERENCES film ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS film_file_film_id_idx ON film_file(film_id);
