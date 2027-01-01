import { Wllama } from "@wllama/wllama/esm/index.js";
import wasm from "@wllama/wllama/esm/single-thread/wllama.wasm?url";
let model;
const url =
  "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf";
export async function local(ctx, emit, signal, status) {
  if (!model) {
    status("Loading the local model…");
    const llm = new Wllama({ "single-thread/wllama.wasm": wasm });
    try {
      await llm.loadModelFromUrl(url, {
        n_ctx: 4096,
        n_batch: 128,
        n_threads: 1,
        progressCallback: ({ loaded, total }) =>
          status(
            "Loading Qwen · " +
              Math.round((100 * loaded) / (total || 1117320736)) +
              "%",
          ),
        signal,
      });
      model = llm;
    } catch (e) {
      await llm.exit().catch(() => {});
      throw Error(
        "Could not load Qwen. Check network access to Hugging Face and allow at least 2 GB of browser storage. " +
          e.message,
      );
    }
  }
  signal.throwIfAborted();
  status("Writing on this device…");
  const prompt =
    "<|im_start|>system\n" +
    ctx.system +
    "<|im_end|>\n<|im_start|>user\n" +
    ctx.prompt.slice(-5600) +
    "<|im_end|>\n<|im_start|>assistant\n";
  return await model.createCompletion(prompt, {
    nPredict: 1050,
    sampling: { temp: 0.3 },
    abortSignal: signal,
    onNewToken: (token, piece, s) => emit(s),
  });
}
