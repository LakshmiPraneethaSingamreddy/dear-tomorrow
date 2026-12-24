
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy import inspect, text

DATABASE_URL = "sqlite:///./dear_tomorrow.db"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False}
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def migrate_source_text():
    with engine.begin() as connection:
        for table in ("promises", "activities"):
            columns = {
                column["name"]
                for column in inspect(connection).get_columns(table)
            }

            if "source_text" not in columns:
                connection.execute(
                    text(f"ALTER TABLE {table} ADD COLUMN source_text TEXT")
                )
