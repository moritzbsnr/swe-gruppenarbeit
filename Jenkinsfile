#!groovy

/*
 * Copyright (C) 2020 - present Juergen Zimmermann, Hochschule Karlsruhe
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

pipeline {
    agent any
    tools {
        // Einstellungen > Tools > NodeJS Installationen
        nodejs 'node-26.13.0'
    }

    // globale Umgebungsvariable:
    //environment {
    //    DATABASE_URL = 'postgresql://film:p@localhost/film?schema=film&connection_limit=10&sslnegotiation=direct&sslcert=../src/config/resources/postgresql/certificate.cer'
    //}

    options {
        // Timeout fuer den gesamten Job
        timeout time: 60, unit: 'MINUTES'
    }

    stages {
        // Stage = Logisch-zusammengehoerige Aufgaben der Pipeline:
        // zur spaeteren Visualisierung
        stage('Clean') {
            // Step = einzelne Aufgabe
            steps {
                script {
                    if (!isUnix()) {
                        error 'Unix ist erforderlich'
                    }
                }

                echo "Jenkins-Job ${env.JOB_NAME} #${env.BUILD_ID} mit Workspace ${env.WORKSPACE}"

                // Unterverzeichnisse src und test im WORKSPACE loeschen: vom letzten Build
                // Kurzform fuer: sh([script: '...'])
                sh '''
                    rm -rf src
                    rm -rf test
                    rm -rf node_modules
                    rm -rf dist
                    rm -rf extras/doc/api
                    rm -rf extras/doc/html
                '''

                // https://www.jenkins.io/doc/pipeline/steps/git
                // "named arguments" statt Funktionsaufruf mit Klammern
                git url: 'https://github.com/moritzbsnr/swe-gruppenarbeit', branch: 'main', poll: true
            }
        }

        stage('Install Deps') {
            // Stage-spezifische Umgebungsvariable
            environment {
                DATABASE_URL = 'postgresql://film:p@localhost/film?schema=film&connection_limit=10&sslnegotiation=direct&sslcert=../src/config/resources/postgresql/certificate.cer'
            }

            steps {
                // https://stackoverflow.com/questions/51416409/jenkins-env-node-no-such-file-or-directory
                // https://github.com/nodesource/distributions/blob/master/README.md#installation-instructions
                // https://www.debian.org/distrib/packages
                // https://github.com/nodesource/distributions#installation-instructions
                // https://packages.debian.org/stable/python/python3
                // https://packages.debian.org/trixie/python3
                // https://packages.debian.org/trixie/python3-minimal
                // https://packages.debian.org/trixie/python3.13
                // https://computingforgeeks.com/how-to-install-python-on-debian-linux

                // apt show python3.11-minimal
                // apt list

                sh '''
                    id
                    cat /etc/passwd
                    pwd
                    uname -a
                    cat /etc/os-release
                    cat /etc/debian_version
                    lsb_release -a
                    node --version
                    npm i -g npm
                    npm --version
                    npm root -g
                    ls -al ~/.cache/node

                    npm r -g pnpm
                    npm i -g --allow-scripts=pnpm pnpm@12.17.0
                    env | sort
                    which pnpm
                    pnpm --version
                    #pnpm root -g
                    #pnpm store path

                    npm r -g bun
                    npm i -g --allow-scripts=bun bun@1.4.4
                    which bun
                    bun --version
                '''

                script {
                    if (!fileExists("${env.WORKSPACE}/package.json")) {
                        error "package.json ist *NICHT* in ${env.WORKSPACE} vorhanden"
                    }
                }

                // /var/jenkins_home ist das Homedirectory vom User "jenkins"
                // /var/jenkins_home/workspace/film (siehe "pwd" oben)
                echo "DATABASE_URL = ${env.DATABASE_URL}"
                sh '''
                    cat package.json
                    pnpm i -P --frozen-lockfile
                    pnpm add -D @prisma/prisma7
                    pnpm prisma7 generate
                '''
            }
        }

        stage('Compile') {
            steps {
                sh '''
                    pnpm tsc --version
                    pnpm run tsc
                '''
            }
        }

        stage('Test, Codeanalyse, Security, Dok.') {
            steps {
                parallel(
                    'Test': {
                        echo 'TODO: Rechnername/IP-Adresse des DB-Servers fuer Tests konfigurieren'
                        //sh 'npm run test:coverage'
                    },
                    'Lint': {
                        sh '''
                            pnpm lint --version
                            pnpm run lint
                        '''
                    },
                    'Audit': {
                        // deepmerge-ts
                        sh 'pnpm audit --prod --ignore GHSA-ggr8-5vv4-36mx'
                    },
                    'AsciiDoctor': {
                        sh '''
                            pnpm asciidoctor --version
                            pnpm run asciidoctor
                        '''
                    },
                )
            }

            post {
                always {
                    publishHTML (target : [
                        reportDir: 'extras/doc/html',
                        reportFiles: 'projekthandbuch.html',
                        reportName: 'Projekthandbuch',
                        reportTitles: 'Projekthandbuch'
                    ])
                }

                success {
                    script {
                        if (fileExists("${env.WORKSPACE}/film.zip")) {
                            sh 'rm film.zip'
                        }
                    }
                    // https://www.jenkins.io/doc/pipeline/steps/pipeline-utility-steps/#zip-create-zip-file
                    zip zipFile: 'film.zip', archive: false, dir: 'dist'
                    // jobs/film/builds/.../archive/film.zip
                    archiveArtifacts 'film.zip'
                }
            }
        }

        stage('Docker Image bauen') {
            steps {
                echo 'TODO: Docker-Image bauen'
                // https://www.jenkins.io/doc/book/pipeline/docker/#building-containers
                // def image = docker.build("juergenzimmermann/film:${env.BUILD_ID}")
                // image.push()
                // image.push('latest')
            }
        }

        stage('Deployment fuer Kubernetes') {
            steps {
                echo 'TODO: Deployment fuer Kubernetes mit z.B. Terraform, Pulumi'
            }
        }
    }
}
