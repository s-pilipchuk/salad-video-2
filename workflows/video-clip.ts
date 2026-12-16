import { z } from 'zod'
import config from '../config'

type ComfyPrompt = Record<string, { inputs: any; class_type: string }>

let checkpoint: any = config.models.checkpoints.enum.optional()
if (config.warmupCkpt) {
  checkpoint = config.warmupCkpt
}

const RequestSchema = z.object({
  prompt: z.string().describe('What the video should show.'),
  negative_prompt: z
    .string()
    .optional()
    .default('low quality, worst quality, deformed, distorted, disfigured, motion smear, motion artifacts, bad anatomy, ugly'),
  duration_seconds: z.number().int().min(1).max(6).default(4),
  steps: z.number().int().min(1).max(300).default(50),
  cfg: z.number().min(0).default(3.0),
  seed: z.number().int().optional().default(() => Math.floor(Math.random() * 100000000000)),
  width: z.number().int().optional().default(768)
    .refine((v: number) => v % 32 === 0, { message: 'Width must be a multiple of 32.' }),
  height: z.number().int().optional().default(512)
    .refine((v: number) => v % 32 === 0, { message: 'Height must be a multiple of 32.' }),
})

type InputType = z.infer<typeof RequestSchema>

function generateWorkflow(input: InputType): ComfyPrompt {
  return {
    '6': { inputs: { text: input.prompt, clip: ['38', 0] }, class_type: 'CLIPTextEncode' },
    '7': { inputs: { text: input.negative_prompt, clip: ['38', 0] }, class_type: 'CLIPTextEncode' },
    '38': { inputs: { clip_name: 't5xxl_fp16.safetensors', type: 'ltxv', device: 'default' }, class_type: 'CLIPLoader' },
    '44': { inputs: { ckpt_name: checkpoint }, class_type: 'CheckpointLoaderSimple' },
    '69': { inputs: { frame_rate: 24, positive: ['6', 0], negative: ['7', 0] }, class_type: 'LTXVConditioning' },
    '70': { inputs: { width: input.width, height: input.height, length: input.duration_seconds * 24 + 1, batch_size: 1 }, class_type: 'EmptyLTXVLatentVideo' },
    '71': { inputs: { steps: input.steps, max_shift: 2.05, base_shift: 0.95, stretch: true, terminal: 0.1, latent: ['70', 0] }, class_type: 'LTXVScheduler' },
    '72': { inputs: { add_noise: true, noise_seed: input.seed, cfg: input.cfg, model: ['44', 0], positive: ['69', 0], negative: ['69', 1], sampler: ['73', 0], sigmas: ['71', 0], latent_image: ['70', 0] }, class_type: 'SamplerCustom' },
    '73': { inputs: { sampler_name: 'euler' }, class_type: 'KSamplerSelect' },
    '77': { inputs: { tile_size: 512, overlap: 64, temporal_size: 64, temporal_overlap: 16, samples: ['72', 0], vae: ['44', 2] }, class_type: 'VAEDecodeTiled' },
    '78': { inputs: { frame_rate: 24, loop_count: 0, filename_prefix: 'video', format: 'video/h264-mp4', pix_fmt: 'yuv420p', crf: 23, save_metadata: true, pingpong: false, save_output: true, images: ['77', 0] }, class_type: 'VHS_VideoCombine' },
  }
}

export default {
  RequestSchema,
  generateWorkflow,
  summary: 'Text to Video',
  description: 'Generate a short video clip from a prompt.',
}
