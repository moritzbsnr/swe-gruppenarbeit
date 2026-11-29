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
import { find, findAll } from './film-service.mts';
import { type DrehbuchSelect } from './drehbuch-dto.mts';
import { type Pageable } from './pageable.mts';
import { type Suchparameter } from './suchparameter.mts';

// Hoisting: wird an den (Datei-) Anfang verschoben
const { selectMock, fromMock, innerJoinMock, whereMock, offsetMock, limitMock } = vi.hoisted(() => {
    return {
        selectMock: vi.fn<(...args: unknown[]) => unknown>(),
        fromMock: vi.fn<(...args: unknown[]) => unknown>(),
        innerJoinMock: vi.fn<(...args: unknown[]) => unknown>(),
        whereMock: vi.fn<(...args: unknown[]) => unknown>(),
        offsetMock: vi.fn<(...args: unknown[]) => unknown>(),
        limitMock: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
    };
});

// vi.mock() bewirkt Hoisting
vi.mock(import('../../config/db.mts'), () => {
    return {
        db: {
            select: selectMock,
        } as unknown as typeof import('../../config/db.mts').db,
    };
});

const titel = 'Inception';
const rating = 4;
const erscheinungsdatum = '2010-07-29';
const dauer = 148;
const genre = 'THRILLER';
const filmSelectMock: Readonly<FilmSelect> = {
    id: 1,
    version: 0,
    titel,
    rating,
    erscheinungsdatum: new Date(erscheinungsdatum),
    dauer,
    genres: ['SCIENCE_FICTION', genre],
};
const drehbuchSelectMock: Readonly<DrehbuchSelect> = {
    id: 11,
    autor: 'Christopher Nolan',
    sprache: 'Englisch',
    seitenanzahl: 150,
    filmId: 1,
};

const filmMockDTO = new FilmDTO(filmSelectMock, drehbuchSelectMock);

const mockDrizzleQuery = () => {
    selectMock.mockReturnValueOnce({ from: fromMock }).mockReturnValueOnce({ from: fromMock });
    fromMock.mockReturnValue({ innerJoin: innerJoinMock });
    innerJoinMock.mockReturnValue({ where: whereMock });
    whereMock.mockReturnValueOnce({ offset: offsetMock }).mockResolvedValueOnce([{ count: 1 }]);
    offsetMock.mockReturnValue({ limit: limitMock });
    limitMock.mockResolvedValueOnce([{ film: filmSelectMock, drehbuch: drehbuchSelectMock }]);
};

const mockDrizzleQueryNotFound = () => {
    selectMock.mockReturnValueOnce({ from: fromMock });
    fromMock.mockReturnValue({ innerJoin: innerJoinMock });
    innerJoinMock.mockReturnValue({ where: whereMock });
    whereMock.mockReturnValueOnce({ offset: offsetMock });
    offsetMock.mockReturnValue({ limit: limitMock });
    limitMock.mockResolvedValueOnce([]);
};

const mockDrizzleQueryOhneWhere = () => {
    selectMock.mockReturnValue({ from: fromMock });
    fromMock.mockReturnValue({ innerJoin: innerJoinMock });
    innerJoinMock.mockReturnValue({ offset: offsetMock });
    offsetMock.mockReturnValue({ limit: limitMock });
    limitMock.mockResolvedValueOnce([{ film: filmSelectMock, drehbuch: drehbuchSelectMock }]);
};

// oxlint-disable-next-line max-lines-per-function
describe('film-service: find', () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    test('findAll', async () => {
        // given
        const pageable: Pageable = { number: 1, size: 5 };
        mockDrizzleQueryOhneWhere();

        // when
        const { content } = await findAll(pageable);

        // then
        expect(content).toHaveLength(1);
        expect(content[0]).toStrictEqual(filmMockDTO);
    });

    test('find ohne WHERE', async () => {
        // given
        const pageable: Pageable = { number: 1, size: 5 };
        mockDrizzleQueryOhneWhere();

        // when
        const { content } = await find({}, pageable);

        // then
        expect(content).toHaveLength(1);
        expect(content[0]).toStrictEqual(filmMockDTO);
    });

    test.each<[string, Suchparameter]>([
        ['titel', { titel: 'cep' }],
        ['rating mindestens', { rating }],
        ['erscheinungsdatum ab', { erscheinungsdatum }],
        ['dauer max', { dauer }],
        ['genre', { genre: genre.toLowerCase() }],
        ['titel und genre', { titel, genre }],
    ])('%s vorhanden', async (_name, suchparameter) => {
        // given
        const pageable: Pageable = { number: 1, size: 5 };
        mockDrizzleQuery();

        // when
        const { content, totalElements } = await find(
            suchparameter as Record<string, string>,
            pageable,
        );

        // then
        expect(content).toHaveLength(1);
        expect(content[0]).toStrictEqual(filmMockDTO);
        expect(totalElements).toBe(1);
    });

    test('titel nicht vorhanden', async () => {
        // given
        const suchparameter: Suchparameter = { titel: 'gibt es nicht' };
        const pageable: Pageable = { number: 1, size: 5 };
        mockDrizzleQueryNotFound();

        // when / then
        await expect(find(suchparameter as Record<string, string>, pageable)).rejects.toThrow(
            /^Keine Filme gefunden/u,
        );
    });

    test('rating keine Zahl', async () => {
        // given
        const suchparameter: Suchparameter = { rating: 'FALSCH' };
        const pageable: Pageable = { number: 1, size: 5 };

        // when / then
        await expect(find(suchparameter as Record<string, string>, pageable)).rejects.toThrow(
            /^Ungueltige Suchparameter/u,
        );
    });

    test('suchparameter ungueltig', async () => {
        // given
        const suchparameter: any = { isbn: '978-0-007-00644-1' };
        const pageable: Pageable = { number: 1, size: 5 };

        // when / then
        await expect(find(suchparameter, pageable)).rejects.toThrow(/^Ungueltige Suchparameter/u);
    });
});
