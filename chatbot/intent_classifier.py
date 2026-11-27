_classifier = None

def _get_classifier():
    global _classifier
    if _classifier is None:
        try:
            from transformers import pipeline
            _classifier = pipeline(
                "zero-shot-classification",
                model="typeform/distilbert-base-uncased-mnli"
            )
        except Exception as e:
            print(f"[intent] Classifier load failed: {e}")
    return _classifier


def classify_intent(text):
    """
    Intent Classification using zero-shot classifier if available,
    otherwise falls back to keyword-based classification.
    """
    candidate_labels = ["greeting", "help", "food request", "general chat", "unknown"]

    try:
        classifier = _get_classifier()
        if classifier:
            result = classifier(text, candidate_labels)
            top_label = result['labels'][0]
            score = result['scores'][0]
            if score < 0.3:
                return "unknown"
            return top_label
    except Exception as e:
        print(f"[intent] Error: {e}")

    # Keyword fallback (always works, no ML needed)
    lower = text.lower()
    if any(w in lower for w in ["hi","hello","hey","good morning","good evening","howdy","sup","greetings"]):
        return "greeting"
    if any(w in lower for w in ["help","assist","support","how to","what is","explain","tell me","??"]):
        return "help"
    if any(w in lower for w in ["food","eat","recipe","hungry","meal","cook","restaurant","dish","drink"]):
        return "food request"
    return "general chat"
