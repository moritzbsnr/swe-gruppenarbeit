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
 * Das Modul besteht aus Funktionen für die Schreiboperationen mit Filmen.
 * @packageDocumentation
 */

import { type FilmNeuType, type FilmUpdateType } from '../validation/film-validation.mts';
import { NotFoundError, VersionInvalidError, VersionOutdatedError } from './errors.mts';
import { drehbuchTable, filmFileTable, filmTable, schauspielerTable } from '../../db/schema.mts';
import { existsById, findVersionById } from './film-service.mts';
import { db } from '../../config/db.mts';
import { eq } from 'drizzle-orm';
import { getLogger } from '../../logger/logger.mts';
import { sendmail } from '../../mail/sendmail.mts';

const logger = getLogger('film-write-service');

export type FilmInsert = typeof filmTable.$inferInsert;
// ohne Fremdschluessel-Spalte
export type DrehbuchInsert = Omit<typeof drehbuchTable.$inferInsert, 'filmId'>;
// ohne Fremdschluessel-Spalte
export type SchauspielerInsert = Omit<typeof schauspielerTable.$inferInsert, 'filmId'>;
export type InsertType = {
    film: FilmInsert;
    drehbuch: DrehbuchInsert;
    schauspieler?: SchauspielerInsert[];
};
export type FilmFileInsert = typeof filmFileTable.$inferInsert;

const VERSION_PATTERN = /^"\d{1,3}"/u;

/**
 * Error-Klasse für internen Fehler.
 */
export class InternalServerError extends Error {}

// =============================================================================
// I N S E R T
// =============================================================================
const filmNeuToInsert = (filmNeu: FilmNeuType): InsertType => {
    const { drehbuch, schauspieler, ...film } = filmNeu;
    return schauspieler === undefined
        ? { film, drehbuch }
        : { film, drehbuch, schauspieler: [...schauspieler] };
};

const sendmailFn = async ({ id, titel }: { id: number | 'N/A'; titel: string }) => {
    const subject = `Neuer Film ${id}`;
    // Sonderzeichen fuer HTML maskieren
    const titelEscaped = titel.replace(
        /[&<>"']/gu,
        (character) =>
            ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;',
            })[character] as string,
    );
    const body = `Der Film mit dem Titel <strong>${titelEscaped}</strong> ist angelegt`;

    await sendmail({ subject, body });
};

/**
 * Ein neuer Film soll angelegt werden.
 * @param filmNeu Der neu abzulegende Film
 * @returns Die ID des neu angelegten Films
 */
export const insert = async (filmNeu: FilmNeuType) => {
    logger.debug('create: filmNeu=%o', filmNeu);

    const { film, drehbuch, schauspieler } = filmNeuToInsert(filmNeu);

    // Neuer Datensatz mit generierter ID
    const filmId = await db.transaction(async (tx) => {
        // https://orm.drizzle.team/docs/insert
        const [filmInsert] = await tx
            .insert(filmTable)
            .values(film)
            .returning({ id: filmTable.id });
        if (filmInsert === undefined) {
            throw new InternalServerError(`Der Film ${film.titel} wurde nicht eingefuegt.`);
        }
        const filmIdTmp = filmInsert.id;

        const [drehbuchInsert] = await tx
            .insert(drehbuchTable)
            .values({ ...drehbuch, filmId: filmIdTmp })
            .returning({ id: drehbuchTable.id });
        if (drehbuchInsert === undefined) {
            throw new InternalServerError('Das Drehbuch wurde nicht eingefuegt.');
        }
        logger.debug('ID neues Drehbuch: %d', drehbuchInsert.id);

        if (schauspieler !== undefined) {
            await Promise.all(
                schauspieler.map(async (einSchauspieler) => {
                    const [schauspielerInsert] = await tx
                        .insert(schauspielerTable)
                        .values({ ...einSchauspieler, filmId: filmIdTmp })
                        .returning({ id: schauspielerTable.id });
                    if (schauspielerInsert === undefined) {
                        throw new InternalServerError('Der Schauspieler wurde nicht eingefuegt.');
                    }
                    logger.debug('ID neuer Schauspieler: %d', schauspielerInsert.id);
                }),
            );
        }

        return filmIdTmp;
    });

    await sendmailFn({
        id: filmId,
        titel: film.titel,
    });

    logger.debug('create: dbId=%d', filmId);
    return filmId;
};

// =============================================================================
// U P D A T E
// =============================================================================
const checkLatestVersion = async (id: number, versionStr: string) => {
    logger.debug('checkLatestVersion: id=%d, versionStr=%s', id, versionStr);
    if (!VERSION_PATTERN.test(versionStr)) {
        throw new VersionInvalidError(versionStr);
    }

    const version = Number.parseInt(versionStr.slice(1, -1), 10);
    const versionDb = await findVersionById(id);

    if (version < versionDb) {
        logger.debug('checkLatestVersion: versionDb=%d (outdated)', versionDb);
        throw new VersionOutdatedError(version);
    }

    logger.debug('checkLatestVersion: versionDb=%d (ok)', versionDb);
    return versionDb;
};

/**
 * Ein vorhandener Film soll aktualisiert werden.
 * @param id ID des zu aktualisierenden Films
 * @param film Neue Daten für den Film
 * @param version Versionsnummer des Films
 * @returns Die neue Versionsnummer gemäß optimistischer Synchronisation
 * @throws NotFoundError falls kein Film zur ID vorhanden ist
 * @throws VersionInvalidError falls die Versionsnummer ungültig ist
 * @throws VersionOutdatedError falls die Versionsnummer veraltet ist
 */
export const update = async (id: number, film: FilmUpdateType, version: string) => {
    logger.debug('update: id=%s, film=%o, version=%s', id, film, version);
    if (id === undefined) {
        logger.debug('update: Keine gueltige ID');
        throw new NotFoundError(`Es gibt keinen Film mit der ID ${id}.`);
    }

    const versionDB = await checkLatestVersion(id, version);
    logger.debug('update: versionDB=%d', versionDB);

    const [updated] = await db.transaction(
        async (tx) =>
            // https://orm.drizzle.team/docs/update
            await tx
                .update(filmTable)
                .set({
                    // Spread-Operator
                    ...film,
                    version: versionDB + 1,
                })
                .where(eq(filmTable.id, id))
                .returning({ version: filmTable.version }),
    );

    const versionUpdated = updated === undefined ? Number.NaN : updated.version;
    logger.debug('update: versionUpdated=%s', versionUpdated);

    return versionUpdated;
};

// =============================================================================
// D E L E T E
// =============================================================================
/**
 * Ein Film wird asynchron anhand seiner ID gelöscht.
 *
 * @param id ID des zu löschenden Films
 * @returns true, falls der Film vorhanden war und gelöscht wurde. Sonst false.
 */
export const deleteFn = async (id: number) => {
    logger.debug('delete: id=%d', id);

    const exists = await existsById(id);
    if (!exists) {
        return false;
    }

    let deleted = false;
    await db.transaction(async (tx) => {
        // https://orm.drizzle.team/docs/delete
        // "CREATE TABLE" mit "ON DELETE CASCADE"
        const [idDelete] = await tx
            .delete(filmTable)
            .where(eq(filmTable.id, id))
            .returning({ id: filmTable.id });
        deleted = idDelete !== undefined;
    });

    logger.debug('delete: %s', deleted);
    return deleted;
};

// =============================================================================
// B I N A E R D A T E I   S P E I C H E R N
// =============================================================================
/**
 * Zu einem vorhandenen Film eine Binärdatei, z.B. ein Poster, abspeichern.
 * @param filmId ID des vorhandenen Films
 * @param data Bytes der Datei als Buffer Node
 * @param name Dateiname
 * @param size Dateigröße in Bytes
 * @param type MIME-Typ, z.B. image/png
 * @returns Entity-Objekt für `FilmFile`
 */
// oxlint-disable-next-line max-params
export const addFile = async (
    filmId: number,
    data: Buffer,
    name: string,
    size: number,
    type: string,
): Promise<Readonly<FilmFileInsert>> => {
    logger.debug('addFile: filmId=%d, filename=%s, size=%d', filmId, name, size);

    // TODO Dateigroesse pruefen

    // Film ermitteln, falls vorhanden
    if (!(await existsById(filmId))) {
        logger.debug('Es gibt keinen Film mit der ID %d', filmId);
        throw new NotFoundError(`Es gibt keinen Film mit der ID ${filmId}.`);
    }

    const filmFileInsert = await db.transaction(async (tx) => {
        // evtl. vorhandene Datei löschen
        await tx.delete(filmFileTable).where(eq(filmFileTable.filmId, filmId)).returning();

        const filmFile: FilmFileInsert = {
            filename: name,
            data: data as Uint8Array<ArrayBuffer>,
            mimetype: type,
            filmId,
        };
        const [result] = await tx.insert(filmFileTable).values(filmFile).returning();
        return result;
    });

    if (filmFileInsert === undefined) {
        throw new InternalServerError(`Fehler beim INSERT von ${name}`);
    }

    logger.debug(
        'addFile: id=%s, byteLength=%s, filename=%s, mimetype=%s',
        filmFileInsert.id,
        (filmFileInsert.data as Uint8Array<ArrayBuffer>).byteLength,
        filmFileInsert.filename,
        filmFileInsert.mimetype,
    );
    return filmFileInsert;
};
