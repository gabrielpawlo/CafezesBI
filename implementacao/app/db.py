"""Conexão com o PostgreSQL.

Aqui o psycopg2 é usado SOMENTE como driver de conexão: todas as consultas
e comandos são SQL escrito à mão (sem ORM), como exige o enunciado.
"""
import os
from contextlib import contextmanager
import psycopg2
import psycopg2.extras
from dotenv import load_dotenv

load_dotenv()


def _conectar():
    url = os.getenv("postgresql://neondb_owner:npg_zpYMiNnv3ak1@ep-frosty-brook-b6ugl9kp-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require")  # produção (Neon) ou .env local
    if url:
        return psycopg2.connect(url)
    if os.getenv("DB_HOST"):  # alternativa: PostgreSQL instalado na sua máquina
        return psycopg2.connect(
            host=os.getenv("DB_HOST"),
            port=os.getenv("DB_PORT", "5432"),
            dbname=os.getenv("DB_NAME", "cafezesbi"),
            user=os.getenv("DB_USER", "postgres"),
            password=os.getenv("DB_PASSWORD", "postgres"),
        )
    raise RuntimeError("Banco não configurado: defina DATABASE_URL no .env (local) ou nas variáveis do Render.")


@contextmanager
def cursor(dict_rows=True):
    """Abre uma transação: commit se tudo der certo, rollback se der erro."""
    conn = _conectar()
    try:
        factory = psycopg2.extras.RealDictCursor if dict_rows else None
        with conn.cursor(cursor_factory=factory) as cur:
            yield cur
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
