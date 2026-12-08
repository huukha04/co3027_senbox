ARG POSTGRES_MAJOR=16
FROM postgres:${POSTGRES_MAJOR}-alpine
RUN apk add --no-cache python3 py3-psycopg py3-psycopg-c \
    && python3 -c 'import psycopg' \
    && pg_dump --version
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY backend/scripts/postgres_backup.py /opt/senbox/postgres_backup.py
USER 65532:65532
ENTRYPOINT ["python3", "/opt/senbox/postgres_backup.py"]
CMD ["--help"]
