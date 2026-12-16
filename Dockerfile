FROM ghcr.io/saladtechnologies/comfyui-api:comfy0.7.0-api1.16.1-torch2.8.0-cuda12.8-runtime
LABEL org.opencontainers.image.source=https://github.com/s-pilipchuk/salad-video-2

COPY manifest.yaml .
ENV MANIFEST=manifest.yaml

COPY workflow.json .
ENV WARMUP_PROMPT_FILE=workflow.json

COPY workflows $WORKFLOW_DIR

# Keep the job queue worker if you are using Salad’s job queue
RUN wget https://github.com/SaladTechnologies/salad-cloud-job-queue-worker/releases/latest/download/salad-http-job-queue-worker_x86_64.tar.gz && \
    tar -xvf salad-http-job-queue-worker_x86_64.tar.gz && \
    rm salad-http-job-queue-worker_x86_64.tar.gz && \
    chmod +x salad-http-job-queue-worker

CMD ["bash", "-c", "./salad-http-job-queue-worker & ./comfyui-api"]
