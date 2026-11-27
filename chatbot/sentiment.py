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
            print(f"[sentiment] Classifier load failed: {e}")
    return _classifier


def analyze_sentiment(text):
    """
    Sentiment Analysis using zero-shot classifier if available,
    otherwise falls back to keyword-based analysis.
    Returns 'positive', 'negative', or 'neutral'.
    """
    if not text or not text.strip():
        return "neutral"

    try:
        classifier = _get_classifier()
        if classifier:
            result = classifier(text, candidate_labels=["positive", "negative", "neutral"])
            return result['labels'][0]
    except Exception as e:
        print(f"[sentiment] Error: {e}")

    # Keyword fallback (always works, no ML needed)
    lower = text.lower()
    positive_words = {"good","great","happy","love","excellent","amazing","wonderful",
                      "best","thank","thanks","awesome","nice","perfect","glad","enjoy"}
    negative_words = {"bad","sad","terrible","hate","worst","awful","horrible",
                      "angry","disappointed","poor","wrong","useless","boring"}
    if any(w in lower for w in positive_words):
        return "positive"
    elif any(w in lower for w in negative_words):
        return "negative"
    return "neutral"
