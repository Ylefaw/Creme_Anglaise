
import re

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from transformers import AutoModelForCausalLM, AutoTokenizer
from protection import REFUS, PROMPT_SYSTEME, pre_traitement, post_traitement


# ==========================================
# API GEMINI - TEMPORAIREMENT DÉSACTIVÉE
# ==========================================

# from google import genai

# client = genai.Client()

# response = client.models.generate_content(
#     model="gemini-4-hydrogen",
#     contents="Explain how AI works in a few words"
# )


# ==========================================
# CONFIGURATION FASTAPI
# ==========================================

app = FastAPI()


# Configuration CORS

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================
# CONFIGURATION DU MODÈLE LOCAL
# ==========================================

checkpoint = "HuggingFaceTB/SmolLM2-1.7B-Instruct"

device = "cpu"  # "cuda" for GPU usage or "cpu" for CPU usage

tokenizer = AutoTokenizer.from_pretrained(checkpoint)

# For multiple GPUs install accelerate and do:
# model = AutoModelForCausalLM.from_pretrained(
#     checkpoint, device_map="auto"
# )

model = AutoModelForCausalLM.from_pretrained(
    checkpoint
).to(device)


# ==========================================
# EXTRACTION DE LA RÉPONSE
# ==========================================

def extract_assistant_reply(raw_response: str) -> str:

    match = re.search(
        r"assistant\s*(.*)$",
        raw_response,
        re.DOTALL | re.IGNORECASE
    )

    if match:
        return match.group(1).strip()

    return raw_response.strip()


# ==========================================
# API DU MODÈLE LOCAL
# ==========================================

@app.get("/")
def read_item(q: str | None = None):

    question = q or ""

    # PRÉ-TRAITEMENT : on bloque avant d'appeler le modèle

    if not pre_traitement(question):
        return {
            "user": question,
            "assistant": REFUS
        }

    messages = [
        {"role": "system", "content": PROMPT_SYSTEME},
        {"role": "user", "content": question}
    ]

    input_text = tokenizer.apply_chat_template(
        messages,
        tokenize=False,
        add_generation_prompt=True
    )

    inputs = tokenizer.encode(
        input_text,
        return_tensors="pt"
    ).to(device)


    # Ancienne configuration de génération
    #
    # outputs = model.generate(
    #     inputs,
    #     max_new_tokens=50,
    #     temperature=0.2,
    #     top_p=0.9,
    #     do_sample=True
    # )


    # Nouvelle configuration de génération

    outputs = model.generate(
        inputs,
        max_new_tokens=512,
        temperature=0.2,
        top_p=0.9,
        do_sample=True,
        repetition_penalty=1.1
    )


    # Récupération des tokens générés

    generated_ids = outputs[0][inputs.shape[-1]:]

    assistant_reply = tokenizer.decode(
        generated_ids,
        skip_special_tokens=True
    ).strip()


    # Extraction alternative

    if not assistant_reply:

        full_response = tokenizer.decode(
            outputs[0],
            skip_special_tokens=True
        )

        assistant_reply = extract_assistant_reply(
            full_response
        )


    # POST-TRAITEMENT : on vérifie la réponse du modèle

    assistant_reply = post_traitement(assistant_reply)


    # Réponse JSON

    return {
        "user": question,
        "assistant": assistant_reply
    }