import gradio as gr
import uvicorn

try:
    import spaces
except ImportError:
    class _NoOpSpaces:
        @staticmethod
        def GPU(fn=None, **_kwargs):
            if fn is None:
                return lambda f: f
            return fn

    spaces = _NoOpSpaces()

from main import app


@spaces.GPU
def _gpu_warmup() -> str:
    return "ready"


with gr.Blocks(title="Music Vault API") as demo:
    gr.Markdown("# Music Vault\n\nMusic Vault API is running")
    warmup_btn = gr.Button("Warmup", visible=False)
    warmup_status = gr.Textbox(visible=False)
    warmup_btn.click(_gpu_warmup, inputs=None, outputs=warmup_status)

app = gr.mount_gradio_app(app, demo, path="/ui")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=7860)
