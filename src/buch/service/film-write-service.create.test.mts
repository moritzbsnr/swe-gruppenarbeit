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

import { beforeEach, describe, expect, test, vi } from 'vitest';
import { type FilmNeuType } from '../validation/film-validation.mts';
import type Mail from 'nodemailer/lib/mailer/index.d.ts';
import { type createTransport } from 'nodemailer';
import { insert } from './film-write-service.mts';

// Hoisting: wird an den (Datei-) Anfang verschoben
const {
    selectMock,
    fromMock,
    whereMock,
    limitMock,
    insertMock,
    valuesMock,
    returningMock,
    transactionMock,
    createTransportMock,
    sendMailMock,
} = vi.hoisted(() => {
    return {
        selectMock: vi.fn<(...args: unknown[]) => unknown>(),
        fromMock: vi.fn<(...args: unknown[]) => unknown>(),
        whereMock: vi.fn<(...args: unknown[]) => unknown>(),
        limitMock: vi.fn<(...args: unknown[]) => Promise<unknown>>(),

        insertMock: vi.fn<(...args: unknown[]) => unknown>(),
        valuesMock: vi.fn<(...args: unknown[]) => unknown>(),
        returningMock: vi.fn<(...args: unknown[]) => Promise<unknown>>(),

        transactionMock:
            vi.fn<
                (
                    callback: (tx: { insert: (...args: unknown[]) => unknown }) => Promise<unknown>,
                ) => Promise<unknown>
            >(),

        createTransportMock: vi.fn<typeof createTransport>(),
        sendMailMock: vi.fn<Mail['sendMail']>(),
    };
});

// vi.mock() bewirkt Hoisting
vi.mock(import('../../config/db.mts'), () => {
    return {
        db: {
            select: selectMock,
            transaction: transactionMock,
        } as unknown as typeof import('../../config/db.mts').db,
    };
});

vi.mock(import('nodemailer'), () => {
    return {
        createTransport: createTransportMock as unknown as typeof createTransport,
    };
});

const film: FilmNeuType = {
    titel: 'Lola rennt',
    rating: 4,
    erscheinungsdatum: new Date('1998-08-20'),
    dauer: 81,
    genres: ['THRILLER'],
    drehbuch: {
        autor: 'Tom Tykwer',
        sprache: 'Deutsch',
        seitenanzahl: 90,
    },
};

// oxlint-disable-next-line max-lines-per-function
describe('film-write-service: create', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        selectMock.mockReturnValue({ from: fromMock });
        fromMock.mockReturnValue({ where: whereMock });
        whereMock.mockReturnValue({ limit: limitMock });
        limitMock.mockResolvedValue([]);

        transactionMock.mockImplementation((transactionBody) =>
            transactionBody({ insert: insertMock }),
        );
        insertMock.mockReturnValue({ values: valuesMock });
        valuesMock.mockReturnValue({ returning: returningMock });

        createTransportMock.mockReturnValue({ sendMail: sendMailMock } as unknown as ReturnType<
            typeof createTransport
        >);
    });

    test('Neuer Film', async () => {
        // given
        const idMock = 1;

        // Mocking der generierten IDs in den Tabellen "film" und "drehbuch"
        returningMock.mockResolvedValueOnce([{ id: idMock }]).mockResolvedValueOnce([{ id: 11 }]);

        // sendMail ist eine void-Funktion
        sendMailMock.mockResolvedValue(null);

        // when
        const id = await insert(film);

        // then
        expect(id).toBe(idMock);
        // INSERT in film und drehbuch
        expect(insertMock).toHaveBeenCalledTimes(['film', 'drehbuch'].length);
        expect(sendMailMock).toHaveBeenCalledOnce();
    });

    test('Neuer Film mit Schauspielern', async () => {
        // given
        const idMock = 1;
        const filmMitSchauspielern: FilmNeuType = {
            ...film,
            schauspieler: [
                { vorname: 'Franka', nachname: 'Potente', rolle: 'Lola' },
                { vorname: 'Moritz', nachname: 'Bleibtreu', rolle: 'Manni' },
            ],
        };

        // Mocking der generierten IDs: film, drehbuch, 2x schauspieler
        returningMock
            .mockResolvedValueOnce([{ id: idMock }])
            .mockResolvedValueOnce([{ id: 11 }])
            .mockResolvedValueOnce([{ id: 21 }])
            .mockResolvedValueOnce([{ id: 22 }]);
        sendMailMock.mockResolvedValue(null);

        // when
        const id = await insert(filmMitSchauspielern);

        // then
        expect(id).toBe(idMock);
        // INSERT in film, drehbuch und je Schauspieler
        expect(insertMock).toHaveBeenCalledTimes(
            ['film', 'drehbuch'].length + (filmMitSchauspielern.schauspieler?.length ?? 0),
        );
        expect(sendMailMock).toHaveBeenCalledOnce();
    });
});
