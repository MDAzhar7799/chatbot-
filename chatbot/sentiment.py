from transformers import pipeline

# Use the zero-shot classifier that is already cached for intent classification
# to also do sentiment — avoids downloading a new model
_classifier = None

def _get_classifier():
    global _classifier
    if _classifier is None:
        _classifier = pipeline(
            "zero-shot-classification",
            model="typeform/distilbert-base-uncased-mnli"
        )
    return _classifier


def analyze_sentiment(text):
    """
    Sentiment Analysis using the already-cached zero-shot classifier.
    Returns 'positive', 'negative', or 'neutral'.
    """
    if not text or not text.strip():
        return "neutral"

    try:
        classifier = _get_classifier()
        result = classifier(text, candidate_labels=["positive", "negative", "neutral"])
        return result['labels'][0]
    except Exception as e:
        print(f"Sentiment analysis error: {e}")
        # Fallback to simple keyword-based
        lower = text.lower()
        positive_words = {"good", "great", "happy", "love", "excellent", "amazing", "wonderful", "best", "thank", "thanks", "awesome", "nice", "perfect"}
        negative_words = {"bad", "sad", "terrible", "hate", "worst", "awful", "horrible", "angry", "disappointed", "poor", "wrong"}
        
        if any(w in lower for w in positive_words):
            return "positive"
        elif any(w in lower for w in negative_words):
            return "negative"
        return "neutral"
