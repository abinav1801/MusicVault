import gradio as gr
import uvicorn

from main import app

with gr.Blocks(title="Music Vault API") as demo:
    gr.Markdown("# Music Vault\n\nMusic Vault API is running")

app = gr.mount_gradio_app(app, demo, path="/ui")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=7860)
