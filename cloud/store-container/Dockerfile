FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 HOME=/home/noise
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/* && pip install --no-cache-dir spotdl
RUN useradd --create-home --uid 10001 noise
WORKDIR /app
COPY server.py /app/server.py
USER noise
EXPOSE 8765
CMD ["python", "/app/server.py"]
