FROM ghcr.io/saladtechnologies/comfyui-api:comfy0.7.0-api1.16.1-torch2.8.0-cuda12.8-runtime
LABEL org.opencontainers.image.source=https://github.com/s-pilipchuk/salad-video-2

COPY manifest.yaml .
ENV MANIFEST=manifest.yaml

RUN apt-get update && \
    apt-get install -y --no-install-recommends libgl1 libgl1-mesa-glx libglib2.0-0 && \
    rm -rf /var/lib/apt/lists/*

# Video add-on: download its code, then install only its two small libraries.
# --no-deps stops pip from "upgrading" PyTorch/CUDA or anything else.
RUN git clone --depth 1 https://github.com/Kosinkadink/ComfyUI-VideoHelperSuite /opt/ComfyUI/custom_nodes/comfyui-videohelpersuite && \
    python -m pip install --no-cache-dir --no-deps opencv-python-headless imageio-ffmpeg

# Safety check: fail the build if PyTorch, OpenCV or ffmpeg can't load.
RUN python -c "import torch, cv2, imageio_ffmpeg; print('torch', torch.__version__, 'cuda', torch.version.cuda, 'cv2', cv2.__version__)"

COPY workflow.json .
ENV WARMUP_PROMPT_FILE=workflow.json

COPY workflows $WORKFLOW_DIR

# Keep the job queue worker if you are using Salad’s job queue
RUN wget https://github.com/SaladTechnologies/salad-cloud-job-queue-worker/releases/latest/download/salad-http-job-queue-worker_x86_64.tar.gz && \
    tar -xvf salad-http-job-queue-worker_x86_64.tar.gz && \
    rm salad-http-job-queue-worker_x86_64.tar.gz && \
    chmod +x salad-http-job-queue-worker

CMD ["bash", "-c", "./salad-http-job-queue-worker & ./comfyui-api"]
