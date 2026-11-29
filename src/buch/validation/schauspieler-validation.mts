// oxlint-disable no-magic-numbers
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

import { z } from 'zod';

export const SchauspielerSchema = z.strictObject({
    vorname: z.string().max(40).optional(),
    nachname: z.string().min(1).max(40),
    rolle: z.string().max(80).optional(),
});

export type SchauspielerType = z.infer<typeof SchauspielerSchema>;
