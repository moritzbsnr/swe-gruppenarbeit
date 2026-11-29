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

import { drehbuchTable, filmFileTable, filmTable, schauspielerTable } from './schema.mts';
import { defineRelations } from 'drizzle-orm';

export const relations = defineRelations(
    { drehbuchTable, filmTable, filmFileTable, schauspielerTable },
    (rel) => {
        return {
            filmTable: {
                drehbuchTable: rel.one.drehbuchTable(),
                schauspielerTable: rel.many.schauspielerTable(),
                filmFileTable: rel.one.filmFileTable(),
            },
            drehbuchTable: {
                filmTable: rel.one.filmTable({
                    from: rel.drehbuchTable.filmId,
                    to: rel.filmTable.id,
                }),
            },
            schauspielerTable: {
                filmTable: rel.one.filmTable({
                    from: rel.schauspielerTable.filmId,
                    to: rel.filmTable.id,
                }),
            },
            filmFileTable: {
                filmTable: rel.one.filmTable({
                    from: rel.filmFileTable.filmId,
                    to: rel.filmTable.id,
                }),
            },
        };
    },
);
