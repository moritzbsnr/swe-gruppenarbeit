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
// along with this program. If not, see <http://www.gnu.org/licenses/>.

// Alternativen zu Zod:
//      ajv -> JSON schema statt TypeScript-Code
//      valibot <- Bachelorthesis an der HdM Stuttgart mit Miško Hevery (→ Angular) als Zweitbetreuer
//      arktype
//      joi von Hapi
//      class-validator (ursprüngl. in Nest integriert)
//      ata-validator (evtl. in Node und Bun integriert)

import { DrehbuchSchema } from './drehbuch-validation.mts';
import { SchauspielerSchema } from './schauspieler-validation.mts';
import { z } from 'zod';

export const MAX_RATING = 5;
export const MAX_TITEL_LAENGE = 80;

const FilmSchema = z.strictObject({
    // bei GraphQL ist der Typ ID i.a. ein String
    id: z.union([z.number().int().gt(0), z.string().regex(/^[1-9]\d*$/u)]),
    version: z.int().gte(0),
    titel: z.string().min(1).max(MAX_TITEL_LAENGE),
    rating: z.int().gte(0).lte(MAX_RATING),
    // TODO Zod verwendet den Konstruktor von Date, so dass 2025-02-30 zu 2025-03-02 wird
    erscheinungsdatum: z.coerce.date().optional(),
    // Laufzeit in Minuten
    dauer: z.int().gt(0).optional(),
    genres: z.array(z.string()).optional(),

    drehbuch: DrehbuchSchema,
    schauspieler: z.array(SchauspielerSchema).optional(),
});

// https://zod.dev/compile seit Zod 4.5
export const FilmNeuSchema = z
    .compile(
        FilmSchema.omit({
            id: true,
            version: true,
        }),
    )
    .readonly();

export const FilmUpdateSchema = z
    .compile(
        FilmSchema.omit({
            id: true,
            version: true,
            drehbuch: true,
            schauspieler: true,
        }),
    )
    .readonly();

export const FilmUpdateGraphQLSchema = z
    .compile(
        FilmSchema.omit({ drehbuch: true, schauspieler: true })
            .partial()
            .required({ id: true, version: true }),
    )
    .readonly();

export type FilmNeuType = z.infer<typeof FilmNeuSchema>;
export type FilmUpdateType = z.infer<typeof FilmUpdateSchema>;
