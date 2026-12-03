// oxlint-disable max-lines-per-function
// Copyright (C) 2025 - present Juergen Zimmermann, Hochschule Karlsruhe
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
import { BEARER, IF_MATCH } from '../constants.mts';
import { beforeAll, describe, expect, test } from 'vitest';
import { type FilmUpdateType } from '../../../src/buch/validation/film-validation.mts';
import { type ProblemDetails } from '../../../src/problem-details.mts';
import { client } from './client.mts';
import { getToken } from './token.mts';

// -----------------------------------------------------------------------------
// T e s t d a t e n
// -----------------------------------------------------------------------------
const geaenderterFilm: FilmUpdateType = {
    titel: 'Lola rennt REST',
    rating: 5,
    erscheinungsdatum: new Date('2025-03-03T00:00:00Z'),
    dauer: 99,
    genres: ['DRAMA'],
};
const idVorhanden = '30';

const idNichtVorhanden = '999999';

const geaenderterFilmInvalid: Record<string, unknown> = {
    titel: '',
    rating: -1,
    erscheinungsdatum: '12345-123-123',
    dauer: 0,
};

const veralteterFilm: FilmUpdateType = {
    titel: 'Veralteter Film',
    rating: 1,
    erscheinungsdatum: new Date('2025-02-04T00:00:00Z'),
    dauer: 120,
    genres: ['DRAMA'],
};

// -----------------------------------------------------------------------------
// T e s t s
// -----------------------------------------------------------------------------
// Test-Suite
describe('PUT /rest/:id', () => {
    let token: string;

    beforeAll(async () => {
        token = await getToken('admin', 'p');
    });

    test('Vorhandenen Film aendern', async () => {
        // given
        const headers = new AxiosHeaders();
        headers.setAuthorization(`${BEARER} ${token}`);
        headers.set(IF_MATCH, '"0"');

        // when
        const { status } = await client.put(`/${idVorhanden}`, geaenderterFilm, { headers });

        // then
        expect(status).toBe(HttpStatusCode.NoContent);
    });

    test('Nicht-vorhandenen Film aendern', async () => {
        // given
        const headers = new AxiosHeaders();
        headers.setAuthorization(`${BEARER} ${token}`);
        headers.set(IF_MATCH, '"0"');

        // when
        const { status } = await client.put(`/${idNichtVorhanden}`, geaenderterFilm, { headers });

        // then
        expect(status).toBe(HttpStatusCode.NotFound);
    });

    test('Vorhandenen Film mit ungueltigen Daten aendern', async () => {
        // given
        const headers = new AxiosHeaders();
        headers.setAuthorization(`${BEARER} ${token}`);
        headers.set(IF_MATCH, '"0"');
        const expectedPaths = ['titel', 'rating', 'erscheinungsdatum', 'dauer'];

        // when
        const { data, status }: AxiosResponse<ProblemDetails> = await client.put(
            `/${idVorhanden}`,
            geaenderterFilmInvalid,
            {
                headers,
            },
        );

        // then
        expect(status).toBe(HttpStatusCode.UnprocessableContent);

        const { detail } = data;

        expect(detail).toBeDefined();
        expect(detail).toHaveLength(expectedPaths.length);

        const paths = detail.map((det: any) => det.path[0]);

        expect(paths).toStrictEqual(expect.arrayContaining(expectedPaths));
    });

    test('Vorhandenen Film ohne Versionsnummer aendern', async () => {
        // given
        const headers = new AxiosHeaders();
        headers.setAuthorization(`${BEARER} ${token}`);

        // when
        const { data, status }: AxiosResponse<ProblemDetails> = await client.put(
            `/${idVorhanden}`,
            geaenderterFilm,
            {
                headers,
            },
        );

        // then
        expect(status).toBe(HttpStatusCode.PreconditionRequired);

        const { detail, statusCode } = data;

        expect(detail).toContain(IF_MATCH);
        expect(statusCode).toBe(HttpStatusCode.PreconditionRequired);
    });

    test('Vorhandenen Film mit alter Versionsnummer aendern', async () => {
        // given
        const headers = new AxiosHeaders();
        headers.setAuthorization(`${BEARER} ${token}`);
        headers.set(IF_MATCH, '"-1"');

        // when
        const { data, status }: AxiosResponse<ProblemDetails> = await client.put(
            `/${idVorhanden}`,
            veralteterFilm,
            {
                headers,
            },
        );

        // then
        expect(status).toBe(HttpStatusCode.PreconditionFailed);

        const { detail, statusCode } = data;

        expect(detail).toMatch(/Versionsnummer/u);
        expect(statusCode).toBe(HttpStatusCode.PreconditionFailed);
    });

    test('Vorhandenen Film ohne Token aendern', async () => {
        // given
        const headers = new AxiosHeaders();
        headers.set(IF_MATCH, '"0"');

        // when
        const { status } = await client.put(`/${idVorhanden}`, geaenderterFilm, {
            headers,
        });

        // then
        expect(status).toBe(HttpStatusCode.Unauthorized);
    });

    test('Vorhandenen Film mit falschem Token aendern', async () => {
        // given
        const headers = new AxiosHeaders();
        headers.setAuthorization(`${BEARER} FALSCHER_TOKEN`);
        headers.set(IF_MATCH, '"0"');

        // when
        const { status } = await client.put(`/${idVorhanden}`, geaenderterFilm, {
            headers,
        });

        // then
        expect(status).toBe(HttpStatusCode.Unauthorized);
    });
});
