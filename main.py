import re
from functools import lru_cache
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from transformers import AutoModelForCausalLM, AutoTokenizer

from protection import PROMPT_SYSTEME, REFUS, post_traitement, pre_traitement


load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@lru_cache(maxsize=1)
def load_local_model():
    checkpoint = "HuggingFaceTB/SmolLM2-1.7B-Instruct"
    device = "cpu"
    tokenizer = AutoTokenizer.from_pretrained(checkpoint)
    model = AutoModelForCausalLM.from_pretrained(checkpoint).to(device)
    return tokenizer, model, device


def extract_assistant_reply(raw_response: str) -> str:
    match = re.search(
        r"assistant\s*(.*)$",
        raw_response,
        re.DOTALL | re.IGNORECASE,
    )
    if match:
        return match.group(1).strip()
    return raw_response.strip()


def generate_local_response(question: str) -> str:
    tokenizer, model, device = load_local_model()
    messages = [
        {"role": "system", "content": PROMPT_SYSTEME},
        {"role": "user", "content": question},
    ]
    input_text = tokenizer.apply_chat_template(
        messages,
        tokenize=False,
        add_generation_prompt=True,
    )
    inputs = tokenizer.encode(input_text, return_tensors="pt").to(device)
    outputs = model.generate(
        inputs,
        max_new_tokens=512,
        temperature=0.2,
        top_p=0.9,
        do_sample=True,
        repetition_penalty=1.1,
    )
    generated_ids = outputs[0][inputs.shape[-1]:]
    assistant_reply = tokenizer.decode(
        generated_ids,
        skip_special_tokens=True,
    ).strip()

    if not assistant_reply:
        full_response = tokenizer.decode(outputs[0], skip_special_tokens=True)
        assistant_reply = extract_assistant_reply(full_response)

    return assistant_reply


def generate_gemini_response(question: str) -> str:
    import os

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="La clé GEMINI_API_KEY est absente de la configuration du serveur.",
        )

    from google import genai
    from google.genai._interactions_errors import APIStatusError

    client = genai.Client(api_key=api_key)
    request_options = {
        "input": question,
        "system_instruction": PROMPT_SYSTEME,
        "store": False,
    }

    try:
        interaction = client.interactions.create(
            model="gemini-4-hydrogen",
            **request_options,
        )
    except APIStatusError as error:
        if error.status_code != 503:
            raise

        try:
            interaction = client.interactions.create(
                model="gemini-2.5-flash",
                **request_options,
            )
        except APIStatusError as fallback_error:
            raise HTTPException(
                status_code=503,
                detail="Gemini est temporairement indisponible. Réessaie plus tard ou sélectionne le modèle local.",
            ) from fallback_error

    return interaction.output_text or ""


@app.get("/")
def read_item(
    q: str | None = None,
    model: Literal["local", "gemini"] = "local",
):
    question = q or ""

    if not pre_traitement(question):
        assistant_reply = REFUS
    elif model == "gemini":
        assistant_reply = generate_gemini_response(question)
    else:
        assistant_reply = generate_local_response(question)

    assistant_reply = post_traitement(assistant_reply)

    return {
        "user": question,
        "assistant": assistant_reply,
    }
