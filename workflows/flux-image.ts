import { z } from 'zod'

type ComfyPrompt = Record<string, { inputs: any; class_type: string }>

const RequestSchema = z.object({
  prompt: z.string().describe('What the image should show.'),
  negative_prompt: z
    .string()
    .optional()
    .default('blurry, low quality, deformed, ugly, bad anatomy, censored, clothed'),
  steps: z.number().int().min(8).max(40).default(20),
  guidance: z.number().min(1).max(8).default(3.5),
  lora_strength: z.number().min(0).max(1.5).default(0.85),
  seed: z.number().int().optional().default(() => Math.floor(Math.random() * 100000000000)),
  width: z.number().int().optional().default(1024)
    .refine((v: number) => v % 8 === 0, { message: 'Width must be a multiple of 8.' }),
  height: z.number().int().optional().default(1024)
    .refine((v: number) => v % 8 === 0, { message: 'Height must be a multiple of 8.' }),
})

type InputType = z.infer<typeof RequestSchema>

function generateWorkflow(input: InputType): ComfyPrompt {
  return {
    "6": {
      inputs: { text: input.prompt, clip: ["40", 1] },
      class_type: "CLIPTextEncode"
    },
    "7": {
      inputs: { text: input.negative_prompt, clip: ["40", 1] },
      class_type: "CLIPTextEncode"
    },
    "8": {
      inputs: { samples: ["31", 0], vae: ["30", 2] },
      class_type: "VAEDecode"
    },
    "9": {
      inputs: { filename_prefix: "flux-nsfw", images: ["8", 0] },
      class_type: "SaveImage"
    },
    "27": {
      inputs: {
        width: input.width,
        height: input.height,
        batch_size: 1
      },
      class_type: "EmptyLatentImage"
    },
    "30": {
      inputs: { ckpt_name: "flux1-dev-fp8.safetensors" },
      class_type: "CheckpointLoaderSimple"
    },
    "31": {
      inputs: {
        seed: input.seed,
        steps: input.steps,
        cfg: 1,                       // Flux requires CFG = 1
        sampler_name: "euler",
        scheduler: "simple",
        denoise: 1,
        model: ["40", 0],
        positive: ["35", 0],
        negative: ["7", 0],
        latent_image: ["27", 0]
      },
      class_type: "KSampler"
    },
    "35": {
      inputs: {
        guidance: input.guidance,
        conditioning: ["6", 0]
      },
      class_type: "FluxGuidance"
    },
    "40": {
      inputs: {
        lora_name: "flux-nsfw-uncensored.safetensors",
        strength_model: input.lora_strength,
        strength_clip: input.lora_strength,
        model: ["30", 0],
        clip: ["30", 1]
      },
      class_type: "LoraLoader"
    }
  }
}

export default {
  RequestSchema,
  generateWorkflow,
  summary: 'Flux NSFW Text to Image',
  description: 'Generate NSFW images with FLUX.1-dev + uncensored LoRA',
}
