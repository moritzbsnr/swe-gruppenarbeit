// Copyright (C) 2026 - present Juergen Zimmermann, Hochschule Karlsruhe
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program. If not, see <http://www.gnu.org/licenses/>.

// https://orm.drizzle.team/docs/column-types

import {
    check,
    customType,
    date,
    foreignKey,
    index,
    integer,
    jsonb,
    pgSchema,
    text,
    unique,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const filmSchema = pgSchema('film');

export const filmTable = filmSchema.table(
    'film',
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity({ startWith: 1000 }),
        version: integer().default(0).notNull(),
        titel: text().notNull(),
        rating: integer().default(0).notNull(),
        erscheinungsdatum: date({ mode: 'date' }),
        // Laufzeit in Minuten
        dauer: integer(),
        genres: jsonb(),
    },
    () => [
        check('film_rating_check', sql`((rating >= 0) AND (rating <= 5))`),
        check('film_dauer_check', sql`(dauer > 0)`),
    ],
);

// 1:1 zu film
export const drehbuchTable = filmSchema.table(
    'drehbuch',
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity({ startWith: 1000 }),
        autor: text().notNull(),
        sprache: text(),
        seitenanzahl: integer(),
        filmId: integer('film_id').notNull(),
    },
    (table) => [
        foreignKey({
            columns: [table.filmId],
            foreignColumns: [filmTable.id],
            name: 'drehbuch_film_id_fkey',
        }).onDelete('cascade'),
        unique('drehbuch_film_id_key').on(table.filmId),
        check('drehbuch_seitenanzahl_check', sql`(seitenanzahl > 0)`),
    ],
);

// 1:N zu film
export const schauspielerTable = filmSchema.table(
    'schauspieler',
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity({ startWith: 1000 }),
        vorname: text(),
        nachname: text().notNull(),
        rolle: text(),
        filmId: integer('film_id').notNull(),
    },
    (table) => [
        foreignKey({
            columns: [table.filmId],
            foreignColumns: [filmTable.id],
            name: 'schauspieler_film_id_fkey',
        }).onDelete('cascade'),
        index('schauspieler_film_id_idx').using('btree', table.filmId.asc().nullsLast()),
    ],
);

// Binaerdatei (z.B. Poster oder Trailer), 1:1 zu film
export const filmFileTable = filmSchema.table(
    'film_file',
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity({ startWith: 1000 }),
        data: customType({ dataType: () => 'bytea' })().notNull(),
        filename: text().notNull(),
        mimetype: text(),
        filmId: integer('film_id').notNull(),
    },
    (table) => [
        foreignKey({
            columns: [table.filmId],
            foreignColumns: [filmTable.id],
            name: 'film_file_film_id_fkey',
        }).onDelete('cascade'),
        index('film_file_film_id_idx').using('btree', table.filmId.asc().nullsLast()),
        unique('film_file_film_id_key').on(table.filmId),
    ],
);
