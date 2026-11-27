from transformers import pipeline

# Load a smaller, faster model for zero-shot classification to save RAM
classifier = pipeline("zero-shot-classification", model="typeform/distilbert-base-uncased-mnli")

def classify_intent(text):
    """
    Intent Classification using Hugging Face Zero-Shot Classification.
    """
    candidate_labels = ["greeting", "help", "food request", "general chat", "unknown"]
    result = classifier(text, candidate_labels)
    
    # Return the highest scoring label
    top_label = result['labels'][0]
    score = result['scores'][0]
    
    # Threshold for unknown
    if score < 0.3:
        return "unknown"
    return top_label
