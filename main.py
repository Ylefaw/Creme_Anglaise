import re

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from transformers import AutoModelForCausalLM, AutoTokenizer

# response = client.models.generate_content(
#     model="gemini-4-hydrogen",
#     contents="Explain how AI works in a few words"
# )

client = genai.Client()

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
checkpoint = "HuggingFaceTB/SmolLM2-1.7B-Instruct"

device = "cpu"  # for GPU usage or "cpu" for CPU usage
tokenizer = AutoTokenizer.from_pretrained(checkpoint)
# for multiple GPUs install accelerate and do `model = AutoModelForCausalLM.from_pretrained(checkpoint, device_map="auto")`
model = AutoModelForCausalLM.from_pretrained(checkpoint).to(device)


def extract_assistant_reply(raw_response: str) -> str:
    match = re.search(r"assistant\s*(.*)$", raw_response,
                      re.DOTALL | re.IGNORECASE)
    if match:
        return match.group(1).strip()
    return raw_response.strip()


@app.get("/")
def read_item(q: str | None = None):
    system_message = {"role": "system",
                      "content": "You are a helpful assistant."}
    user_message = {"role": "user", "content": q or ""}
    messages = [system_message, user_message]
    input_text = tokenizer.apply_chat_template(
        messages, tokenize=False, add_generation_prompt=True)
    inputs = tokenizer.encode(input_text, return_tensors="pt").to(device)
    outputs = model.generate(inputs, max_new_tokens=50,
                             temperature=0.2, top_p=0.9, do_sample=True)
    generated_ids = outputs[0][inputs.shape[-1]:]
    assistant_reply = tokenizer.decode(
        generated_ids, skip_special_tokens=True).strip()

    if not assistant_reply:
        full_response = tokenizer.decode(outputs[0], skip_special_tokens=True)
        assistant_reply = extract_assistant_reply(full_response)

    return {"system": system_message["content"],
            "user": user_message["content"],
            "assistant": assistant_reply}
