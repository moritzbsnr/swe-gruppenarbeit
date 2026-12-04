// oxlint-disable max-lines
// oxlint-disable func-style
// oxlint-disable no-magic-numbers
// Copyright (C) 2024 - present Juergen Zimmermann, Hochschule Karlsruhe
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

import { type FilmNeuType } from '../../src/buch/validation/film-validation.mts';
import { type Options } from 'k6/options';
// @ts-expect-error https://github.com/grafana/k6-jslib-testing
import { expect } from 'https://jslib.k6.io/k6-testing/0.6.1/index.js';
import http from 'k6/http';
import { sleep } from 'k6';

const baseUrl = 'https://localhost:3000';
const restUrl = `${baseUrl}/rest`;
const tokenUrl = `${baseUrl}/auth/token`;
const dbPopulateUrl = `${baseUrl}/dev/db_populate`;

const ids = [1, 20, 30, 40, 50, 60, 70, 80, 90];
const titelArray = ['a', 'l', 't', 'i', 'v'];
const titelNichtVorhanden = ['qqq', 'xxx', 'yyy', 'zzz'];
const ratingMin = [3, 4];
const dauerMax = [100, 150];
const genres = ['DRAMA', 'THRILLER', 'KOMOEDIE', 'WESTERN'];
const neuerFilm: Omit<FilmNeuType, 'erscheinungsdatum'> & {
    erscheinungsdatum: string;
} = {
    titel: 'Film k6',
    rating: 1,
    erscheinungsdatum: '2025-02-28T00:00:00Z',
    dauer: 99,
    genres: ['DRAMA'],
    drehbuch: {
        autor: 'Autor k6',
        sprache: 'Deutsch',
        seitenanzahl: 90,
    },
    schauspieler: [
        { vorname: 'Schauspiel', nachname: 'Eins', rolle: 'Hauptrolle' },
        { vorname: 'Schauspiel', nachname: 'Zwei', rolle: 'Nebenrolle' },
    ],
};

const tlsDir = '../../src/config/resources/tls';
const cert = open(`${tlsDir}/certificate.crt`);
const key = open(`${tlsDir}/key.pem`);

// https://grafana.com/docs/k6/latest/using-k6/test-lifecycle
export function setup() {
    const body = {
        username: 'admin',
        password: 'p',
    };
    const tokenResponse = http.request<'text'>('QUERY', tokenUrl, JSON.stringify(body));

    let token: string;
    if (tokenResponse.status === 200) {
        token = JSON.parse(tokenResponse.body).access_token;
        console.log(`token=${token}`);
    } else {
        throw new Error(
            `setup fuer adminToken: status=${tokenResponse.status}, body=${tokenResponse.body}`,
        );
    }

    const headers = { Authorization: `Bearer ${token}` };
    const res = http.post(dbPopulateUrl, null, { headers });
    if (res.status === 200) {
        console.log('DB neu geladen');
    } else {
        throw new Error(`setup fuer db_populate: status=${res.status}, body=${res.body}`);
    }
}

const rampUpDuration = '5s';
const steadyDuration = '22s';
const rampDownDuration = '3s';

export const options: Options = {
    batchPerHost: 50,
    // httpDebug: 'headers',

    scenarios: {
        get_id: {
            exec: 'getById',
            executor: 'ramping-vus', // "Ramp up" zu Beginn und "Ramp down" am Ende des Testintervalls
            stages: [
                { target: 2, duration: rampUpDuration }, // "traffic ramp-up": schrittweise von 0 auf 2 User in 5 Sek
                { target: 2, duration: steadyDuration }, // 2 User fuer den eigentlichen Lasttest
                { target: 0, duration: rampDownDuration }, // "ramp-down": schrittweise auf 0 User
            ],
        },
        get_id_not_modified: {
            exec: 'getByIdNotModified',
            executor: 'ramping-vus', // "Ramp up" zu Beginn und "Ramp down" am Ende des Testintervalls
            stages: [
                { target: 5, duration: rampUpDuration },
                { target: 5, duration: steadyDuration },
                { target: 0, duration: rampDownDuration },
            ],
        },
        get_titel: {
            exec: 'getByTitel',
            executor: 'ramping-vus',
            stages: [
                { target: 20, duration: rampUpDuration },
                { target: 20, duration: '22s' },
                { target: 0, duration: rampDownDuration },
            ],
        },
        get_rating: {
            exec: 'getByRating',
            executor: 'ramping-vus',
            stages: [
                { target: 10, duration: rampUpDuration },
                { target: 10, duration: '22s' },
                { target: 0, duration: rampDownDuration },
            ],
        },
        get_dauer: {
            exec: 'getByDauer',
            executor: 'ramping-vus',
            stages: [
                { target: 15, duration: rampUpDuration },
                { target: 15, duration: '22s' },
                { target: 0, duration: rampDownDuration },
            ],
        },
        get_genre: {
            exec: 'getByGenre',
            executor: 'ramping-vus',
            stages: [
                { target: 3, duration: rampUpDuration },
                { target: 3, duration: '22s' },
                { target: 0, duration: rampDownDuration },
            ],
        },
        post_film: {
            exec: 'postFilm',
            executor: 'ramping-vus',
            stages: [
                { target: 3, duration: rampUpDuration },
                { target: 3, duration: steadyDuration },
                { target: 0, duration: rampDownDuration },
            ],
        },

        // Scenarios mit 404 NOT_FOUND -> http_req_failed
        // https://community.grafana.com/t/http-req-failed-reporting-passes-as-failures/94807/3
        get_titel_nicht_vorhanden: {
            exec: 'getByTitelNichtVorhanden',
            executor: 'ramping-vus',
            stages: [
                { target: 3, duration: rampUpDuration },
                { target: 3, duration: '22s' },
                { target: 0, duration: rampDownDuration },
            ],
        },
    },

    // https://grafana.com/docs/k6/latest/using-k6/protocols/ssl-tls/ssl-tls-client-certificates
    tlsAuth: [
        {
            cert,
            key,
        },
    ],
    tlsVersion: http.TLS_1_3, // DevSkim: ignore DS440000
    insecureSkipTLSVerify: true,
};

// HTTP-Requests mit Ueberpruefungen

// GET /rest/<id>
export function getById() {
    // https://stackoverflow.com/questions/4550505/getting-a-random-value-from-a-javascript-array
    // alternativ: https://jslib.k6.io und https://grafana.com/docs/k6/latest/javascript-api/jslib/utils
    const id = ids[Math.floor(Math.random() * ids.length)]; // zwischen 0 und 1
    const response = http.get(`${restUrl}/${id}`);

    const { status, headers } = response;
    // expect ab k6 1.2.0
    // https://github.com/grafana/k6/releases/tag/v1.2.0
    // https://github.com/grafana/k6/issues/4067
    expect(status).toBe(200);
    expect(headers['Content-Type']).toContain('application/json');
    sleep(1); // Denkzeit simulieren
}

// GET /rest/<id> mit If-None-Match
export function getByIdNotModified() {
    // https://stackoverflow.com/questions/4550505/getting-a-random-value-from-a-javascript-array
    const id = ids[Math.floor(Math.random() * ids.length)]; // zwischen 0 und 1
    const headers: Record<string, string> = {
        'If-None-Match': '"0"',
    };
    const response = http.get(`${restUrl}/${id}`, { headers });

    expect(response.status).toBe(304);
    sleep(1);
}

// GET /rest?title=<value>
export function getByTitel() {
    const titel = titelArray[Math.floor(Math.random() * titelArray.length)];
    const response = http.get(`${restUrl}?titel=${titel}`);

    const { status, headers } = response;
    expect(status).toBe(200);
    expect(headers['Content-Type']).toContain('application/json');
    sleep(1);
}

// 404 GET /rest?title=<value>
// Statuscodes mit 4xx und 5xx fuehren zu http_req_failed
// https://grafana.com/docs/k6/latest/using-k6/metrics/create-custom-metrics
// https://grafana.com/docs/k6/latest/javascript-api/k6-metrics/counter
export function getByTitelNichtVorhanden() {
    const titel = titelNichtVorhanden[Math.floor(Math.random() * titelNichtVorhanden.length)];
    const response = http.get(`${restUrl}?titel=${titel}`);

    expect(response.status).toBe(404);
    sleep(1);
}

// GET /rest?rating=<minimum>
export function getByRating() {
    const rating = ratingMin[Math.floor(Math.random() * ratingMin.length)];
    const response = http.get(`${restUrl}?rating=${rating}`);

    const { status, headers } = response;
    expect(status).toBe(200);
    expect(headers['Content-Type']).toContain('application/json');
    sleep(1);
}

// GET /rest?dauer=<maximum>
export function getByDauer() {
    const dauer = dauerMax[Math.floor(Math.random() * dauerMax.length)];
    const response = http.get(`${restUrl}?dauer=${dauer}`);

    const { status, headers } = response;
    expect(status).toBe(200);
    expect(headers['Content-Type']).toContain('application/json');
    sleep(1);
}

// GET /rest?genre=<value>
export function getByGenre() {
    const genre = genres[Math.floor(Math.random() * genres.length)];
    const response = http.get(`${restUrl}?genre=${genre}`);

    const { status, headers } = response;
    expect(status).toBe(200);
    expect(headers['Content-Type']).toContain('application/json');
    sleep(1);
}

// POST /rest: Film mit Drehbuch und Schauspielern
export function postFilm() {
    const body = {
        username: 'admin',
        password: 'p',
    };
    const tokenResponse = http.request<'text'>('QUERY', tokenUrl, JSON.stringify(body));
    expect(tokenResponse.status).toBe(200);
    const token = JSON.parse(tokenResponse.body).access_token;

    const requestHeaders = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
    };
    const response = http.post(restUrl, JSON.stringify(neuerFilm), {
        headers: requestHeaders,
    });

    const { status, headers } = response;
    expect(status).toBe(201);
    expect(headers['Location']).toContain(restUrl);
    sleep(1);
}
