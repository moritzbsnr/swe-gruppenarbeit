// oxlint-disable max-lines-per-function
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

import { AxiosHeaders, type AxiosResponse, HttpStatusCode } from 'axios';
import { BEARER, LOCATION } from '../constants.mts';
import { beforeAll, describe, expect, test } from 'vitest';
import { type FilmNeuType } from '../../../src/buch/validation/film-validation.mts';
import { type ProblemDetails } from '../../../src/problem-details.mts';
import { client } from './client.mts';
import { getToken } from './token.mts';
import { idPattern } from '../../../src/buch/router/create-base-url.mts';

// -----------------------------------------------------------------------------
// T e s t d a t e n
// -----------------------------------------------------------------------------
const schauspieler = [
    { vorname: 'Schauspiel', nachname: 'Eins', rolle: 'Hauptrolle' },
    { vorname: 'Schauspiel', nachname: 'Zwei', rolle: 'Nebenrolle' },
];
const neuerFilm: FilmNeuType = {
    titel: 'Film POST',
    rating: 1,
    erscheinungsdatum: new Date('2025-02-28T00:00:00Z'),
    dauer: 99,
    genres: ['DRAMA'],
    drehbuch: {
        autor: 'Test Autor',
        sprache: 'Deutsch',
        seitenanzahl: 90,
    },
    schauspieler,
};
const neuerFilmInvalid: Record<string, unknown> = {
    titel: '',
    rating: -1,
    erscheinungsdatum: '12345-123-123',
    dauer: 0,
    drehbuch: {
        autor: '',
        // Testet den Grenzfall unmittelbar über der maximalen Sprachlänge.
        // oxlint-disable-next-line no-magic-numbers
        sprache: 'x'.repeat(41),
        seitenanzahl: 0,
    },
    schauspieler: [{ nachname: '' }],
};

// -----------------------------------------------------------------------------
// T e s t s
// -----------------------------------------------------------------------------
// Test-Suite
describe('POST /rest', () => {
    let token: string;

    beforeAll(async () => {
        token = await getToken('admin', 'p');
    });

    test('Neuen Film mit Drehbuch und Schauspielern anlegen', async () => {
        // given
        const headers = new AxiosHeaders();
        headers.setAuthorization(`${BEARER} ${token}`);

        // when
        const response = await client.post('', neuerFilm, { headers });

        // then
        const { status } = response;
        expect(status).toBe(HttpStatusCode.Created);

        const responseHeaders = response.headers;
        const location = responseHeaders[LOCATION.toLowerCase()];

        expect(location).toBeDefined();

        // ID nach dem letzten "/"
        const indexLastSlash = location?.lastIndexOf('/') ?? -1;

        expect(indexLastSlash).not.toBe(-1);

        const idStr = location?.slice(indexLastSlash + 1);

        expect(idStr).toBeDefined();
        expect(idPattern.test(idStr ?? '')).toBe(true);

        const { data: film, status: getStatus } = await client.get(`/${idStr}`);
        expect(getStatus).toBe(HttpStatusCode.Ok);
        expect(film.titel).toBe(neuerFilm.titel);
        expect(film.drehbuch.autor).toBe(neuerFilm.drehbuch.autor);
        expect(film.schauspieler).toHaveLength(schauspieler.length);
    });

    test('Neuen Film mit ungueltigen Daten anlegen', async () => {
        // given
        const headers = new AxiosHeaders();
        headers.setAuthorization(`${BEARER} ${token}`);

        const expectedPaths = [
            'titel',
            'rating',
            'erscheinungsdatum',
            'dauer',
            'drehbuch',
            'drehbuch',
            'drehbuch',
            'schauspieler',
        ];

        // when
        const { data, status }: AxiosResponse<ProblemDetails> = await client.post(
            '',
            neuerFilmInvalid,
            { headers },
        );

        // then
        expect(status).toBe(HttpStatusCode.UnprocessableContent);

        const { detail } = data;

        expect(detail).toBeDefined();
        expect(detail).toHaveLength(expectedPaths.length);

        const paths = detail.map((det: any) => det.path[0]);

        expect(paths).toStrictEqual(expect.arrayContaining(expectedPaths));
    });

    test.concurrent('Neuen Film ohne Token anlegen', async () => {
        // when
        const { status } = await client.post('', neuerFilm);

        // then
        expect(status).toBe(HttpStatusCode.Unauthorized);
    });

    test.concurrent('Neuen Film mit falschem Token anlegen', async () => {
        // given
        const headers = new AxiosHeaders();
        headers.setAuthorization(`${BEARER} FALSCHER_TOKEN`);

        // when
        const { status } = await client.post('', neuerFilm, { headers });

        // then
        expect(status).toBe(HttpStatusCode.Unauthorized);
    });

    // eslint-disable-next-line @typescript-eslint/no-empty-function
    test.concurrent.todo('Abgelaufener Token', () => {});
});
