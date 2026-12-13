set dotenv-load

default:
    @just --list

# Sobe os serviços, instala dependências no container e inicia o ambiente
install:
    docker compose -f compose.local.yml up --build 

# Derruba os containers
down:
    docker compose -f compose.local.yml down

# Acompanha os logs
logs:
    docker compose -f compose.local.yml logs -f
