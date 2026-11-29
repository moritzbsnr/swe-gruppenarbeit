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

import { FilmDTO, type FilmSelect } from './film-dto.mts';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { findById, findByIdMitSchauspieler } from './film-service.mts';
import { type DrehbuchSelect } from './drehbuch-dto.mts';
import { type SchauspielerSelect } from './schauspieler-dto.mts';

// Hoisting: wird an den (Datei-) Anfang verschoben
const { selectMock, fromMock, innerJoinMock, leftJoinMock, whereMock, limitMock } = vi.hoisted(
    () => {
        return {
            selectMock: vi.fn<(...args: unknown[]) => unknown>(),
            fromMock: vi.fn<(...args: unknown[]) => unknown>(),
            innerJoinMock: vi.fn<(...args: unknown[]) => unknown>(),
            leftJoinMock: vi.fn<(...args: unknown[]) => unknown>(),
            whereMock: vi.fn<(...args: unknown[]) => unknown>(),
            limitMock: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
        };
    },
);

// vi.mock() bewirkt Hoisting
vi.mock(import('../../config/db.mts'), () => {
    return {
        db: {
            select: selectMock,
        } as unknown as typeof import('../../config/db.mts').db,
    };
});

const id = 1;
const filmSelectMock: Readonly<FilmSelect> = {
    id,
    version: 0,
    titel: 'Inception',
    rating: 5,
    erscheinungsdatum: new Date('2010-07-29'),
    dauer: 148,
    genres: ['SCIENCE_FICTION'],
};
const drehbuchSelectMock: Readonly<DrehbuchSelect> = {
    id: 11,
    autor: 'Christopher Nolan',
    sprache: 'Englisch',
    seitenanzahl: 150,
    filmId: id,
};
const schauspielerSelectMocks: Readonly<SchauspielerSelect>[] = [
    { id: 21, vorname: 'Leonardo', nachname: 'DiCaprio', rolle: 'Cobb', filmId: id },
    { id: 22, vorname: 'Elliot', nachname: 'Page', rolle: 'Ariadne', filmId: id },
];

describe('film-service: findById', () => {
    beforeEach(() => {
        vi.resetAllMocks();

        // Mocking der Drizzle-Abfrage mit dem Ergebnis des Inner Joins
        selectMock.mockReturnValue({ from: fromMock });
        fromMock.mockReturnValue({ innerJoin: innerJoinMock });
        innerJoinMock.mockReturnValue({ where: whereMock });
        whereMock.mockReturnValue({ limit: limitMock });
    });

    test('id vorhanden', async () => {
        // given
        const expectedFilmDTO = new FilmDTO(filmSelectMock, drehbuchSelectMock);
        limitMock.mockResolvedValueOnce([{ film: filmSelectMock, drehbuch: drehbuchSelectMock }]);

        // when
        const actualFilmDTO = await findById(id);

        // then
        expect(actualFilmDTO).toStrictEqual(expectedFilmDTO);
        expect(innerJoinMock).toHaveBeenCalledOnce();
        expect(limitMock).toHaveBeenCalledWith(1);
    });

    test('id nicht vorhanden', async () => {
        // given
        const idNichtVorhanden = 999;
        limitMock.mockResolvedValueOnce([]);

        // when / then
        await expect(findById(idNichtVorhanden)).rejects.toThrow(
            `Es gibt keinen Film mit der ID ${idNichtVorhanden}.`,
        );
    });
});

describe('film-service: findByIdMitSchauspieler', () => {
    beforeEach(() => {
        vi.resetAllMocks();

        // Mocking der Drizzle-Abfrage mit Inner Join (drehbuch) und Left Join (schauspieler)
        selectMock.mockReturnValue({ from: fromMock });
        fromMock.mockReturnValue({ innerJoin: innerJoinMock });
        innerJoinMock.mockReturnValue({ leftJoin: leftJoinMock });
        leftJoinMock.mockReturnValue({ where: whereMock });
    });

    test('mit Schauspielern', async () => {
        // given
        const expectedFilmDTO = new FilmDTO(
            filmSelectMock,
            drehbuchSelectMock,
            schauspielerSelectMocks,
        );
        whereMock.mockResolvedValueOnce(
            schauspielerSelectMocks.map((schauspieler) => {
                return { film: filmSelectMock, drehbuch: drehbuchSelectMock, schauspieler };
            }),
        );

        // when
        const actualFilmDTO = await findByIdMitSchauspieler(id);

        // then
        expect(actualFilmDTO).toStrictEqual(expectedFilmDTO);
        expect(actualFilmDTO.schauspieler).toHaveLength(schauspielerSelectMocks.length);
    });

    test('ohne Schauspieler', async () => {
        // given: LEFT JOIN liefert genau eine Zeile mit schauspieler = null
        whereMock.mockResolvedValueOnce([
            { film: filmSelectMock, drehbuch: drehbuchSelectMock, schauspieler: null },
        ]);

        // when
        const actualFilmDTO = await findByIdMitSchauspieler(id);

        // then
        expect(actualFilmDTO.schauspieler).toStrictEqual([]);
    });

    test('id nicht vorhanden', async () => {
        // given
        const idNichtVorhanden = 999;
        whereMock.mockResolvedValueOnce([]);

        // when / then
        await expect(findByIdMitSchauspieler(idNichtVorhanden)).rejects.toThrow(
            `Es gibt keinen Film mit der ID ${idNichtVorhanden}.`,
        );
    });
});
