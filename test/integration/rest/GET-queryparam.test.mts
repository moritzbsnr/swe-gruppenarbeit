// oxlint-disable max-lines-per-function, no-magic-numbers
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

import { type AxiosResponse, HttpStatusCode } from 'axios';
import { CONTENT_TYPE, restURL } from '../constants.mts';
import { describe, expect, test } from 'vitest';
import { type FilmDTO } from '../../../src/buch/service/film-dto.mts';
import { type Page } from '../../../src/buch/router/page.mts';
import { client } from './client.mts';

type FilmType = Omit<FilmDTO, 'erscheinungsdatum'> & {
    erscheinungsdatum: string | null;
};

// -----------------------------------------------------------------------------
// T e s t d a t e n
// -----------------------------------------------------------------------------
const titelArray = ['a', 'l', 't'];
const titelNichtVorhanden = ['xxx', 'yyy', 'zzz'];
const ratingMin = [3, 4];
const dauerMax = [100, 150];
const genres = ['drama', 'thriller'];
const genresNichtVorhanden = ['csharp', 'cobol'];

// -----------------------------------------------------------------------------
// T e s t s
// -----------------------------------------------------------------------------
// Test-Suite
describe('GET /rest', () => {
    test.concurrent('Alle Filme', async () => {
        // given
        // when
        const { data, headers, status }: AxiosResponse<Page<FilmType>> = await client.get('');

        // then
        expect(status).toBe(HttpStatusCode.Ok);
        expect(headers[CONTENT_TYPE]).toMatch(/json/iu);

        data.content.forEach((film) => {
            expect(film.id).toBeDefined();
            expect(film.drehbuch).toBeDefined();
        });
    });

    test.concurrent.each(titelArray)('Filme mit Teil-Titel %s suchen', async (titel) => {
        // given
        const params = new URLSearchParams({ titel });
        const url = `${restURL}?${params}`;

        // when
        const { data, headers, status }: AxiosResponse<Page<FilmType>> = await client.get(url);

        // then
        expect(status).toBe(HttpStatusCode.Ok);
        expect(headers[CONTENT_TYPE]).toMatch(/json/iu);

        expect(data).toBeDefined();

        // Jeder Film hat einen Titel mit dem Teilstring
        data.content
            .map((film) => film.titel)
            .forEach((filmTitel) =>
                expect(filmTitel.toLowerCase()).toStrictEqual(expect.stringContaining(titel)),
            );
    });

    test.concurrent.each(titelNichtVorhanden)(
        'Filme zu nicht vorhandenem Teil-Titel %s suchen',
        async (titel) => {
            // given
            const params = new URLSearchParams({ titel });
            const url = `${restURL}?${params}`;

            // when
            const { status } = await client.get(url);

            // then
            expect(status).toBe(HttpStatusCode.NotFound);
        },
    );

    test.concurrent.each(ratingMin)('Filme mit Mindest-Rating %i suchen', async (rating) => {
        // given
        const params = new URLSearchParams({ rating: rating.toString() });
        const url = `${restURL}?${params}`;

        // when
        const { data, headers, status }: AxiosResponse<Page<FilmType>> = await client.get(url);

        // then
        expect(status).toBe(HttpStatusCode.Ok);
        expect(headers[CONTENT_TYPE]).toMatch(/json/iu);

        expect(data).toBeDefined();

        // Jeder Film hat mindestens das gesuchte Rating
        data.content
            .map((film) => film.rating)
            .forEach((filmRating) => expect(filmRating).toBeGreaterThanOrEqual(rating));
    });

    test.concurrent.each(dauerMax)('Filme mit max. Dauer %d suchen', async (dauer) => {
        // given
        const params = new URLSearchParams({ dauer: dauer.toString() });
        const url = `${restURL}?${params}`;

        // when
        const { data, status, headers }: AxiosResponse<Page<FilmType>> = await client.get(url);

        // then
        expect(status).toBe(HttpStatusCode.Ok);
        expect(headers[CONTENT_TYPE]).toMatch(/json/iu);

        // Jeder Film hat höchstens die gesuchte Laufzeit
        data.content
            .map((film) => film.dauer ?? 0)
            .forEach((filmDauer) => expect(filmDauer).toBeLessThanOrEqual(dauer));
    });

    test.concurrent.each(genres)('Mindestens ein Film mit Genre %s', async (genre) => {
        // given
        const params = new URLSearchParams({ genre });
        const url = `${restURL}?${params}`;

        // when
        const { data, status, headers }: AxiosResponse<Page<FilmType>> = await client.get(url);

        // then
        expect(status).toBe(HttpStatusCode.Ok);
        expect(headers[CONTENT_TYPE]).toMatch(/json/iu);

        // JSON-Array mit mind. 1 JSON-Objekt
        expect(data).toBeDefined();

        // Jeder Film enthält das gesuchte Genre
        data.content
            .map((film) => film.genres)
            .forEach((filmGenres) =>
                expect(filmGenres).toStrictEqual(expect.arrayContaining([genre.toUpperCase()])),
            );
    });

    test.concurrent.each(genresNichtVorhanden)(
        'Keine Filme zu einem nicht vorhandenen Genre',
        async (genre) => {
            const params = new URLSearchParams({ genre });
            const url = `${restURL}?${params}`;

            // when
            const { status } = await client.get(url);

            // then
            expect(status).toBe(HttpStatusCode.NotFound);
        },
    );

    test.concurrent('Keine Filme zu einer nicht-vorhandenen Property', async () => {
        // given
        const params = new URLSearchParams({ foo: 'bar' });
        const url = `${restURL}?${params}`;

        // when
        const { status } = await client.get(url);

        // then
        expect(status).toBe(HttpStatusCode.NotFound);
    });
});
