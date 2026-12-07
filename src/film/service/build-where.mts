// Copyright (C) 2016 - present Juergen Zimmermann, Hochschule Karlsruhe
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
// along with this program. If not, see <https://www.gnu.org/licenses/>.

/**
 * Das Modul besteht aus der Funktion {@linkcode buildWhere}.
 * @packageDocumentation
 */

import { type SQLWrapper, and, arrayContains, gte, ilike, lte } from 'drizzle-orm';
import { NotFoundError } from './errors.mts';
import { type Suchparameter } from './suchparameter.mts';
import { filmTable } from '../../db/schema.mts';
import { getLogger } from '../../logger/logger.mts';

/** Typdefinitionen für die Suche mit der Film-ID. */
export type BuildIdParams = {
    /** ID des gesuchten Films. */
    readonly id: number;
    /** Sollen die Schauspieler mitgeladen werden? */
    readonly mitSchauspieler?: boolean;
};

const logger = getLogger('buildWhere', 'func');

/**
 * WHERE-Klausel für die flexible Suche nach Filmen bauen.
 * @param suchparameter JSON-Objekt mit Suchparameter. Bei "titel" wird mit
 * einem Teilstring gesucht, bei "rating" mit einem Mindestwert, bei
 * "erscheinungsdatum" ab dem Datum, bei "dauer" mit der Obergrenze und bei
 * "genre" mit einem enthaltenen Genre.
 * @returns WHERE-Klausel für Drizzle
 */
export const buildWhere = (suchparameter: Suchparameter) => {
    logger.debug('buildWhere: suchparameter=%o', suchparameter);

    // Beispiel: { titel: 'a', rating: 4, dauer: 120, genre: 'DRAMA' }
    // wird zu:
    // WHERE titel ILIKE %a% AND rating >= 4 AND dauer <= 120 AND genres @> '["DRAMA"]'
    const conditions: SQLWrapper[] = [];

    Object.entries(suchparameter).forEach(([key, value]) => {
        switch (key) {
            case 'titel':
                conditions.push(ilike(filmTable.titel, `%${value}%`));
                break;
            case 'rating': {
                const ratingNumber = Number.parseInt(value as string, 10);
                if (!Number.isNaN(ratingNumber)) {
                    conditions.push(gte(filmTable.rating, ratingNumber));
                }
                break;
            }
            case 'erscheinungsdatum':
                conditions.push(gte(filmTable.erscheinungsdatum, new Date(value as string)));
                break;
            case 'dauer': {
                const dauerNumber = Number.parseInt(value as string, 10);
                if (!Number.isNaN(dauerNumber)) {
                    conditions.push(lte(filmTable.dauer, dauerNumber));
                }
                break;
            }
            case 'genre':
                conditions.push(arrayContains(filmTable.genres, [(value as string).toUpperCase()]));
                break;
            default:
                break;
        }
    });

    if (conditions.length === 0) {
        logger.debug('buildWhere: Ungueltige Suchparameter');
        throw new NotFoundError('Ungueltige Suchparameter');
    }

    const where = and(...conditions);
    logger.debug('buildWhere: <return>');
    return where;
};
