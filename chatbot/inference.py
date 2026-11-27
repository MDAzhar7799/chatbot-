import torch
from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

# Load conversational model
model_name = "google/flan-t5-small"
tokenizer = AutoTokenizer.from_pretrained(model_name)
model = AutoModelForSeq2SeqLM.from_pretrained(model_name)

# Global chat history for AI to remember context
chat_history = []

def generate_response(tokens, intent):
    """
    Generates a response using FLAN-T5 based on user intent and input.
    Always uses the model — no hard-coded short-circuit replies.
    """
    global chat_history
    
    text = " ".join(tokens) if isinstance(tokens, list) else tokens
    
    try:
        # Build a clear instruction prompt for FLAN-T5
        if intent == "greeting":
            prompt = f"Respond with a friendly greeting to: {text}"
        elif intent == "food request":
            prompt = f"Give a helpful response about this food request: {text}"
        else:
            context = ""
            if chat_history:
                recent = chat_history[-2:]
                context = "Previous context:\n" + "\n".join(
                    f"- {turn['user']} -> {turn['bot']}" for turn in recent
                ) + "\n\n"
            prompt = f"{context}Answer the following question clearly and concisely: {text}"
        
        inputs = tokenizer(prompt, return_tensors="pt", max_length=512, truncation=True)
        
        outputs = model.generate(
            inputs.input_ids,
            max_new_tokens=150,
            do_sample=True,
            top_p=0.92,
            temperature=0.6,
            no_repeat_ngram_size=3
        )
        
        response = tokenizer.decode(outputs[0], skip_special_tokens=True)
        
        # If model returns empty or very short response, give a sensible fallback
        if not response or len(response.strip()) < 3:
            response = f"That's an interesting question about '{text}'. Could you provide more context so I can help better?"
        
        chat_history.append({"user": text, "bot": response})
        if len(chat_history) > 5:
            chat_history.pop(0)
            
        return response
    except Exception as e:
        print(f"Error generating response: {e}")
        return "I'm sorry, I encountered an error processing your request. Please try again."
