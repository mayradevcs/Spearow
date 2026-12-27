set dotenv-load

default:
    @just --list

install:
    docker compose -f compose.local.yml up --build 

down:
    docker compose -f compose.local.yml down

logs:
    docker compose -f compose.local.yml logs -f
