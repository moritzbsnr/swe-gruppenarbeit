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
// along with this program. If not, see <https://www.gnu.org/licenses/>.

/**
 * Das Modul besteht aus Router für die Verwaltung von Filmen.
 * @packageDocumentation
 */

import { find, findByIdMitSchauspieler, findFileByFilmId } from '../service/film-service.mts';
import { BadRequestError } from './errors.mts';
import { Hono } from 'hono';
import { createPage } from './page.mts';
import { createPageable } from '../service/pageable.mts';
import { getLogger } from '../../logger/logger.mts';

/**
 * Router für die Verwaltung von Filmen.
 * @author [Jürgen Zimmermann](mailto:Juergen.Zimmermann@h-ka.de)
 */
export const router = new Hono();

const logger = getLogger('film-router');

// =============================================================================
// S u c h e   m i t   P f a d - P a r a m e t e r
// =============================================================================
// Empfehlung: Handler direkt nach der Pfad-Definition, keine ausgelagerten Controller
// https://hono.dev/docs/guides/best-practices#don-t-make-controllers-when-possible
router.get('/:id', async (c) => {
    const { req } = c;
    // https://hono.dev/docs/api/request
    // "Optional Chaining" und "Nullish Coaleshing"
    const accept = req.header('Accept')?.toLowerCase() ?? '*/*';
    // (Un)named capture groups ab ES2018
    if (accept !== '*/*' && !/(?:json|html)/u.test(accept)) {
        logger.debug('get: Accept=%s', accept);
        // https://hono.dev/docs/api/context#body
        // Not Acceptable
        return c.body(null, 406);
    }

    const id = req.param('id');
    logger.debug('get: id=%s', id);
    const idNumber = Number.parseInt(id, 10);
    if (Number.isNaN(idNumber)) {
        // https://hono.dev/docs/api/context#notfound
        return c.notFound();
    }

    const film = await findByIdMitSchauspieler(idNumber);

    // ETags
    // https://hono.dev/docs/api/request#header
    const ifNonMatch = req.header('If-None-Match');
    const { version } = film;
    if (ifNonMatch === `"${version}"`) {
        logger.debug('get: Not Modified');
        // https://hono.dev/docs/api/context#body
        return c.body(null, 304);
    }

    logger.debug('get: version=%d', version);
    // https://hono.dev/docs/api/context#header
    const { header, json } = c;
    header('ETag', `"${version}"`);

    logger.debug('get: %o', film);
    return json(film);
});

// =============================================================================
// S u c h e   m i t   Q u e r y - P a r a m e t e r
// =============================================================================
router.get('/', async (c) => {
    const { req } = c;
    const accept = req.header('Accept')?.toLowerCase() ?? '*/*';
    // (Un)named capture groups ab ES2018
    if (accept !== '*/*' && !/(?:json|html)/u.test(accept)) {
        logger.debug('get: Accept=%s', accept);
        return c.body(null, 406);
    }

    const queryParams = req.query();
    logger.debug('get: queryParams=%o', queryParams);

    const { page, size } = queryParams;
    delete queryParams['page'];
    delete queryParams['size'];
    logger.debug('get: page=%s, size=%s, queryParams=%o', page, size, queryParams);

    const pageable = createPageable({ number: page, size });
    const filmSlice = await find(queryParams, pageable); // NOSONAR
    const filmPage = createPage(filmSlice, pageable);
    logger.debug('get: filmPage=%o', filmPage);
    return c.json(filmPage);
});

// =============================================================================
// S u c h e   m i t   Q U E R Y  -  M e t h o d e
// =============================================================================
// https://www.rfc-editor.org/rfc/rfc10008.html
router.query('/', async (c) => {
    const { req } = c;
    let requestBody: any;
    try {
        requestBody = await req.json();
    } catch {
        throw new BadRequestError();
    }
    if (requestBody === null || typeof requestBody !== 'object') {
        throw new BadRequestError();
    }

    const { page, size } = requestBody;
    delete requestBody['page'];
    delete requestBody['size'];
    logger.debug('query: page=%s, size=%s,  requestBody=%o', page, size, requestBody);

    const pageable = createPageable({ number: page, size });
    const filmSlice = await find(requestBody, pageable); // NOSONAR
    const filmPage = createPage(filmSlice, pageable);
    logger.debug('get: filmPage=%o', filmPage);
    return c.json(filmPage);
});

// =============================================================================
// D o w n l o a d
// =============================================================================
router.get('/file/:id', async (c) => {
    const id = c.req.param('id');
    logger.debug('download: id=%s', id);
    const idNumber = Number.parseInt(id, 10);
    if (Number.isNaN(idNumber)) {
        return c.notFound();
    }

    const filmFile = await findFileByFilmId(idNumber);
    if (filmFile === undefined) {
        return c.notFound();
    }

    return c.body(filmFile.data as Uint8Array<ArrayBuffer>, {
        headers: { 'Content-Type': filmFile.mimetype ?? '' },
    });
});
