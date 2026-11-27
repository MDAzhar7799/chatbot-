import os

# Lazy-load the model only when first needed (saves cold-start time on serverless)
_model = None
_tokenizer = None
_model_loaded = False

# Global chat history for AI to remember context
chat_history = []

MODEL_NAME = "google/flan-t5-small"


def _load_model():
    global _model, _tokenizer, _model_loaded
    if _model_loaded:
        return _model is not None
    _model_loaded = True
    try:
        from transformers import AutoModelForSeq2SeqLM, AutoTokenizer
        _tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
        _model = AutoModelForSeq2SeqLM.from_pretrained(MODEL_NAME)
        print("[inference] FLAN-T5 model loaded successfully.")
        return True
    except Exception as e:
        print(f"[inference] Model load failed (using fallback): {e}")
        return False


# Smart rule-based fallback when model is unavailable (e.g. Vercel cloud)
_FALLBACKS = {
    "greeting":    ["Hello! How are you doing today? 😊",
                    "Hi there! Great to chat with you!",
                    "Hey! What's on your mind?"],
    "food request":["Sure! I can suggest some great recipes. What cuisine do you prefer?",
                    "Food is amazing! Are you looking for a recipe or a restaurant?"],
    "general chat":["That's interesting! Tell me more.",
                    "I see! Could you elaborate on that?",
                    "Great point! What else would you like to discuss?"],
}

_fallback_idx = {}


def _fallback_response(text, intent):
    key = intent if intent in _FALLBACKS else "general chat"
    idx = _fallback_idx.get(key, 0)
    _fallback_idx[key] = (idx + 1) % len(_FALLBACKS[key])
    return _FALLBACKS[key][idx]


def generate_response(tokens, intent):
    """
    Generates a response using FLAN-T5 based on user intent and input.
    Falls back to smart rule-based replies if the model isn't available.
    """
    global chat_history

    text = " ".join(tokens) if isinstance(tokens, list) else tokens

    # Try to use the transformer model
    if _load_model() and _model is not None:
        try:
            if intent == "greeting":
                prompt = f"Respond with a friendly greeting to: {text}"
            elif intent == "food request":
                prompt = f"Give a helpful response about this food request: {text}"
            else:
                context = ""
                if chat_history:
                    recent = chat_history[-2:]
                    context = "Previous context:\n" + "\n".join(
                        f"- {t['user']} -> {t['bot']}" for t in recent
                    ) + "\n\n"
                prompt = f"{context}Answer the following question clearly and concisely: {text}"

            import torch
            inputs = _tokenizer(prompt, return_tensors="pt", max_length=512, truncation=True)
            outputs = _model.generate(
                inputs.input_ids,
                max_new_tokens=150,
                do_sample=True,
                top_p=0.92,
                temperature=0.6,
                no_repeat_ngram_size=3
            )
            response = _tokenizer.decode(outputs[0], skip_special_tokens=True)

            if not response or len(response.strip()) < 3:
                response = f"That's interesting! Could you provide more context about '{text}'?"

            chat_history.append({"user": text, "bot": response})
            if len(chat_history) > 5:
                chat_history.pop(0)
            return response

        except Exception as e:
            print(f"[inference] Generation error: {e}")

    # Fallback when model is unavailable
    response = _fallback_response(text, intent)
    chat_history.append({"user": text, "bot": response})
    if len(chat_history) > 5:
        chat_history.pop(0)
    return response
