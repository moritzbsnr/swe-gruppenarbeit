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
 * Das Modul besteht aus Funktionen für die Suche nach Filmen.
 * @packageDocumentation
 */

import { FilmDTO, type FilmSelect } from './film-dto.mts';
import { type Suchparameter, suchparameterNamen } from './suchparameter.mts';
import { count, eq } from 'drizzle-orm';
import { drehbuchTable, filmFileTable, filmTable, schauspielerTable } from '../../db/schema.mts';
import { type DrehbuchSelect } from './drehbuch-dto.mts';
import { NotFoundError } from './errors.mts';
import { type Pageable } from './pageable.mts';
import { type SchauspielerSelect } from './schauspieler-dto.mts';
import { type Slice } from './slice.mts';
import { buildWhere } from './build-where.mts';
import { db } from '../../config/db.mts'; // oxlint-disable-line import/max-dependencies
import { getLogger } from '../../logger/logger.mts';

// Rueckgabetyp Promise bei asynchronen Funktionen
//    ab ES2015
//    vergleiche Task<> bei C#
// Status eines Promise:
//    Pending:   das Resultat ist noch nicht vorhanden, weil die asynchrone
//               Operation noch nicht abgeschlossen ist
//    Fulfilled: die asynchrone Operation ist abgeschlossen und
//               das Promise-Objekt hat einen Wert
//    Rejected:  die asynchrone Operation ist fehlgeschlagen and das
//               Promise-Objekt wird nicht den Status "fulfilled" erreichen.
//               Im Promise-Objekt ist dann die Fehlerursache enthalten.

type FilmMitDrehbuchSelect = { film: FilmSelect; drehbuch: DrehbuchSelect };
type FilmMitDrehbuchUndSchauspielerSelect = FilmMitDrehbuchSelect & {
    // LEFT JOIN: null, falls der Film keine Schauspieler hat
    schauspieler: SchauspielerSelect | null;
};

const logger = getLogger('film-service');

/**
 * Einen Film asynchron anhand seiner ID suchen und das Drehbuch mitladen
 * @param id ID des gesuchten Films
 * @returns Der gefundene Film in einem Promise.
 * @throws NotFoundError falls kein Film mit der ID existiert
 */
export const findById = async (id: number): Promise<Readonly<FilmDTO>> => {
    logger.debug('findById: id=%d', id);

    // Lesen: Keine Transaktion erforderlich
    const [row]: FilmMitDrehbuchSelect[] = await db
        .select()
        .from(filmTable)
        .innerJoin(drehbuchTable, eq(filmTable.id, drehbuchTable.filmId))
        .where(eq(filmTable.id, id))
        .limit(1);

    if (row === undefined) {
        logger.debug('Es gibt keinen Film mit der ID %d', id);
        throw new NotFoundError(`Es gibt keinen Film mit der ID ${id}.`);
    }

    const filmDTO: FilmDTO = new FilmDTO(row.film, row.drehbuch);

    logger.debug('findById: filmDTO=%o', filmDTO);
    return filmDTO;
};

/**
 * Einen Film asynchron anhand seiner ID suchen und das Drehbuch und die
 * Schauspieler mitladen
 * @param id ID des gesuchten Films
 * @returns Der gefundene Film in einem Promise.
 * @throws NotFoundError falls kein Film mit der ID existiert
 */
export const findByIdMitSchauspieler = async (id: number): Promise<Readonly<FilmDTO>> => {
    logger.debug('findByIdMitSchauspieler: id=%d', id);

    const rows: FilmMitDrehbuchUndSchauspielerSelect[] = await db
        .select()
        .from(filmTable)
        .innerJoin(drehbuchTable, eq(filmTable.id, drehbuchTable.filmId))
        .leftJoin(schauspielerTable, eq(filmTable.id, schauspielerTable.filmId))
        .where(eq(filmTable.id, id));

    // jeder Datensatz enthaelt den gefundenen Film
    const [firstRow] = rows;
    if (firstRow === undefined) {
        logger.debug('Es gibt keinen Film mit der ID %d', id);
        throw new NotFoundError(`Es gibt keinen Film mit der ID ${id}.`);
    }

    // Schauspieler als JSON-Array fuer den einen gefundenen Film
    const schauspielerRows = rows
        .map((row) => row.schauspieler)
        .filter((schauspieler) => schauspieler !== null);

    const filmDTO: FilmDTO = new FilmDTO(firstRow.film, firstRow.drehbuch, schauspielerRows);
    logger.debug('findByIdMitSchauspieler: filmDTO=%o', filmDTO);
    return filmDTO;
};

/**
 * Die Version zu gegebener ID ermitteln.
 * @param id ID des gesuchten Films
 * @returns Die Version in einem Promise.
 * @throws NotFoundError falls kein Film mit der ID existiert
 */
export const findVersionById = async (id: number): Promise<number> => {
    logger.debug('findVersionById: id=%d', id);

    const [row]: { version: number }[] = await db
        .select({ version: filmTable.version })
        .from(filmTable)
        .where(eq(filmTable.id, id))
        .limit(1);

    if (row === undefined) {
        logger.debug('Es gibt keinen Film mit der ID %d', id);
        throw new NotFoundError(`Es gibt keinen Film mit der ID ${id}.`);
    }

    const { version } = row;
    logger.debug('findVersionById: version=%d', version);
    return version;
};

/**
 * Gibt es einen Film zur gegebenen ID
 * @param id ID des gesuchten Films
 * @returns true in einem Promise, falls der Film existiert, sonst false.
 */
export const existsById = async (id: number): Promise<boolean> => {
    logger.debug('existsById: id=%d', id);

    const [row]: { id: number }[] = await db
        .select({ id: filmTable.id })
        .from(filmTable)
        .where(eq(filmTable.id, id))
        .limit(1);

    if (row === undefined) {
        logger.debug('existsById: false');
        return false;
    }

    logger.debug('existsById: true');
    return true;
};

export const createSlice = (filme: FilmDTO[], totalElements: number): Readonly<Slice<FilmDTO>> => {
    const filmSlice: Slice<FilmDTO> = {
        content: filme,
        totalElements,
    };
    logger.debug('createSlice: filmSlice=%o', filmSlice);
    return filmSlice;
};

export const findAll = async (pageable: Pageable): Promise<Readonly<Slice<FilmDTO>>> => {
    const { number, size } = pageable;
    const rows: FilmMitDrehbuchSelect[] = await db
        .select()
        .from(filmTable)
        .innerJoin(drehbuchTable, eq(filmTable.id, drehbuchTable.filmId))
        .offset(number * size)
        .limit(size);
    const totalElements = rows.length;
    if (totalElements === 0) {
        logger.debug('#findAll: Keine Filme gefunden');
        throw new NotFoundError(`Ungueltige Seite "${number}"`);
    }
    const filme = rows.map((row) => new FilmDTO(row.film, row.drehbuch));
    return createSlice(filme, totalElements);
};

export const checkKeys = (keys: string[]) => {
    logger.debug('#checkKeys: keys=%o', keys);
    // Ist jeder Suchparameter ein gueltiger Name?
    let validKeys = true;
    keys.forEach((key) => {
        if (!suchparameterNamen.includes(key)) {
            logger.debug('#checkKeys: ungueltiger Suchparameter "%s"', key);
            validKeys = false;
        }
    });

    return validKeys;
};

/**
 * Filme asynchron suchen.
 * @param suchparameter JSON-Objekt mit Suchparameter.
 * @param pageable Maximale Anzahl an Datensätzen und Seitennummer.
 * @returns Ein JSON-Array mit den gefundenen Filmen.
 * @throws NotFoundError falls keine Filme gefunden wurden.
 */
export const find = async (
    suchparameter: Record<string, string | undefined>,
    pageable: Pageable,
): Promise<Readonly<Slice<Readonly<FilmDTO>>>> => {
    logger.debug('find: suchparameter=%s, pageable=%o', JSON.stringify(suchparameter), pageable);

    // Keine Suchparameter?
    const keys = Object.keys(suchparameter);
    if (keys.length === 0) {
        return await findAll(pageable);
    }

    // Falsche Namen fuer Suchparameter?
    if (!checkKeys(keys)) {
        logger.debug('Ungueltige Suchparameter');
        throw new NotFoundError('Ungueltige Suchparameter');
    }

    const where = buildWhere(suchparameter as Suchparameter);
    const { number, size } = pageable;

    // Das Resultat ist eine leere Liste, falls nichts gefunden
    // Lesen: Keine Transaktion erforderlich
    const rows: FilmMitDrehbuchSelect[] = await db
        .select()
        .from(filmTable)
        .innerJoin(drehbuchTable, eq(filmTable.id, drehbuchTable.filmId))
        .where(where)
        .offset(number * size)
        .limit(size);
    if (rows.length === 0) {
        logger.debug('find: Keine Filme gefunden');
        throw new NotFoundError(
            `Keine Filme gefunden: ${JSON.stringify(suchparameter)}, Seite ${pageable.number}`,
        );
    }

    const filme = rows.map((row) => new FilmDTO(row.film, row.drehbuch));
    const [total] = await db
        .select({ count: count() })
        .from(filmTable)
        .innerJoin(drehbuchTable, eq(filmTable.id, drehbuchTable.filmId))
        .where(where);
    return createSlice(filme, total?.count ?? 0);
};

export type FilmFileSelect = typeof filmFileTable.$inferSelect;

/**
 * Binärdatei zu einem Film suchen.
 * @param filmId ID des zugehörigen Films.
 * @returns Binärdatei oder undefined als Promise.
 */
export const findFileByFilmId = async (
    filmId: number,
): Promise<Readonly<FilmFileSelect> | undefined> => {
    logger.debug('findFileByFilmId: filmId=%d', filmId);
    const [filmFile]: FilmFileSelect[] = await db
        .select()
        .from(filmFileTable)
        .where(eq(filmFileTable.filmId, filmId))
        .limit(1);
    if (filmFile === undefined) {
        logger.debug('findFileByFilmId: Keine Datei gefunden');
        return;
    }

    logger.debug(
        'findFileByFilmId: id=%s, byteLength=%d, filename=%s, mimetype=%s, filmId=%d',
        filmFile.id,
        (filmFile.data as Uint8Array<ArrayBuffer>).byteLength,
        filmFile.filename,
        filmFile.mimetype,
        filmFile.filmId,
    );

    return filmFile;
};
